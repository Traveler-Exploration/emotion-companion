// ============================================
// JSON 文件存储实现
// ============================================
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { UserData, UserProfile, Conversation, Message, MemoryEntry } from './models';

export class JsonStore {
  private dataPath: string;

  constructor(dataPath: string) {
    this.dataPath = dataPath;
    // 确保数据目录存在
    if (!fs.existsSync(dataPath)) {
      fs.mkdirSync(dataPath, { recursive: true });
    }
  }

  // 获取用户数据文件路径
  private getUserFilePath(userId: string): string {
    return path.join(this.dataPath, `user_${userId}.json`);
  }

  // 读取用户数据
  async getUser(userId: string): Promise<UserData | null> {
    const filePath = this.getUserFilePath(userId);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  }

  // 创建新用户
  async createUser(userId?: string): Promise<UserData> {
    const id = userId || uuidv4();
    const now = Date.now();
    const userData: UserData = {
      userId: id,
      profile: {
        userId: id,
        traits: [],
        needs: [],
        communicationStyle: '',
        emotionalPatterns: [],
        interests: [],
        values: [],
        boundaries: [],
        relationshipLevel: 0,
        lastUpdated: now,
        createdAt: now,
      },
      conversations: [],
      memories: [],
      createdAt: now,
      updatedAt: now,
    };
    await this.saveUser(userData);
    return userData;
  }

  // 保存用户数据
  async saveUser(data: UserData): Promise<void> {
    data.updatedAt = Date.now();
    const filePath = this.getUserFilePath(data.userId);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  // 获取或创建用户
  async getOrCreateUser(userId: string): Promise<UserData> {
    let user = await this.getUser(userId);
    if (!user) {
      user = await this.createUser(userId);
    }
    return user;
  }

  // 添加消息到当前对话
  async addMessage(userId: string, message: Message): Promise<Conversation> {
    const userData = await this.getOrCreateUser(userId);
    let currentConv = userData.conversations[userData.conversations.length - 1];

    // 如果没有对话或最后对话超过1小时，创建新对话
    const oneHourAgo = Date.now() - 3600000;
    if (!currentConv || currentConv.updatedAt < oneHourAgo) {
      currentConv = {
        id: uuidv4(),
        userId,
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      userData.conversations.push(currentConv);
    }

    currentConv.messages.push(message);
    currentConv.updatedAt = Date.now();
    await this.saveUser(userData);
    return currentConv;
  }

  // 更新用户画像
  async updateProfile(userId: string, profile: Partial<UserProfile>): Promise<UserProfile> {
    const userData = await this.getOrCreateUser(userId);
    userData.profile = { ...userData.profile, ...profile, lastUpdated: Date.now() };
    await this.saveUser(userData);
    return userData.profile;
  }

  // 获取用户画像
  async getProfile(userId: string): Promise<UserProfile> {
    const userData = await this.getOrCreateUser(userId);
    return userData.profile;
  }

  // 添加记忆
  async addMemory(userId: string, memory: Omit<MemoryEntry, 'id' | 'createdAt' | 'lastRecalled' | 'recallCount'>): Promise<MemoryEntry> {
    const userData = await this.getOrCreateUser(userId);
    const entry: MemoryEntry = {
      ...memory,
      id: uuidv4(),
      createdAt: Date.now(),
      lastRecalled: Date.now(),
      recallCount: 0,
    };
    userData.memories.push(entry);
    await this.saveUser(userData);
    return entry;
  }

  // 获取用户所有记忆
  async getMemories(userId: string): Promise<MemoryEntry[]> {
    const userData = await this.getOrCreateUser(userId);
    return userData.memories;
  }

  // 获取最近的对话消息
  async getRecentMessages(userId: string, limit: number = 20): Promise<Message[]> {
    const userData = await this.getOrCreateUser(userId);
    const allMessages: Message[] = [];
    // 从最近的对话开始收集
    for (let i = userData.conversations.length - 1; i >= 0 && allMessages.length < limit; i--) {
      const conv = userData.conversations[i];
      const needed = limit - allMessages.length;
      const start = Math.max(0, conv.messages.length - needed);
      allMessages.unshift(...conv.messages.slice(start));
    }
    return allMessages.slice(-limit);
  }

  // 获取当前对话
  async getCurrentConversation(userId: string): Promise<Conversation | null> {
    const userData = await this.getOrCreateUser(userId);
    return userData.conversations[userData.conversations.length - 1] || null;
  }

  // 更新对话摘要
  async updateConversationSummary(convId: string, userId: string, summary: string): Promise<void> {
    const userData = await this.getOrCreateUser(userId);
    const conv = userData.conversations.find(c => c.id === convId);
    if (conv) {
      conv.summary = summary;
      await this.saveUser(userData);
    }
  }

  // 获取所有用户ID
  async listUsers(): Promise<string[]> {
    if (!fs.existsSync(this.dataPath)) return [];
    const files = fs.readdirSync(this.dataPath);
    return files
      .filter(f => f.startsWith('user_') && f.endsWith('.json'))
      .map(f => f.replace('user_', '').replace('.json', ''));
  }
}
