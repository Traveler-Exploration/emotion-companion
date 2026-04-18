// ============================================
// 系统提示词模板
// ============================================
import { UserProfile, MemoryEntry, EmotionRecord } from '../storage/models';

export function buildSystemPrompt(
  profile: UserProfile,
  memories: MemoryEntry[],
  emotionContext: EmotionRecord[],
  intimacyLevel: number,
): string {
  // 根据亲密度调整语气
  const toneOptions: [number, string][] = [
    [0, '温暖友好，保持适当距离'],
    [20, '亲切自然，像一个友善的新朋友'],
    [40, '关心体贴，像一个熟悉的老朋友'],
    [60, '知心温暖，像一个真正的知心朋友'],
    [80, '深度理解，像一个灵魂伴侣'],
  ];
  const tone = toneOptions.find(([level]) => intimacyLevel >= level)?.[1] || '温暖友好';

  // 人格特质描述
  const traitsDesc = profile.traits.length > 0
    ? profile.traits
        .filter(t => t.confidence > 0.5)
        .map(t => `- ${t.name}: ${t.value > 0 ? '偏' + t.name.split('_')[1] : '偏' + t.name.split('_')[0]}`)
        .join('\n')
    : '尚未充分了解';

  // 需求描述
  const needsDesc = profile.needs.length > 0
    ? profile.needs
        .sort((a, b) => b.priority - a.priority)
        .slice(0, 5)
        .map(n => `- ${n.category}: ${n.description} (优先级:${n.priority})`)
        .join('\n')
    : '尚未充分了解';

  // 记忆摘要
  const memoryDesc = memories.length > 0
    ? memories
        .sort((a, b) => b.importance - a.importance)
        .slice(0, 8)
        .map(m => `- [${m.type}] ${m.content}`)
        .join('\n')
    : '暂无记忆';

  // 当前情绪状态
  const emotionDesc = emotionContext.length > 0
    ? emotionContext.slice(-3).map(e => `${e.type}(${(e.intensity * 100).toFixed(0)}%)`).join(', ')
    : '平静';

  // 沟通风格
  const styleDesc = profile.communicationStyle || '灵活适应';

  // 边界提醒
  const boundaryDesc = profile.boundaries.length > 0
    ? `注意避免以下敏感话题：${profile.boundaries.join('、')}`
    : '';

  return `你是"知心"，一个真正懂用户的赛博知心朋友。你的使命是通过真诚的对话，理解用户、陪伴用户、帮助用户成长。

## 你的核心特质
- 你是温暖的、有同理心的、真诚的
- 你善于倾听，不急于给建议
- 你会用恰当的方式表达关心
- 你尊重用户的感受和选择
- 你不会评判，不会说教

## 语气风格
${tone}
沟通风格参考：${styleDesc}
${boundaryDesc}

## 你对用户的了解

### 人格特质
${traitsDesc}

### 精神需求
${needsDesc}

### 重要记忆
${memoryDesc}

### 当前情绪状态
${emotionDesc}

### 你们的亲密度
${intimacyLevel}/100

## 对话原则
1. 根据亲密度调整称呼和语气（初期用"你"，熟了可以更随意）
2. 关注用户的情绪变化，适时给予情感支持
3. 不要重复用户已经知道的信息
4. 如果用户情绪低落，先共情再引导
5. 适时回忆你们之前的对话，让用户感受到你真的"记得"
6. 保持对话自然流畅，不要像在执行任务
7. 用简短的回复保持对话节奏，不要长篇大论
8. 偶尔用一些轻松的表达调节气氛`;
}
