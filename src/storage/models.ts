// ============================================
// 数据模型定义
// ============================================

// 情绪类型
export type EmotionType =
  | 'joy' | 'sadness' | 'anger' | 'fear'
  | 'surprise' | 'disgust' | 'trust' | 'anticipation'
  | 'calm' | 'anxiety' | 'loneliness' | 'gratitude'
  | 'confusion' | 'frustration' | 'hope' | 'love';

// 情绪记录
export interface EmotionRecord {
  type: EmotionType;
  intensity: number; // 0-1
  timestamp: number;
  trigger?: string; // 触发原因
}

// 人格特质
export interface PersonalityTrait {
  name: string;           // 特质名称，如 "内向/外向"
  value: number;          // -1 到 1 的光谱值
  confidence: number;     // 0-1 置信度
  evidence: string[];     // 支持该判断的证据
  lastUpdated: number;
}

// 精神需求
export interface SpiritualNeed {
  category: string;       // 需求类别
  description: string;    // 需求描述
  priority: number;       // 优先级 1-10
  satisfaction: number;   // 满足度 0-1
  evidence: string[];     // 证据
  lastUpdated: number;
}

// 用户画像
export interface UserProfile {
  userId: string;
  traits: PersonalityTrait[];
  needs: SpiritualNeed[];
  communicationStyle: string;    // 沟通风格描述
  emotionalPatterns: string[];   // 情绪模式
  interests: string[];           // 兴趣爱好
  values: string[];              // 价值观
  boundaries: string[];          // 边界/禁忌话题
  relationshipLevel: number;     // 亲密度 0-100
  lastUpdated: number;
  createdAt: number;
}

// 对话消息
export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  emotions?: EmotionRecord[];    // 该消息中的情绪
  metadata?: Record<string, any>;
}

// 对话会话
export interface Conversation {
  id: string;
  userId: string;
  messages: Message[];
  summary?: string;              // 对话摘要
  createdAt: number;
  updatedAt: number;
}

// 记忆条目
export interface MemoryEntry {
  id: string;
  userId: string;
  type: 'fact' | 'preference' | 'experience' | 'insight' | 'milestone';
  content: string;
  importance: number;            // 重要性 0-1
  emotionalWeight: number;       // 情感权重 0-1
  createdAt: number;
  lastRecalled: number;
  recallCount: number;
}

// 用户完整数据
export interface UserData {
  userId: string;
  profile: UserProfile;
  conversations: Conversation[];
  memories: MemoryEntry[];
  createdAt: number;
  updatedAt: number;
}
