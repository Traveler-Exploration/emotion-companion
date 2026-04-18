// ============================================
// 人格特质提取模块
// ============================================
import { AIProvider, ChatMessage } from '../ai/provider';
import { PersonalityTrait, Message } from '../storage/models';

export class PersonalityAnalyzer {
  private ai: AIProvider;

  constructor(ai: AIProvider) {
    this.ai = ai;
  }

  // 从对话中提取人格特质
  async extractTraits(messages: Message[], existingTraits: PersonalityTrait[]): Promise<PersonalityTrait[]> {
    const conversationText = messages
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n---\n');

    const existingTraitsText = existingTraits.length > 0
      ? existingTraits.map(t => `${t.name}: ${t.value} (置信度: ${t.confidence})`).join('\n')
      : '暂无已知特质';

    const prompt: ChatMessage[] = [
      {
        role: 'system',
        content: `你是一位专业的心理学人格分析师。根据用户的对话内容，分析其人格特质。

请从以下维度进行分析（每个维度值为 -1 到 1 的光谱）：
- 内向/外向 (introversion_extroversion): -1=极度内向, 1=极度外向
- 感性/理性 (emotional_rational): -1=极度感性, 1=极度理性
- 开放/保守 (openness_conservatism): -1=极度保守, 1=极度开放
- 独立/依赖 (independence_dependence): -1=极度依赖, 1=极度独立
- 乐观/悲观 (optimism_pessimism): -1=极度悲观, 1=极度乐观
- 自信/谦逊 (confidence_humility): -1=极度谦逊, 1=极度自信
- 冒险/稳重 (adventure_stability): -1=极度稳重, 1=极度冒险
- 同理心 (empathy): 0-1, 同理心水平
- 自我意识 (self_awareness): 0-1, 自我觉察能力
- 幽默感 (humor): 0-1, 幽默程度

已知特质：
${existingTraitsText}

请结合已有特质和新对话内容，更新分析结果。返回 JSON 格式：
{
  "traits": [
    {
      "name": "维度英文名",
      "value": -1到1的数值,
      "confidence": 0到1的置信度,
      "evidence": ["支持该判断的具体对话证据1", "证据2"]
    }
  ],
  "communicationStyle": "该用户的沟通风格描述",
  "interests": ["兴趣1", "兴趣2"],
  "values": ["价值观1", "价值观2"],
  "boundaries": ["用户可能敏感的话题1"]
}

只返回 JSON，不要其他文字。`,
      },
      { role: 'user', content: `以下是用户的近期对话：\n\n${conversationText}` },
    ];

    try {
      const response = await this.ai.chat(prompt, { temperature: 0.3, jsonMode: true, maxTokens: 2000 });
      const parsed = JSON.parse(response.content);
      const now = Date.now();

      return (parsed.traits || []).map((t: any) => ({
        name: t.name,
        value: Math.max(-1, Math.min(1, t.value || 0)),
        confidence: Math.max(0, Math.min(1, t.confidence || 0.5)),
        evidence: t.evidence || [],
        lastUpdated: now,
      }));
    } catch {
      // 分析失败时返回现有特质
      return existingTraits;
    }
  }

  // 提取沟通风格
  async extractCommunicationStyle(messages: Message[]): Promise<string> {
    const conversationText = messages
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n---\n');

    const prompt: ChatMessage[] = [
      {
        role: 'system',
        content: '分析以下用户的沟通风格，用一段话（50字以内）概括。包括：语言习惯、表达方式、情感表达程度。',
      },
      { role: 'user', content: conversationText },
    ];

    try {
      const response = await this.ai.chat(prompt, { temperature: 0.3, maxTokens: 200 });
      return response.content.trim();
    } catch {
      return '';
    }
  }
}
