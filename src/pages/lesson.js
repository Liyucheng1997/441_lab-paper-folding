import { ORIGAMI, LEVELS, CUTS, CUT_LEVELS, FOLDS, origamiLesson, cutLesson, lookFor } from '../lessons.js';
import { store, deskOf } from '../store.js';
import { app, esc, toggles, applyDesk, paperPicker, goTo, toast } from '../ui/shell.js';
import { mountPlayer, controlsHtml } from './player.js';
import { I } from '../ui/icons.js';

export const narrow = () => matchMedia('(max-width: 860px)').matches;
export const deskInsets = () => (narrow() ? { left: 0, right: 0, top: 10, bottom: 10 } : { left: Math.min(430, innerWidth * 0.34), right: 24, top: 56, bottom: 128 });

export function lessonPage(kind, id) {
  const isCut = kind === 'cut', m = (isCut ? CUTS : ORIGAMI).find((x) => x.id === id);
  if (!m) { location.hash = '#/'; return null; }
  const lesson = isCut ? cutLesson(m) : origamiLesson(m), look = store.look(id);
  const all = [...ORIGAMI, ...CUTS], nx = all[(all.indexOf(m) + 1) % all.length], nk = nx.fold ? 'c' : 'o';
  const need = isCut ? `${m.paper[1][0] > 1.5 ? '长纸条' : '正方形纸'}、剪刀、铅笔` : m.paperName;
  app.innerHTML = `<div class="desk"><div class="stage"></div>
    <header class="d-top"><a class="back" href="#/${isCut ? 'cut' : ''}" data-go="">${I.left}全部作品</a><div class="d-r"><div class="paper"></div><div class="toggles">${toggles()}</div></div></header>
    <div class="side"><div class="who"><h1>${esc(m.name)}</h1><span>${(isCut ? CUT_LEVELS : LEVELS)[m.level]}，${need}${isCut ? `，${FOLDS[m.fold].name}` : ''}</span></div>
      <div class="st"><div class="st-n"></div><h2></h2><p></p></div>
      <div class="end-act"><button class="btn-plain" data-x="again">${I.replay}再折一次</button><button class="btn-plain" data-x="shot">${I.camera}存成图片</button></div>
      ${controlsHtml}
      <p class="hint">${isCut ? '' : '<span class="k k-v"></span>蓝线向前折<span class="k k-m"></span>红线向后折<br>'}按住圆点拖动，自己折这一步</p></div>
    <div class="film" aria-label="全部步骤"></div></div>`;
  const root = app.querySelector('.desk');
  let d = applyDesk(root, id);
  const player = mountPlayer(root, lesson, {
    look, bg: d.bg, insets: deskInsets, last: `下一个：${esc(nx.name)}${I.right}`,
    onFinishClick: () => goTo(`#/${nk}/${nx.id}`, nx.id),
    onLast: () => { if (store.markDone(id)) setTimeout(() => toast(`<b>${esc(m.name)}</b>染上颜色，住进首页的纸剧场了`), 1500); },
  });
  const off = paperPicker(root.querySelector('.paper'), { color: isCut ? look.up : look.down, pattern: look.pattern }, (s) => { const l = lookFor(kind, s.color, s.pattern); store.setLook(id, l); player.setLook(l); });
  const onClick = async (e) => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'again') { player.viewer.byHand = true; player.viewer.go(0, false); }
    if (b.dataset.x === 'shot') { const blob = await player.viewer.snapshot(deskOf(id).bg), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${m.name}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  };
  root.addEventListener('click', onClick);
  const onTheme = () => { d = applyDesk(root, id); player.viewer.bg = d.bg; };
  window.addEventListener('themechange', onTheme);
  return () => { off(); window.removeEventListener('themechange', onTheme); player.dispose(); if (lesson.textures) for (const k in lesson.textures) lesson.textures[k].dispose(); };
}
