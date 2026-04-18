// 应用配置
export interface AppConfig {
  port: number;
  ai: {
    defaultProvider: 'doubao' | 'qwen' | 'deepseek';
    doubao: {
      apiKey: string;
      endpointId: string;
      model: string;
    };
    qwen: {
      apiKey: string;
      model: string;
    };
    deepseek: {
      apiKey: string;
      model: string;
      baseUrl?: string;
    };
  };
  bot: {
    wechat: {
      enabled: boolean;
      appId: string;
      appSecret: string;
      token: string;         // 服务器配置的 Token
      encodingAESKey?: string; // 消息加解密密钥（可选）
    };
    feishu: {
      enabled: boolean;
      appId: string;
      appSecret: string;
      verificationToken: string; // 事件订阅验证 Token
      encryptKey?: string;       // 事件加密密钥（可选）
    };
  };
  storage: {
    type: 'json';
    path: string;
  };
  analysis: {
    profileUpdateInterval: number;
    emotionWindow: number;
    summaryThreshold: number;
  };
}

const config: AppConfig = {
  port: parseInt(process.env.PORT || '3000'),
  ai: {
    defaultProvider: (process.env.AI_PROVIDER as any) || 'deepseek',
    doubao: {
      apiKey: process.env.DOUBAO_API_KEY || '',
      endpointId: process.env.DOUBAO_ENDPOINT_ID || '',
      model: process.env.DOUBAO_MODEL || 'doubao-1-5-pro-32k',
    },
    qwen: {
      apiKey: process.env.QWEN_API_KEY || '',
      model: process.env.QWEN_MODEL || 'qwen-plus',
    },
    deepseek: {
      apiKey: process.env.DEEPSEEK_API_KEY || '',
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      baseUrl: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    },
  },
  bot: {
    wechat: {
      enabled: process.env.WECHAT_ENABLED === 'true',
      appId: process.env.WECHAT_APP_ID || '',
      appSecret: process.env.WECHAT_APP_SECRET || '',
      token: process.env.WECHAT_TOKEN || '',
      encodingAESKey: process.env.WECHAT_ENCODING_AES_KEY || undefined,
    },
    feishu: {
      enabled: process.env.FEISHU_ENABLED === 'true',
      appId: process.env.FEISHU_APP_ID || '',
      appSecret: process.env.FEISHU_APP_SECRET || '',
      verificationToken: process.env.FEISHU_VERIFICATION_TOKEN || '',
      encryptKey: process.env.FEISHU_ENCRYPT_KEY || undefined,
    },
  },
  storage: {
    type: 'json',
    path: process.env.STORAGE_PATH || './data',
  },
  analysis: {
    profileUpdateInterval: 5,
    emotionWindow: 10,
    summaryThreshold: 20,
  },
};

export default config;
