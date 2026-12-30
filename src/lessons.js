// 把教程数据变成播放器能直接播放的“课程”（一串帧）
import { build, staticPieces } from './engine/fold.js';
import { ORIGAMI, LEVELS } from './models/origami.js';
import { CUTS, CUT_LEVELS, FOLDS } from './cut/patterns.js';
import { makeTextures } from './cut/texture.js';
import { LOOKS } from './looks.js';
import { mix } from './paper/papers.js';

export { ORIGAMI, LEVELS, CUTS, CUT_LEVELS, FOLDS };

// 换一种纸：折纸只染有颜色的那面，另一面是同色系的浅色；剪纸两面都染
export const lookFor = (kind, color, pattern) => (kind === 'cut'
  ? { up: color, down: mix(color, '#ffffff', 0.12), pattern }
  : { up: mix(color, '#ffffff', 0.86), down: color, pattern });

// 只要成品：首页的演员用，不生成大贴图
const finals = new Map();
export function finalOf(id) {
  if (!finals.has(id)) {
    const o = ORIGAMI.find((m) => m.id === id);
    if (o) { const b = build(o); finals.set(id, { id, paper: o.paper, faces: b.states[b.states.length - 1] }); } else {
      const c = CUTS.find((m) => m.id === id), b = build({ paper: c.paper, steps: FOLDS[c.fold].steps });
      const t = makeTextures(c.paper, b.states[b.states.length - 1], c, null, { size: 768, modes: ['cut'] });
      finals.set(id, { id, paper: c.paper, faces: b.states[0], cutMap: t.cut });
    }
  }
  return finals.get(id);
}

export function origamiLesson(m) {
  const b = build(m);
  let cam = null;
  for (const f of b.frames) { if (f.cam) cam = f.cam; else if (cam) f.cam = cam; } // 收尾的视角一直保持到最后
  const look = LOOKS[m.id];
  return { id: m.id, kind: 'origami', name: m.name, paper: m.paper, look, frames: b.frames, final: b.states[b.states.length - 1], meta: m };
}

// shape: { keep, cut }；free=true 时只保留“折好 → 展开”的帧
export function cutLesson(c, shape = c, free = false, oldTex = null, texOpts = {}) {
  const fold = FOLDS[c.fold];
  const b = build({ paper: c.paper, steps: fold.steps });
  const folded = b.states[b.states.length - 1];
  const textures = makeTextures(c.paper, folded, shape, oldTex, texOpts);
  const still = (faces, extra) => ({ pieces: staticPieces(faces), lines: [], creaseFaces: folded, ...extra });
  const frames = [];
  if (!free) {
    b.frames.forEach((f) => frames.push({ ...f, tex: 'plain' }));
    frames.push(still(folded, { tex: 'preview', title: '画出图案', text: c.drawText + '（图里深色的部分是要剪掉的。）' }));
    frames.push(still(folded, { tex: (t) => (t < 0.5 ? 'preview' : 'cut'), title: '沿线剪下', text: '沿着画好的线，把深色的部分剪掉。纸叠得厚，剪刀要张大一点，慢慢剪。' }));
  } else {
    frames.push(still(folded, { tex: 'preview', title: '折好并画上图案', text: '深色的部分会被剪掉。' }));
    frames.push(still(folded, { tex: (t) => (t < 0.5 ? 'preview' : 'cut'), title: '剪下', text: '把深色的部分剪掉。' }));
  }
  for (let i = b.frames.length - 1; i >= 0; i--) {
    frames.push({ pieces: b.frames[i].pieces, rigid: b.frames[i].rigid, creaseFaces: folded, lines: [], rev: true, tex: 'cut', title: i === 0 ? '完全打开' : '打开一层', text: i === 0 ? '把最后一层也打开，轻轻压平。' : '小心地把纸打开一层，别扯破细的地方。' });
  }
  frames.push(still(b.states[0], { tex: 'cut', title: '完成', text: free ? '这就是你剪出来的图案。' : '压平之后就可以贴起来了。' }));
  return { id: c.id, kind: 'cut', name: c.name, paper: c.paper, look: LOOKS[c.id] || lookFor('cut', c.color, 'plain'), frames, textures, folded, final: b.states[0], meta: c };
}
