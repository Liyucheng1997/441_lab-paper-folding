// 教程最后一步的布景：船和鲸鱼有海，鹤有云，剪纸挂起来……随 k 从 0 升到 1 出现。
import * as THREE from 'three';
import { wave, cloud, thread, prop, SHAPES, disposeTree } from './props.js';
import { mix } from '../paper/papers.js';

const small = (kind, size, color) => { const g = new THREE.ExtrudeGeometry(SHAPES[kind](), { depth: 0.18, bevelEnabled: false, curveSegments: 10 }); g.scale(size, size, size); return prop(g, color); };

export function finaleSet(kind, { bg, size, sink = 0, look, hang = 0.2 }) {
  const g = new THREE.Group(), tick = [], s = size;
  const sea = mix(bg, '#1561b8', 0.72);
  if (kind === 'water') {
    // 前后各两条浪，把船夹在中间
    [[-0.62, 0.17, 0.12], [-0.32, 0.09, 0.26], [0.34, 0, 0.42], [0.62, -0.13, 0.58]].forEach(([z, y, d], i) => {
      const w = wave(s * 14, s * 3, { amp: s * 0.05, len: s * (0.34 + 0.04 * i), seed: i + 3, color: mix(mix(bg, '#ffffff', 0.25), sea, d) });
      g.add(w);
      tick.push((T, k) => w.position.set(Math.sin(T * (0.5 + i * 0.1) + i * 2) * s * 0.09, s * (y - 0.5 + sink) + Math.sin(T * 1.3 + i) * s * 0.015 - (1 - k) * s * 1.8, z * s));
    });
  }
  if (kind === 'sky') {
    [[-0.56, 0.4, -0.4, 0.42], [0.66, 0.5, -0.42, 0.5], [0.72, -0.42, 0.3, 0.4], [-0.5, -0.56, 0.2, 0.46]].forEach(([x, y, z, w], i) => {
      const c = cloud(s * w, { seed: i + 2, color: mix(bg, '#ffffff', 0.78) });
      g.add(c);
      tick.push((T, k) => { c.position.set(s * (x * (1 + (1 - k) * 1.6) + 0.07 * Math.sin(T * 0.35 + i * 1.7)), s * (y + 0.02 * Math.sin(T * 0.8 + i)), s * z); });
    });
  }
  if (kind === 'hang') {
    const t = thread(s * 4); g.add(t);
    tick.push((T, k) => { t.position.set(0, s * hang + (1 - k) * s * 3, -0.02); });
  }
  if (kind === 'love' || kind === 'snow') {
    const n = kind === 'love' ? 9 : 16;
    for (let i = 0; i < n; i++) {
      const m = small(kind === 'love' ? 'heart' : 'flake', s * (0.028 + 0.03 * ((i * 7) % 5) / 5), kind === 'love' ? mix(look.down, '#ffffff', (i % 3) * 0.25) : mix(look.down, '#ffffff', 0.5));
      const x = (((i * 0.618) % 1) - 0.5) * 2.1, z = ((i * 0.377) % 1) * 0.9 - 0.45, sp = 0.12 + ((i * 0.23) % 0.1), dir = kind === 'love' ? 1 : -1;
      g.add(m);
      tick.push((T, k) => { const u = (((T * sp * dir + i * 0.37) % 1) + 1) % 1; m.position.set(s * (x + 0.06 * Math.sin(T * 1.6 + i)), s * (u * 1.9 - 0.95), s * z); m.scale.setScalar(Math.max(0.001, k * Math.min(1, 6 * u, 6 * (1 - u)))); m.rotation.set(0.4 * Math.sin(T + i), T * 0.8 + i, kind === 'love' ? 0 : T * 0.4); });
    }
  }
  if (kind === 'cup') {
    for (let i = 0; i < 3; i++) {
      const m = small('drop', s * 0.055, mix(bg, '#1a86d8', 0.75)); g.add(m);
      tick.push((T, k) => { const u = (T * 0.55 + i / 3) % 1; m.position.set(s * 0.12 * (i - 1), s * (1.05 - 1.15 * u * u), s * -0.02); m.scale.setScalar(Math.max(0.001, k * Math.min(1, u * 5, (1 - u) * 5))); });
    }
  }
  return { group: g, update: (T, k) => tick.forEach((f) => f(T, k)), dispose: () => disposeTree(g) };
}
