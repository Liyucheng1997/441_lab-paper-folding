// 首页的纸剧场：一层层剪开的纸叠成的“隧道书”，所有作品都住在里面。
// 还没学的作品是白纸，学会之后染上你选的纸。
import * as THREE from 'three';
import { makeRenderer } from '../engine/stage.js';
import { Actor } from './actor.js';
import { finalOf } from '../lessons.js';
import { store, theme } from '../store.js';
import { mix } from '../paper/papers.js';
import { frame, pleats, wave, cloud, fan, thread, prop, tint, disposeTree, SHAPES } from './props.js';

const FOV = 26, CAM = 14, TAN = Math.tan((FOV * Math.PI) / 360);
const halfH = (z) => (CAM - z) * TAN;

const DAY = {
  sky: ['#f9e7c4', '#a9dcd3', '#5fb4bd', '#2b8199', '#15536f'], sun: '#f2553a', hills: ['#5aa79f', '#2f8285', '#1f6470'], sea: ['#7cc4d4', '#4aa6cf', '#2f83c0', '#2566ab', '#1c4c8c', '#163c74'],
  shore: '#f7b93e', shore2: '#ee8f3a', cloud: '#ffffff', key: ['#fff1dc', 2.15], hemi: ['#ffffff', '#cfd6ee', 1.4], white: ['#ffffff', '#f3f5f8'],
};
const NIGHT = {
  sky: ['#6a62b4', '#453f92', '#2e2c74', '#1c1d55', '#11133b'], sun: '#ffe2a0', hills: ['#3b3785', '#2a2a6c', '#1e2056'], sea: ['#3a5aa6', '#2d4890', '#24397b', '#1c2c66', '#162252', '#101a42'],
  shore: '#3a2f6e', shore2: '#2c2559', cloud: '#8d8fd2', key: ['#cdd4ff', 1.75], hemi: ['#aeb4ff', '#2c2a5c', 1.35], white: ['#eef0ff', '#d9dcf6'],
};

// 位置：x、y 是所在深度可见范围的 -1..1；size 是世界单位；w 宽屏，t 竖屏
const CAST = [
  { id: 'crane', w: [0.2, 0.27, 1.4, 2.5], t: [0.1, 0.0, 1.4, 1.35], mode: 'fly' },
  { id: 'plane', w: [0.74, 0.7, 0.4, 1.25], t: [0.72, 0.06, 0.4, 0.7], mode: 'fly' },
  { id: 'cut-butterfly', w: [-0.02, -0.2, 2.2, 0.62], t: [-0.6, -0.27, 2, 0.4], mode: 'fly' },
  { id: 'boat', w: [0.14, 0.1, -0.15, 1.7], t: [0.0, 0.2, -0.15, 1.2], mode: 'ride' },
  { id: 'whale', w: [0.46, 0.17, 0.45, 1.35], t: [0.6, 0.3, 0.45, 0.9], mode: 'ride' },
  { id: 'swan', w: [-0.2, 0.24, 1.05, 1.1], t: [-0.6, 0.36, 1.05, 0.75], mode: 'ride' },
  { id: 'cut-dolls', w: [0.78, -0.17, -2.3, 2.1], t: [0.55, -0.26, -2.3, 1.1], mode: 'sit' },
  { id: 'cat', w: [0.89, -0.47, 2.75, 0.8], t: [0.78, -0.76, 2.75, 0.44], mode: 'sit' },
  { id: 'dog', w: [0.7, -0.62, 2.9, 0.86], t: [0.34, -0.78, 2.95, 0.46], mode: 'sit' },
  { id: 'cup', w: [-0.67, -0.6, 2.8, 0.54], t: [-0.36, -0.8, 2.8, 0.32], mode: 'sit' },
  { id: 'fortune', w: [-0.88, -0.5, 2.7, 0.76], t: [-0.76, -0.76, 2.7, 0.44], mode: 'sit' },
  { id: 'heart', w: [-0.42, -0.46, 1.9, 0.5], t: [-0.08, -0.6, 2.2, 0.26], mode: 'fly' },
  { id: 'cut-star', w: [0.56, 0.66, -1.2, 0.72], t: [0.5, 0.22, -1.2, 0.4], mode: 'hang' },
  { id: 'cut-snow', w: [0.13, 0.62, -0.6, 0.74], t: [0.56, 0.44, -0.6, 0.34], mode: 'hang' },
  { id: 'cut-window', w: [0.9, 0.16, 0.6, 1.0], t: [0.88, -0.16, 0.6, 0.46], mode: 'hang' },
  { id: 'cut-heart', w: [0.93, 0.56, 1.0, 0.62], t: [0.86, 0.4, 1, 0.32], mode: 'hang' },
  { id: 'cut-rosette', w: [0.37, 0.66, -0.9, 0.74], t: [-0.84, -0.06, 1.2, 0.42], mode: 'hang' },
  { id: 'cut-xi', w: [-0.13, 0.5, 0.4, 0.62], t: [0.82, 0.24, 0.4, 0.32], mode: 'hang' },
];

export class World {
  constructor(el, { onHover, onPick, lite } = {}) {
    this.el = el; this.onHover = onHover || (() => {}); this.onPick = onPick || (() => {});
    this.renderer = makeRenderer({ alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 40);
    this.T = 0; this.mouse = { x: 0, y: 0, cx: 0, cy: 0, sx: -1, sy: -1 }; this.scroll = 0; this.actors = []; this.tick = []; this.paint = [];
    this.lite = lite;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.4);
    this.key = new THREE.DirectionalLight(0xffffff, 2.1);
    this.key.position.set(-4.6, 6.4, 13);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 4; this.key.shadow.bias = -0.0012; this.key.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.key, this.key.target);

    this.mode = theme.night ? 1 : 0; this.goal = this.mode;
    this.onTheme = () => { this.goal = theme.night ? 1 : 0; };
    window.addEventListener('themechange', this.onTheme);

    this.resize(true);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    this.bind();
    this.visible = true;
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }); this.io.observe(el);
    this.last = performance.now();
    const loop = (now) => { this.raf = requestAnimationFrame(loop); const dt = Math.max(0, now - this.last) / 1000; this.last = now; if (this.visible) { this.adapt(dt); this.update(Math.min(0.05, dt)); } };
    this.raf = requestAnimationFrame(loop);
  }

  adapt(dt) {
    if (dt > 0.2) return;
    this.slow = dt > 0.03 ? (this.slow || 0) + 1 : Math.max(0, (this.slow || 0) - 1);
    if (this.slow > 45 && this.renderer.getPixelRatio() > 1) { this.slow = 0; this.renderer.setPixelRatio(Math.max(1, this.renderer.getPixelRatio() - 0.5)); this.resize(); }
  }

  // 颜色登记：每样东西记住白天和晚上各是什么颜色，切换时一起渐变
  color(mesh, pick) { this.paint.push([mesh, pick(DAY), pick(NIGHT)]); return mesh; }

  build() {
    const tall = this.tall, W = halfH(-6) * Math.max(this.aspect, 1) * 2.6, S = this.scene;
    if (this.set) { S.remove(this.set); disposeTree(this.set); }
    this.set = new THREE.Group(); S.add(this.set);
    this.tick = []; this.paint = [];
    const add = (m) => { this.set.add(m); return m; }, at = (nx, ny, z) => new THREE.Vector3(nx * halfH(z) * this.aspect, ny * halfH(z), z);
    const cx = tall ? 0.1 : 0.42, cy = tall ? -0.12 : 0.2;

    // 天空：四张剪了洞的纸，越靠前洞越大、颜色越深
    const back = add(this.color(prop(new THREE.PlaneGeometry(W * 2, W * 2), '#fff', { cast: false }), (p) => p.sky[0]));
    back.position.z = -8.4;
    const rx = tall ? 2.0 : 2.7, ry = tall ? 1.75 : 1.95;
    [[1, 1.0, -7.6], [2, 1.42, -6.6], [3, 1.92, -5.6], [4, 2.6, -4.5]].forEach(([c, k, z], i) => {
      const o = at(cx, cy, z);
      const f = add(this.color(frame(W * 1.6, { x: 0, y: 0, rx: rx * k * (halfH(z) / halfH(-7.6)), ry: ry * k * (halfH(z) / halfH(-7.6)) }, { seed: 4 + i * 3, wob: 0.13 }), (p) => p.sky[c]));
      f.position.copy(o);
      this.tick.push((T) => { f.position.x = o.x + Math.sin(T * 0.13 + i) * 0.08; f.position.y = o.y + Math.cos(T * 0.17 + i * 2) * 0.05; });
    });
    const sun = add(this.color(fan(tall ? 1.15 : 1.5, 30, { depth: 0.13 }), (p) => p.sun)); this.sun = sun;
    sun.position.copy(at(cx + (tall ? 0.05 : 0.07), cy + 0.08, -8));
    this.tick.push((T) => { sun.rotation.z = T * 0.05; });

    // 群山
    const mount = (list, w) => (x) => list.reduce((m, [c, h, s]) => Math.max(m, h * Math.max(0, 1 - Math.abs(x / w - c) / s)), 0) ;
    [[0, -5.05, [[0.1, 2.3, 0.2], [0.24, 1.6, 0.14], [-0.02, 1.4, 0.15], [0.4, 2.0, 0.17], [-0.25, 1.5, 0.2], [-0.44, 1.9, 0.18]], 72, -0.42],
      [1, -3.9, [[0.02, 1.0, 0.16], [0.3, 1.75, 0.18], [0.45, 1.3, 0.15], [-0.18, 1.35, 0.17], [-0.38, 1.7, 0.2]], 64, -0.47]].forEach(([c, z, list, n, y], i) => {
      const w = halfH(z) * Math.max(this.aspect, 1) * 2.7, k = tall ? 0.62 : 1;
      const m = add(this.color(pleats(w, n, mount(list.map(([a, h, s]) => [a, h * k, s]), w), { depth: 0.13 }), (p) => p.hills[c]));
      m.position.set(0, y * halfH(z), z);
      this.tick.push((T) => { m.position.x = Math.sin(T * 0.1 + i) * 0.03; });
    });
    // 小人站的近山
    { const z = -2.7, w = halfH(z) * Math.max(this.aspect, 1) * 2.6, hx = tall ? 0.21 : 0.3; const m = add(this.color(pleats(w, 58, (x) => 0.55 * Math.cos(Math.min(1.57, Math.abs(x / w - hx) * 6)) + 0.25 * Math.cos(Math.min(1.57, Math.abs(x / w + 0.32) * 7)), { depth: 0.1 }), (p) => p.hills[2])); m.position.set(0, (tall ? -0.41 : -0.4) * halfH(z), z); }

    // 云
    const clouds = tall ? [[-0.7, -0.02, -3.4, 1.2], [0.85, -0.2, -3, 1.0], [-0.1, 0.22, -4.2, 0.9]] : [[0.02, 0.22, -3.6, 1.7], [0.66, 0.36, -3.0, 1.35], [1.02, -0.06, -3.3, 1.5], [-0.35, 0.86, -2.4, 1.5]];
    clouds.forEach(([x, y, z, w], i) => {
      const c = add(this.color(cloud(w, { seed: i + 5 }), (p) => p.cloud)), o = at(x, y, z), th = thread(8); c.add(th);
      this.tick.push((T) => c.position.set(o.x + 0.28 * Math.sin(T * 0.14 + i * 1.9), o.y + 0.05 * Math.sin(T * 0.6 + i), z));
    });

    // 海：六条浪
    [-1.0, -0.45, 0.12, 0.75, 1.4, 2.0].forEach((z, i) => {
      const w = add(this.color(wave(halfH(z) * Math.max(this.aspect, 1) * 2.7, 4, { amp: 0.085, len: 0.5 + i * 0.05, seed: i + 2 }), (p) => p.sea[i]));
      const y = (-0.45 - i * (tall ? 0.062 : 0.072)) * halfH(z);
      this.tick.push((T) => w.position.set(Math.sin(T * (0.42 + i * 0.05) + i * 1.7) * 0.16, y + 0.035 * Math.sin(T * 1.1 + i * 1.2), z));
    });

    // 船、鲸鱼、天鹅要坐在自己前面那条浪上
    const Z = [-1.0, -0.45, 0.12, 0.75, 1.4, 2.0], crest = Z.map((z, i) => (-0.45 - i * (tall ? 0.062 : 0.072)) * halfH(z) + 0.03);
    this.rideY = (z) => { const i = Math.max(0, Z.findIndex((q) => q > z)); return crest[i] * (halfH(z) / halfH(Z[i])); };

    // 前景两岸
    const shore = (dir, z, h, reach, seed) => {
      const s = new THREE.Shape(), E = halfH(z) * this.aspect, L = reach * E, n = 60;
      s.moveTo(E + 2.5, -4); s.lineTo(E + 2.5, h);
      for (let i = 0; i <= n; i++) { const u = i / n; s.lineTo(E - u * L, h * (0.5 + 0.5 * Math.cos(Math.PI * u)) + 0.05 * Math.sin(u * 9 + seed) - 1.8 * u * u * u * u); }
      s.lineTo(E - L, -4);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 40 });
      if (dir < 0) { g.scale(-1, 1, 1); const ix = g.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); }
      const m = add(this.color(prop(g, '#fff'), (p) => (seed ? p.shore2 : p.shore)));
      m.position.set(0, -halfH(z), z);
    };
    shore(1, 2.4, tall ? 0.66 : 1.5, tall ? 1.0 : 0.72, 0); shore(1, 3.0, tall ? 0.16 : 0.86, tall ? 0.9 : 1.0, 1);
    shore(-1, 2.35, tall ? 0.56 : 1.4, tall ? 0.95 : 0.66, 0); shore(-1, 3.05, tall ? 0.12 : 0.72, tall ? 0.8 : 0.9, 1);

    // 夜里的星星
    const stars = new THREE.InstancedMesh(new THREE.ShapeGeometry(SHAPES.flake()), new THREE.MeshBasicMaterial({ color: '#fff3cf' }), 60);
    for (let i = 0; i < 60; i++) { const z = -4.35, a = (i * 0.618) % 1, b = (i * 0.377) % 1; const p = at(a * 2.2 - 1.1, b * 1.15 - 0.1, z), near = Math.hypot((p.x - at(cx, 0, z).x) / 2.9, (p.y - cy * halfH(z)) / 2.3) < 1; const s = near ? 0 : 0.016 + 0.03 * ((i * 0.23) % 1); stars.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s))); }
    add(stars); this.stars = stars;

    // 远处的鹤群：共用同一个折好的鹤
    if (!this.flock) {
      const F = finalOf('crane');
      this.flock = Array.from({ length: this.lite ? 3 : 5 }, (_, i) => { const a = new Actor({ id: 'crane', faces: F.faces, paper: F.paper, look: { up: '#fff', down: '#fff' }, detail: 0.4 }); a.phase = i * 0.7; S.add(a.root); return a; });
    }
    this.paint.push([{ flock: 1 }, '#ffffff', '#cfd3ff']);
    this.applyMode(this.mode);
    this.renderer.compile(S, this.camera);
  }

  // 演员一个一个进场，不让首屏卡住
  async cast() {
    for (const c of CAST) {
      if (this.dead) return;
      const F = finalOf(c.id), isDone = store.isDone(c.id);
      const a = new Actor({ id: c.id, faces: F.faces, paper: F.paper, cutMap: F.cutMap, detail: 0.7 });
      a.cfg = c; a.done = isDone; a.born = this.T; a.k = 1; a.phase = this.actors.length * 1.7;
      a.scale = 1; a.paper.mesh.material.userData.u.uGlow.value = 0;
      this.actors.push(a); this.scene.add(a.root);
      if (c.mode === 'hang') { a.th = thread(7); a.th.material.opacity = this.tall ? 0.22 : 0.5; this.scene.add(a.th); }
      this.dress(a);
      await new Promise((r) => setTimeout(r, 24));
    }
  }
  dress(a) {
    const P = this.mode > 0.5 ? NIGHT : DAY;
    a.setLook(a.done ? store.look(a.id) : { up: P.white[0], down: P.white[1], pattern: 'plain' });
    a.mat.userData.u.uGlow.value = this.mode > 0.5 ? (a.done ? 0.16 : 0.1) : 0;
  }

  applyMode(m) {
    const u = m * m * (3 - 2 * m), hex = (a, b) => mix(a, b, u);
    for (const [mesh, d, n] of this.paint) { const c = hex(d, n); if (mesh.flock) this.flock.forEach((f) => f.setLook({ up: c, down: c })); else tint(mesh, c); }
    this.key.color.set(hex(DAY.key[0], NIGHT.key[0])); this.key.intensity = DAY.key[1] + (NIGHT.key[1] - DAY.key[1]) * u;
    this.hemi.color.set(hex(DAY.hemi[0], NIGHT.hemi[0])); this.hemi.groundColor.set(hex(DAY.hemi[1], NIGHT.hemi[1])); this.hemi.intensity = DAY.hemi[2] + (NIGHT.hemi[2] - DAY.hemi[2]) * u;
    if (this.sun) this.sun.material.userData.u.uGlow.value = 0.42 * u;
    if (this.stars) { this.stars.visible = u > 0.05; this.stars.material.opacity = u; this.stars.material.transparent = true; }
  }

  resize(first) {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.w = w; this.h = h; this.aspect = w / h;
    const tall = this.aspect < 0.95;
    this.renderer.setSize(w, h);
    this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix();
    const c = this.key.shadow.camera, hw = halfH(-4) * Math.max(1, this.aspect) * 0.95 + 1;
    c.left = -hw - 2; c.right = hw; c.top = halfH(-4) + 4; c.bottom = -halfH(-4) - 1.5; c.near = 1; c.far = 40; c.updateProjectionMatrix();
    if (first || tall !== this.tall || Math.abs(this.aspect - this.builtAspect) > 0.12) { this.tall = tall; this.builtAspect = this.aspect; this.build(); }
  }

  bind() {
    const cv = this.renderer.domElement;
    this.onMove = (e) => { const r = this.el.getBoundingClientRect(); this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.mouse.y = -(((e.clientY - r.top) / r.height) * 2 - 1); if (e.target === cv) { this.mouse.sx = e.clientX - r.left; this.mouse.sy = e.clientY - r.top; } else this.mouse.sx = -1; };
    window.addEventListener('pointermove', this.onMove);
    let down = null;
    cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; this.onMove(e); });
    cv.addEventListener('click', (e) => { this.onMove(e); if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; const a = this.pick(); if (a) this.onPick(a.id); });
  }
  pick() {
    if (this.mouse.sx < 0) return null;
    let best = null;
    for (const a of this.actors) {
      const p = a.root.getWorldPosition(_v), d = this.camera.position.distanceTo(p); p.project(this.camera);
      const x = (p.x * 0.5 + 0.5) * this.w, y = (-p.y * 0.5 + 0.5) * this.h, r = ((a.size * 0.5) / (d * TAN)) * (this.h / 2) + 10;
      const q = Math.hypot(x - this.mouse.sx, y - this.mouse.sy);
      a.sx = x; a.sy = y; a.sr = r;
      if (q < r && (!best || q / r < best.q)) best = { a, q: q / r };
    }
    return best && best.a;
  }

  update(dt) {
    this.T += dt;
    const T = this.T, m = this.mouse;
    if (this.mode !== this.goal) {
      const was = this.mode > 0.5; this.mode += Math.sign(this.goal - this.mode) * Math.min(Math.abs(this.goal - this.mode), dt * 1.1);
      this.applyMode(this.mode);
      if (was !== this.mode > 0.5) this.actors.forEach((a) => this.dress(a));
    }
    this.tick.forEach((f) => f(T));
    // 视差：镜头跟着鼠标轻轻挪，前后层就错开了
    const a = 1 - Math.exp(-dt * 3);
    m.cx += (m.x - m.cx) * a; m.cy += (m.y - m.cy) * a;
    const intro = Math.exp(-T * 1.5);
    this.camera.position.set(m.cx * 0.7, m.cy * 0.12 + this.scroll * 1.6 + 0.16, CAM + intro * 2.2);
    this.camera.lookAt(m.cx * 0.12, this.scroll * 1.1, -2);
    this.camera.updateMatrixWorld();

    const hot = this.pick();
    if (hot !== this.hot) { this.hot = hot; this.el.style.cursor = hot ? 'pointer' : ''; }
    this.onHover(hot);

    for (const A of this.actors) {
      const c = A.cfg, [nx, ny, z, size] = this.tall ? c.t : c.w, hw = halfH(z) * this.aspect;
      let x = nx * hw, y = ny * halfH(z);
      A.size = size;
      const born = Math.min(1, (T - A.born) / 1.1), e = 1 - (1 - born) ** 3;
      A.k += ((A === hot ? 1.35 : 1) - A.k) * (1 - Math.exp(-dt * 8));
      A.scale += ((A === hot ? 1.13 : 1) - A.scale) * (1 - Math.exp(-dt * 10));
      const over = born < 1 ? 1 + 0.25 * Math.sin(born * Math.PI) : 1;
      if (c.mode === 'fly') { x += 0.16 * Math.sin(T * 0.4 + A.phase) + (1 - e) * 5; y += 0.1 * Math.sin(T * 0.53 + A.phase) + (1 - e) * 1.4; }
      if (c.mode === 'ride') { x += 0.1 * Math.sin(T * 0.42 + A.phase); y = this.rideY(z) + size * ny + 0.035 * Math.sin(T * 1.1 + A.phase) - (1 - e) * 1.6; }
      if (c.mode === 'hang') y += (1 - e) * 4;
      if (c.mode === 'sit') y += 0;
      A.root.position.set(x, y, z);
      A.root.scale.setScalar(Math.max(0.001, (size / A.extent) * A.scale * (c.mode === 'sit' ? e * over : 1)));
      A.update(T, A.k, 1);
      if (A.th) A.th.position.set(x, y + size * 0.45, z - 0.01);
    }
    // 鹤群从天边飞过
    this.flock.forEach((f, i) => {
      const L = 11 + this.aspect * 4, u = ((T * 0.42 + 3 - [0, 0.9, 0.9, 1.9, 1.9][i]) % L) - L / 2 + 0.5, z = -3.2 - (i % 2) * 0.35;
      f.root.position.set(u + (this.tall ? 0 : 1), (this.tall ? 0.08 : 0.5) * halfH(z) + [0, 0.42, -0.34, 0.8, -0.62][i] * 0.7 + 0.12 * Math.sin(T * 0.8 + i), z);
      f.root.scale.setScalar(Math.max(0.001, Math.min(1, (u - (this.tall ? -2 : -0.6)) * 0.9) * (this.tall ? 0.42 : 0.6)) / f.extent);
      f.update(T * 1.2, 1, 1);
    });
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect();
    window.removeEventListener('pointermove', this.onMove); window.removeEventListener('themechange', this.onTheme);
    this.actors.forEach((a) => a.dispose()); this.flock.forEach((a) => a.dispose()); disposeTree(this.scene);
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
const _v = new THREE.Vector3();
