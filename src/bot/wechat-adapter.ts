// ============================================
// 微信公众号适配器
// 文档: https://developers.weixin.qq.com/doc/offiaccount/Message_Management/Receiving_standard_messages.html
// ============================================
import * as crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { ConversationEngine } from '../core/engine';

interface WechatConfig {
  appId: string;
  appSecret: string;
  token: string;
  encodingAESKey?: string;
}

export class WechatAdapter {
  private config: WechatConfig;
  private engine: ConversationEngine;
  private accessToken: string = '';
  private tokenExpireAt: number = 0;

  constructor(config: WechatConfig, engine: ConversationEngine) {
    this.config = config;
    this.engine = engine;
  }

  // 创建 Express 路由
  createRouter(): Router {
    const router = Router();

    // GET: 微信服务器验证
    router.get('/wechat', (req, res) => this.handleVerification(req, res));

    // POST: 接收用户消息
    router.post('/wechat', (req, res) => this.handleMessage(req, res));

    return router;
  }

  // 微信服务器验证（signature 校验）
  private handleVerification(req: Request, res: Response): void {
    const { signature, timestamp, nonce, echostr } = req.query;

    if (!signature || !timestamp || !nonce || !echostr) {
      res.status(400).send('缺少验证参数');
      return;
    }

    const token = this.config.token;
    const arr = [token, timestamp as string, nonce as string].sort();
    const sha1 = crypto.createHash('sha1').update(arr.join('')).digest('hex');

    if (sha1 === signature) {
      res.send(echostr);
    } else {
      res.status(403).send('验证失败');
    }
  }

  // 处理用户消息
  private async handleMessage(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body;
      const xml = this.parseXml(body);

      const toUserName = xml.ToUserName;    // 开发者微信号
      const fromUserName = xml.FromUserName; // 用户 OpenID
      const msgType = xml.MsgType;          // 消息类型
      const content = xml.Content || '';     // 消息内容
      const msgId = xml.MsgId;               // 消息 ID（去重用）

      if (!fromUserName) {
        res.send('success');
        return;
      }

      // 只处理文本消息
      if (msgType !== 'text' || !content?.trim()) {
        res.send(this.buildTextReply(fromUserName, toUserName, '目前我只支持文字消息哦，试试发文字给我吧～'));
        return;
      }

      // 使用 OpenID 作为用户 ID
      const userId = `wechat_${fromUserName}`;

      // 调用对话引擎
      const result = await this.engine.chat(userId, content.trim());

      // 微信被动回复（5秒超时限制）
      const replyXml = this.buildTextReply(fromUserName, toUserName, result.reply);
      res.set('Content-Type', 'application/xml');
      res.send(replyXml);

    } catch (error: any) {
      console.error('[微信] 处理消息出错:', error.message);
      // 返回空串，微信不会重试
      res.send('success');
    }
  }

  // 解析 XML 为对象
  private parseXml(xml: string): Record<string, string> {
    const result: Record<string, string> = {};
    // 简单的 XML 解析（微信消息结构简单，不需要完整 XML 解析器）
    const regex = /<(\w+)><!\[CDATA\[(.*?)\]\]><\/\1>|<(\w+)>(.*?)<\/\3>/g;
    let match;
    while ((match = regex.exec(xml)) !== null) {
      const key = match[1] || match[3];
      const value = match[2] || match[4];
      result[key] = value;
    }
    return result;
  }

  // 构建文本回复 XML
  private buildTextReply(toUser: string, fromUser: string, content: string): string {
    const now = Math.floor(Date.now() / 1000);
    // 微信限制回复内容不超过 2048 字节（约 600+ 汉字）
    const truncated = content.length > 600 ? content.slice(0, 597) + '...' : content;
    return `<xml>
  <ToUserName><![CDATA[${toUser}]]></ToUserName>
  <FromUserName><![CDATA[${fromUser}]]></FromUserName>
  <CreateTime>${now}</CreateTime>
  <MsgType><![CDATA[text]]></MsgType>
  <Content><![CDATA[${truncated}]]></Content>
</xml>`;
  }

  // 获取 Access Token（用于客服消息等主动推送接口）
  async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpireAt) {
      return this.accessToken;
    }

    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${this.config.appId}&secret=${this.config.appSecret}`;
    const response = await fetch(url);
    const data: any = await response.json();

    if (data.errcode) {
      throw new Error(`获取微信 Access Token 失败: ${data.errmsg}`);
    }

    this.accessToken = data.access_token;
    // 提前 5 分钟过期
    this.tokenExpireAt = Date.now() + (data.expires_in - 300) * 1000;
    return this.accessToken;
  }
}
