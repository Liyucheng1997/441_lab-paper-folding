// 自由剪纸：选折法，在折好的纸上圈出要剪掉的地方，立刻看打开的样子。
import { ap } from '../engine/fold.js';
import { foldedBox } from '../cut/texture.js';
import { FOLDS, cutLesson, lookFor } from '../lessons.js';
import { store } from '../store.js';
import { app, toggles, applyDesk, paperPicker } from '../ui/shell.js';
import { mountPlayer, controlsHtml } from './player.js';
import { deskInsets, narrow } from './lesson.js';
import { play as sfx } from '../sound.js';
import { mix } from '../paper/papers.js';
import { I } from '../ui/icons.js';

const KINDS = ['half', 'quarter', 'eighth', 'six', 'five'], PAPER = [[-1, -1], [1, -1], [1, 1], [-1, 1]], N = 560;
// 先剪好几刀，进来就能看到效果，也知道该怎么玩
const at = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];
const blob = (cx, cy, rx, ry, rot = 0, n = 30) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 6.283, x = rx * Math.cos(t), y = ry * Math.sin(t), c = Math.cos(rot), s = Math.sin(rot); return [cx + x * c - y * s, cy + x * s + y * c]; });
const STARTER = [blob(...at(0.46, 22), 0.15, 0.06, 0.4), blob(...at(0.72, 0), 0.07, 0.07), blob(...at(0.78, 45), 0.12, 0.09, 0.78), [[1.2, 0.18], [0.86, 0.3], [1.2, 0.46]]];

export function freePage() {
  const st = { fold: 'eighth', strokes: STARTER.slice() };
  let look = store.look('free'), lesson, tex = null, map, cur = null;
  app.innerHTML = `<div class="desk free"><div class="stage"></div>
    <header class="d-top"><a class="back" href="#/cut" data-go="">${I.left}全部作品</a><div class="d-r"><div class="paper"></div><div class="toggles">${toggles()}</div></div></header>
    <div class="side"><div class="who"><h1>自由剪纸</h1></div>
      <div class="seg" role="group" aria-label="折法">${KINDS.map((k) => `<button data-fold="${k}" class="${k === st.fold ? 'on' : ''}">${FOLDS[k].name}</button>`).join('')}</div>
      <canvas class="draw" width="${N}" height="${N}" aria-label="折好的纸，在上面画圈"></canvas>
      <p class="draw-t">在折好的纸上画一个圈，圈里就剪掉了。贴着折边画，打开会连成一片。</p>
      <div class="end-act"><button class="btn-plain" data-f="undo">撤销一刀</button><button class="btn-plain" data-f="clear">换张新纸</button></div>
      <div hidden><div class="st"><div class="st-n"></div><h2></h2><p></p></div><p class="hint"></p></div>
      ${controlsHtml}</div>
    <div class="film" aria-label="全部步骤"></div></div>`;
  const root = app.querySelector('.desk'), cv = root.querySelector('.draw'), ctx = cv.getContext('2d');
  let d = applyDesk(root, 'free'), player = null;

  const px = ([x, y]) => [map.ox + x * map.s, map.oy - y * map.s];
  const trace = (pts) => { ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = px(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); };
  const draw = () => {
    ctx.clearRect(0, 0, N, N);
    ctx.save(); ctx.shadowColor = 'rgba(10,14,40,.28)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12; ctx.fillStyle = look.up;
    const poly = lesson.folded.map((f) => f.poly.map((p) => ap(f.m, p)));
    for (const p of poly) { trace(p); ctx.closePath(); ctx.fill(); ctx.shadowColor = 'transparent'; }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'destination-out';
    for (const s of st.strokes) { trace(s); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = mix(d.ink, d.bg, 0.55); ctx.setLineDash([5, 6]);
    for (const p of poly.slice(-1)) { trace(p); ctx.closePath(); ctx.stroke(); }
    ctx.restore();
    if (cur && cur.length > 1) { ctx.fillStyle = 'rgba(255,255,255,.35)'; trace(cur); ctx.fill(); ctx.strokeStyle = d.ink; ctx.lineWidth = 3.5; trace(cur); ctx.stroke(); }
    const [x, y] = px([0, 0]); ctx.fillStyle = d.ink; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  };
  const rebuild = (fresh) => {
    lesson = cutLesson({ id: 'free', name: '自由剪纸', fold: st.fold, paper: PAPER, drawText: '' }, { cut: st.strokes }, true, tex);
    tex = lesson.textures;
    if (!player) player = mountPlayer(root, lesson, { look, bg: d.bg, insets: deskInsets, last: `${I.replay}看它打开`, onFinishClick: () => { player.viewer.byHand = false; player.viewer.auto = true; root.querySelector('[data-auto]').checked = true; player.viewer.go(0, true); } });
    else player.setLesson(lesson, look);
    player.viewer.showEnd(lesson.frames.length - 1);
    if (!fresh) player.viewer.popped = true; // 每剪一刀都撒彩纸太吵
    const b = foldedBox(lesson.folded), s = 480 / Math.max(b.x1 - b.x0, b.y1 - b.y0);
    map = { s, ox: N / 2 - ((b.x0 + b.x1) / 2) * s, oy: N / 2 + ((b.y0 + b.y1) / 2) * s };
    draw();
  };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(((e.clientX - r.left) / r.width) * N - map.ox) / map.s, (map.oy - ((e.clientY - r.top) / r.height) * N) / map.s]; };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); cur = [pos(e)]; });
  cv.addEventListener('pointermove', (e) => { if (!cur) return; const p = pos(e), l = cur[cur.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) * map.s > 3) { cur.push(p); draw(); } });
  const end = () => { if (!cur) return; const c = cur; cur = null; if (c.length > 4) { st.strokes.push(c); sfx('snip'); rebuild(); } else draw(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const onClick = (e) => {
    const f = e.target.closest('[data-fold]'), b = e.target.closest('[data-f]');
    if (f) { st.fold = f.dataset.fold; st.strokes = []; root.querySelectorAll('[data-fold]').forEach((x) => x.classList.toggle('on', x === f)); rebuild(); }
    if (b) { if (b.dataset.f === 'undo') st.strokes.pop(); else st.strokes = []; rebuild(); }
  };
  root.addEventListener('click', onClick);
  const off = paperPicker(root.querySelector('.paper'), { color: look.up, pattern: look.pattern }, (s) => { look = lookFor('cut', s.color, s.pattern); store.setLook('free', look); player.setLook(look); draw(); });
  const onTheme = () => { d = applyDesk(root, 'free'); player.viewer.bg = d.bg; draw(); };
  window.addEventListener('themechange', onTheme);
  rebuild(true);
  return () => { off(); window.removeEventListener('themechange', onTheme); player.dispose(); if (tex) for (const k in tex) tex[k].dispose(); };
}
