// 纸的样子：纤维底纹 + 各种传统花纹。全部用画布现画，不依赖图片。
import * as THREE from 'three';

const TILE = 512;
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// 固定种子的随机数，保证每次刷新花纹都一样
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 在平铺画布上画东西：靠近边缘的图形在对面再画一遍，接缝处才连得上
const wrap = (ctx, x, y, r, draw) => {
  for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) {
    const X = x + ox, Y = y + oy;
    if (X < -r || X > TILE + r || Y < -r || Y > TILE + r) continue;
    ctx.save(); ctx.translate(X, Y); draw(ctx); ctx.restore();
  }
};

const DRAW = {
  // 青海波：一层层叠起来的水波
  wave(ctx) {
    const R = 64, n = TILE / (2 * R);
    ctx.lineWidth = 5;
    for (let j = -1; j <= TILE / (R / 2) + 3; j++) for (let i = -1; i <= n; i++) {
      const cx = (i + (j % 2 ? 1 : 0.5)) * 2 * R, cy = j * (R / 2);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      for (const r of [R - 3, R * 0.66, R * 0.34]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
    }
  },
  // 麻叶
  hemp(ctx) {
    const w = 128, h = 256;
    ctx.lineWidth = 4;
    const L = (...p) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); };
    for (let y = -h; y < TILE + h; y += h) for (let x = -w; x < TILE + w; x += w * 2) for (const [ox, oy] of [[0, 0], [w, h / 2]]) {
      const X = x + ox, Y = y + oy;
      for (let k = 0; k < 6; k++) {
        const v = (kk) => { const a = (kk * Math.PI) / 3 + Math.PI / 2; return [X + (w * Math.cos(a)) / Math.cos(Math.PI / 6) * 0.866 * 1.0, Y + (h / 2) * 0.667 * Math.sin(a) * 1.0]; };
        const a = v(k), b = v(k + 1), g = [(X + a[0] + b[0]) / 3, (Y + a[1] + b[1]) / 3];
        L(X, Y, a[0], a[1]); L(a[0], a[1], b[0], b[1]);
        L(X, Y, g[0], g[1]); L(a[0], a[1], g[0], g[1]); L(b[0], b[1], g[0], g[1]);
      }
    }
  },
  // 波点
  dots(ctx) {
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((i + (j % 2 ? 0.75 : 0.25)) * 128, (j + 0.5) * 64, 13, 0, 7); ctx.fill(); }
  },
  // 樱花
  bloom(ctx) {
    const r = rng(7);
    const spots = [[90, 100, 58], [330, 70, 40], [230, 250, 66], [440, 230, 44], [90, 350, 42], [350, 400, 60], [190, 460, 32], [470, 470, 30]];
    for (const [x, y, s] of spots) {
      const a0 = r() * 6;
      wrap(ctx, x, y, s + 6, (c) => {
        c.rotate(a0);
        for (let k = 0; k < 5; k++) {
          c.rotate((Math.PI * 2) / 5);
          c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * 0.52, -s * 0.28, s * 0.46, -s * 0.95, s * 0.12, -s * 0.98); c.lineTo(0, -s * 0.8); c.lineTo(-s * 0.12, -s * 0.98); c.bezierCurveTo(-s * 0.46, -s * 0.95, -s * 0.52, -s * 0.28, 0, 0); c.fill();
        }
        c.globalCompositeOperation = 'destination-out';
        c.beginPath(); c.arc(0, 0, s * 0.13, 0, 7); c.fill();
      });
    }
  },
  // 冰裂纹
  ice(ctx) {
    const r = rng(21), pts = [];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) pts.push([(i + 0.15 + r() * 0.7) * (TILE / 5), (j + 0.15 + r() * 0.7) * (TILE / 5)]);
    const all = [];
    for (const [x, y] of pts) for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) all.push([x + ox, y + oy]);
    ctx.lineWidth = 5; ctx.lineJoin = 'round';
    for (const [x, y] of pts) {
      let cell = [[x - 300, y - 300], [x + 300, y - 300], [x + 300, y + 300], [x - 300, y + 300]];
      for (const [a, b] of all) {
        if (a === x && b === y) continue;
        const mx = (a + x) / 2, my = (b + y) / 2, nx = a - x, ny = b - y, out = [];
        for (let i = 0; i < cell.length; i++) {
          const p = cell[i], q = cell[(i + 1) % cell.length];
          const sp = (p[0] - mx) * nx + (p[1] - my) * ny, sq = (q[0] - mx) * nx + (q[1] - my) * ny;
          if (sp <= 0) out.push(p);
          if (sp * sq < 0) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
        }
        cell = out;
      }
      for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) { ctx.beginPath(); cell.forEach((p, i) => (i ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy))); ctx.closePath(); ctx.stroke(); }
    }
  },
  // 洒金
  gold(ctx) {
    const r = rng(5);
    for (let i = 0; i < 90; i++) {
      const s = 2 + r() ** 3 * 17, n = 4 + Math.floor(r() * 3), a = r() * 6, k = Array.from({ length: n }, () => 0.5 + r() * 0.6);
      wrap(ctx, r() * TILE, r() * TILE, s * 1.2, (c) => { c.beginPath(); k.forEach((q, j) => { const t = a + (j / n) * 6.283; c[j ? 'lineTo' : 'moveTo'](Math.cos(t) * s * q, Math.sin(t) * s * q); }); c.closePath(); c.fill(); });
    }
  },
  // 细条纹
  stripe(ctx) {
    for (let i = 0; i < 8; i++) { ctx.fillRect(i * 64 + 10, 0, i % 2 ? 6 : 20, TILE); }
  },
};

export const PAPERS = [
  { id: 'plain', name: '素色' },
  { id: 'wave', name: '水波', scale: 1.35, ink: 'auto' },
  { id: 'bloom', name: '樱花', scale: 1.5, ink: 'light' },
  { id: 'hemp', name: '麻叶', scale: 1.7, ink: 'light' },
  { id: 'ice', name: '冰裂', scale: 1.5, ink: 'light' },
  { id: 'gold', name: '洒金', scale: 1.2, ink: 'gold' },
  { id: 'dots', name: '波点', scale: 1.8, ink: 'light' },
  { id: 'stripe', name: '条纹', scale: 1.4, ink: 'light' },
];
export const paperById = (id) => PAPERS.find((p) => p.id === id) || PAPERS[0];

const cache = new Map();
export function patternCanvas(id) {
  const key = 'c:' + id;
  if (!cache.has(key)) {
    const c = canvas(TILE), ctx = c.getContext('2d');
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    if (DRAW[id]) DRAW[id](ctx);
    cache.set(key, c);
  }
  return cache.get(key);
}

const asTexture = (c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

export function patternTexture(id) {
  const key = 't:' + id;
  if (!cache.has(key)) cache.set(key, asTexture(patternCanvas(id)));
  return cache.get(key);
}

// 纤维：R 是深浅，用来压一层底纹；同一张图也拿来当凹凸
export function fiberTexture() {
  if (!cache.has('fiber')) {
    const S = TILE, c = canvas(S), ctx = c.getContext('2d'), r = rng(3);
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
    const im = ctx.getImageData(0, 0, S, S), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const v = 128 + (r() - 0.5) * 34; d[i] = d[i + 1] = d[i + 2] = v; }
    ctx.putImageData(im, 0, 0);
    // 揉一下噪点，让它像纸浆而不是电视雪花
    ctx.globalAlpha = 0.5; ctx.drawImage(c, 1, 0); ctx.drawImage(c, 0, 1); ctx.globalAlpha = 1;
    for (let i = 0; i < 620; i++) {
      const len = 14 + r() * 46, a = r() * 6.283, b = (r() - 0.5) * 1.5, light = r() > 0.5;
      const w = 0.5 + r() * 1.1, al = 0.07 + r() * 0.16;
      wrap(ctx, r() * S, r() * S, len, (k) => {
        k.rotate(a); k.strokeStyle = light ? `rgba(255,255,255,${al})` : `rgba(0,0,0,${al})`; k.lineWidth = w;
        k.beginPath(); k.moveTo(-len / 2, 0); k.quadraticCurveTo(0, len * b * 0.4, len / 2, 0); k.stroke();
      });
    }
    cache.set('fiber', asTexture(c));
  }
  return cache.get('fiber');
}

export function mix(a, b, k) {
  const p = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
export const luma = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

// 花纹用什么颜色印：洒金类用金色；其余用比纸更浅（浅纸则更深）的同色
export function patternInk(paper, color) {
  const n = parseInt(color.slice(1), 16), warm = (n >> 16) > (n & 255) + 30;
  if (paper.ink === 'gold' || (paper.ink === 'auto' && warm)) return luma(color) > 0.72 ? '#d9a63c' : '#f3cf78';
  return luma(color) > 0.7 ? mix(color, '#2a3a5e', 0.32) : mix(color, '#ffffff', 0.62);
}
