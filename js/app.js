// 主应用：协调模块切换、UI 事件、Three.js 场景
import { SceneManager } from './scene.js';
import { SOLIDS, renderSolid, describeParams } from './geometry.js';
import { RelationModule } from './relations.js';
import { VectorModule } from './vectors.js';
import { AIAssistant, EXAMPLES, renderMarkdown, renderMath } from './ai.js';

// ============================================================
// 启动
// ============================================================
const container = document.getElementById('canvas-container');
const labelLayer = document.getElementById('label-layer');
const scene = new SceneManager(container, labelLayer);

const ai = new AIAssistant();
const relationMod = new RelationModule(scene);
const vectorMod = new VectorModule(scene);

let currentModule = 'solid';
let currentSolid = 'cube';
let solidParams = {};

// ============================================================
// 模块导航
// ============================================================
const navItems = document.querySelectorAll('.nav-item');
const panels = document.querySelectorAll('.panel-section');

navItems.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.module;
    if (target === currentModule) return;
    currentModule = target;
    navItems.forEach(b => b.classList.toggle('active', b === btn));
    panels.forEach(p => p.classList.toggle('hidden', p.dataset.panel !== target));
    switchModule(target);
  });
});

function switchModule(name) {
  scene.clearPickHandlers();
  if (name === 'solid') {
    rebuildSolid();
    setInfo('几何体', describeParams(currentSolid, solidParams));
  } else if (name === 'relation') {
    relationMod.render();
    setInfo('位置关系', '请选取顶点');
    relationMod.compute();
  } else if (name === 'vector') {
    vectorMod.render();
    setInfo('空间向量', '坐标系 O-xyz');
    refreshVectorPanel();
  } else if (name === 'ai') {
    setInfo('AI 助手', '智能解题');
  }
}

// ============================================================
// 几何体面板
// ============================================================
const solidChips = document.querySelectorAll('#solid-types .chip');
const solidParamsBox = document.getElementById('solid-params');

solidChips.forEach(c => {
  c.addEventListener('click', () => {
    solidChips.forEach(x => x.classList.toggle('active', x === c));
    currentSolid = c.dataset.solid;
    initSolidParams();
    renderParamSliders();
    rebuildSolid();
  });
});

function initSolidParams() {
  const def = SOLIDS[currentSolid];
  solidParams = {};
  def.params.forEach(p => { solidParams[p.key] = p.default; });
}

function renderParamSliders() {
  const def = SOLIDS[currentSolid];
  solidParamsBox.innerHTML = '';
  def.params.forEach(p => {
    const row = document.createElement('div');
    row.className = 'param-row';
    row.innerHTML = `
      <div class="param-head">
        <strong>${p.label}</strong>
        <span class="param-val" data-key="${p.key}">${(+solidParams[p.key]).toFixed(1)}</span>
      </div>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${solidParams[p.key]}" data-key="${p.key}" />
    `;
    solidParamsBox.appendChild(row);
    row.querySelector('input').addEventListener('input', (e) => {
      const v = +e.target.value;
      solidParams[p.key] = v;
      row.querySelector('.param-val').textContent = v.toFixed(1);
      rebuildSolid();
    });
  });
}

const optEdges = document.getElementById('opt-edges');
const optVertices = document.getElementById('opt-vertices');
const optLabels = document.getElementById('opt-labels');
const optTransparent = document.getElementById('opt-transparent');
const optSpin = document.getElementById('opt-spin');

[optEdges, optVertices, optLabels, optTransparent].forEach(el => el.addEventListener('change', rebuildSolid));
optSpin.addEventListener('change', () => scene.setSpin(optSpin.checked));

function rebuildSolid() {
  if (currentModule !== 'solid') return;
  scene.clear();
  const def = SOLIDS[currentSolid];
  const result = def.build(solidParams);
  renderSolid(scene, result, {
    showVertex: optVertices.checked,
    showLabel: optLabels.checked,
    showEdge: optEdges.checked,
    showFace: true,
    transparent: optTransparent.checked,
  });
  // 度量信息
  const info = def.info(solidParams);
  document.getElementById('metric-volume').textContent = formatNum(info.volume);
  document.getElementById('metric-area').textContent = formatNum(info.area);
  const formulaEl = document.getElementById('metric-formula');
  formulaEl.innerHTML = `\\(${info.formula}\\)`;
  renderMath(formulaEl);

  setInfo('几何体', describeParams(currentSolid, solidParams));
}

function formatNum(x) {
  if (Math.abs(x - Math.round(x)) < 1e-6) return Math.round(x).toString();
  return x.toFixed(3);
}

// ============================================================
// 位置关系面板
// ============================================================
const relTypeChips = document.querySelectorAll('[data-relation]');
const relCarrierChips = document.querySelectorAll('[data-carrier]');
const relPicker = document.getElementById('relation-picker');
const relTypeLabel = document.getElementById('rel-type');
const relAngle = document.getElementById('rel-angle');
const relDist = document.getElementById('rel-distance');

relTypeChips.forEach(c => {
  c.addEventListener('click', () => {
    relTypeChips.forEach(x => x.classList.toggle('active', x === c));
    relationMod.setRelationType(c.dataset.relation);
    refreshPicker();
  });
});
relCarrierChips.forEach(c => {
  c.addEventListener('click', () => {
    relCarrierChips.forEach(x => x.classList.toggle('active', x === c));
    relationMod.setCarrier(c.dataset.carrier);
    refreshPicker();
  });
});
document.getElementById('btn-relation-clear').addEventListener('click', () => {
  relationMod.clear();
  refreshPicker();
});

relationMod.on('result', ({ ready, type, angle, distance }) => {
  if (!ready) {
    relTypeLabel.textContent = '请继续选取';
    relAngle.textContent = '—';
    relDist.textContent = '—';
  } else {
    relTypeLabel.textContent = type || '—';
    relAngle.textContent = angle || '—';
    relDist.textContent = distance || '—';
  }
  refreshPicker();
});
relationMod.on('updateHint', () => {
  setInfo('位置关系', relationMod.getCurrentHint());
});

function refreshPicker() {
  const data = relationMod.carrierData;
  if (!data) return;
  relPicker.innerHTML = '';
  data.vertexNames.forEach((name, idx) => {
    const b = document.createElement('button');
    b.className = 'pick-btn' + (relationMod.selected.includes(idx) ? ' selected' : '');
    b.textContent = name;
    b.title = `坐标 (${data.vertices[idx].x.toFixed(2)}, ${data.vertices[idx].y.toFixed(2)}, ${data.vertices[idx].z.toFixed(2)})`;
    b.addEventListener('click', () => {
      relationMod.pickVertex(idx);
      refreshPicker();
    });
    relPicker.appendChild(b);
  });
  setInfo('位置关系', relationMod.getCurrentHint());
}

// ============================================================
// 向量面板
// ============================================================
const pointListEl = document.getElementById('vector-points');
const vectorListEl = document.getElementById('vector-list');
const opType = document.getElementById('op-type');
const opArg1 = document.getElementById('op-arg1');
const opArg2 = document.getElementById('op-arg2');
const opResult = document.getElementById('op-result');

document.getElementById('btn-add-point').addEventListener('click', () => {
  vectorMod.addPoint();
  refreshVectorPanel();
});
document.getElementById('btn-add-vector').addEventListener('click', () => {
  vectorMod.addVector();
  refreshVectorPanel();
});
document.getElementById('btn-op-compute').addEventListener('click', () => {
  const t = opType.value;
  const arg1 = opArg1.value;
  const arg2 = opArg2.value;
  const r = vectorMod.compute(t, arg1, arg2);
  opResult.innerHTML = `\\(${r.latex || ''}\\)`;
  renderMath(opResult);
  setInfo('空间向量', r.text || '已计算');
});

opType.addEventListener('change', refreshOpArgs);

function refreshVectorPanel() {
  // 点列表
  pointListEl.innerHTML = '';
  vectorMod.points.forEach(p => {
    const row = document.createElement('div');
    row.className = 'vec-row';
    row.innerHTML = `
      <div class="vec-name">${p.name}</div>
      <input type="number" class="vec-input" data-axis="x" value="${p.x}" step="0.5" />
      <input type="number" class="vec-input" data-axis="y" value="${p.y}" step="0.5" />
      <input type="number" class="vec-input" data-axis="z" value="${p.z}" step="0.5" />
      <button class="vec-del" title="删除">×</button>
    `;
    pointListEl.appendChild(row);
    row.querySelectorAll('.vec-input').forEach(inp => {
      inp.addEventListener('input', (e) => {
        vectorMod.updatePoint(p.name, e.target.dataset.axis, e.target.value);
      });
    });
    row.querySelector('.vec-del').addEventListener('click', () => {
      vectorMod.removePoint(p.name);
      refreshVectorPanel();
    });
  });

  // 向量列表
  vectorListEl.innerHTML = '';
  const allPoints = vectorMod.getAllPointNames();
  vectorMod.vectors.forEach(v => {
    const row = document.createElement('div');
    row.className = 'vec-row';
    row.innerHTML = `
      <div class="vec-name">${v.name}</div>
      <select class="vec-input" data-field="from">
        ${allPoints.map(n => `<option value="${n}" ${n===v.from?'selected':''}>${n}</option>`).join('')}
      </select>
      <span style="text-align:center;color:var(--text-muted);">→</span>
      <select class="vec-input" data-field="to">
        ${allPoints.map(n => `<option value="${n}" ${n===v.to?'selected':''}>${n}</option>`).join('')}
      </select>
      <button class="vec-del" title="删除">×</button>
    `;
    vectorListEl.appendChild(row);
    row.querySelectorAll('select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        vectorMod.updateVector(v.name, e.target.dataset.field, e.target.value);
        refreshVectorPanel();
      });
    });
    row.querySelector('.vec-del').addEventListener('click', () => {
      vectorMod.removeVector(v.name);
      refreshVectorPanel();
    });
  });

  refreshOpArgs();
}

function refreshOpArgs() {
  const t = opType.value;
  const vecNames = vectorMod.vectors.map(v => v.name);
  const ptNames = vectorMod.points.map(p => p.name);

  if (t === 'normal') {
    // 选择三个点
    const opts = ptNames;
    opArg1.style.display = '';
    opArg2.style.display = 'none';
    opArg1.innerHTML = generateTripleCombos(opts).map(s => `<option value="${s}">${s}</option>`).join('');
  } else if (t === 'length') {
    opArg1.style.display = '';
    opArg2.style.display = 'none';
    opArg1.innerHTML = vecNames.map(n => `<option value="${n}">${n}</option>`).join('');
  } else {
    opArg1.style.display = '';
    opArg2.style.display = '';
    opArg1.innerHTML = vecNames.map(n => `<option value="${n}">${n}</option>`).join('');
    opArg2.innerHTML = vecNames.map(n => `<option value="${n}">${n}</option>`).join('');
    if (vecNames.length >= 2) opArg2.value = vecNames[1];
  }
}

function generateTripleCombos(arr) {
  const res = [];
  for (let i = 0; i < arr.length; i++)
    for (let j = i + 1; j < arr.length; j++)
      for (let k = j + 1; k < arr.length; k++)
        res.push(`${arr[i]},${arr[j]},${arr[k]}`);
  if (!res.length) res.push(arr.join(','));
  return res;
}

// ============================================================
// AI 面板
// ============================================================
const aiInput = document.getElementById('ai-input');
const aiThread = document.getElementById('ai-thread');
const aiExamples = document.getElementById('ai-examples');

EXAMPLES.forEach(ex => {
  const it = document.createElement('div');
  it.className = 'example-item';
  it.innerHTML = `<strong>${ex.title}</strong> · ${ex.text.slice(0, 50)}…`;
  it.addEventListener('click', () => { aiInput.value = ex.text; aiInput.focus(); });
  aiExamples.appendChild(it);
});

document.getElementById('btn-ai-clear').addEventListener('click', () => {
  aiInput.value = '';
  ai.resetThread();
  aiThread.innerHTML = '<div class="empty-hint">已清空对话。</div>';
});

document.getElementById('btn-ai-send').addEventListener('click', sendAI);

async function sendAI() {
  const text = aiInput.value.trim();
  if (!text) return;
  if (!ai.isConfigured()) {
    toast('请先在右上角"AI 设置"中配置 base URL / key / model', 'error');
    openModal('modal-settings');
    return;
  }

  // 清空 empty hint
  if (aiThread.querySelector('.empty-hint')) aiThread.innerHTML = '';

  // 用户消息
  appendMsg('user', text);
  aiInput.value = '';

  // AI 占位
  const aiEl = appendMsg('assistant', '<div class="thinking"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>');
  let buffer = '';
  let firstChunk = true;

  await ai.chatStream(
    text,
    (delta) => {
      if (firstChunk) { aiEl.innerHTML = ''; firstChunk = false; }
      buffer += delta;
      aiEl.innerHTML = renderMarkdown(buffer);
      renderMath(aiEl);
      aiThread.scrollTop = aiThread.scrollHeight;
    },
    (full) => {
      // done
      aiEl.innerHTML = renderMarkdown(full || '(无响应)');
      renderMath(aiEl);
    },
    (err) => {
      aiEl.innerHTML = `<span style="color:var(--danger);">⚠ 调用失败：${err.message}</span>`;
      toast('调用 AI 失败：' + err.message, 'error');
    }
  );
}

function appendMsg(role, content) {
  const wrap = document.createElement('div');
  wrap.className = `msg ${role}`;
  wrap.innerHTML = `<div class="msg-role">${role === 'user' ? '我' : 'AI 老师'}</div><div class="msg-body">${content}</div>`;
  aiThread.appendChild(wrap);
  aiThread.scrollTop = aiThread.scrollHeight;
  const body = wrap.querySelector('.msg-body');
  if (role === 'assistant') renderMath(body);
  return body;
}

// ============================================================
// 设置弹窗
// ============================================================
const modalSettings = document.getElementById('modal-settings');
const cfgBase = document.getElementById('cfg-base');
const cfgKey = document.getElementById('cfg-key');
const cfgModel = document.getElementById('cfg-model');
const cfgSystem = document.getElementById('cfg-system');

function loadCfgUI() {
  cfgBase.value = ai.config.baseUrl || '';
  cfgKey.value = ai.config.apiKey || '';
  cfgModel.value = ai.config.model || '';
  cfgSystem.value = ai.config.systemPrompt || '';
}

document.getElementById('btn-settings').addEventListener('click', () => {
  loadCfgUI();
  openModal('modal-settings');
});
document.getElementById('modal-close').addEventListener('click', () => closeModal('modal-settings'));
document.getElementById('cfg-save').addEventListener('click', () => {
  ai.saveConfig({
    baseUrl: cfgBase.value.trim(),
    apiKey: cfgKey.value.trim(),
    model: cfgModel.value.trim(),
    systemPrompt: cfgSystem.value.trim(),
  });
  toast('AI 配置已保存', 'success');
  closeModal('modal-settings');
});
document.getElementById('cfg-test').addEventListener('click', async () => {
  ai.saveConfig({
    baseUrl: cfgBase.value.trim(),
    apiKey: cfgKey.value.trim(),
    model: cfgModel.value.trim(),
    systemPrompt: cfgSystem.value.trim(),
  });
  toast('正在测试...');
  try {
    const r = await ai.test();
    toast('连通成功：' + r.slice(0, 40), 'success');
  } catch (e) {
    toast('连通失败：' + e.message, 'error');
  }
});

document.getElementById('btn-help').addEventListener('click', () => openModal('modal-help'));
document.getElementById('help-close').addEventListener('click', () => closeModal('modal-help'));

document.querySelectorAll('.modal-mask').forEach(m => {
  m.addEventListener('click', (e) => {
    const modal = m.closest('.modal');
    if (modal) closeModal(modal.id);
  });
});

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ============================================================
// 视口工具栏
// ============================================================
document.getElementById('btn-reset').addEventListener('click', () => scene.resetView());
document.getElementById('btn-axis').addEventListener('click', (e) => {
  scene.setAxisVisible(!scene.axisVisible);
  e.currentTarget.classList.toggle('active', scene.axisVisible);
});
document.getElementById('btn-label').addEventListener('click', (e) => {
  const layer = labelLayer;
  const hidden = layer.style.display === 'none';
  layer.style.display = hidden ? '' : 'none';
  e.currentTarget.classList.toggle('active', !hidden);
});
document.getElementById('btn-screenshot').addEventListener('click', () => {
  const url = scene.screenshot();
  const a = document.createElement('a');
  a.href = url;
  a.download = `lijigongfang_${Date.now()}.png`;
  a.click();
  toast('已截图保存', 'success');
});

// 键盘快捷键
window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') {
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;
    scene.resetView();
  }
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open'));
  }
});

// ============================================================
// toast / 信息条
// ============================================================
function setInfo(tag, detail) {
  document.getElementById('info-tag').textContent = tag;
  document.getElementById('info-detail').textContent = detail;
}

let toastTimer = null;
function toast(text, kind = '') {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.className = 'toast show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.className = 'toast ' + kind, 2500);
}
window.__toast = toast;

// ============================================================
// 初始化
// ============================================================
function init() {
  initSolidParams();
  renderParamSliders();
  rebuildSolid();
  refreshVectorPanel();
  // 默认坐标轴按钮高亮
  document.getElementById('btn-axis').classList.add('active');
  document.getElementById('btn-label').classList.add('active');

  // 第一次进入未配置时，提示一下
  setTimeout(() => {
    if (!ai.isConfigured()) {
      toast('提示：使用 AI 解题前请先配置 OpenAI 兼容 API（右上角设置）', '');
    }
  }, 800);
}
init();
