// “折纸”两个字：每一笔都是一条纸带，转弯的地方真的折过去，露出反面。
const W = 13;
const GLYPHS = {
  折: { w: 104, s: [[[4, 27], [46, 27]], [[27, 4], [27, 95], [10, 82]], [[3, 66], [47, 46]], [[92, 8], [57, 20], [57, 58], [44, 97]], [[57, 47], [103, 47]], [[82, 47], [82, 98]]] },
  纸: { w: 108, s: [[[30, 4], [8, 33], [37, 33], [8, 64], [41, 64]], [[4, 92], [43, 78]], [[95, 8], [55, 20], [55, 92], [73, 78]], [[55, 49], [103, 49]], [[78, 15], [82, 58], [98, 95], [104, 74]]] },
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], unit = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l]; };
const meet = (p, d, q, e) => { const c = d[0] * e[1] - d[1] * e[0], t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / c; return [p[0] + d[0] * t, p[1] + d[1] * t]; };

// 把一条折线变成一段段纸带；len 之后的部分还没有铺开
function ribbon(pts, len) {
  const out = [], n = pts.length;
  let left = len, back = false;
  for (let i = 0; i < n - 1 && left > 0; i++) {
    const a = pts[i], d = unit(sub(pts[i + 1], a)), L = Math.hypot(...sub(pts[i + 1], a)), nn = [-d[1] * (W / 2), d[0] * (W / 2)], whole = left >= L;
    const end = whole ? pts[i + 1] : [a[0] + d[0] * left, a[1] + d[1] * left];
    // 大转弯：沿两段方向的角平分线对折，纸带正好从 d 转到下一段；小转弯：只是剪出一个斜口
    const cut = (j) => { const p = unit(sub(pts[j], pts[j - 1])), q = unit(sub(pts[j + 1], pts[j])), b = unit([p[0] + q[0], p[1] + q[1]]); return p[0] * q[0] + p[1] * q[1] > 0.45 ? [-b[1], b[0]] : b; };
    if (i > 0) { const p = unit(sub(a, pts[i - 1])); if (p[0] * d[0] + p[1] * d[1] <= 0.45) back = !back; }
    const e0 = i > 0 ? cut(i) : nn, e1 = whole && i < n - 2 ? cut(i + 1) : nn;
    const l = [a[0] + nn[0], a[1] + nn[1]], r = [a[0] - nn[0], a[1] - nn[1]];
    out.push({ p: [meet(l, d, a, e0), meet(l, d, end, e1), meet(r, d, end, e1), meet(r, d, a, e0)], back });
    left -= L;
  }
  return out;
}

export function wordmark(el, text = '折纸') {
  let x = 6;
  const strokes = [];
  for (const ch of text) { const g = GLYPHS[ch]; for (const s of g.s) strokes.push(s.map(([a, b]) => [a + x, b + 4])); x += g.w + 14; }
  const lens = strokes.map((s) => s.reduce((t, p, i) => (i ? t + Math.hypot(...sub(p, s[i - 1])) : 0), 0));
  el.innerHTML = `<svg viewBox="0 0 ${x - 6} 112" role="img" aria-label="${text}">${strokes.map(() => '<g></g>').join('')}</svg>`;
  const gs = [...el.querySelectorAll('g')];
  const draw = (t) => {
    let start = 0;
    strokes.forEach((s, i) => {
      const u = Math.max(0, Math.min(1, (t - start) / (0.16 + lens[i] / 420)));
      start += 0.05 + lens[i] / 1100;
      const e = 1 - (1 - u) ** 3;
      gs[i].innerHTML = u > 0 ? ribbon(s, lens[i] * e).map((q) => `<polygon class="${q.back ? 'b' : 'f'}" points="${q.p.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(' ')}"/>`).join('') : '';
    });
    return t < start + 0.6;
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(99); return () => {}; }
  let raf = 0; const t0 = performance.now() + 250;
  const step = (now) => { if (draw((now - t0) / 1000)) raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
