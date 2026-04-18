// ============================================
// 上下文构建器
// ============================================
import { ChatMessage } from '../ai/provider';
import { UserProfile, MemoryEntry, Message, EmotionRecord } from '../storage/models';
import { buildSystemPrompt } from './prompts';

export class ContextBuilder {
  // 构建完整的对话上下文
  buildContext(
    profile: UserProfile,
    memories: MemoryEntry[],
    recentMessages: Message[],
    emotionContext: EmotionRecord[],
    maxHistoryLength: number = 20,
  ): ChatMessage[] {
    const messages: ChatMessage[] = [];

    // 1. 系统提示词
    messages.push({
      role: 'system',
      content: buildSystemPrompt(profile, memories, emotionContext, profile.relationshipLevel),
    });

    // 2. 最近的对话历史
    const historyMessages = recentMessages.slice(-maxHistoryLength);
    for (const msg of historyMessages) {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    }

    return messages;
  }

  // 构建精简版上下文（用于快速回复）
  buildLiteContext(
    profile: UserProfile,
    lastUserMessage: string,
    emotionContext: EmotionRecord[],
  ): ChatMessage[] {
    return [
      {
        role: 'system',
        content: `你是"知心"，一个温暖的情绪伙伴。用户当前情绪：${emotionContext.slice(-1).map(e => e.type).join(', ') || '平静'}。亲密度：${profile.relationshipLevel}/100。请简短回复。`,
      },
      { role: 'user', content: lastUserMessage },
    ];
  }
}
