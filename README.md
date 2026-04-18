# 知心 - 赛博知心朋友 💫

一个智能情绪助手，通过对话自动理解用户的人格特质与精神需求，随着对话次数的增加，成为用户的赛博知心朋友。

## ✨ 核心特性

- **情绪感知**：实时分析用户消息中的情绪状态（16种情绪类型）
- **人格画像**：自动提取10+维度的人格特质（内向/外向、感性/理性等）
- **需求洞察**：识别用户的深层精神需求（情感连接、自我实现、安全感等）
- **长期记忆**：记住用户分享的重要信息，越聊越懂你
- **渐进亲密**：亲密度系统，对话越多，理解越深，语气越亲密
- **多模型支持**：支持 OpenAI / Mock 模式，可灵活切换

## 🚀 快速开始

```bash
# 安装依赖
npm install

# 使用 Mock 模式启动（无需 API Key）
npm run dev

# 使用 OpenAI 模式启动
AI_PROVIDER=openai OPENAI_API_KEY=your-key npm run dev
```

打开浏览器访问 http://localhost:3000

## 🏗️ 项目结构

```
src/
├── core/           # 对话引擎（上下文构建、提示词、回复生成）
├── ai/             # AI 模型层（OpenAI + Mock + 注册中心）
├── analysis/       # 分析模块（情绪、人格、需求）
├── memory/         # 记忆系统（提取、摘要、亲密度）
├── storage/        # 持久化层（JSON 文件存储）
├── bot/            # Bot 适配器抽象层
├── web/            # 前端界面（HTML + CSS + JS）
└── index.ts        # Express 服务器入口
```

## 🔌 接入真实 AI 模型

复制 `.env.example` 为 `.env`，填入你的 OpenAI API Key：

```env
AI_PROVIDER=openai
OPENAI_API_KEY=sk-your-key
OPENAI_MODEL=gpt-4o-mini
```

> 接入真实 AI 后，画像分析、情绪理解、记忆提取等功能将完全激活。

## 📡 API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/chat | 发送消息并获取回复 |
| GET | /api/profile/:userId | 获取用户画像 |
| GET | /api/memories/:userId | 获取用户记忆 |
| GET | /api/history/:userId | 获取对话历史 |
| DELETE | /api/user/:userId | 清除用户数据 |

## 🎯 工作原理

1. 用户发送消息 → 情绪分析器实时识别情绪
2. 每3轮对话 → 记忆提取器保存重要信息
3. 每5轮对话 → 画像分析器更新人格特质和精神需求
4. 每20条消息 → 自动生成对话摘要
5. 每次对话 → 亲密度更新，系统提示词动态调整
