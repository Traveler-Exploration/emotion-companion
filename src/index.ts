// ============================================
// Express 服务器入口
// ============================================
import express from 'express';
import cors from 'cors';
import path from 'path';
import { JsonStore } from './storage/json-store';
import { ConversationEngine } from './core/engine';
import { aiRegistry } from './ai/registry';
import { WechatAdapter } from './bot/wechat-adapter';
import { FeishuAdapter } from './bot/feishu-adapter';
import config from './config';

const app = express();
const store = new JsonStore(config.storage.path);
const engine = new ConversationEngine(store);

// 中间件
app.use(cors());
app.use(express.json());
// 微信消息是 XML 格式，需要 text 解析
app.use(express.text({ type: ['text/xml', 'application/xml'] }));

// 静态文件（前端）
app.use(express.static(path.join(__dirname, 'web')));

// ===== Bot 适配器路由 =====

// 微信公众号
if (config.bot.wechat.enabled) {
  if (!config.bot.wechat.token) {
    console.warn('⚠️  微信公众号已启用但未配置 WECHAT_TOKEN');
  } else {
    const wechatAdapter = new WechatAdapter(config.bot.wechat, engine);
    app.use(wechatAdapter.createRouter());
    console.log('✅ 微信公众号适配器已加载 (/wechat)');
  }
} else {
  // 未启用时返回提示，避免微信/飞书验证请求落到 SPA fallback
  app.all('/wechat', (req, res) => {
    res.status(503).json({ error: '微信公众号未启用，请在 .env 中设置 WECHAT_ENABLED=true' });
  });
}

// 飞书自建应用
if (config.bot.feishu.enabled) {
  if (!config.bot.feishu.appId || !config.bot.feishu.appSecret) {
    console.warn('⚠️  飞书应用已启用但未配置 FEISHU_APP_ID / FEISHU_APP_SECRET');
  } else {
    const feishuAdapter = new FeishuAdapter(config.bot.feishu, engine);
    app.use(feishuAdapter.createRouter());
    console.log('✅ 飞书自建应用适配器已加载 (/feishu)');
  }
} else {
  app.all('/feishu', (req, res) => {
    res.status(503).json({ error: '飞书应用未启用，请在 .env 中设置 FEISHU_ENABLED=true' });
  });
}

// ===== Web API 路由 =====

// 聊天接口
app.post('/api/chat', async (req, res) => {
  try {
    const { userId, message } = req.body;
    if (!userId || !message) {
      return res.status(400).json({ error: '缺少 userId 或 message' });
    }

    const result = await engine.chat(userId, message);
    res.json(result);
  } catch (error: any) {
    console.error('Chat error:', error);
    res.status(500).json({ error: '处理消息时出错' });
  }
});

// 获取用户画像
app.get('/api/profile/:userId', async (req, res) => {
  try {
    const profile = await engine.getProfile(req.params.userId);
    res.json(profile);
  } catch (error: any) {
    res.status(500).json({ error: '获取画像失败' });
  }
});

// 获取用户记忆
app.get('/api/memories/:userId', async (req, res) => {
  try {
    const memories = await engine.getMemories(req.params.userId);
    res.json(memories);
  } catch (error: any) {
    res.status(500).json({ error: '获取记忆失败' });
  }
});

// 获取对话历史
app.get('/api/history/:userId', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const history = await engine.getHistory(req.params.userId, limit);
    res.json(history);
  } catch (error: any) {
    res.status(500).json({ error: '获取历史失败' });
  }
});

// 删除用户数据
app.delete('/api/user/:userId', async (req, res) => {
  try {
    const filePath = path.join(config.storage.path, `user_${req.params.userId}.json`);
    const fs = await import('fs');
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: '删除失败' });
  }
});

// 健康检查
app.get('/api/health', (req, res) => {
  const bots: string[] = [];
  if (config.bot.wechat.enabled) bots.push('wechat');
  if (config.bot.feishu.enabled) bots.push('feishu');

  res.json({
    status: 'ok',
    aiProviders: aiRegistry.listProviders(),
    bots,
    version: '1.0.0',
  });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'web', 'index.html'));
});

// 启动服务器
app.listen(config.port, () => {
  const botList: string[] = [];
  if (config.bot.wechat.enabled) botList.push('微信公众号');
  if (config.bot.feishu.enabled) botList.push('飞书');

  console.log(`
  ╔════════════════════════════════════════════╗
  ║   💫 知心 - 赛博知心朋友 已启动            ║
  ║   http://localhost:${String(config.port).padEnd(24)}║
  ║   AI: ${config.ai.defaultProvider.padEnd(37)}║
  ║   Bot: ${(botList.length > 0 ? botList.join(', ') : '仅 Web').padEnd(37)}║
  ╚════════════════════════════════════════════╝
  `);
});

export { app, engine, store };
