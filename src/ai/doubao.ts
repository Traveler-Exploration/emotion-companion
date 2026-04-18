// ============================================
// 豆包（火山引擎）适配器
// 火山引擎方舟平台 - OpenAI 兼容格式
// 文档: https://www.volcengine.com/docs/82379/1298454
// ============================================
import { AIProvider, ChatMessage, AIResponse, AIOptions } from './provider';

const DOUBAO_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';

export class DoubaoProvider implements AIProvider {
  name = 'doubao';
  private apiKey: string;
  private endpointId: string;
  private model: string;

  constructor(apiKey: string, endpointId: string, model: string = 'doubao-1-5-pro-32k') {
    this.apiKey = apiKey;
    this.endpointId = endpointId;
    this.model = model;
  }

  private buildUrl(): string {
    // 火山引擎使用 endpointId 作为模型标识
    return `${DOUBAO_BASE_URL}/chat/completions`;
  }

  async chat(messages: ChatMessage[], options?: AIOptions): Promise<AIResponse> {
    const body: any = {
      model: this.endpointId, // 火山引擎用 endpointId 作为 model 参数
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 2000,
    };

    if (options?.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    const response = await fetch(this.buildUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`豆包 API 错误 (${response.status}): ${errorText}`);
    }

    const data: any = await response.json();
    const choice = data.choices?.[0];

    return {
      content: choice?.message?.content || '',
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens || 0,
        completionTokens: data.usage.completion_tokens || 0,
        totalTokens: data.usage.total_tokens || 0,
      } : undefined,
      model: data.model || this.model,
    };
  }

  async *chatStream(messages: ChatMessage[], options?: AIOptions): AsyncIterable<string> {
    const body: any = {
      model: this.endpointId,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 2000,
      stream: true,
    };

    const response = await fetch(this.buildUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`豆包 API 错误 (${response.status}): ${errorText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('无法获取响应流');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') return;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) yield content;
        } catch {
          // 跳过解析失败的行
        }
      }
    }
  }
}
