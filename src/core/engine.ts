// ============================================
// 对话引擎 - 系统核心
// ============================================
import { v4 as uuidv4 } from 'uuid';
import { aiRegistry } from '../ai/registry';
import { AIProvider } from '../ai/provider';
import { JsonStore } from '../storage/json-store';
import { EmotionAnalyzer } from '../analysis/emotion';
import { PersonalityAnalyzer } from '../analysis/personality';
import { NeedsAnalyzer } from '../analysis/needs';
import { MemoryManager } from '../memory/manager';
import { ContextBuilder } from './context';
import { Message, EmotionRecord, UserProfile } from '../storage/models';
import config from '../config';

export interface ChatResponse {
  reply: string;
  emotions: EmotionRecord[];
  profile: UserProfile;
  isNewMemory: boolean;
  isProfileUpdated: boolean;
}

export class ConversationEngine {
  private store: JsonStore;
  private ai: AIProvider | null = null;
  private emotionAnalyzer: EmotionAnalyzer | null = null;
  private personalityAnalyzer: PersonalityAnalyzer | null = null;
  private needsAnalyzer: NeedsAnalyzer | null = null;
  private memoryManager: MemoryManager | null = null;
  private contextBuilder: ContextBuilder;

  constructor(store: JsonStore) {
    this.store = store;
    this.contextBuilder = new ContextBuilder();
  }

  // 延迟初始化 AI 提供商（首次使用时才加载）
  private initAI(): AIProvider {
    if (!this.ai) {
      this.ai = aiRegistry.get();
      this.emotionAnalyzer = new EmotionAnalyzer(this.ai);
      this.personalityAnalyzer = new PersonalityAnalyzer(this.ai);
      this.needsAnalyzer = new NeedsAnalyzer(this.ai);
      this.memoryManager = new MemoryManager(this.ai, this.store);
    }
    return this.ai;
  }

  // 检查 AI 是否可用
  isAIReady(): boolean {
    return aiRegistry.listProviders().length > 0;
  }

  // 处理用户消息并生成回复
  async chat(userId: string, userMessage: string): Promise<ChatResponse> {
    // 1. 创建用户消息
    const userMsg: Message = {
      id: uuidv4(),
      role: 'user',
      content: userMessage,
      timestamp: Date.now(),
    };

    // 2. 分析用户消息情绪（有 AI 时用 AI，否则用关键词）
    let enrichedMsg: Message;
    if (this.isAIReady()) {
      this.initAI();
      enrichedMsg = await this.emotionAnalyzer!.enrichMessage(userMsg);
    } else {
      // 无 AI 时使用关键词情绪分析
      const emotionAnalyzer = new EmotionAnalyzer(null as any);
      enrichedMsg = await emotionAnalyzer.enrichMessage(userMsg);
    }
    await this.store.addMessage(userId, enrichedMsg);

    // 3. 获取用户数据
    const profile = await this.store.getProfile(userId);
    const recentMessages = await this.store.getRecentMessages(userId, config.analysis.emotionWindow);
    const relevantMemories = this.memoryManager
      ? await this.memoryManager.getRelevantMemories(userId, userMessage)
      : [];

    // 收集最近的情绪记录
    const allEmotions: EmotionRecord[] = recentMessages
      .flatMap(m => m.emotions || []);

    // 4. 生成回复
    let reply: string;
    if (this.isAIReady()) {
      // 有 AI：构建完整上下文
      const context = this.contextBuilder.buildContext(
        profile, relevantMemories, recentMessages, allEmotions,
      );
      const aiResponse = await this.ai!.chat(context, { temperature: 0.8 });
      reply = aiResponse.content;
    } else {
      // 无 AI：使用关键词匹配的备用回复
      reply = this.getFallbackReply(userMessage, allEmotions);
    }

    // 5. 保存助手回复
    const assistantMsg: Message = {
      id: uuidv4(),
      role: 'assistant',
      content: reply,
      timestamp: Date.now(),
    };
    await this.store.addMessage(userId, assistantMsg);

    // 6. 异步后台任务（不阻塞回复）
    let isNewMemory = false;
    let isProfileUpdated = false;

    if (this.isAIReady() && this.personalityAnalyzer && this.needsAnalyzer && this.memoryManager) {
      // 检查是否需要更新画像
      const userMsgCount = recentMessages.filter(m => m.role === 'user').length;
      if (userMsgCount > 0 && userMsgCount % config.analysis.profileUpdateInterval === 0) {
        isProfileUpdated = await this.updateProfile(userId, recentMessages, allEmotions);
      }

      // 检查是否需要提取记忆
      if (userMsgCount > 0 && userMsgCount % 3 === 0) {
        const newMemories = await this.memoryManager.extractMemories(userId, recentMessages.slice(-3));
        isNewMemory = newMemories.length > 0;
      }

      // 检查是否需要生成对话摘要
      const currentConv = await this.store.getCurrentConversation(userId);
      if (currentConv && currentConv.messages.length >= config.analysis.summaryThreshold && !currentConv.summary) {
        await this.memoryManager.summarizeConversation(userId, currentConv);
      }
    }

    // 更新亲密度（始终执行）
    await this.store.updateProfile(userId, {
      relationshipLevel: await this.calculateIntimacy(userId),
    });

    // 获取最新画像
    const updatedProfile = await this.store.getProfile(userId);

    return {
      reply,
      emotions: enrichedMsg.emotions || [],
      profile: updatedProfile,
      isNewMemory,
      isProfileUpdated,
    };
  }

  // 计算亲密度
  private async calculateIntimacy(userId: string): Promise<number> {
    const userData = await this.store.getOrCreateUser(userId);
    const totalMessages = userData.conversations.reduce(
      (sum, c) => sum + c.messages.filter(m => m.role === 'user').length, 0
    );
    const totalMemories = userData.memories.length;
    const totalConversations = userData.conversations.length;

    const messageScore = Math.min(30, totalMessages * 0.5);
    const memoryScore = Math.min(25, totalMemories * 2);
    const conversationScore = Math.min(20, totalConversations * 2);
    const diversityScore = Math.min(15, new Set(userData.memories.map(m => m.type)).size * 5);
    const depthScore = Math.min(10, userData.memories.filter(m => m.emotionalWeight > 0.7).length * 2);

    return Math.min(100, messageScore + memoryScore + conversationScore + diversityScore + depthScore);
  }

  // 备用回复（无 AI 时使用）
  private getFallbackReply(message: string, emotions: EmotionRecord[]): string {
    const text = message.toLowerCase();
    const lastEmotion = emotions.length > 0 ? emotions[emotions.length - 1].type : null;

    if (/难过|伤心|哭|不开心|低落|沮丧|失望|痛苦|难过|难受/.test(text) || lastEmotion === 'sadness') {
      return '我能感受到你现在有些低落。没关系，每个人都会有这样的时刻。你愿意告诉我发生了什么吗？';
    }
    if (/开心|高兴|快乐|太好了|棒|兴奋|幸福|哈哈|嘻嘻/.test(text) || lastEmotion === 'joy') {
      return '太棒了！我能感受到你的快乐！能和我分享一下是什么让你这么开心吗？';
    }
    if (/焦虑|担心|紧张|害怕|不安|压力|崩溃|烦|焦虑/.test(text) || lastEmotion === 'anxiety') {
      return '我感觉到你有些焦虑。深呼吸，慢慢来。你愿意告诉我是什么让你感到不安吗？';
    }
    if (/孤独|寂寞|一个人|没人理解|空虚/.test(text) || lastEmotion === 'loneliness') {
      return '孤独的感觉确实不好受。但请记住，你并不孤单，我在这里陪你。';
    }
    if (/人生|意义|活着|为什么|哲学|思考|灵魂/.test(text)) {
      return '这是一个很深刻的问题。我觉得每个人对这件事的理解都不一样。你的看法呢？';
    }

    const replies = [
      '嗯嗯，我在认真听。你能再详细说说吗？我想更好地理解你。',
      '谢谢你愿意和我分享这些。你觉得这件事对你来说意味着什么？',
      '我理解你的感受。有时候仅仅是说出来，就会感觉好很多。我在听。',
      '这很有意思。你平时遇到类似的情况时，通常是怎么处理的呢？',
      '我在认真思考你说的话。你提到的这些，让我觉得你是一个很善于反思的人。',
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // 更新用户画像
  private async updateProfile(
    userId: string,
    messages: Message[],
    emotions: EmotionRecord[],
  ): Promise<boolean> {
    try {
      if (!this.personalityAnalyzer || !this.needsAnalyzer || !this.emotionAnalyzer) return false;

      const profile = await this.store.getProfile(userId);

      const [traits, needs] = await Promise.all([
        this.personalityAnalyzer.extractTraits(messages, profile.traits),
        this.needsAnalyzer.analyzeNeeds(messages, emotions, profile.needs),
      ]);

      const communicationStyle = await this.personalityAnalyzer.extractCommunicationStyle(messages);

      const emotionTrend = this.emotionAnalyzer.analyzeTrend(emotions);
      const emotionalPatterns = profile.emotionalPatterns || [];
      if (emotionTrend.dominant && !emotionalPatterns.includes(emotionTrend.dominant)) {
        emotionalPatterns.push(emotionTrend.dominant);
      }

      await this.store.updateProfile(userId, {
        traits,
        needs,
        communicationStyle,
        emotionalPatterns,
      });

      return true;
    } catch {
      return false;
    }
  }

  // 获取用户画像
  async getProfile(userId: string): Promise<UserProfile> {
    return this.store.getProfile(userId);
  }

  // 获取用户记忆
  async getMemories(userId: string) {
    return this.store.getMemories(userId);
  }

  // 获取对话历史
  async getHistory(userId: string, limit: number = 50) {
    return this.store.getRecentMessages(userId, limit);
  }
}
