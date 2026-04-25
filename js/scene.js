// 场景管理：相机、灯光、坐标轴、HTML 标签层、轨道控制、拾取
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const COLOR = {
  bg: 0xF4F3EE,
  axisX: 0xC0392B,
  axisY: 0x2E7D32,
  axisZ: 0x1565C0,
  edge: 0x1F1E1B,
  vertex: 0x1F1E1B,
  face: 0xC96442,
  highlight: 0xDA7756,
  ground: 0xD4D2C8,
};

export class SceneManager {
  constructor(container, labelLayer) {
    this.container = container;
    this.labelLayer = labelLayer;
    this.labels = [];      // {el, pos:Vector3, type}
    this.dynamicGroup = new THREE.Group();
    this.staticGroup = new THREE.Group();
    this.spinning = false;
    this.axisVisible = true;
    this.pickHandlers = [];
    this.init();
  }

  init() {
    const { container } = this;
    const w = container.clientWidth;
    const h = container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLOR.bg);

    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
    this.camera.position.set(7, 6, 10);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    // 灯光
    const amb = new THREE.AmbientLight(0xFFFFFF, 0.78);
    this.scene.add(amb);
    const dir = new THREE.DirectionalLight(0xFFFFFF, 0.55);
    dir.position.set(8, 12, 6);
    this.scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0xFFE0CC, 0.18);
    dir2.position.set(-6, 4, -4);
    this.scene.add(dir2);

    // 网格地面
    this.grid = new THREE.GridHelper(20, 20, COLOR.ground, COLOR.ground);
    this.grid.material.opacity = 0.45;
    this.grid.material.transparent = true;
    this.grid.position.y = -0.001;
    this.scene.add(this.grid);

    // 坐标轴
    this.axes = this.buildAxes(6);
    this.scene.add(this.axes);

    this.scene.add(this.staticGroup);
    this.scene.add(this.dynamicGroup);

    // 控制器
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 1.5, 0);
    this.controls.update();

    // raycaster
    this.raycaster = new THREE.Raycaster();
    this.raycaster.params.Points = { threshold: 0.18 };
    this.mouse = new THREE.Vector2();

    // 事件
    window.addEventListener('resize', () => this.resize());
    this.renderer.domElement.addEventListener('pointerdown', (e) => this.onPointerDown(e));

    // 启动渲染循环
    this.clock = new THREE.Clock();
    this.animate();
  }

  buildAxes(size) {
    const g = new THREE.Group();
    g.name = 'axes';

    const make = (a, b, color) => {
      const mat = new THREE.LineBasicMaterial({ color, linewidth: 2 });
      const geom = new THREE.BufferGeometry().setFromPoints([a, b]);
      return new THREE.Line(geom, mat);
    };
    g.add(make(new THREE.Vector3(-size, 0, 0), new THREE.Vector3(size, 0, 0), COLOR.axisX));
    g.add(make(new THREE.Vector3(0, -size, 0), new THREE.Vector3(0, size, 0), COLOR.axisY));
    g.add(make(new THREE.Vector3(0, 0, -size), new THREE.Vector3(0, 0, size), COLOR.axisZ));

    // 箭头
    const arrow = (dir, color) => {
      const arr = new THREE.ArrowHelper(dir.clone().normalize(), new THREE.Vector3(0, 0, 0), size, color, 0.32, 0.18);
      arr.line.visible = false;
      return arr;
    };
    g.add(arrow(new THREE.Vector3(1, 0, 0), COLOR.axisX));
    g.add(arrow(new THREE.Vector3(0, 1, 0), COLOR.axisY));
    g.add(arrow(new THREE.Vector3(0, 0, 1), COLOR.axisZ));

    return g;
  }

  setAxisVisible(v) {
    this.axisVisible = v;
    this.axes.visible = v;
    this.grid.visible = v;
  }

  setSpin(v) { this.spinning = v; }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  resetView(target) {
    if (target) this.controls.target.copy(target);
    else this.controls.target.set(0, 1.5, 0);
    this.camera.position.set(7, 6, 10);
    this.controls.update();
  }

  // 添加 / 清空动态对象（每次切换几何体清掉重建）
  add(obj) { this.dynamicGroup.add(obj); }
  remove(obj) { this.dynamicGroup.remove(obj); }
  clear() {
    while (this.dynamicGroup.children.length) {
      const c = this.dynamicGroup.children[0];
      this.disposeDeep(c);
      this.dynamicGroup.remove(c);
    }
    this.clearLabels();
  }

  disposeDeep(obj) {
    obj.traverse?.(child => {
      if (child.geometry) child.geometry.dispose?.();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose?.());
        else child.material.dispose?.();
      }
    });
  }

  // ============================================================
  // HTML 标签层（每帧把 3D 坐标投影到屏幕）
  // ============================================================
  addLabel(text, pos, options = {}) {
    const el = document.createElement('div');
    el.className = 'scene-label' + (options.className ? ' ' + options.className : '');
    el.textContent = text;
    if (options.color) el.style.color = options.color;
    this.labelLayer.appendChild(el);
    const item = { el, pos: pos.clone(), offset: options.offset ?? new THREE.Vector3(0, 0, 0) };
    this.labels.push(item);
    return item;
  }

  clearLabels() {
    this.labels.forEach(l => l.el.remove());
    this.labels = [];
  }

  updateLabels() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    for (const item of this.labels) {
      const v = item.pos.clone().add(item.offset);
      v.project(this.camera);
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      // 视锥外隐藏
      const visible = v.z < 1 && v.z > -1 && x >= -50 && x <= w + 50 && y >= -50 && y <= h + 50;
      item.el.style.display = visible ? 'block' : 'none';
      item.el.style.left = x + 'px';
      item.el.style.top = y + 'px';
    }
  }

  // ============================================================
  // 拾取（用于位置关系模块的鼠标点选）
  // ============================================================
  onPickVertex(handler) { this.pickHandlers.push(handler); }
  clearPickHandlers() { this.pickHandlers = []; }
  onPointerDown(e) {
    if (!this.pickHandlers.length) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const targets = [];
    this.dynamicGroup.traverse(o => { if (o.userData?.pickable) targets.push(o); });
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length) {
      const hit = hits[0];
      this.pickHandlers.forEach(h => h(hit.object.userData));
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = this.clock.getDelta();
    if (this.spinning) {
      this.dynamicGroup.rotation.y += dt * 0.45;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }

  screenshot() {
    return this.renderer.domElement.toDataURL('image/png');
  }
}

// ===========================================================
// 工具函数：常用几何对象构造
// ===========================================================
export const Helpers = {
  // 边线几何体（用 LineSegments 描边）
  edges(geometry, color = COLOR.edge, lineWidth = 1.5) {
    const eg = new THREE.EdgesGeometry(geometry, 1);
    const mat = new THREE.LineBasicMaterial({ color, linewidth: lineWidth });
    return new THREE.LineSegments(eg, mat);
  },

  // 半透明面
  faceMesh(geometry, color = COLOR.face, opacity = 0.32) {
    const mat = new THREE.MeshLambertMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide,
      depthWrite: false,
    });
    return new THREE.Mesh(geometry, mat);
  },

  // 顶点小球
  vertex(pos, radius = 0.07, color = COLOR.vertex, userData = {}) {
    const geom = new THREE.SphereGeometry(radius, 16, 16);
    const mat = new THREE.MeshBasicMaterial({ color });
    const m = new THREE.Mesh(geom, mat);
    m.position.copy(pos);
    m.userData = { pickable: true, type: 'vertex', ...userData };
    return m;
  },

  // 任意两点之间的线段
  segment(a, b, color = COLOR.edge, lineWidth = 2, dashed = false) {
    const geom = new THREE.BufferGeometry().setFromPoints([a, b]);
    const mat = dashed
      ? new THREE.LineDashedMaterial({ color, linewidth: lineWidth, dashSize: 0.18, gapSize: 0.12 })
      : new THREE.LineBasicMaterial({ color, linewidth: lineWidth });
    const line = new THREE.Line(geom, mat);
    if (dashed) line.computeLineDistances();
    return line;
  },

  // 由 3 点定义的三角面（用于平面高亮）
  triangleFace(a, b, c, color = COLOR.highlight, opacity = 0.28) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute([
      a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
    ], 3));
    geom.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide,
      depthWrite: false,
    });
    return new THREE.Mesh(geom, mat);
  },

  // 由若干顶点（顺序）形成的多边形面（凸多边形）
  polygonFace(points, color = COLOR.highlight, opacity = 0.28) {
    const g = new THREE.BufferGeometry();
    const positions = [];
    // 以第一个点扇形三角化
    for (let i = 1; i < points.length - 1; i++) {
      positions.push(points[0].x, points[0].y, points[0].z);
      positions.push(points[i].x, points[i].y, points[i].z);
      positions.push(points[i + 1].x, points[i + 1].y, points[i + 1].z);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
    });
    return new THREE.Mesh(g, mat);
  },

  // 箭头（向量可视化）
  arrow(origin, dirVec, color = COLOR.highlight) {
    const len = dirVec.length();
    if (len < 1e-6) return null;
    const arr = new THREE.ArrowHelper(
      dirVec.clone().normalize(), origin.clone(), len, color, Math.min(0.28, len * 0.18), Math.min(0.16, len * 0.1)
    );
    return arr;
  },
};

export const COLORS = COLOR;
export { THREE };
