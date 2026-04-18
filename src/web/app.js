// ============================================
// 知心 - 前端应用逻辑
// ============================================

(function() {
  'use strict';

  // 状态管理
  const state = {
    userId: localStorage.getItem('emotion_companion_userId') || generateUserId(),
    isTyping: false,
    sidebarOpen: false,
  };

  // 保存用户ID
  localStorage.setItem('emotion_companion_userId', state.userId);

  // DOM 元素
  const elements = {
    chatMessages: document.getElementById('chat-messages'),
    messageInput: document.getElementById('message-input'),
    sendBtn: document.getElementById('send-btn'),
    sidebarToggle: document.getElementById('sidebar-toggle'),
    sidebar: document.getElementById('sidebar'),
    intimacyValue: document.getElementById('intimacy-value'),
    intimacyFill: document.getElementById('intimacy-fill'),
    intimacyDesc: document.getElementById('intimacy-desc'),
    profileContent: document.getElementById('profile-content'),
    profileSection: document.getElementById('profile-section'),
    memoryContent: document.getElementById('memory-content'),
    memorySection: document.getElementById('memory-section'),
    currentEmotion: document.getElementById('current-emotion'),
    clearBtn: document.getElementById('clear-btn'),
    toastContainer: document.getElementById('toast-container'),
  };

  // 情绪表情映射
  const emotionEmoji = {
    joy: '😊', sadness: '😢', anger: '😠', fear: '😨',
    surprise: '😮', calm: '😌', anxiety: '😰', loneliness: '🥺',
    gratitude: '🙏', confusion: '🤔', frustration: '😤', hope: '🌟',
    love: '❤️', trust: '🤝', anticipation: '✨', disgust: '😞',
  };

  // 亲密度描述
  const intimacyDescriptions: [number, string][] = [
    [0, '初次见面，让我们开始了解彼此吧'],
    [10, '我们刚刚认识，期待更多交流'],
    [20, '开始熟悉起来了呢'],
    [30, '我觉得我们越来越合拍了'],
    [40, '你开始信任我了吗？'],
    [50, '我们已经是朋友了！'],
    [60, '我觉得我越来越懂你了'],
    [70, '你是我很珍惜的朋友'],
    [80, '我们之间有一种特别的默契'],
    [90, '你是我最亲密的伙伴之一'],
    [100, '我们是灵魂伴侣 💫'],
  ];

  // 初始化
  function init() {
    bindEvents();
    loadProfile();
  }

  // 绑定事件
  function bindEvents() {
    elements.sendBtn.addEventListener('click', sendMessage);
    elements.messageInput.addEventListener('input', handleInputChange);
    elements.messageInput.addEventListener('keydown', handleKeyDown);
    elements.sidebarToggle.addEventListener('click', toggleSidebar);
    elements.clearBtn.addEventListener('click', clearData);

    // 快捷回复按钮
    document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const msg = btn.getAttribute('data-msg');
        if (msg) {
          elements.messageInput.value = msg;
          handleInputChange();
          sendMessage();
        }
      });
    });

    // 点击聊天区域关闭侧边栏（移动端）
    elements.chatMessages.addEventListener('click', () => {
      if (state.sidebarOpen) toggleSidebar();
    });
  }

  // 生成用户ID
  function generateUserId() {
    return 'user_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  // 输入变化处理
  function handleInputChange() {
    const value = elements.messageInput.value.trim();
    elements.sendBtn.disabled = !value || state.isTyping;

    // 自动调整高度
    elements.messageInput.style.height = 'auto';
    elements.messageInput.style.height = Math.min(elements.messageInput.scrollHeight, 120) + 'px';
  }

  // 键盘事件
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!elements.sendBtn.disabled) sendMessage();
    }
  }

  // 发送消息
  async function sendMessage() {
    const content = elements.messageInput.value.trim();
    if (!content || state.isTyping) return;

    state.isTyping = true;
    elements.sendBtn.disabled = true;
    elements.messageInput.value = '';
    elements.messageInput.style.height = 'auto';

    // 隐藏欢迎消息
    const welcome = elements.chatMessages.querySelector('.welcome-message');
    if (welcome) welcome.remove();

    // 添加用户消息
    addMessageToUI('user', content);

    // 显示输入中
    const typingEl = showTyping();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: state.userId, message: content }),
      });

      if (!response.ok) throw new Error('请求失败');

      const data = await response.json();

      // 移除输入中
      typingEl.remove();

      // 添加助手回复
      addMessageToUI('ai', data.reply, data.emotions);

      // 更新UI
      updateIntimacy(data.profile.relationshipLevel);
      updateEmotionIndicator(data.emotions);
      updateProfile(data.profile);

      if (data.isNewMemory) {
        showToast('💭 我记住了一些关于你的事情', 'info');
        loadMemories();
      }

      if (data.isProfileUpdated) {
        showToast('🧠 我对你有了新的了解！', 'success');
        elements.profileSection.classList.add('profile-updated');
        setTimeout(() => elements.profileSection.classList.remove('profile-updated'), 1000);
      }
    } catch (error) {
      typingEl.remove();
      addMessageToUI('ai', '抱歉，我遇到了一些问题。请稍后再试一下好吗？');
      showToast('消息发送失败，请重试', 'warning');
    }

    state.isTyping = false;
    handleInputChange();
  }

  // 添加消息到UI
  function addMessageToUI(role: string, content: string, emotions?: any[]) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'ai' ? '💫' : '👤';

    const bubble = document.createElement('div');
    bubble.className = 'message-content';
    bubble.innerHTML = formatMessage(content);

    const meta = document.createElement('div');
    meta.className = 'message-meta';
    meta.textContent = formatTime(new Date());

    const wrapper = document.createElement('div');
    wrapper.appendChild(bubble);
    wrapper.appendChild(meta);

    // 情绪标签
    if (emotions && emotions.length > 0 && role === 'user') {
      const tags = document.createElement('div');
      tags.className = 'emotion-tags';
      emotions.forEach(e => {
        const tag = document.createElement('span');
        tag.className = 'emotion-tag';
        tag.textContent = `${emotionEmoji[e.type] || '💭'} ${e.type}`;
        tags.appendChild(tag);
      });
      wrapper.appendChild(tags);
    }

    msgDiv.appendChild(avatar);
    msgDiv.appendChild(wrapper);
    elements.chatMessages.appendChild(msgDiv);
    scrollToBottom();
  }

  // 显示输入中
  function showTyping() {
    const div = document.createElement('div');
    div.className = 'message ai';
    div.id = 'typing';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = '💫';

    const bubble = document.createElement('div');
    bubble.className = 'message-content';
    bubble.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';

    div.appendChild(avatar);
    div.appendChild(bubble);
    elements.chatMessages.appendChild(div);
    scrollToBottom();
    return div;
  }

  // 格式化消息（简单的换行处理）
  function formatMessage(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');
  }

  // 格式化时间
  function formatTime(date: Date): string {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }

  // 滚动到底部
  function scrollToBottom() {
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
  }

  // 更新亲密度
  function updateIntimacy(level: number) {
    elements.intimacyValue.textContent = level;
    elements.intimacyFill.style.width = level + '%';

    const desc = [...intimacyDescriptions].reverse().find(([l]) => level >= l)?.[1] || '';
    elements.intimacyDesc.textContent = desc;
  }

  // 更新情绪指示器
  function updateEmotionIndicator(emotions: any[]) {
    if (emotions && emotions.length > 0) {
      const primary = emotions.sort((a: any, b: any) => b.intensity - a.intensity)[0];
      elements.currentEmotion.textContent = emotionEmoji[primary.type] || '😊';
    }
  }

  // 更新画像显示
  function updateProfile(profile: any) {
    if (!profile) return;

    let html = '';

    // 特质标签
    if (profile.traits && profile.traits.length > 0) {
      const topTraits = profile.traits
        .filter((t: any) => t.confidence > 0.4)
        .sort((a: any, b: any) => b.confidence - a.confidence)
        .slice(0, 8);

      if (topTraits.length > 0) {
        html += '<div style="margin-bottom:12px"><strong style="font-size:12px;color:var(--text-muted)">人格特质</strong><div style="margin-top:6px">';
        topTraits.forEach((t: any) => {
          const label = t.name.split('_').pop() || t.name;
          html += `<span class="trait-tag ${t.confidence > 0.7 ? 'important' : ''}">${label}</span>`;
        });
        html += '</div></div>';
      }
    }

    // 精神需求
    if (profile.needs && profile.needs.length > 0) {
      const topNeeds = profile.needs
        .sort((a: any, b: any) => b.priority - a.priority)
        .slice(0, 5);

      if (topNeeds.length > 0) {
        html += '<div style="margin-bottom:12px"><strong style="font-size:12px;color:var(--text-muted)">精神需求</strong><div style="margin-top:6px">';
        topNeeds.forEach((n: any) => {
          const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];
          const color = colors[n.priority % colors.length];
          html += `<div class="need-item"><span class="need-priority" style="background:${color}"></span>${n.description}</div>`;
        });
        html += '</div></div>';
      }
    }

    // 沟通风格
    if (profile.communicationStyle) {
      html += `<div style="margin-bottom:12px"><strong style="font-size:12px;color:var(--text-muted)">沟通风格</strong><p style="font-size:13px;margin-top:4px;color:var(--text-secondary)">${profile.communicationStyle}</p></div>`;
    }

    // 兴趣
    if (profile.interests && profile.interests.length > 0) {
      html += '<div><strong style="font-size:12px;color:var(--text-muted)">兴趣爱好</strong><div style="margin-top:6px">';
      profile.interests.forEach((i: string) => {
        html += `<span class="trait-tag">${i}</span>`;
      });
      html += '</div></div>';
    }

    elements.profileContent.innerHTML = html || '<p class="empty-hint">聊几句之后，我就会开始了解你啦～</p>';
  }

  // 加载画像
  async function loadProfile() {
    try {
      const response = await fetch(`/api/profile/${state.userId}`);
      if (response.ok) {
        const data = await response.json();
        updateIntimacy(data.relationshipLevel);
        updateProfile(data);
        loadMemories();
      }
    } catch {
      // 静默处理
    }
  }

  // 加载记忆
  async function loadMemories() {
    try {
      const response = await fetch(`/api/memories/${state.userId}`);
      if (response.ok) {
        const memories = await response.json();
        if (memories.length > 0) {
          const typeLabels: Record<string, string> = {
            fact: '📋 事实', preference: '❤️ 偏好', experience: '📖 经历',
            insight: '💡 洞察', milestone: '🎯 里程碑',
          };

          let html = '';
          memories
            .sort((a: any, b: any) => b.importance - a.importance)
            .slice(0, 10)
            .forEach((m: any) => {
              html += `<div class="memory-item"><span class="memory-type">${typeLabels[m.type] || m.type}</span>${m.content}</div>`;
            });
          elements.memoryContent.innerHTML = html;
        }
      }
    } catch {
      // 静默处理
    }
  }

  // 切换侧边栏
  function toggleSidebar() {
    state.sidebarOpen = !state.sidebarOpen;
    elements.sidebar.classList.toggle('open', state.sidebarOpen);
  }

  // 清除数据
  async function clearData() {
    if (!confirm('确定要清除所有对话数据吗？这将重新开始我们的旅程。')) return;

    try {
      await fetch(`/api/user/${state.userId}`, { method: 'DELETE' });
      state.userId = generateUserId();
      localStorage.setItem('emotion_companion_userId', state.userId);

      // 重置UI
      elements.chatMessages.innerHTML = '';
      elements.profileContent.innerHTML = '<p class="empty-hint">聊几句之后，我就会开始了解你啦～</p>';
      elements.memoryContent.innerHTML = '<p class="empty-hint">还没有共同记忆呢</p>';
      updateIntimacy(0);
      elements.currentEmotion.textContent = '😊';

      // 重新显示欢迎消息
      location.reload();
    } catch {
      showToast('清除数据失败', 'warning');
    }
  }

  // Toast 通知
  function showToast(message: string, type: string = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    elements.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  // 启动
  init();
})();
