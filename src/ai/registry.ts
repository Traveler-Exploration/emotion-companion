// ============================================
// AI 模型注册中心（国产模型）
// ============================================
import { AIProvider } from './provider';
import { DoubaoProvider } from './doubao';
import { QwenProvider } from './qwen';
import { DeepSeekProvider } from './deepseek';
import config from '../config';

class AIRegistry {
  private providers: Map<string, AIProvider> = new Map();

  constructor() {
    // 注册豆包（火山引擎）
    if (config.ai.doubao.apiKey && config.ai.doubao.endpointId) {
      this.register(new DoubaoProvider(
        config.ai.doubao.apiKey,
        config.ai.doubao.endpointId,
        config.ai.doubao.model,
      ));
    }

    // 注册通义千问（阿里云百炼）
    if (config.ai.qwen.apiKey) {
      this.register(new QwenProvider(
        config.ai.qwen.apiKey,
        config.ai.qwen.model,
      ));
    }

    // 注册 DeepSeek
    if (config.ai.deepseek.apiKey) {
      this.register(new DeepSeekProvider(
        config.ai.deepseek.apiKey,
        config.ai.deepseek.model,
        config.ai.deepseek.baseUrl,
      ));
    }
  }

  register(provider: AIProvider): void {
    this.providers.set(provider.name, provider);
  }

  get(name?: string): AIProvider {
    const providerName = name || config.ai.defaultProvider;
    const provider = this.providers.get(providerName);
    if (!provider) {
      const available = [...this.providers.keys()].join(', ') || '无（请检查 API Key 配置）';
      throw new Error(
        `AI 提供商 "${providerName}" 未找到或未配置。可用: ${available}\n` +
        `请在 .env 文件中配置对应模型的 API Key。`,
      );
    }
    return provider;
  }

  listProviders(): string[] {
    return [...this.providers.keys()];
  }
}

export const aiRegistry = new AIRegistry();
