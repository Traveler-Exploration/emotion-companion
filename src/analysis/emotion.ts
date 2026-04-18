// ============================================
// 情绪分析模块
// ============================================
import { AIProvider, ChatMessage } from '../ai/provider';
import { EmotionRecord, EmotionType, Message } from '../storage/models';

// 情绪关键词映射（用于 Mock 模式和辅助分析）
const emotionKeywords: Record<EmotionType, string[]> = {
  joy: ['开心', '高兴', '快乐', '幸福', '棒', '太好了', '哈哈', '嘻嘻', '兴奋', '愉快', '满足', '美好', '喜欢', '爱', '感恩'],
  sadness: ['难过', '伤心', '哭', '不开心', '低落', '沮丧', '失望', '心碎', '痛苦', '悲伤', '忧郁', '孤独', '寂寞'],
  anger: ['生气', '愤怒', '恼火', '烦', '讨厌', '恨', '气死', '受不了', '火大', '暴怒'],
  fear: ['害怕', '恐惧', '担心', '恐慌', '焦虑', '不安', '紧张', '可怕', '吓人'],
  surprise: ['惊讶', '没想到', '意外', '震惊', '天哪', '不会吧', '居然', '竟然'],
  disgust: ['恶心', '反感', '厌恶', '受不了', '吐', '脏', '差劲'],
  trust: ['信任', '相信', '可靠', '依赖', '安全', '安心', '放心'],
  anticipation: ['期待', '盼望', '希望', '等着', '即将', '马上', '快了'],
  calm: ['平静', '安宁', '放松', '舒适', '淡然', '从容', '还好', '一般'],
  anxiety: ['焦虑', '焦虑', '烦躁', '坐立不安', '失眠', '压力', '喘不过气', '崩溃'],
  loneliness: ['孤独', '寂寞', '一个人', '没人理解', '被孤立', '空虚', '无聊'],
  gratitude: ['感谢', '谢谢', '感恩', '感激', '庆幸', '珍惜'],
  confusion: ['困惑', '迷茫', '不理解', '搞不懂', '纠结', '矛盾', '犹豫'],
  frustration: ['挫败', '无奈', '无力', '放弃', '算了', '做不到', '没意义'],
  hope: ['希望', '期待', '相信会好', '坚持', '加油', '努力', '未来'],
  love: ['爱', '喜欢', '心动', '甜蜜', '温暖', '在乎', '想念', '思念'],
};

export class EmotionAnalyzer {
  private ai: AIProvider | null;

  constructor(ai: AIProvider | null) {
    this.ai = ai;
  }

  // 分析单条消息的情绪
  async analyzeMessage(message: string): Promise<EmotionRecord[]> {
    // 无 AI 时直接使用关键词分析
    if (!this.ai) {
      return this.keywordAnalyze(message);
    }

    const prompt: ChatMessage[] = [
      {
        role: 'system',
        content: `你是一个情绪分析专家。分析以下文本中的情绪，返回 JSON 格式：
{
  "emotions": [
    {"type": "情绪类型(joy/sadness/anger/fear/surprise/calm/anxiety/loneliness/gratitude/confusion/frustration/hope/love)", "intensity": 0.0-1.0, "trigger": "触发原因简述"}
  ]
}
只返回 JSON，不要其他文字。如果没有明显情绪，返回空数组。最多识别3个情绪。`,
      },
      { role: 'user', content: message },
    ];

    try {
      const response = await this.ai.chat(prompt, { temperature: 0.3, jsonMode: true });
      const parsed = JSON.parse(response.content);
      return (parsed.emotions || []).map((e: any) => ({
        type: e.type as EmotionType,
        intensity: Math.min(1, Math.max(0, e.intensity || 0.5)),
        trigger: e.trigger || '',
        timestamp: Date.now(),
      }));
    } catch {
      // AI 分析失败时使用关键词匹配作为后备
      return this.keywordAnalyze(message);
    }
  }

  // 基于关键词的情绪分析（后备方案）
  keywordAnalyze(text: string): EmotionRecord[] {
    const emotions: EmotionRecord[] = [];
    for (const [type, keywords] of Object.entries(emotionKeywords)) {
      const matched = keywords.filter(kw => text.includes(kw));
      if (matched.length > 0) {
        emotions.push({
          type: type as EmotionType,
          intensity: Math.min(1, 0.3 + matched.length * 0.15),
          trigger: matched[0],
          timestamp: Date.now(),
        });
      }
    }
    // 按强度排序，取前3个
    return emotions.sort((a, b) => b.intensity - a.intensity).slice(0, 3);
  }

  // 分析情绪趋势
  analyzeTrend(emotions: EmotionRecord[]): {
    dominant: EmotionType | null;
    trend: 'improving' | 'declining' | 'stable';
    volatility: number;
  } {
    if (emotions.length < 2) {
      return {
        dominant: emotions[0]?.type || null,
        trend: 'stable',
        volatility: 0,
      };
    }

    // 计算主导情绪
    const freq: Record<string, number> = {};
    let totalIntensity = 0;
    for (const e of emotions) {
      freq[e.type] = (freq[e.type] || 0) + e.intensity;
      totalIntensity += e.intensity;
    }
    const dominant = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] as EmotionType || null;

    // 计算趋势（比较前半段和后半段的平均强度）
    const mid = Math.floor(emotions.length / 2);
    const firstHalf = emotions.slice(0, mid).reduce((s, e) => s + e.intensity, 0) / (mid || 1);
    const secondHalf = emotions.slice(mid).reduce((s, e) => s + e.intensity, 0) / (emotions.length - mid || 1);
    const diff = secondHalf - firstHalf;
    const trend = diff > 0.1 ? 'improving' : diff < -0.1 ? 'declining' : 'stable';

    // 计算波动性
    const avg = totalIntensity / emotions.length;
    const variance = emotions.reduce((s, e) => s + Math.pow(e.intensity - avg, 2), 0) / emotions.length;
    const volatility = Math.sqrt(variance);

    return { dominant, trend, volatility };
  }

  // 为消息添加情绪标签
  async enrichMessage(message: Message): Promise<Message> {
    const emotions = await this.analyzeMessage(message.content);
    return { ...message, emotions };
  }
}
