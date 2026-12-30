// 每个作品折好之后“活过来”的动法。坐标用模型折完那一刻的坐标（x 右、y 上、z 朝向观众）。
//   part(f)            把一片纸归到某个部件
//   pose(M, T, k)      给部件一个矩阵（T 秒，k 是动作幅度 0..1，悬停时会超过 1）
//   warp(v, part, …)   逐顶点弯曲
//   move(o, T, k)      整体的位移、转动（单位：作品自身大小）
//   orient             活过来之后的朝向（欧拉角或矩阵）
//   split              需要在哪些位置再折一次
//   face               画上去的五官
import * as THREE from 'three';
import { rotLine, rotZ } from '../engine/fold.js';

const { sin, cos, abs, max, min, PI, hypot } = Math;
const K = 1 - Math.SQRT1_2;
const M4 = () => new THREE.Matrix4();
const rotXAt = (y, a) => M4().makeTranslation(0, y, 0).multiply(M4().makeRotationX(a)).multiply(M4().makeTranslation(0, -y, 0));
// 绕折线把纸片掀起来：lift > 0 时，flapSide 一侧朝观众抬起
const lift = (p, q, flapSide, a) => {
  const s = (flapSide[0] - p[0]) * -(q[1] - p[1]) + (flapSide[1] - p[1]) * (q[0] - p[0]);
  return rotLine(p, q, s > 0 ? a : -a);
};
// 大部分时间安静，偶尔抖一下
const twitch = (T, period, phase = 0) => { const u = ((T + phase) % period) / 0.5; return u < 1 ? sin(u * PI * 3) * (1 - u) : 0; };
export const blink = (T, phase = 0) => { const u = (T + phase) % 3.7; return u < 0.16 ? 0.12 : u > 0.34 && u < 0.46 ? 0.3 : 1; };

// 以 F 为前进方向、U 为上方的朝向；纸飞机的机头是 +y，背是 +x
export const heading = (F, U) => {
  const f = F.clone().normalize(), z = U.clone().cross(f).normalize(), u = f.clone().cross(z);
  return M4().makeBasis(u, f, z);
};

const ring = (T, r) => new THREE.Vector3(cos(T) * r, sin(T * 2) * r * 0.35, sin(T) * r * 0.55);

export const RIGS = {
  dog: {
    size: 1, h: 0.2,
    part: (f) => (f.tags.has('earL') ? 'L' : f.tags.has('earR') ? 'R' : 'body'),
    pose(M, T, k) {
      const a = 0.42 + 0.2 * sin(T * 2.6), b = twitch(T, 4.2);
      M.L = lift([-0.3, 0], [-0.8, -0.2], [-0.7, -0.4], k * (a + b * 0.5));
      M.R = lift([0.3, 0], [0.8, -0.2], [0.7, -0.4], k * (a + 0.12 * sin(T * 2.6 + 1)));
    },
    move(o, T, k) { o.r.z = k * (0.09 * sin(T * 1.3) + 0.05 * sin(T * 0.7)); o.p.y = k * 0.05 * abs(sin(T * 2.6)); o.r.y = k * 0.22 * sin(T * 0.9); },
    face: [
      { k: 'eye', x: -0.2, y: -0.22, r: 0.05 }, { k: 'eye', x: 0.2, y: -0.22, r: 0.05 },
      { k: 'nose', x: 0, y: -0.475, w: 0.085, h: 0.055 }, { k: 'tongue', x: 0, y: -0.64, w: 0.06, h: 0.12 },
      { k: 'cheek', x: -0.33, y: -0.36, r: 0.055 }, { k: 'cheek', x: 0.33, y: -0.36, r: 0.055 },
    ],
  },
  cat: {
    size: 1, h: 0.2,
    part: (f) => (f.tags.has('earL') ? 'L' : f.tags.has('earR') ? 'R' : 'body'),
    pose(M, T, k) {
      M.R = lift([0, 0], [-0.634, 0.366], [-0.5, 0.7], -k * (0.1 + 0.42 * abs(twitch(T, 3.1))));
      M.L = lift([0, 0], [0.634, 0.366], [0.5, 0.7], -k * (0.1 + 0.42 * abs(twitch(T, 3.1, 1.2))));
    },
    move(o, T, k) { o.r.z = k * 0.1 * sin(T * 0.9); o.r.y = k * 0.28 * sin(T * 0.6); o.p.y = k * 0.025 * sin(T * 1.8); },
    face: [
      { k: 'eye', x: -0.21, y: 0.37, r: 0.055, cat: 1 }, { k: 'eye', x: 0.21, y: 0.37, r: 0.055, cat: 1 },
      { k: 'nose', x: 0, y: 0.25, w: 0.045, h: 0.032, pink: 1 }, { k: 'mouth', x: 0, y: 0.2 },
      { k: 'whisker', x: -0.2, y: 0.235, a: 0.14, l: -0.26 }, { k: 'whisker', x: -0.2, y: 0.2, a: -0.1, l: -0.24 },
      { k: 'whisker', x: 0.2, y: 0.235, a: -0.14, l: 0.26 }, { k: 'whisker', x: 0.2, y: 0.2, a: 0.1, l: 0.24 },
    ],
  },
  cup: {
    size: 0.8, h: 0.06, set: 'cup',
    part: (f) => (f.c[1] > 0 && !f.tags.has('side') ? 'back' : 'front'),
    warp(v, part, T, k) {
      const y = max(0, v[1]) / 0.586, w = 0.243 + 0.171 * y;
      v[2] += (part === 'back' ? -1 : 1) * 0.2 * k * y * cos((PI / 2) * min(1, abs(v[0]) / w));
    },
    orient: [0.32, 0, 0],
    move(o, T, k) { o.r.z = k * 0.06 * sin(T * 1.7); o.r.y = k * 0.35 * sin(T * 0.7); },
  },
  heart: {
    size: 0.85, h: 0.07, set: 'love',
    part: () => 'body',
    warp(v, part, T, k) { const r = hypot(v[0], v[1] - 0.2) / 0.56; v[2] += 0.16 * k * (1 - r * r); },
    move(o, T, k) {
      const u = (T * 1.15) % 1, beat = u < 0.18 ? sin((u / 0.18) * PI) : u > 0.24 && u < 0.44 ? 0.55 * sin(((u - 0.24) / 0.2) * PI) : 0;
      o.s = 1 + 0.12 * k * beat; o.r.y = k * 0.5 * sin(T * 0.8); o.p.y = k * 0.05 * sin(T * 1.1);
    },
  },
  plane: {
    size: 1.5, h: 0.2, set: 'sky', free: true,
    part: (f) => (f.tags.has('wingF') ? 'F' : f.tags.has('wingB') ? 'B' : 'body'),
    pose(M, T, k) {
      const a = k * (0.1 + 0.035 * sin(T * 9));
      M.F = rotLine([0.2, -1], [0.2, 1], -a); M.B = rotLine([0.2, -1], [0.2, 1], a);
    },
    orient: heading(new THREE.Vector3(0.9, 0.16, 0.42), new THREE.Vector3(-0.25, 1, 0.42)),
    move(o, T, k) {
      const a = T * 0.9, p = ring(a, 0.2), q = ring(a + 0.05, 0.2), F = q.clone().sub(p);
      o.p.copy(p).multiplyScalar(k);
      const inward = p.clone().negate().setY(0).normalize();
      o.m = heading(F, new THREE.Vector3(0, 1, 1.0).addScaledVector(inward, 0.35));
    },
  },
  fortune: {
    size: 0.9, h: 0.12,
    split: [[[-1, -1], [1, 1]], [[-1, 1], [1, -1]], [[0, -1], [0, 1]], [[-1, 0], [1, 0]]],
    part: (f) => (f.layer === 3 ? 'pocket' : 'base'),
    // 东南西北是精确的四折叠机构：给定两条边中点的仰角，角点由“三角形边长不变”解出来
    frame(T, k) {
      const beat = sin(T * 2.4), a1 = -k * (0.62 + 0.42 * beat), a2 = -k * (0.62 - 0.42 * beat);
      const m1 = new THREE.Vector3(cos(a1), 0, sin(a1)), m2 = new THREE.Vector3(0, cos(a2), sin(a2));
      const g = m1.dot(m2), a = Math.SQRT1_2 / (1 + g), b = Math.sqrt(max(0, g / (1 + g)));
      const w = m1.clone().cross(m2).normalize();
      const C = m1.clone().add(m2).multiplyScalar(a).addScaledVector(w, -b).multiplyScalar(Math.SQRT1_2);
      m1.multiplyScalar(0.5); m2.multiplyScalar(0.5);
      const n = m1.clone().sub(C).cross(m2.clone().sub(C));
      const O = n.lengthSq() < 1e-9 ? new THREE.Vector3() : n.normalize().multiplyScalar(2 * n.dot(C));
      return { m1, m2, C, O };
    },
    warp(v, part, T, k, S) {
      const sx = v[0] < 0 ? -1 : 1, sy = v[1] < 0 ? -1 : 1, u = min(1, abs(v[0]) * 2), w = min(1, abs(v[1]) * 2), z = v[2];
      const big = max(u, w), sm = min(u, w), A = u >= w ? S.m1 : S.m2, o = part === 'pocket' ? 1 - big : 0;
      v[0] = sx * (o * S.O.x + (big - sm) * A.x + sm * S.C.x);
      v[1] = sy * (o * S.O.y + (big - sm) * A.y + sm * S.C.y);
      v[2] = o * S.O.z + (big - sm) * A.z + sm * S.C.z + z;
    },
    orient: [2.2, 0, 0.62],
    move(o, T, k) { o.r.y = k * 0.5 * sin(T * 0.6); o.p.y = k * 0.05 * sin(T * 2.4); },
  },
  whale: {
    size: 1.05, h: 0.2, set: 'water', sink: 0.3,
    part: (f) => (f.tags.has('tail') ? 'tail' : f.c[1] > 0 ? 'front' : 'back'),
    pose(M, T, k) {
      M.front = rotXAt(0, -0.2 * k); M.back = rotXAt(0, 0.2 * k);
      M.tail = lift([0.55, 0], [0.31, -0.286], [0.44, 0.1], k * (0.25 + 0.3 * sin(T * 2.4)));
    },
    move(o, T, k) { o.p.y = k * 0.07 * sin(T * 1.2); o.r.z = k * 0.1 * sin(T * 1.2 + 1.1); o.r.y = k * (0.25 + 0.15 * sin(T * 0.6)); },
    face: [{ k: 'eye', x: -0.5, y: -0.14, r: 0.032, on: 'front' }],
  },
  swan: {
    size: 1.2, h: 0.3, set: 'water', sink: 0.28,
    part: (f) => (f.tags.has('neck') ? 'neck' : f.c[1] < 0 ? 'front' : 'back'),
    pose(M, T, k) { M.front = rotXAt(0, -0.3 * k); M.back = rotXAt(0, 0.3 * k); M.neck = rotZ([-0.075, 0], k * 0.05 * sin(T * 1.4)); },
    move(o, T, k) { o.p.x = k * 0.06 * sin(T * 0.5); o.p.y = k * 0.025 * sin(T * 1.5); o.r.z = k * 0.03 * sin(T * 1.5 + 1); o.r.y = k * (0.3 + 0.12 * sin(T * 0.5)); },
  },
  boat: {
    size: 1.2, h: 0.08, set: 'water', sink: 0.47,
    part: (f) => { const hull = [...f.tags].some((t) => t.startsWith('flap') || t.startsWith('brim')); return (f.tags.has('bFL') || f.tags.has('bKL') ? 'back' : 'front') + (hull ? '' : 'Sail'); },
    warp(v, part, T, k) {
      const x = v[0] / 0.75, y = (v[1] + 0.375) / 0.375, s = part.startsWith('back') ? -1 : 1, sail = part.endsWith('Sail');
      v[2] += s * k * (sail ? 0.05 * (1 - y) : 0.21 * (1 - x * x) * (0.4 + 0.6 * y));
      if (!sail) v[1] -= k * 0.13 * (1 - x * x) * y * y; // 船舷往外倒，帆就露出来了
    },
    orient: [0.13, 0, 0],
    move(o, T, k) { o.p.y = k * 0.04 * sin(T * 1.4); o.r.z = k * 0.1 * sin(T * 1.4 + 0.9); o.r.y = k * (0.32 + 0.14 * sin(T * 0.45)); },
  },
  crane: {
    size: 1.5, h: 0.09, set: 'sky', free: true,
    part: (f) => (f.c[0] < -abs(f.c[1]) && f.c[0] < -K && !f.tags.has('neck') && abs(f.p[2]) > 0.05 ? 'F' : f.c[0] > abs(f.c[1]) && f.c[0] > K && !f.tags.has('neck') && abs(f.p[2]) > 0.05 ? 'B' : 'body'),
    warp(v, part, T, k) {
      if (part === 'body') return;
      const s = part === 'F' ? -1 : 1, y = v[1] + K, z = v[2], r = hypot(y, z);
      const a = s * k * (0.12 + 0.62 * sin(T * 3.4 - r * 1.9));
      v[1] = -K + y * cos(a) - z * sin(a); v[2] = y * sin(a) + z * cos(a);
    },
    orient: [0.62, -0.85, 0.1],
    move(o, T, k) { o.p.set(k * 0.12 * sin(T * 0.7), k * (0.08 * sin(T * 0.9) - 0.05 * sin(T * 3.4)), 0); o.r.z = k * 0.07 * sin(T * 0.8); o.r.y = k * 0.25 * sin(T * 0.45); },
  },

  /* ---- 剪纸 ---- */
  'cut-heart': { size: 1, h: 0.1, set: 'hang', part: () => 'a', warp: (v, p, T, k) => sway(v, T, k), move: (o, T, k) => swing(o, T, k) },
  'cut-xi': { hang: 0.4, size: 1, h: 0.1, set: 'hang', part: () => 'a', warp: (v, p, T, k) => sway(v, T, k), move: (o, T, k) => swing(o, T, k) },
  'cut-window': { hang: 0.36, size: 1, h: 0.12, set: 'hang', part: () => 'a', warp: (v, p, T, k) => pleat(v, k, 4, 0.07), move(o, T, k) { o.r.z = k * T * 0.12; o.r.y = k * 0.35 * sin(T * 0.7); } },
  'cut-rosette': { hang: 0.4, size: 1, h: 0.08, set: 'hang', part: () => 'a', warp: (v, p, T, k) => pleat(v, k, 8, 0.05), move(o, T, k) { o.r.z = -k * T * 0.1; o.r.y = k * 0.35 * sin(T * 0.7); } },
  'cut-snow': { size: 1, h: 0.1, set: 'snow', part: () => 'a', warp: (v, p, T, k) => pleat(v, k, 6, 0.05), move(o, T, k) { o.r.z = k * T * 0.25; o.r.y = k * 0.6 * sin(T * 0.6); o.r.x = k * 0.3 * sin(T * 0.5); o.p.y = k * 0.05 * sin(T); } },
  'cut-star': {
    size: 1, h: 0.06, set: 'hang', part: () => 'a',
    warp(v, p, T, k) { const r = hypot(v[0], v[1]), a = Math.atan2(v[1], v[0]), u = abs((((a / (PI / 5)) % 2) + 3) % 2 - 1); v[2] += k * r * (0.34 * u - 0.12) + 0.05 * k; },
    move(o, T, k) { o.r.y = k * 0.75 * sin(T * 0.8); o.r.z = k * 0.1 * sin(T * 0.5); },
  },
  'cut-dolls': {
    size: 0.62, h: 0.12, part: () => 'a',
    warp(v, p, T, k) {
      const a = k * (0.5 + 0.12 * sin(T * 2)), x = v[0];
      v[2] += (abs((((x % 2) + 2) % 2) - 1) - 0.5) * sin(a);
      v[0] = x * cos(a); v[1] += k * 0.09 * abs(sin(T * 2.6 + x * 0.8));
    },
    move(o, T, k) { o.r.y = k * 0.3 * sin(T * 0.6); },
  },
  'cut-butterfly': {
    size: 1, h: 0.08, set: 'sky', part: () => 'a',
    warp(v, p, T, k) {
      const x = abs(v[0]), a = k * (0.55 + 0.62 * sin(T * 5.2 - x * 0.9));
      v[2] += x * sin(a); v[0] = Math.sign(v[0]) * x * cos(a);
    },
    orient: [-0.35, 0.35, 0.3],
    move(o, T, k) { o.p.set(k * 0.18 * sin(T * 0.9), k * (0.14 * sin(T * 1.7) - 0.04 * sin(T * 5.2)), 0); o.r.z = k * 0.14 * sin(T * 1.1); },
  },
};

function sway(v, T, k) { v[2] += k * 0.07 * (1 - v[1]) * sin(T * 1.7 + v[1] * 2.4 + v[0] * 0.8); }
function swing(o, T, k) { o.r.y = k * 0.45 * sin(T * 0.75); o.r.z = k * 0.05 * sin(T * 1.1); }
function pleat(v, k, n, amp) { const r = hypot(v[0], v[1]); v[2] += k * amp * r * cos(2 * n * Math.atan2(v[1], v[0])); }
