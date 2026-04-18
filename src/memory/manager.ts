// ============================================
// 记忆管理系统
// ============================================
import { AIProvider, ChatMessage } from '../ai/provider';
import { MemoryEntry, Message, Conversation } from '../storage/models';
import { JsonStore } from '../storage/json-store';

export class MemoryManager {
  private ai: AIProvider;
  private store: JsonStore;

  constructor(ai: AIProvider, store: JsonStore) {
    this.ai = ai;
    this.store = store;
  }

  // 从对话中提取重要记忆
  async extractMemories(userId: string, messages: Message[]): Promise<MemoryEntry[]> {
    if (messages.length === 0) return [];

    const conversationText = messages
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n');

    const prompt: ChatMessage[] = [
      {
        role: 'system',
        content: `你是一个记忆提取专家。从用户的对话中提取值得长期记住的信息。

记忆类型：
- fact: 用户提到的事实信息（姓名、年龄、职业、所在地等）
- preference: 用户的偏好（喜欢/讨厌的事物、习惯等）
- experience: 用户分享的经历（重要事件、故事等）
- insight: 对用户的洞察（深层想法、感悟等）
- milestone: 重要节点（成就、转折点等）

返回 JSON 格式：
{
  "memories": [
    {
      "type": "类型",
      "content": "记忆内容（简洁准确，30字以内）",
      "importance": 0-1的重要性,
      "emotionalWeight": 0-1的情感权重
    }
  ]
}

只提取新的、重要的信息。如果对话中没有值得记住的信息，返回空数组。
只返回 JSON，不要其他文字。`,
      },
      { role: 'user', content: conversationText },
    ];

    try {
      const response = await this.ai.chat(prompt, { temperature: 0.2, jsonMode: true });
      const parsed = JSON.parse(response.content);
      const newMemories: MemoryEntry[] = [];

      for (const m of parsed.memories || []) {
        // 检查是否已存在相似记忆
        const existing = await this.store.getMemories(userId);
        const isDuplicate = existing.some(e =>
          this.similarity(e.content, m.content) > 0.8
        );

        if (!isDuplicate) {
          const memory = await this.store.addMemory(userId, {
            userId,
            type: m.type,
            content: m.content,
            importance: m.importance || 0.5,
            emotionalWeight: m.emotionalWeight || 0.5,
          });
          newMemories.push(memory);
        }
      }

      return newMemories;
    } catch {
      return [];
    }
  }

  // 生成对话摘要
  async summarizeConversation(userId: string, conversation: Conversation): Promise<string> {
    const messages = conversation.messages;
    if (messages.length < 3) return '';

    const conversationText = messages
      .map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`)
      .join('\n');

    const prompt: ChatMessage[] = [
      {
        role: 'system',
        content: '请用2-3句话概括以下对话的核心内容，包括：讨论了什么话题、用户的情绪状态、关键结论或决定。',
      },
      { role: 'user', content: conversationText },
    ];

    try {
      const response = await this.ai.chat(prompt, { temperature: 0.3, maxTokens: 200 });
      const summary = response.content.trim();
      await this.store.updateConversationSummary(conversation.id, userId, summary);
      return summary;
    } catch {
      return '';
    }
  }

  // 获取与当前对话相关的记忆
  async getRelevantMemories(userId: string, currentMessage: string, limit: number = 5): Promise<MemoryEntry[]> {
    const allMemories = await this.store.getMemories(userId);
    if (allMemories.length === 0) return [];

    // 按重要性和情感权重排序
    const scored = allMemories.map(m => ({
      memory: m,
      score: m.importance * 0.5 + m.emotionalWeight * 0.3 + this.relevanceScore(m.content, currentMessage) * 0.2,
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.memory);
  }

  // 简单的相关性评分
  private relevanceScore(memory: string, message: string): number {
    const memoryWords = new Set(memory.split(''));
    const messageWords = new Set(message.split(''));
    let common = 0;
    for (const char of memoryWords) {
      if (messageWords.has(char)) common++;
    }
    return common / Math.max(memoryWords.size, messageWords.size);
  }

  // 简单的文本相似度
  private similarity(a: string, b: string): number {
    const setA = new Set(a.split(''));
    const setB = new Set(b.split(''));
    let common = 0;
    for (const char of setA) {
      if (setB.has(char)) common++;
    }
    return common / Math.max(setA.size, setB.size);
  }

  // 更新亲密度
  async updateIntimacy(userId: string): Promise<number> {
    const userData = await this.store.getOrCreateUser(userId);
    const totalMessages = userData.conversations.reduce(
      (sum, c) => sum + c.messages.filter(m => m.role === 'user').length, 0
    );
    const totalMemories = userData.memories.length;
    const totalConversations = userData.conversations.length;

    // 亲密度计算公式
    const messageScore = Math.min(30, totalMessages * 0.5);
    const memoryScore = Math.min(25, totalMemories * 2);
    const conversationScore = Math.min(20, totalConversations * 2);
    const diversityScore = Math.min(15, new Set(userData.memories.map(m => m.type)).size * 5);
    const depthScore = Math.min(10, userData.memories.filter(m => m.emotionalWeight > 0.7).length * 2);

    const intimacy = Math.min(100, messageScore + memoryScore + conversationScore + diversityScore + depthScore);
    await this.store.updateProfile(userId, { relationshipLevel: intimacy });
    return intimacy;
  }
}
