// 空间几何体模块：参数化构造各种立体图形并提供公式
import { THREE, Helpers, COLORS } from './scene.js';

// ============================================================
// 工具：把多面体的顶点/边/面转成可渲染对象组
// vertexNames: ['A','B','C','D','A\'','B\'','C\'','D\'']
// edges: [[i,j], ...] - 顶点索引对
// faces: [[i,j,k,l], ...] - 顶点索引数组（按顺序）
// ============================================================
function buildPolyhedron(vertices, edges, faces, vertexNames, opts = {}) {
  const group = new THREE.Group();
  const showFace = opts.showFace !== false;
  const showEdge = opts.showEdge !== false;

  // 面
  if (showFace) {
    for (const face of faces) {
      const pts = face.map(i => vertices[i]);
      const mesh = Helpers.polygonFace(pts, opts.faceColor ?? COLORS.face, opts.faceOpacity ?? 0.22);
      group.add(mesh);
    }
  }
  // 边
  if (showEdge) {
    for (const [i, j] of edges) {
      const seg = Helpers.segment(vertices[i], vertices[j], COLORS.edge, 2);
      group.add(seg);
    }
  }
  return { group, vertices, edges, faces, vertexNames };
}

// ============================================================
// 立方体 / 长方体
// ============================================================
export function buildCuboid(a, b, c) {
  const hx = a / 2, hy = c / 2, hz = b / 2;
  // 顶点顺序：底面 A B C D，顶面 A' B' C' D'
  const v = [
    new THREE.Vector3(-hx, 0,  hz),  // A
    new THREE.Vector3( hx, 0,  hz),  // B
    new THREE.Vector3( hx, 0, -hz),  // C
    new THREE.Vector3(-hx, 0, -hz),  // D
    new THREE.Vector3(-hx, c,  hz),  // A'
    new THREE.Vector3( hx, c,  hz),  // B'
    new THREE.Vector3( hx, c, -hz),  // C'
    new THREE.Vector3(-hx, c, -hz),  // D'
  ];
  const edges = [
    [0,1],[1,2],[2,3],[3,0],
    [4,5],[5,6],[6,7],[7,4],
    [0,4],[1,5],[2,6],[3,7],
  ];
  const faces = [
    [0,1,2,3],     // 底
    [4,5,6,7],     // 顶
    [0,1,5,4],
    [1,2,6,5],
    [2,3,7,6],
    [3,0,4,7],
  ];
  const names = ['A','B','C','D',"A'","B'","C'","D'"];
  return buildPolyhedron(v, edges, faces, names);
}

export function buildCube(a) { return buildCuboid(a, a, a); }

// ============================================================
// 正 n 棱柱 ：底面为正 n 边形，半径 r，高 h，下底面在 y=0
// ============================================================
export function buildPrism(n, a, h) {
  // 边长为 a 的正 n 边形外接圆半径
  const r = a / (2 * Math.sin(Math.PI / n));
  const v = [];
  for (let i = 0; i < n; i++) {
    const t = (Math.PI * 2 * i) / n - Math.PI / 2;
    v.push(new THREE.Vector3(r * Math.cos(t), 0, r * Math.sin(t)));
  }
  for (let i = 0; i < n; i++) {
    const t = (Math.PI * 2 * i) / n - Math.PI / 2;
    v.push(new THREE.Vector3(r * Math.cos(t), h, r * Math.sin(t)));
  }
  const edges = [];
  for (let i = 0; i < n; i++) {
    edges.push([i, (i + 1) % n]);
    edges.push([n + i, n + (i + 1) % n]);
    edges.push([i, n + i]);
  }
  const bottom = []; for (let i = 0; i < n; i++) bottom.push(i);
  const top = []; for (let i = 0; i < n; i++) top.push(n + i);
  const faces = [bottom, top];
  for (let i = 0; i < n; i++) {
    faces.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
  }
  const baseLetters = 'ABCDEFGH';
  const names = [];
  for (let i = 0; i < n; i++) names.push(baseLetters[i]);
  for (let i = 0; i < n; i++) names.push(baseLetters[i] + "'");
  return buildPolyhedron(v, edges, faces, names);
}

// ============================================================
// 正 n 棱锥
// ============================================================
export function buildPyramid(n, a, h) {
  const r = a / (2 * Math.sin(Math.PI / n));
  const v = [];
  for (let i = 0; i < n; i++) {
    const t = (Math.PI * 2 * i) / n - Math.PI / 2;
    v.push(new THREE.Vector3(r * Math.cos(t), 0, r * Math.sin(t)));
  }
  v.push(new THREE.Vector3(0, h, 0));  // 顶点 P
  const top = n;
  const edges = [];
  for (let i = 0; i < n; i++) {
    edges.push([i, (i + 1) % n]);
    edges.push([i, top]);
  }
  const bottom = []; for (let i = 0; i < n; i++) bottom.push(i);
  const faces = [bottom];
  for (let i = 0; i < n; i++) {
    faces.push([i, (i + 1) % n, top]);
  }
  const baseLetters = 'ABCDEFGH';
  const names = [];
  for (let i = 0; i < n; i++) names.push(baseLetters[i]);
  names.push('P');
  return buildPolyhedron(v, edges, faces, names);
}

// ============================================================
// 正 n 棱台：上下两个相似正多边形
// ============================================================
export function buildFrustumPoly(n, a1, a2, h) {
  const r1 = a1 / (2 * Math.sin(Math.PI / n));
  const r2 = a2 / (2 * Math.sin(Math.PI / n));
  const v = [];
  for (let i = 0; i < n; i++) {
    const t = (Math.PI * 2 * i) / n - Math.PI / 2;
    v.push(new THREE.Vector3(r1 * Math.cos(t), 0, r1 * Math.sin(t)));
  }
  for (let i = 0; i < n; i++) {
    const t = (Math.PI * 2 * i) / n - Math.PI / 2;
    v.push(new THREE.Vector3(r2 * Math.cos(t), h, r2 * Math.sin(t)));
  }
  const edges = [];
  for (let i = 0; i < n; i++) {
    edges.push([i, (i + 1) % n]);
    edges.push([n + i, n + (i + 1) % n]);
    edges.push([i, n + i]);
  }
  const bottom = []; for (let i = 0; i < n; i++) bottom.push(i);
  const top = []; for (let i = 0; i < n; i++) top.push(n + i);
  const faces = [bottom, top];
  for (let i = 0; i < n; i++) {
    faces.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
  }
  const baseLetters = 'ABCDEFGH';
  const names = [];
  for (let i = 0; i < n; i++) names.push(baseLetters[i]);
  for (let i = 0; i < n; i++) names.push(baseLetters[i] + "'");
  return buildPolyhedron(v, edges, faces, names);
}

// ============================================================
// 正四面体：边长 a
// ============================================================
export function buildTetrahedron(a) {
  // 正三角形底面在 y=0
  const r = a / Math.sqrt(3);  // 外接圆半径
  const v = [];
  for (let i = 0; i < 3; i++) {
    const t = (Math.PI * 2 * i) / 3 - Math.PI / 2;
    v.push(new THREE.Vector3(r * Math.cos(t), 0, r * Math.sin(t)));
  }
  const h = a * Math.sqrt(2 / 3);  // 正四面体高
  v.push(new THREE.Vector3(0, h, 0));
  const edges = [[0,1],[1,2],[2,0],[0,3],[1,3],[2,3]];
  const faces = [[0,1,2],[0,1,3],[1,2,3],[2,0,3]];
  const names = ['A','B','C','P'];
  return buildPolyhedron(v, edges, faces, names);
}

// ============================================================
// 圆柱 / 圆锥 / 圆台 / 球 - 用 Three.js 内置几何，外加边框
// ============================================================
export function buildCylinder(r, h) {
  const group = new THREE.Group();
  const geom = new THREE.CylinderGeometry(r, r, h, 48);
  geom.translate(0, h / 2, 0);
  group.add(Helpers.faceMesh(geom, COLORS.face, 0.22));

  // 上下底圆边框
  group.add(ringEdge(r, h, COLORS.edge));
  group.add(ringEdge(r, 0, COLORS.edge));

  // 一条母线
  const gen = Helpers.segment(new THREE.Vector3(r, 0, 0), new THREE.Vector3(r, h, 0), COLORS.edge, 2);
  group.add(gen);
  // 旋转轴
  const axis = Helpers.segment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), 0xB8853A, 1.5, true);
  group.add(axis);

  // 关键点
  const vertices = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, h, 0),
    new THREE.Vector3(r, 0, 0),
    new THREE.Vector3(r, h, 0),
  ];
  return { group, vertices, edges: [], faces: [], vertexNames: ['O', "O'", 'A', "A'"] };
}

export function buildCone(r, h) {
  const group = new THREE.Group();
  const geom = new THREE.ConeGeometry(r, h, 48);
  geom.translate(0, h / 2, 0);
  group.add(Helpers.faceMesh(geom, COLORS.face, 0.22));

  group.add(ringEdge(r, 0, COLORS.edge));

  // 母线
  const gen = Helpers.segment(new THREE.Vector3(r, 0, 0), new THREE.Vector3(0, h, 0), COLORS.edge, 2);
  group.add(gen);
  const axis = Helpers.segment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), 0xB8853A, 1.5, true);
  group.add(axis);

  const vertices = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, h, 0),
    new THREE.Vector3(r, 0, 0),
  ];
  return { group, vertices, edges: [], faces: [], vertexNames: ['O', 'P', 'A'] };
}

export function buildConeFrustum(r1, r2, h) {
  const group = new THREE.Group();
  const geom = new THREE.CylinderGeometry(r2, r1, h, 48);
  geom.translate(0, h / 2, 0);
  group.add(Helpers.faceMesh(geom, COLORS.face, 0.22));

  group.add(ringEdge(r1, 0, COLORS.edge));
  group.add(ringEdge(r2, h, COLORS.edge));
  const gen = Helpers.segment(new THREE.Vector3(r1, 0, 0), new THREE.Vector3(r2, h, 0), COLORS.edge, 2);
  group.add(gen);
  const axis = Helpers.segment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0), 0xB8853A, 1.5, true);
  group.add(axis);

  const vertices = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, h, 0),
    new THREE.Vector3(r1, 0, 0),
    new THREE.Vector3(r2, h, 0),
  ];
  return { group, vertices, edges: [], faces: [], vertexNames: ['O', "O'", 'A', "A'"] };
}

export function buildSphere(r) {
  const group = new THREE.Group();
  const geom = new THREE.SphereGeometry(r, 48, 32);
  geom.translate(0, r, 0);
  group.add(Helpers.faceMesh(geom, COLORS.face, 0.20));

  // 经线和纬线
  const wire = new THREE.WireframeGeometry(new THREE.SphereGeometry(r, 16, 12));
  const wireMat = new THREE.LineBasicMaterial({ color: COLORS.edge, transparent: true, opacity: 0.18 });
  const wireMesh = new THREE.LineSegments(wire, wireMat);
  wireMesh.position.y = r;
  group.add(wireMesh);

  // 大圆
  const ring = ringEdge(r, r, COLORS.edge);
  group.add(ring);

  const vertices = [
    new THREE.Vector3(0, r, 0),       // O 球心
    new THREE.Vector3(0, 2 * r, 0),   // 北极
    new THREE.Vector3(0, 0, 0),       // 南极
    new THREE.Vector3(r, r, 0),       // 赤道一点
  ];
  return { group, vertices, edges: [], faces: [], vertexNames: ['O', 'N', 'S', 'A'] };
}

function ringEdge(r, y, color) {
  const segs = 64;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = (Math.PI * 2 * i) / segs;
    pts.push(new THREE.Vector3(r * Math.cos(t), y, r * Math.sin(t)));
  }
  const geom = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.Line(geom, new THREE.LineBasicMaterial({ color, linewidth: 2 }));
}

// ============================================================
// 给多面体生成一个 group（用于 SceneManager.add）
// 如果 input 已经是 group（圆柱等），直接使用
// ============================================================
export function asGroup(buildResult) {
  if (buildResult.group) return buildResult.group;
  return null;
}

// ============================================================
// 几何体类型注册：参数定义、构造函数、公式
// ============================================================
export const SOLIDS = {
  cube: {
    label: '正方体',
    params: [{ key: 'a', label: '边长 a', min: 1, max: 8, step: 0.2, default: 4 }],
    build: (p) => buildCube(p.a),
    info: (p) => ({
      volume: Math.pow(p.a, 3),
      area: 6 * p.a * p.a,
      formula: 'V = a^3, \\quad S = 6a^2',
    }),
  },
  cuboid: {
    label: '长方体',
    params: [
      { key: 'a', label: '长 a', min: 1, max: 8, step: 0.2, default: 5 },
      { key: 'b', label: '宽 b', min: 1, max: 8, step: 0.2, default: 3 },
      { key: 'c', label: '高 c', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildCuboid(p.a, p.b, p.c),
    info: (p) => ({
      volume: p.a * p.b * p.c,
      area: 2 * (p.a * p.b + p.a * p.c + p.b * p.c),
      formula: 'V = abc, \\quad S = 2(ab+ac+bc)',
    }),
  },
  prism3: {
    label: '正三棱柱',
    params: [
      { key: 'a', label: '底边 a', min: 1, max: 6, step: 0.2, default: 3 },
      { key: 'h', label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildPrism(3, p.a, p.h),
    info: (p) => {
      const baseArea = (Math.sqrt(3) / 4) * p.a * p.a;
      return {
        volume: baseArea * p.h,
        area: 2 * baseArea + 3 * p.a * p.h,
        formula: 'V = S_{\\text{底}} \\cdot h = \\dfrac{\\sqrt{3}}{4}a^2 h',
      };
    },
  },
  prism6: {
    label: '正六棱柱',
    params: [
      { key: 'a', label: '底边 a', min: 1, max: 5, step: 0.2, default: 2 },
      { key: 'h', label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildPrism(6, p.a, p.h),
    info: (p) => {
      const baseArea = (3 * Math.sqrt(3) / 2) * p.a * p.a;
      return {
        volume: baseArea * p.h,
        area: 2 * baseArea + 6 * p.a * p.h,
        formula: 'V = \\dfrac{3\\sqrt{3}}{2}a^2 h',
      };
    },
  },
  pyramid3: {
    label: '正三棱锥',
    params: [
      { key: 'a', label: '底边 a', min: 1, max: 6, step: 0.2, default: 3 },
      { key: 'h', label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildPyramid(3, p.a, p.h),
    info: (p) => {
      const baseArea = (Math.sqrt(3) / 4) * p.a * p.a;
      const slantHeight = Math.sqrt(p.h * p.h + p.a * p.a / 12);
      return {
        volume: baseArea * p.h / 3,
        area: baseArea + 3 * 0.5 * p.a * slantHeight,
        formula: 'V = \\dfrac{1}{3} S_{\\text{底}} h = \\dfrac{\\sqrt{3}}{12}a^2 h',
      };
    },
  },
  pyramid4: {
    label: '正四棱锥',
    params: [
      { key: 'a', label: '底边 a', min: 1, max: 6, step: 0.2, default: 4 },
      { key: 'h', label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildPyramid(4, p.a, p.h),
    info: (p) => {
      const baseArea = p.a * p.a;
      const slant = Math.sqrt(p.h * p.h + (p.a / 2) ** 2);
      return {
        volume: baseArea * p.h / 3,
        area: baseArea + 4 * (0.5 * p.a * slant),
        formula: 'V = \\dfrac{1}{3} a^2 h',
      };
    },
  },
  frustum: {
    label: '正四棱台',
    params: [
      { key: 'a1', label: '下底 a₁', min: 2, max: 8, step: 0.2, default: 5 },
      { key: 'a2', label: '上底 a₂', min: 0.5, max: 7, step: 0.2, default: 2 },
      { key: 'h',  label: '高 h',   min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildFrustumPoly(4, p.a1, p.a2, p.h),
    info: (p) => {
      const S1 = p.a1 * p.a1, S2 = p.a2 * p.a2;
      return {
        volume: (S1 + S2 + Math.sqrt(S1 * S2)) * p.h / 3,
        area: S1 + S2 + 2 * (p.a1 + p.a2) * Math.sqrt(p.h * p.h + ((p.a1 - p.a2) / 2) ** 2),
        formula: 'V = \\dfrac{1}{3}(S_1 + S_2 + \\sqrt{S_1 S_2}) h',
      };
    },
  },
  tetra: {
    label: '正四面体',
    params: [
      { key: 'a', label: '棱长 a', min: 1, max: 6, step: 0.2, default: 3 },
    ],
    build: (p) => buildTetrahedron(p.a),
    info: (p) => ({
      volume: (Math.sqrt(2) / 12) * Math.pow(p.a, 3),
      area: Math.sqrt(3) * p.a * p.a,
      formula: 'V = \\dfrac{\\sqrt{2}}{12}a^3, \\quad S = \\sqrt{3}a^2',
    }),
  },
  cylinder: {
    label: '圆柱',
    params: [
      { key: 'r', label: '底面半径 r', min: 0.5, max: 4, step: 0.1, default: 2 },
      { key: 'h', label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildCylinder(p.r, p.h),
    info: (p) => ({
      volume: Math.PI * p.r * p.r * p.h,
      area: 2 * Math.PI * p.r * (p.r + p.h),
      formula: 'V = \\pi r^2 h, \\quad S = 2\\pi r(r + h)',
    }),
  },
  cone: {
    label: '圆锥',
    params: [
      { key: 'r', label: '底面半径 r', min: 0.5, max: 4, step: 0.1, default: 2 },
      { key: 'h', label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildCone(p.r, p.h),
    info: (p) => {
      const l = Math.sqrt(p.r * p.r + p.h * p.h);
      return {
        volume: Math.PI * p.r * p.r * p.h / 3,
        area: Math.PI * p.r * (p.r + l),
        formula: 'V = \\dfrac{1}{3}\\pi r^2 h, \\quad S = \\pi r(r + l)',
      };
    },
  },
  conefrustum: {
    label: '圆台',
    params: [
      { key: 'r1', label: '下底半径 r₁', min: 1, max: 4, step: 0.1, default: 2.5 },
      { key: 'r2', label: '上底半径 r₂', min: 0.3, max: 3, step: 0.1, default: 1 },
      { key: 'h',  label: '高 h', min: 1, max: 8, step: 0.2, default: 4 },
    ],
    build: (p) => buildConeFrustum(p.r1, p.r2, p.h),
    info: (p) => {
      const l = Math.sqrt(p.h * p.h + (p.r1 - p.r2) ** 2);
      return {
        volume: Math.PI * p.h * (p.r1 * p.r1 + p.r2 * p.r2 + p.r1 * p.r2) / 3,
        area: Math.PI * (p.r1 * p.r1 + p.r2 * p.r2 + (p.r1 + p.r2) * l),
        formula: 'V = \\dfrac{\\pi h}{3}(r_1^2 + r_2^2 + r_1 r_2)',
      };
    },
  },
  sphere: {
    label: '球',
    params: [
      { key: 'r', label: '半径 r', min: 0.5, max: 4, step: 0.1, default: 2.5 },
    ],
    build: (p) => buildSphere(p.r),
    info: (p) => ({
      volume: (4 / 3) * Math.PI * Math.pow(p.r, 3),
      area: 4 * Math.PI * p.r * p.r,
      formula: 'V = \\dfrac{4}{3}\\pi r^3, \\quad S = 4\\pi r^2',
    }),
  },
};

// ============================================================
// 把 buildXXX 的结果整体加到场景：包含面/边/顶点/标签
// ============================================================
export function renderSolid(scene, buildResult, options = {}) {
  const { showVertex = true, showLabel = true, showEdge = true, showFace = true, transparent = true } = options;

  // 主体：group
  const main = new THREE.Group();
  if (buildResult.group) {
    if (!showFace || !showEdge) {
      // 过滤
      buildResult.group.children.forEach(c => {
        const isLine = c.type === 'Line' || c.type === 'LineSegments' || c.type === 'LineLoop';
        if (isLine && !showEdge) return;
        if (!isLine && !showFace) return;
        main.add(c.clone());
      });
    } else {
      main.add(buildResult.group);
    }
    if (transparent === false) {
      main.traverse(o => {
        if (o.material && o.material.transparent) o.material.opacity = 0.55;
      });
    } else {
      main.traverse(o => {
        if (o.material && o.material.transparent && o.material.opacity > 0.05 && o.type === 'Mesh') {
          // 保持半透明
        }
      });
    }
  }
  scene.add(main);

  // 顶点 + 标签
  const verts = buildResult.vertices || [];
  const names = buildResult.vertexNames || [];
  for (let i = 0; i < verts.length; i++) {
    if (showVertex) {
      const v = Helpers.vertex(verts[i], 0.075, COLORS.vertex, { index: i, name: names[i], pos: verts[i].clone() });
      scene.add(v);
    }
    if (showLabel && names[i]) {
      scene.addLabel(names[i], verts[i], { offset: new THREE.Vector3(0, 0.18, 0) });
    }
  }
}

export function describeParams(type, params) {
  const def = SOLIDS[type];
  if (!def) return '';
  const parts = def.params.map(p => `${p.label}=${(+params[p.key]).toFixed(1)}`);
  return `${def.label} · ${parts.join(' / ')}`;
}
