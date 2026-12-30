// 教程页和自由剪纸共用的播放界面：步骤说明、控制条、步骤胶片。
import { Viewer } from '../engine/viewer.js';
import { drawStep } from '../engine/tiles.js';
import { esc, calm } from '../ui/shell.js';
import { play as sfx } from '../sound.js';
import { I } from '../ui/icons.js';

export const controlsHtml = `<div class="ctl">
    <button class="rb" data-act="prev" aria-label="上一步" title="上一步 ←">${I.left}</button>
    <button class="rb" data-act="play" aria-label="播放"></button>
    <button class="btn btn-next" data-act="next"></button></div>
  <div class="ctl2"><input class="scrub" type="range" min="0" max="1000" value="0" aria-label="这一步的进度" />
    <button class="tb" data-act="speed" title="播放快慢">正常</button><label class="tb"><input type="checkbox" data-auto />连播</label>
    <button class="ib" data-act="view" aria-label="回到默认视角" title="回到默认视角">${I.view}</button></div>`;

const SPEEDS = [['正常', 1], ['快', 2], ['慢', 0.5]];

export function mountPlayer(root, lesson, { look, bg, insets, onLast, last = '完成', onFinishClick }) {
  const $ = (s) => root.querySelector(s);
  let shown = -1, speed = 0, filmJob = 0;
  const viewer = new Viewer($('.stage'), { onSound: sfx, onChange: () => sync() });
  viewer.bg = bg;
  const frames = () => viewer.lesson.frames;

  function sync() {
    if (!viewer.lesson) return;
    const k = viewer.k, n = frames().length, f = frames()[k], end = k === n - 1;
    if (k !== shown) {
      shown = k;
      $('.st-n').innerHTML = `<b>${k + 1}</b><span>/ ${n}</span>`;
      $('.st h2').textContent = f.title; $('.st p').textContent = f.text;
      if (!calm()) $('.st').animate({ opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      root.querySelectorAll('.film button').forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('past', i < k); if (i === k) { b.setAttribute('aria-current', 'step'); const p = b.parentElement; p.scrollTo({ left: b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current'); });
      $('[data-act=prev]').disabled = k === 0;
      $('[data-act=next]').innerHTML = end ? last : `下一步${I.right}`;
      $('.hint').hidden = !viewer.moves.length;
      root.classList.toggle('is-end', end);
      if (end && onLast) onLast();
    }
    root.classList.toggle('step-done', viewer.t >= 0.999 && !end);
    const st = viewer.playing ? 'pause' : viewer.t >= 1 || end ? 'replay' : 'play', pb = $('[data-act=play]');
    if (pb.dataset.s !== st) { pb.dataset.s = st; pb.innerHTML = I[st]; pb.title = pb.ariaLabel = { pause: '暂停', play: '看演示', replay: end ? '从头再折一次' : '再看一遍' }[st]; }
    const sc = $('.scrub'); if (document.activeElement !== sc || viewer.playing) sc.value = Math.round(viewer.t * 1000);
  }

  const film = () => {
    const el = $('.film'), job = ++filmJob;
    el.innerHTML = frames().map((f, i) => `<button data-k="${i}" title="${esc(f.title)}" aria-label="第 ${i + 1} 步 ${esc(f.title)}"><canvas width="168" height="168"></canvas><i>${i + 1}</i></button>`).join('');
    shown = -1; sync(); paintFilm(job);
  };
  const paintFilm = (job) => {
    const cvs = [...root.querySelectorAll('.film canvas')], L = viewer.lesson; let i = 0;
    const one = () => { if (job !== filmJob || i >= cvs.length) return; drawStep(L, i, viewer.look, cvs[i]); i++; setTimeout(one, 12); };
    setTimeout(one, 60);
  };

  const step = (d) => {
    const k = viewer.k + d, n = frames().length;
    if (k >= n) return onFinishClick && onFinishClick();
    if (k < 0) return;
    // 自己动手折的人，下一步也留给他自己折
    viewer.go(k, d > 0 ? !viewer.byHand : false);
  };
  const act = {
    prev: () => step(-1), next: () => step(1),
    play: () => (viewer.playing ? viewer.pause() : viewer.play()),
    view: () => viewer.resetView(),
    speed: (b) => { speed = (speed + 1) % 3; viewer.speed = SPEEDS[speed][1]; b.textContent = SPEEDS[speed][0]; },
  };
  const onClick = (e) => {
    const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) return act[b.dataset.act](b);
    const f = e.target.closest('.film button'); if (f) viewer.go(+f.dataset.k, !viewer.byHand);
  };
  root.addEventListener('click', onClick);
  $('.scrub').addEventListener('input', (e) => viewer.seek(e.target.value / 1000));
  $('[data-auto]').addEventListener('change', (e) => { viewer.auto = e.target.checked; if (viewer.auto && !viewer.playing) viewer.t >= 1 ? step(1) : viewer.play(); });
  const onKey = (e) => {
    if (e.target.matches('input[type=text], textarea') || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); if (viewer.k < frames().length - 1) step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); act.play(); }
  };
  window.addEventListener('keydown', onKey);
  const fit = () => viewer.setInsets(insets());
  window.addEventListener('resize', fit);
  viewer.setInsets(insets());
  viewer.setLesson(lesson, look);
  film();
  if (import.meta.env.DEV) window.__viewer = viewer;
  return {
    viewer, sync, film,
    setLesson(l, lk) { viewer.setLesson(l, lk); film(); },
    setLook(lk) { viewer.setLook(lk); paintFilm(++filmJob); },
    refilm() { paintFilm(++filmJob); },
    dispose() { filmJob++; window.removeEventListener('keydown', onKey); window.removeEventListener('resize', fit); root.removeEventListener('click', onClick); viewer.dispose(); },
  };
}
