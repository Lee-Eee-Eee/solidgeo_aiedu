// AI 助手模块：调用 OpenAI 兼容 API，支持流式输出和 LaTeX 渲染
const STORAGE_KEY = '__lijigongfang_ai_config__';

const DEFAULT_SYSTEM = `你是一位严谨耐心、擅长讲解高中立体几何的中学数学老师。请按以下方式作答：

1. 先简要概括题意和关键已知条件。
2. 给出推荐的解题方法（建议优先采用空间向量法）。
3. 分步骤完成解答，关键代数步骤用 LaTeX 公式 $...$ 或 $$...$$ 包裹。
4. 在结尾给出最终结果，并用一两句话指出本题的常见易错点。

如果你认为可以用本工具内的"空间向量"或"位置关系"模块直接演示，请明确告知用户该如何操作。`;

export class AIAssistant {
  constructor() {
    this.config = this.loadConfig();
    this.messages = [];   // {role, content}
  }

  loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
      systemPrompt: DEFAULT_SYSTEM,
    };
  }

  saveConfig(cfg) {
    this.config = { ...this.config, ...cfg };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
  }

  isConfigured() {
    return !!(this.config.baseUrl && this.config.apiKey && this.config.model);
  }

  async test() {
    if (!this.isConfigured()) throw new Error('请先填写完整配置');
    const res = await fetch(`${this.normalizeUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [{ role: 'user', content: '你好，请回复 OK' }],
        max_tokens: 16,
        stream: false,
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 160)}`);
    }
    const json = await res.json();
    return json.choices?.[0]?.message?.content || '(空)';
  }

  normalizeUrl() {
    let url = this.config.baseUrl.trim();
    if (url.endsWith('/')) url = url.slice(0, -1);
    if (url.endsWith('/chat/completions')) url = url.replace(/\/chat\/completions$/, '');
    return url;
  }

  // 流式聊天，onDelta(text) 在每次有增量时调用
  async chatStream(userMessage, onDelta, onDone, onError) {
    if (!this.isConfigured()) {
      onError?.(new Error('请先在右上角"AI 设置"中配置 base URL / key / model'));
      return;
    }

    const newMessages = [
      { role: 'system', content: this.config.systemPrompt || DEFAULT_SYSTEM },
      ...this.messages,
      { role: 'user', content: userMessage },
    ];

    let fullText = '';
    try {
      const res = await fetch(`${this.normalizeUrl()}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: newMessages,
          stream: true,
          temperature: 0.5,
        }),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
      }
      if (!res.body) {
        // 不支持流式，退化
        const json = await res.json();
        const c = json.choices?.[0]?.message?.content || '';
        onDelta?.(c);
        fullText = c;
      } else {
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let idx;
          while ((idx = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, idx).trim();
            buffer = buffer.slice(idx + 1);
            if (!line || !line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') continue;
            try {
              const obj = JSON.parse(data);
              const delta = obj.choices?.[0]?.delta?.content;
              if (delta) {
                fullText += delta;
                onDelta?.(delta);
              }
            } catch (_) {}
          }
        }
      }

      this.messages.push({ role: 'user', content: userMessage });
      this.messages.push({ role: 'assistant', content: fullText });
      // 上下文限制：最多保留最近 8 轮
      if (this.messages.length > 16) {
        this.messages = this.messages.slice(-16);
      }
      onDone?.(fullText);
    } catch (err) {
      onError?.(err);
    }
  }

  resetThread() {
    this.messages = [];
  }
}

// ============================================================
// 极简 Markdown 渲染（含 LaTeX 占位）
// 使用 KaTeX auto-render 处理 $..$ 和 $$..$$
// ============================================================
export function renderMarkdown(text) {
  let html = escapeHtml(text);

  // code block
  html = html.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);
  // inline code (避免和 LaTeX 冲突，简单起见 LaTeX 用 $)
  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');

  // 标题
  html = html.replace(/^### (.+)$/gm, '<p><strong>$1</strong></p>');
  html = html.replace(/^## (.+)$/gm, '<p><strong>$1</strong></p>');
  html = html.replace(/^# (.+)$/gm, '<p><strong>$1</strong></p>');

  // 粗体
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // 斜体（避免吞 LaTeX 中的 *）
  html = html.replace(/(^|[^\w*])\*([^*\n]+)\*(?=[^\w*]|$)/g, '$1<em>$2</em>');

  // 列表
  html = html.replace(/(^|\n)(?:[-*]|\d+\.) (.+)/g, '$1• $2');

  // 段落
  html = html.split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br/>')}</p>`).join('');

  return html;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderMath(el) {
  if (window.renderMathInElement) {
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true },
        ],
        throwOnError: false,
      });
    } catch (e) {}
  }
}

// 示例题目集
export const EXAMPLES = [
  {
    title: '异面直线所成角',
    text: '在正方体 ABCD-A\'B\'C\'D\' 中，棱长为 2，求异面直线 AC 与 BD\' 所成角的余弦值。',
  },
  {
    title: '线面角',
    text: '正四棱锥 P-ABCD 的底面边长为 2，侧棱长为 √6，求侧棱 PA 与底面 ABCD 所成角。',
  },
  {
    title: '二面角',
    text: '在正方体 ABCD-A\'B\'C\'D\' 中，求二面角 A\'-BD-C 的大小。',
  },
  {
    title: '点到平面距离',
    text: '在正方体 ABCD-A\'B\'C\'D\' 中，棱长为 2，求点 A\' 到平面 BDC\' 的距离。',
  },
  {
    title: '空间向量证明',
    text: '在正方体 ABCD-A\'B\'C\'D\' 中，证明：直线 AC\' ⊥ 平面 A\'BD。',
  },
];
