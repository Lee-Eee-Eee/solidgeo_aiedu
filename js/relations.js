// 位置关系模块：在指定载体上选取顶点构造线/面/点，自动判定关系并计算
import { THREE, Helpers, COLORS } from './scene.js';
import { buildCube, buildPyramid, buildPrism } from './geometry.js';

// 载体定义：每种载体的几何 + 顶点
const CARRIERS = {
  cube: () => {
    const r = buildCube(4);
    return r;
  },
  pyramid4: () => {
    const r = buildPyramid(4, 4, 4);
    return r;
  },
  prism3: () => {
    const r = buildPrism(3, 3, 4);
    return r;
  },
};

// 关系类型定义：每种类型需要几个顶点，前 split 个属于对象1，后续属于对象2
const RELATION_TYPES = {
  'line-line':   { split: [2, 2], hint: '依次选取直线₁的两端点，再选取直线₂的两端点' },
  'line-plane':  { split: [2, 3], hint: '依次选取直线的两端点，再选取平面上不共线的三个点' },
  'plane-plane': { split: [3, 3], hint: '依次选取平面₁上不共线的三点，再选取平面₂上的三点' },
  'point-plane': { split: [1, 3], hint: '先选取一个点，再选取平面上的三点' },
};

export class RelationModule {
  constructor(scene) {
    this.scene = scene;
    this.carrier = 'cube';
    this.relType = 'line-line';
    this.selected = [];           // 选中的顶点索引数组
    this.carrierData = null;
    this.callbacks = {};
  }

  on(event, fn) { this.callbacks[event] = fn; }
  emit(event, payload) { this.callbacks[event]?.(payload); }

  setCarrier(name) {
    this.carrier = name;
    this.selected = [];
    this.render();
  }

  setRelationType(type) {
    this.relType = type;
    this.selected = [];
    this.render();
    this.emit('reset');
  }

  // 选/取消选某个顶点
  pickVertex(index) {
    const need = RELATION_TYPES[this.relType].split.reduce((a, b) => a + b, 0);
    const idx = this.selected.indexOf(index);
    if (idx >= 0) {
      this.selected.splice(idx, 1);
    } else {
      if (this.selected.length >= need) return;
      this.selected.push(index);
    }
    this.render();
    this.compute();
  }

  clear() {
    this.selected = [];
    this.render();
    this.compute();
  }

  render() {
    this.scene.clear();
    this.scene.clearPickHandlers();
    const data = CARRIERS[this.carrier]();
    this.carrierData = data;
    this.scene.add(data.group);

    // 添加顶点（可拾取）+ 标签
    for (let i = 0; i < data.vertices.length; i++) {
      const v = Helpers.vertex(
        data.vertices[i], 0.085, COLORS.vertex,
        { type: 'vertex', index: i, name: data.vertexNames[i] }
      );
      this.scene.add(v);
      this.scene.addLabel(data.vertexNames[i], data.vertices[i], { offset: new THREE.Vector3(0, 0.2, 0) });
    }

    this.scene.onPickVertex(({ type, index }) => {
      if (type === 'vertex' && index !== undefined) this.pickVertex(index);
    });

    // 高亮已选元素
    this.highlightSelection();
    this.emit('updateHint');
  }

  highlightSelection() {
    const verts = this.carrierData.vertices;
    const split = RELATION_TYPES[this.relType].split;
    const colors = [COLORS.highlight, 0x4F7B5C];

    let cursor = 0;
    for (let g = 0; g < split.length; g++) {
      const grp = this.selected.slice(cursor, cursor + split[g]);
      const color = colors[g];
      // 选中的顶点变色
      grp.forEach(i => {
        const m = Helpers.vertex(verts[i], 0.13, color, { type: 'vertex', index: i });
        m.material.transparent = true;
        m.material.opacity = 0.95;
        this.scene.add(m);
      });
      // 如果选满，画出对应的几何元素
      if (grp.length === split[g]) {
        if (split[g] === 1) {
          // 单点高亮即可
        } else if (split[g] === 2) {
          // 直线 - 用延长一点的直线表示
          const a = verts[grp[0]];
          const b = verts[grp[1]];
          const dir = b.clone().sub(a).normalize();
          const ext = 0.5;
          const seg = Helpers.segment(
            a.clone().add(dir.clone().multiplyScalar(-ext)),
            b.clone().add(dir.clone().multiplyScalar(ext)),
            color, 3
          );
          this.scene.add(seg);
        } else if (split[g] === 3) {
          // 平面 - 三角面
          const tri = Helpers.triangleFace(verts[grp[0]], verts[grp[1]], verts[grp[2]], color, 0.32);
          this.scene.add(tri);
          // 三条边
          [[0,1],[1,2],[2,0]].forEach(([i,j]) => {
            this.scene.add(Helpers.segment(verts[grp[i]], verts[grp[j]], color, 2.5));
          });
        }
      }
      cursor += split[g];
    }
  }

  // 计算位置关系
  compute() {
    const need = RELATION_TYPES[this.relType].split.reduce((a, b) => a + b, 0);
    if (this.selected.length < need) {
      this.emit('result', { ready: false });
      return;
    }
    const verts = this.carrierData.vertices;
    const names = this.carrierData.vertexNames;
    const sel = this.selected.map(i => ({ pos: verts[i], name: names[i] }));
    let res = { ready: true };

    if (this.relType === 'line-line') {
      const [A, B, C, D] = sel;
      res = analyzeLineLine(A, B, C, D);
    } else if (this.relType === 'line-plane') {
      const [A, B, P, Q, R] = sel;
      res = analyzeLinePlane(A, B, P, Q, R);
    } else if (this.relType === 'plane-plane') {
      const [A, B, C, P, Q, R] = sel;
      res = analyzePlanePlane(A, B, C, P, Q, R);
    } else if (this.relType === 'point-plane') {
      const [A, P, Q, R] = sel;
      res = analyzePointPlane(A, P, Q, R);
    }
    this.emit('result', { ready: true, ...res });
  }

  getCurrentHint() {
    const split = RELATION_TYPES[this.relType].split;
    const total = split.reduce((a, b) => a + b, 0);
    const has = this.selected.length;
    const baseHint = RELATION_TYPES[this.relType].hint;

    let cursor = 0;
    let groupIdx = 0;
    for (let g = 0; g < split.length; g++) {
      cursor += split[g];
      if (has < cursor) { groupIdx = g; break; }
      if (has === cursor) groupIdx = g + 1;
    }
    const labels = this.relType === 'line-line' ? ['直线₁', '直线₂']
      : this.relType === 'line-plane' ? ['直线', '平面']
      : this.relType === 'plane-plane' ? ['平面₁', '平面₂']
      : ['点', '平面'];

    if (has < total) {
      const need = cursor - has;
      const lab = labels[Math.min(groupIdx, labels.length - 1)];
      return `${baseHint} · 当前选取 ${lab} 还需 ${need} 个`;
    }
    return baseHint + ' · 已完成选取';
  }
}

// ============================================================
// 几何分析函数
// ============================================================
const EPS = 1e-6;

function analyzeLineLine(A, B, C, D) {
  const d1 = B.pos.clone().sub(A.pos);
  const d2 = D.pos.clone().sub(C.pos);
  if (d1.length() < EPS || d2.length() < EPS) return { type: '请选取不同的点' };

  const cross = new THREE.Vector3().crossVectors(d1, d2);
  const parallel = cross.length() < EPS;

  // 共面性：三向量混合积 (AC × d1) · d2 == 0
  const ac = C.pos.clone().sub(A.pos);
  const triple = new THREE.Vector3().crossVectors(d1, d2).dot(ac);
  const coplanar = Math.abs(triple) < EPS;

  let type;
  if (parallel) {
    // 平行 / 重合
    const ad = D.pos.clone().sub(A.pos);
    const cross2 = new THREE.Vector3().crossVectors(d1, ad);
    if (cross2.length() < EPS) type = '两直线重合';
    else type = `${A.name}${B.name} ∥ ${C.name}${D.name}（平行）`;
  } else if (coplanar) {
    type = `${A.name}${B.name} 与 ${C.name}${D.name} 相交（共面）`;
  } else {
    type = `${A.name}${B.name} 与 ${C.name}${D.name} 是异面直线`;
  }

  // 夹角（异面或相交都可计算）
  const cosAng = d1.dot(d2) / (d1.length() * d2.length());
  const ang = Math.acos(Math.min(1, Math.max(-1, Math.abs(cosAng))));  // 取锐角
  const angle = `${(ang * 180 / Math.PI).toFixed(2)}° · cos = ${Math.abs(cosAng).toFixed(4)}`;

  // 异面距离
  let distance = '—';
  if (!coplanar) {
    const n = cross.clone().normalize();
    const dist = Math.abs(ac.dot(n));
    distance = `${dist.toFixed(4)}`;
  } else if (parallel && type !== '两直线重合') {
    // 两平行直线间距离 = |AC × d| / |d|
    const cr = new THREE.Vector3().crossVectors(ac, d1).length();
    const dist = cr / d1.length();
    distance = `${dist.toFixed(4)}`;
  } else if (type.includes('相交')) {
    distance = '0（相交）';
  }

  return { type, angle, distance };
}

function analyzeLinePlane(A, B, P, Q, R) {
  const d = B.pos.clone().sub(A.pos);
  const v1 = Q.pos.clone().sub(P.pos);
  const v2 = R.pos.clone().sub(P.pos);
  const n = new THREE.Vector3().crossVectors(v1, v2);
  if (d.length() < EPS) return { type: '直线退化' };
  if (n.length() < EPS) return { type: '平面退化（三点共线）' };

  const dn = d.dot(n);
  // 直线方向与法向量是否垂直 → 平行/在平面内
  const lineParallelPlane = Math.abs(dn) < EPS;

  // A 是否在平面上
  const aDist = A.pos.clone().sub(P.pos).dot(n) / n.length();
  const aOnPlane = Math.abs(aDist) < EPS;

  let type;
  if (lineParallelPlane) {
    type = aOnPlane ? `直线 ${A.name}${B.name} 在平面 ${P.name}${Q.name}${R.name} 内`
      : `直线 ${A.name}${B.name} ∥ 平面 ${P.name}${Q.name}${R.name}`;
  } else {
    // 检查方向向量是否平行于法向量
    const cr = new THREE.Vector3().crossVectors(d, n).length();
    if (cr < EPS) type = `直线 ${A.name}${B.name} ⊥ 平面 ${P.name}${Q.name}${R.name}`;
    else type = `直线 ${A.name}${B.name} 与平面 ${P.name}${Q.name}${R.name} 相交（斜交）`;
  }

  // 线面角 sin = |d·n| / (|d||n|)
  const sinAng = Math.abs(dn) / (d.length() * n.length());
  const ang = Math.asin(Math.min(1, Math.max(0, sinAng)));
  const angle = `${(ang * 180 / Math.PI).toFixed(2)}° · sin = ${sinAng.toFixed(4)}`;

  // 距离
  let distance = '—';
  if (lineParallelPlane && !aOnPlane) distance = Math.abs(aDist).toFixed(4);
  else if (lineParallelPlane && aOnPlane) distance = '0（在平面内）';
  else distance = '0（相交）';

  return { type, angle, distance };
}

function analyzePlanePlane(A, B, C, P, Q, R) {
  const u1 = B.pos.clone().sub(A.pos);
  const u2 = C.pos.clone().sub(A.pos);
  const v1 = Q.pos.clone().sub(P.pos);
  const v2 = R.pos.clone().sub(P.pos);
  const n1 = new THREE.Vector3().crossVectors(u1, u2);
  const n2 = new THREE.Vector3().crossVectors(v1, v2);
  if (n1.length() < EPS || n2.length() < EPS) return { type: '平面退化' };

  const cross = new THREE.Vector3().crossVectors(n1, n2);
  const parallel = cross.length() / (n1.length() * n2.length()) < EPS;
  let type;
  if (parallel) {
    const dist = Math.abs(P.pos.clone().sub(A.pos).dot(n1)) / n1.length();
    if (dist < EPS) type = '两平面重合';
    else type = `平面 ${A.name}${B.name}${C.name} ∥ 平面 ${P.name}${Q.name}${R.name}`;
  } else {
    // 是否垂直
    const cosTh = Math.abs(n1.dot(n2)) / (n1.length() * n2.length());
    if (cosTh < EPS) type = `平面 ${A.name}${B.name}${C.name} ⊥ 平面 ${P.name}${Q.name}${R.name}`;
    else type = `平面 ${A.name}${B.name}${C.name} 与平面 ${P.name}${Q.name}${R.name} 相交`;
  }

  const cosAng = n1.dot(n2) / (n1.length() * n2.length());
  const ang = Math.acos(Math.min(1, Math.max(-1, Math.abs(cosAng))));  // 二面角通常取 [0, π/2]
  const angle = `${(ang * 180 / Math.PI).toFixed(2)}° · cos = ${Math.abs(cosAng).toFixed(4)}`;

  let distance = '—';
  if (parallel) {
    const dist = Math.abs(P.pos.clone().sub(A.pos).dot(n1)) / n1.length();
    distance = dist < EPS ? '0（重合）' : dist.toFixed(4);
  } else distance = '0（相交）';

  return { type, angle, distance };
}

function analyzePointPlane(A, P, Q, R) {
  const v1 = Q.pos.clone().sub(P.pos);
  const v2 = R.pos.clone().sub(P.pos);
  const n = new THREE.Vector3().crossVectors(v1, v2);
  if (n.length() < EPS) return { type: '平面退化' };
  const dist = A.pos.clone().sub(P.pos).dot(n) / n.length();
  const absDist = Math.abs(dist);
  const onPlane = absDist < EPS;

  return {
    type: onPlane ? `点 ${A.name} 在平面 ${P.name}${Q.name}${R.name} 上`
      : `点 ${A.name} 到平面 ${P.name}${Q.name}${R.name} 的距离`,
    angle: '—',
    distance: absDist.toFixed(4),
  };
}

export const RELATION_DEFS = RELATION_TYPES;
