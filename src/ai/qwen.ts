// ============================================
// 通义千问（阿里云）适配器
// 阿里云百炼平台 - OpenAI 兼容格式
// 文档: https://help.aliyun.com/zh/model-studio/developer-reference/use-qwen-by-calling-api
// ============================================
import { AIProvider, ChatMessage, AIResponse, AIOptions } from './provider';

const QWEN_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';

export class QwenProvider implements AIProvider {
  name = 'qwen';
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string = 'qwen-plus') {
    this.apiKey = apiKey;
    this.model = model;
  }

  private buildUrl(): string {
    return `${QWEN_BASE_URL}/chat/completions`;
  }

  async chat(messages: ChatMessage[], options?: AIOptions): Promise<AIResponse> {
    const body: any = {
      model: this.model,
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
      throw new Error(`千问 API 错误 (${response.status}): ${errorText}`);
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
      model: this.model,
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
      throw new Error(`千问 API 错误 (${response.status}): ${errorText}`);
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
