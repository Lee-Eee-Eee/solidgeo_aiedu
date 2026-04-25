// 空间向量模块：建立坐标系，输入点，构造向量，进行向量运算
import { THREE, Helpers, COLORS } from './scene.js';

const VECTOR_COLORS = [
  0xC96442, 0x4F7B5C, 0x1565C0, 0xB8853A, 0x7B3FA0, 0xC0392B, 0x2E7D32,
];

export class VectorModule {
  constructor(scene) {
    this.scene = scene;
    this.points = [
      { name: 'A', x: 2, y: 0, z: 0 },
      { name: 'B', x: 0, y: 2, z: 0 },
      { name: 'C', x: 0, y: 0, z: 2 },
    ];
    this.vectors = [
      { name: 'a', from: 'O', to: 'A' },
      { name: 'b', from: 'O', to: 'B' },
    ];
    this.callbacks = {};
  }

  on(event, fn) { this.callbacks[event] = fn; }
  emit(event, payload) { this.callbacks[event]?.(payload); }

  // ============== Point CRUD ==============
  addPoint() {
    const used = new Set(this.points.map(p => p.name));
    const candidates = ['A','B','C','D','E','F','G','H','M','N','P','Q'];
    const name = candidates.find(c => !used.has(c)) || ('P' + this.points.length);
    this.points.push({ name, x: 0, y: 0, z: 0 });
    this.render();
    this.emit('changed');
  }
  removePoint(name) {
    this.points = this.points.filter(p => p.name !== name);
    // 清理引用此点的向量
    this.vectors = this.vectors.filter(v => v.from !== name && v.to !== name);
    this.render();
    this.emit('changed');
  }
  updatePoint(name, axis, val) {
    const p = this.points.find(p => p.name === name);
    if (!p) return;
    p[axis] = parseFloat(val) || 0;
    this.render();
    this.emit('changed');
  }

  // ============== Vector CRUD ==============
  addVector() {
    const used = new Set(this.vectors.map(v => v.name));
    const candidates = ['a','b','c','d','m','n','u','v'];
    const name = candidates.find(c => !used.has(c)) || ('v' + this.vectors.length);
    const points = this.getAllPointNames();
    if (points.length < 2) return;
    this.vectors.push({ name, from: points[0], to: points[1] });
    this.render();
    this.emit('changed');
  }
  removeVector(name) {
    this.vectors = this.vectors.filter(v => v.name !== name);
    this.render();
    this.emit('changed');
  }
  updateVector(name, field, val) {
    const v = this.vectors.find(v => v.name === name);
    if (!v) return;
    v[field] = val;
    this.render();
    this.emit('changed');
  }

  // ============== 计算辅助 ==============
  getAllPointNames() {
    return ['O', ...this.points.map(p => p.name)];
  }
  getPoint(name) {
    if (name === 'O') return new THREE.Vector3(0, 0, 0);
    const p = this.points.find(p => p.name === name);
    return p ? new THREE.Vector3(p.x, p.y, p.z) : null;
  }
  getVectorByName(name) {
    const v = this.vectors.find(v => v.name === name);
    if (!v) return null;
    const a = this.getPoint(v.from);
    const b = this.getPoint(v.to);
    if (!a || !b) return null;
    return { vec: b.clone().sub(a), from: a, to: b, def: v };
  }

  // ============== 运算 ==============
  compute(opType, arg1, arg2) {
    this.highlightExtra = null;
    let result;

    if (opType === 'normal') {
      // 求面 ABC 的法向量，arg1 = "A,B,C"
      const [a, b, c] = (arg1 || '').split(',').map(s => s.trim());
      const A = this.getPoint(a), B = this.getPoint(b), C = this.getPoint(c);
      if (!A || !B || !C) { this.render(); return { latex: '\\text{选取无效}', text: '' }; }
      const ab = B.clone().sub(A);
      const ac = C.clone().sub(A);
      const n = new THREE.Vector3().crossVectors(ab, ac);
      const ns = n.length();
      if (ns < 1e-9) { this.render(); return { latex: '\\text{三点共线}', text: '' }; }
      const unit = n.clone().normalize();
      const center = A.clone().add(B).add(C).multiplyScalar(1/3);
      this.highlightExtra = {
        plane: { A, B, C },
        normal: { from: center, dir: unit.clone().multiplyScalar(2) },
      };
      this.render();
      return {
        latex: `\\vec{n} = (${num(n.x)},\\ ${num(n.y)},\\ ${num(n.z)}),\\ |\\vec{n}|=${num(ns)},\\ \\hat{n}=(${num(unit.x)},\\ ${num(unit.y)},\\ ${num(unit.z)})`,
        text: `n=(${num(n.x)}, ${num(n.y)}, ${num(n.z)})`,
      };
    }

    if (opType === 'length') {
      const a = this.getVectorByName(arg1);
      this.render();
      if (!a) return { latex: '\\text{向量不存在}', text: '' };
      return {
        latex: `|\\vec{${arg1}}| = \\sqrt{${num(a.vec.x)}^2+${num(a.vec.y)}^2+${num(a.vec.z)}^2} = ${num(a.vec.length())}`,
        text: `|${arg1}|=${num(a.vec.length())}`,
      };
    }

    const a = this.getVectorByName(arg1);
    const b = this.getVectorByName(arg2);
    if (!a || !b) { this.render(); return { latex: '\\text{向量不存在}', text: '' }; }

    if (opType === 'dot') {
      const d = a.vec.dot(b.vec);
      this.render();
      return {
        latex: `\\vec{${arg1}}\\cdot\\vec{${arg2}} = ${num(a.vec.x)}\\cdot${num(b.vec.x)} + ${num(a.vec.y)}\\cdot${num(b.vec.y)} + ${num(a.vec.z)}\\cdot${num(b.vec.z)} = ${num(d)}`,
        text: `${arg1}·${arg2}=${num(d)}`,
      };
    }
    if (opType === 'cross') {
      const c = new THREE.Vector3().crossVectors(a.vec, b.vec);
      this.highlightExtra = {
        crossArrow: { from: new THREE.Vector3(0,0,0), dir: c.clone() },
      };
      this.render();
      return {
        latex: `\\vec{${arg1}}\\times\\vec{${arg2}} = (${num(c.x)},\\ ${num(c.y)},\\ ${num(c.z)}),\\ \\text{模}=${num(c.length())}`,
        text: `${arg1}×${arg2}=(${num(c.x)},${num(c.y)},${num(c.z)})`,
      };
    }
    if (opType === 'angle') {
      const dot = a.vec.dot(b.vec);
      const la = a.vec.length(), lb = b.vec.length();
      this.render();
      if (la < 1e-9 || lb < 1e-9) return { latex: '\\text{零向量无法定义夹角}', text: '' };
      const cos = dot / (la * lb);
      const ang = Math.acos(Math.min(1, Math.max(-1, cos)));
      return {
        latex: `\\cos\\langle\\vec{${arg1}},\\vec{${arg2}}\\rangle = \\dfrac{${num(dot)}}{${num(la)}\\cdot ${num(lb)}} = ${num(cos)},\\ \\theta=${num(ang*180/Math.PI)}°`,
        text: `θ=${num(ang*180/Math.PI)}°`,
      };
    }
    this.render();
    return { latex: '', text: '' };
  }

  // ============== 渲染 ==============
  render() {
    this.scene.clear();

    // 增强坐标轴标签
    const axLen = 5;
    this.scene.addLabel('x', new THREE.Vector3(axLen, 0, 0), { className: 'axis-x' });
    this.scene.addLabel('y', new THREE.Vector3(0, axLen, 0), { className: 'axis-y' });
    this.scene.addLabel('z', new THREE.Vector3(0, 0, axLen), { className: 'axis-z' });
    this.scene.addLabel('O', new THREE.Vector3(0, 0, 0), { offset: new THREE.Vector3(-0.2, -0.2, 0) });

    // 原点
    this.scene.add(Helpers.vertex(new THREE.Vector3(0, 0, 0), 0.08));

    // 各点
    for (const p of this.points) {
      const pos = new THREE.Vector3(p.x, p.y, p.z);
      this.scene.add(Helpers.vertex(pos, 0.085, COLORS.vertex));
      this.scene.addLabel(p.name, pos, { offset: new THREE.Vector3(0, 0.18, 0) });
      // 投影虚线
      this.addProjectionLines(pos);
    }

    // 各向量
    this.vectors.forEach((vdef, i) => {
      const a = this.getPoint(vdef.from);
      const b = this.getPoint(vdef.to);
      if (!a || !b) return;
      const dir = b.clone().sub(a);
      if (dir.length() < 1e-6) return;
      const arr = Helpers.arrow(a, dir, VECTOR_COLORS[i % VECTOR_COLORS.length]);
      if (arr) this.scene.add(arr);

      const mid = a.clone().add(b).multiplyScalar(0.5);
      this.scene.addLabel(vdef.name, mid, {
        offset: new THREE.Vector3(0.15, 0.15, 0),
        className: 'highlight',
      });
    });

    // 临时高亮对象
    if (this.highlightExtra) {
      if (this.highlightExtra.plane) {
        const { A, B, C } = this.highlightExtra.plane;
        this.scene.add(Helpers.triangleFace(A, B, C, COLORS.highlight, 0.28));
      }
      if (this.highlightExtra.normal) {
        const { from, dir } = this.highlightExtra.normal;
        const arr = Helpers.arrow(from, dir, 0xB8853A);
        if (arr) this.scene.add(arr);
        this.scene.addLabel('n', from.clone().add(dir.clone().multiplyScalar(0.6)), { className: 'highlight' });
      }
      if (this.highlightExtra.crossArrow) {
        const { from, dir } = this.highlightExtra.crossArrow;
        const arr = Helpers.arrow(from, dir, 0x7B3FA0);
        if (arr) this.scene.add(arr);
      }
    }
  }

  addProjectionLines(pos) {
    const dashColor = 0xB8853A;
    const dashOpts = (a, b) => Helpers.segment(a, b, dashColor, 1.2, true);
    if (Math.abs(pos.x) > 1e-6 || Math.abs(pos.z) > 1e-6 || Math.abs(pos.y) > 1e-6) {
      this.scene.add(dashOpts(pos, new THREE.Vector3(pos.x, 0, pos.z)));
      this.scene.add(dashOpts(new THREE.Vector3(pos.x, 0, pos.z), new THREE.Vector3(pos.x, 0, 0)));
      this.scene.add(dashOpts(new THREE.Vector3(pos.x, 0, pos.z), new THREE.Vector3(0, 0, pos.z)));
    }
  }

  resetHighlight() {
    this.highlightExtra = null;
    this.render();
  }
}

function num(x) {
  if (Math.abs(x) < 1e-6) return '0';
  if (Math.abs(x - Math.round(x)) < 1e-6) return Math.round(x).toString();
  return x.toFixed(3);
}
