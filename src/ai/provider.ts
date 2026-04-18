// ============================================
// AI 提供商抽象接口
// ============================================

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model?: string;
}

export interface AIProvider {
  name: string;
  chat(messages: ChatMessage[], options?: AIOptions): Promise<AIResponse>;
  chatStream?(messages: ChatMessage[], options?: AIOptions): AsyncIterable<string>;
}

export interface AIOptions {
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}
