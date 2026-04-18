// ============================================
// 精神需求分析模块
// ============================================
import { AIProvider, ChatMessage } from '../ai/provider';
import { SpiritualNeed, Message, EmotionRecord } from '../storage/models';

export class NeedsAnalyzer {
  private ai: AIProvider;

  constructor(ai: AIProvider) {
    this.ai = ai;
  }

  // 从对话和情绪中分析精神需求
  async analyzeNeeds(
    messages: Message[],
    emotions: EmotionRecord[],
    existingNeeds: SpiritualNeed[],
  ): Promise<SpiritualNeed[]> {
    const conversationText = messages
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n---\n');

    const emotionSummary = this.summarizeEmotions(emotions);

    const existingNeedsText = existingNeeds.length > 0
      ? existingNeeds.map(n => `${n.category}: ${n.description} (优先级:${n.priority}, 满足度:${n.satisfaction})`).join('\n')
      : '暂无已知需求';

    const prompt: ChatMessage[] = [
      {
        role: 'system',
        content: `你是一位深谙人性和心理需求的分析师。根据用户的对话和情绪数据，分析其深层精神需求。

精神需求类别参考（但不限于）：
- 情感连接 (emotional_connection): 被理解、被接纳、被爱
- 自我实现 (self_actualization): 成长、成就、意义感
- 安全感 (security): 稳定、可控、被保护
- 自由自主 (autonomy): 独立、选择权、自我决定
- 认可尊重 (recognition): 被看见、被重视、被尊重
- 归属感 (belonging): 融入群体、被接纳
- 好奇探索 (exploration): 学习、发现、新奇
- 内心平静 (inner_peace): 宁静、释然、放下
- 自我表达 (self_expression): 表达自我、被倾听
- 人生意义 (meaning): 目标、使命、存在价值

已知需求：
${existingNeedsText}

近期情绪概览：
${emotionSummary}

请结合已有需求和新数据，更新分析。返回 JSON 格式：
{
  "needs": [
    {
      "category": "需求类别英文名",
      "description": "具体需求描述（中文，20字以内）",
      "priority": 1-10的优先级,
      "satisfaction": 0-1的当前满足度,
      "evidence": ["支持该判断的证据1", "证据2"]
    }
  ]
}

只返回 JSON，不要其他文字。`,
      },
      { role: 'user', content: `用户近期对话：\n\n${conversationText}` },
    ];

    try {
      const response = await this.ai.chat(prompt, { temperature: 0.3, jsonMode: true, maxTokens: 2000 });
      const parsed = JSON.parse(response.content);
      const now = Date.now();

      return (parsed.needs || []).map((n: any) => ({
        category: n.category,
        description: n.description,
        priority: Math.max(1, Math.min(10, n.priority || 5)),
        satisfaction: Math.max(0, Math.min(1, n.satisfaction || 0.5)),
        evidence: n.evidence || [],
        lastUpdated: now,
      }));
    } catch {
      return existingNeeds;
    }
  }

  // 情绪汇总
  private summarizeEmotions(emotions: EmotionRecord[]): string {
    if (emotions.length === 0) return '暂无情绪数据';

    const freq: Record<string, { count: number; totalIntensity: number }> = {};
    for (const e of emotions) {
      if (!freq[e.type]) freq[e.type] = { count: 0, totalIntensity: 0 };
      freq[e.type].count++;
      freq[e.type].totalIntensity += e.intensity;
    }

    return Object.entries(freq)
      .map(([type, data]) => `${type}: 出现${data.count}次, 平均强度${(data.totalIntensity / data.count).toFixed(2)}`)
      .join('\n');
  }
}
