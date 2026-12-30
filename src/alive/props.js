// 纸做的布景：海浪、云、风琴折的山、扇折的太阳、彩纸屑。
import * as THREE from 'three';
import { paperMaterial } from '../paper/material.js';
import { rng } from '../paper/papers.js';

// 给普通几何体补上纸材质需要的属性
export function asPaper(geo) {
  const p = geo.attributes.position, aP = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { aP[i * 2] = p.getX(i) * 0.6; aP[i * 2 + 1] = p.getY(i) * 0.6 + p.getZ(i) * 0.3; }
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 2));
  const far = new THREE.BufferAttribute(new Float32Array(p.count * 4).fill(9), 4);
  geo.setAttribute('aE0', far); geo.setAttribute('aE1', far);
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  return geo;
}

export function prop(geo, color, opts = {}) {
  const m = new THREE.Mesh(asPaper(geo), paperMaterial({ up: color, down: color, trans: 0.2, ...opts }));
  m.castShadow = opts.cast !== false; m.receiveShadow = true;
  return m;
}
export const tint = (mesh, color) => { mesh.material.userData.u.uUp.value.set(color); mesh.material.userData.u.uDown.value.set(color); };

const extrude = (shape, depth = 0.035) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });

// 一条剪出浪尖的纸
export function wave(width, height, { amp = 0.12, len = 0.6, seed = 1, color = '#2f7fc4' } = {}) {
  const r = rng(seed), s = new THREE.Shape(), n = Math.ceil(width / len), x0 = (-n * len) / 2, step = 14;
  s.moveTo(x0, -height);
  const ph = r() * 6;
  for (let i = 0; i < n; i++) for (let j = 0; j <= step; j++) {
    const u = j / step, x = x0 + (i + u) * len;
    s.lineTo(x, amp * (0.9 - 1.5 * Math.sin(u * Math.PI) ** 0.8) + amp * 0.5 * Math.sin(x * 0.9 + ph));
  }
  s.lineTo(x0 + n * len, -height);
  return prop(extrude(s), color);
}

// 上圆下平的云
export function cloud(w, { seed = 1, color = '#ffffff' } = {}) {
  const r = rng(seed), n = 4 + Math.floor(r() * 2), c = [];
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, R = (0.16 + 0.17 * Math.sin(u * Math.PI)) * w * (0.85 + r() * 0.3); c.push([(u - 0.5) * w * 0.86, R]); }
  const top = (x) => c.reduce((m, [a, R]) => { const d = R * R - (x - a) * (x - a); return d > 0 ? Math.max(m, Math.sqrt(d)) : m; }, 0);
  const s = new THREE.Shape(), N = 90, a = c[0][0] - c[0][1], b = c[n - 1][0] + c[n - 1][1];
  s.moveTo(a, 0);
  for (let i = 1; i < N; i++) { const x = a + ((b - a) * i) / N; s.lineTo(x, top(x)); }
  s.lineTo(b, 0); s.quadraticCurveTo(b, -0.05 * w, b - 0.08 * w, -0.05 * w); s.lineTo(a + 0.08 * w, -0.05 * w); s.quadraticCurveTo(a, -0.05 * w, a, 0);
  return prop(extrude(s, 0.03), color);
}

// 风琴折：一长条纸来回折，剪出山的轮廓。每一褶一明一暗，不用画阴影就有山的样子
export function pleats(width, n, heightAt, { depth = 0.16, base = -4, color = '#2f7f86' } = {}) {
  const pos = [], nor = [];
  const P = (i) => { const x = -width / 2 + (width * i) / n; return [x, heightAt(x), i % 2 ? depth : -depth]; };
  for (let i = 0; i < n; i++) {
    const a = P(i), b = P(i + 1), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), N = [-dz / L, 0, dx / L];
    pos.push(a[0], base, a[2], b[0], base, b[2], b[0], b[1], b[2], a[0], base, a[2], b[0], b[1], b[2], a[0], a[1], a[2]);
    for (let k = 0; k < 6; k++) nor.push(...N);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return prop(g, color);
}

// 扇折圆花：太阳和月亮
export function fan(R, n = 36, { depth = 0.12, color = '#f2583e', hole = 0.0 } = {}) {
  const pos = [], v = (i, r) => { const a = (i / (2 * n)) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, (i % 2 ? depth : -depth) * (r / R) + (r === R ? 0 : 0.06)]; };
  for (let i = 0; i < 2 * n; i++) {
    const a = v(i, R), b = v(i + 1, R), c = v(i + 1, R * hole + 0.001), d = v(i, R * hole + 0.001);
    pos.push(...d, ...a, ...b, ...d, ...b, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return prop(g, color);
}

// 中间挖了一个不规则洞的大纸，一层套一层就是“隧道书”
export function frame(size, hole, { seed = 1, color = '#3c86a0', wob = 0.08 } = {}) {
  const s = new THREE.Shape([[-size, -size], [size, -size], [size, size], [-size, size]].map((p) => new THREE.Vector2(...p)));
  const r = rng(seed), k = [2, 3, 5, 7].map((n) => [n, r() * 6, r() * wob / Math.sqrt(n / 2)]);
  const pts = Array.from({ length: 140 }, (_, i) => {
    const a = -(i / 140) * Math.PI * 2, q = 1 + k.reduce((t, [n, p, m]) => t + m * Math.sin(n * a + p), 0);
    return new THREE.Vector2(hole.x + Math.cos(a) * hole.rx * q, hole.y + Math.sin(a) * hole.ry * q);
  });
  s.holes.push(new THREE.Path(pts));
  return prop(extrude(s, 0.05), color);
}

export function thread(len) {
  const g = new THREE.CylinderGeometry(0.0045, 0.0045, len, 5); g.translate(0, len / 2, 0);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
}

const heartShape = () => { const s = new THREE.Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-1.5, 0.1, -0.9, 1.1, 0, 0.45); s.bezierCurveTo(0.9, 1.1, 1.5, 0.1, 0, -0.9); return s; };
const dropShape = () => { const s = new THREE.Shape(); s.moveTo(0, 1.2); s.bezierCurveTo(0.25, 0.5, 0.75, 0.2, 0.75, -0.3); s.absarc(0, -0.3, 0.75, 0, Math.PI, true); s.bezierCurveTo(-0.75, 0.2, -0.25, 0.5, 0, 1.2); return s; };
const flakeShape = () => { const s = new THREE.Shape(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = [1, 0.42, 0.7, 0.42][i % 4]; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return s; };
export const SHAPES = { heart: heartShape, drop: dropShape, flake: flakeShape };

// 彩纸屑：落下来时翻转、左右飘
export class Confetti {
  constructor(n = 90) {
    this.n = n;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.075), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), n);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.d = [];
  }
  burst(center, spread, colors) {
    this.mesh.visible = true; this.age = 0;
    const c = new THREE.Color();
    this.d = Array.from({ length: this.n }, (_, i) => {
      this.mesh.setColorAt(i, c.set(colors[i % colors.length]));
      const a = Math.random() * 6.283, v = 0.6 + Math.random() * 1.9;
      return { p: center.clone(), v: new THREE.Vector3(Math.cos(a) * v * spread, 1.2 + Math.random() * 2.2, Math.sin(a) * v * 0.45 + 0.3), a: new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0), w: 3 + Math.random() * 7, f: Math.random() * 6 };
    });
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    if (!this.mesh.visible) return;
    this.age += dt;
    const m = _m, q = _q, e = _e;
    this.d.forEach((o, i) => {
      o.v.multiplyScalar(Math.exp(-dt * 1.5)); o.v.y -= dt * 1.7;
      o.p.addScaledVector(o.v, dt); o.p.x += Math.sin(this.age * 3 + o.f) * dt * 0.35;
      if (o.p.z < 0.06) o.p.z = 0.06;
      o.a.x += o.w * dt; o.a.y += o.w * 0.6 * dt;
      const s = Math.max(0, 1 - Math.max(0, this.age - 2.6) / 1.2);
      m.compose(o.p, q.setFromEuler(e.set(o.a.x, o.a.y, o.f)), _s.setScalar(s));
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.age > 3.9) this.mesh.visible = false;
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();

export function disposeTree(o) { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); }); }
