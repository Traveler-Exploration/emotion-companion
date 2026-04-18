// ============================================
// 飞书自建应用适配器
// 文档: https://open.feishu.cn/document/server-docs/im-v1/message/events/receive
// ============================================
import { Router, Request, Response } from 'express';
import { ConversationEngine } from '../core/engine';

interface FeishuConfig {
  appId: string;
  appSecret: string;
  verificationToken: string;
  encryptKey?: string;
}

export class FeishuAdapter {
  private config: FeishuConfig;
  private engine: ConversationEngine;
  private accessToken: string = '';
  private tokenExpireAt: number = 0;

  constructor(config: FeishuConfig, engine: ConversationEngine) {
    this.config = config;
    this.engine = engine;
  }

  // 创建 Express 路由
  createRouter(): Router {
    const router = Router();

    // 飞书事件回调 URL（同时处理验证和事件推送）
    router.post('/feishu', (req, res) => this.handleEvent(req, res));

    return router;
  }

  // 处理飞书事件（验证 + 消息接收）
  private async handleEvent(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body;

      // 1. URL 验证请求（飞书首次配置时发送）
      if (body.type === 'url_verification') {
        res.json({ challenge: body.challenge });
        return;
      }

      // 2. 事件推送处理
      if (body.header?.event_type === 'im.message.receive_v1') {
        // 立即返回 200，避免飞书超时重试
        res.json({ code: 0 });

        // 异步处理消息
        this.processMessage(body).catch(err => {
          console.error('[飞书] 处理消息出错:', err.message);
        });
        return;
      }

      // 其他事件，直接返回成功
      res.json({ code: 0 });

    } catch (error: any) {
      console.error('[飞书] 处理事件出错:', error.message);
      res.status(500).json({ code: -1, msg: error.message });
    }
  }

  // 处理接收到的消息
  private async processMessage(event: any): Promise<void> {
    const sender = event.event?.sender;
    const message = event.event?.message;

    if (!sender || !message) return;

    // 只处理文本消息
    if (message.message_type !== 'text') {
      await this.replyMessage(message.message_id, '目前我只支持文字消息哦，试试发文字给我吧～');
      return;
    }

    // 解析消息内容（飞书的 content 是 JSON 字符串）
    let textContent = '';
    try {
      const parsed = JSON.parse(message.content);
      textContent = parsed.text || '';
    } catch {
      textContent = message.content || '';
    }

    if (!textContent.trim()) return;

    // 使用 open_id 作为用户 ID
    const userId = `feishu_${sender.sender_id?.open_id || sender.sender_id?.user_id || 'unknown'}`;

    // 调用对话引擎
    const result = await this.engine.chat(userId, textContent.trim());

    // 回复消息
    await this.replyMessage(message.message_id, result.reply);
  }

  // 回复消息（调用飞书 API）
  private async replyMessage(messageId: string, text: string): Promise<void> {
    const token = await this.getAccessToken();

    // 飞书消息内容限制
    const truncated = text.length > 1000 ? text.slice(0, 997) + '...' : text;

    const url = `https://open.feishu.cn/open-apis/im/v1/messages/${messageId}/reply`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        content: JSON.stringify({ text: truncated }),
        msg_type: 'text',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[飞书] 回复消息失败 (${response.status}):`, errorText);
    }
  }

  // 获取 tenant_access_token
  async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpireAt) {
      return this.accessToken;
    }

    const url = 'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal';
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        app_id: this.config.appId,
        app_secret: this.config.appSecret,
      }),
    });

    const data: any = await response.json();

    if (data.code !== 0) {
      throw new Error(`获取飞书 Access Token 失败: ${data.msg}`);
    }

    this.accessToken = data.tenant_access_token;
    // 提前 5 分钟过期
    this.tokenExpireAt = Date.now() + (data.expire - 300) * 1000;
    return this.accessToken;
  }
}
