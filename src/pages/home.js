import { World } from '../alive/world.js';
import { Tile } from '../engine/tiles.js';
import { ORIGAMI, LEVELS, CUTS, CUT_LEVELS, FOLDS, origamiLesson, cutLesson } from '../lessons.js';
import { store, deskOf, theme } from '../store.js';
import { app, esc, brand, toggles, goTo, calm } from '../ui/shell.js';
import { wordmark } from '../ui/wordmark.js';
import { I } from '../ui/icons.js';

const kindOf = (id) => (id.startsWith('cut-') ? 'c' : 'o');
const find = (id) => ORIGAMI.find((m) => m.id === id) || CUTS.find((m) => m.id === id);
const stepsOf = (m) => (m.fold ? FOLDS[m.fold].steps.length * 2 + 3 : m.steps.length);
// 作品墙用的轻量教程，贴图小一些，离开首页后也留着
const lite = new Map();
const liteLesson = (id) => { if (!lite.has(id)) { const m = find(id); lite.set(id, m.fold ? cutLesson(m, m, false, null, { size: 768 }) : origamiLesson(m)); } return lite.get(id); };

const tile = (m, wide) => `<a class="tile ${wide ? 'wide' : ''}" href="#/${kindOf(m.id)}/${m.id}" data-go="${m.id}" data-id="${m.id}">
  <canvas width="${wide ? 960 : 520}" height="520" aria-hidden="true"></canvas>
  <span class="t-lv">${(m.fold ? CUT_LEVELS : LEVELS)[m.level]}</span>${store.isDone(m.id) ? `<span class="t-done">${I.check}学会了</span>` : ''}
  <span class="t-name">${esc(m.name)}</span><span class="t-meta">${stepsOf(m)} 步，约 ${m.minutes} 分钟</span></a>`;

export function home(section) {
  const all = [...ORIGAMI, ...CUTS].map((m) => m.id), n = store.count(all);
  const next = ORIGAMI.find((m) => !store.isDone(m.id)) || CUTS.find((m) => !store.isDone(m.id)) || ORIGAMI[9];
  app.innerHTML = `<div class="home">
    <header class="bar">${brand()}<nav><a href="#/" data-sec="fold">折纸</a><a href="#/cut" data-sec="cut">剪纸</a></nav><div class="toggles">${toggles()}</div></header>
    <section class="hero"><div class="world"></div>
      <div class="hero-txt"><h1 class="wordmark"></h1>
        <p>拖住纸角，亲手折一次。<br>折完，它就活了。</p>
        <div class="hero-act"><a class="btn btn-hot" href="#/${kindOf(next.id)}/${next.id}" data-go="${next.id}">${n === all.length ? '再折一只' : n ? '接着折' : '先折'}${esc(next.name)}</a>
        <span class="hero-n">${n === all.length ? `${n} 个全学会了，纸剧场满座` : n ? `学会 ${n} / ${all.length}，它们已经染上颜色` : `${all.length} 个作品都还是白纸，学会一个就染上颜色`}</span></div></div>
      <div class="tip" hidden></div>
    </section>
    <section class="sec" id="fold"><div class="sec-h"><h2>折纸</h2><p>从四步的小狗，到十七步的千纸鹤。</p></div>
      <div class="mosaic">${ORIGAMI.map((m) => tile(m, m.level >= 2)).join('')}</div></section>
    <section class="sec" id="cut"><div class="sec-h"><h2>剪纸</h2><p>先折再剪，打开的那一下最惊喜。</p></div>
      <div class="mosaic">${CUTS.map((m) => tile(m)).join('')}</div>
      <a class="freeband" href="#/free" data-go="free">${I.scissors}<b>自由剪纸</b><span>不照图案，自己画、自己剪，看打开是什么</span></a></section>
    <footer class="foot">教程里可以拖纸角来折，拖空白处换角度看，滚轮放大。键盘 ← → 换步骤，空格播放。</footer></div>`;

  const root = app.querySelector('.home'), tip = root.querySelector('.tip'), hero = root.querySelector('.hero');
  const paint = () => {
    root.querySelectorAll('.tile').forEach((t) => { const d = deskOf(t.dataset.id); t.style.setProperty('--bg', d.bg); t.style.setProperty('--ink', d.ink); });
    const f = deskOf('free'), b = root.querySelector('.freeband'); b.style.setProperty('--bg', f.bg); b.style.setProperty('--ink', f.ink);
    document.querySelector('meta[name=theme-color]').content = theme.night ? '#11133b' : '#15536f';
  };
  paint();
  const stopWord = wordmark(root.querySelector('.wordmark'));

  let hot = null;
  const world = new World(root.querySelector('.world'), {
    onPick: (id) => goTo(`#/${kindOf(id)}/${id}`, id),
    onHover: (a) => {
      if (a !== hot) { hot = a; tip.hidden = !a; if (a) { const m = find(a.id); tip.innerHTML = `<b>${esc(m.name)}</b>${a.done ? '学会了' : '还是白纸，去折它'}`; } }
      if (a) tip.style.transform = `translate(${a.sx}px, ${Math.max(70, a.sy - a.sr - 6)}px) translate(-50%, -100%)`;
    },
  });
  world.cast();
  const onScroll = () => { world.scroll = Math.min(1, scrollY / innerHeight); root.querySelector('.bar').classList.toggle('solid', scrollY > hero.clientHeight - 70); };
  window.addEventListener('scroll', onScroll, { passive: true });

  /* 作品墙：进入视野才画；鼠标移上去就现场折一遍 */
  const tiles = new Map();
  const make = (el) => { const id = el.dataset.id; const t = new Tile(el.querySelector('canvas'), liteLesson(id), store.look(id), deskOf(id).bg); tiles.set(el, t); return t; };
  let dead = false; const queue = [];
  const pump = () => { if (dead || !queue.length) return; const el = queue.shift(); (tiles.get(el) || make(el)).poster(); el.classList.add('ready'); setTimeout(pump, 16); };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); if (queue.length === 1) setTimeout(pump, 30); } }), { rootMargin: '300px' });
  root.querySelectorAll('.tile').forEach((t) => io.observe(t));
  let live = null, raf = 0, last = 0;
  const loop = (now) => { if (!live) return; live.tick(Math.min(0.05, Math.max(0, now - last) / 1000)); last = now; raf = requestAnimationFrame(loop); };
  const enter = (e) => { if (calm() || e.pointerType === 'touch') return; const t = tiles.get(e.currentTarget); if (!t) return; if (live) live.stop(); live = t; t.start(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); };
  const leave = () => { if (live) { live.stop(); live = null; } };
  root.querySelectorAll('.tile').forEach((t) => { t.addEventListener('pointerenter', enter); t.addEventListener('pointerleave', leave); });
  const onTheme = () => { paint(); tiles.forEach((t, el) => { t.bg = deskOf(el.dataset.id).bg; t.dispose(); t.poster(); }); };
  window.addEventListener('themechange', onTheme);

  const jump = (s, smooth) => { const el = s && root.querySelector('#' + s); if (el) el.scrollIntoView({ behavior: smooth && !calm() ? 'smooth' : 'auto' }); else window.scrollTo(0, 0); };
  root.querySelectorAll('[data-sec]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); jump(a.dataset.sec, true); }));
  jump(section);
  if (import.meta.env.DEV) window.__world = world;

  return () => { dead = true; stopWord(); world.dispose(); io.disconnect(); live = null; tiles.forEach((t) => t.dispose()); window.removeEventListener('scroll', onScroll); window.removeEventListener('themechange', onTheme); };
}

// 开发调试：把所有作品在几个时刻的样子拼成一张图
if (import.meta.env.DEV) {
  window.__sheet = async (ids, ts = [0.6, 1.0, 1.4, 1.8], name = 'alive') => {
    const S = 300, cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = S * ts.length * 3; cv.height = S * Math.ceil(ids.length / 3);
    ids.forEach((id, i) => {
      const t = document.createElement('canvas'); t.width = t.height = S;
      const T = new Tile(t, liteLesson(id), store.look(id), deskOf(id).bg);
      ts.forEach((q, j) => { T.alive(q, 1); const x = ((i % 3) * ts.length + j) * S, y = Math.floor(i / 3) * S; c.fillStyle = deskOf(id).bg; c.fillRect(x, y, S, S); c.drawImage(t, x, y); });
      T.dispose();
    });
    await fetch('/__shot?name=' + name + '.png', { method: 'POST', body: await new Promise((r) => cv.toBlob(r)) });
    return ids.length;
  };
}
