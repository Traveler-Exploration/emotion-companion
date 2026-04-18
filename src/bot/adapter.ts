// ============================================
// Bot 适配器抽象接口
// ============================================
import { Message } from '../storage/models';

export interface BotAdapter {
  name: string;
  sendMessage(userId: string, message: string, metadata?: Record<string, any>): Promise<void>;
  onMessage(handler: (userId: string, message: string) => Promise<string>): void;
}

// Bot 事件
export interface BotEvent {
  type: 'message' | 'typing' | 'online' | 'offline';
  userId: string;
  data?: any;
  timestamp: number;
}
