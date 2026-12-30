// 各页共用的小件：顶栏、翻纸转场、提示条、选纸。
import { I } from './icons.js';
import { theme, deskOf } from '../store.js';
import { sound } from '../sound.js';
import { PAPERS, patternCanvas, patternInk, paperById } from '../paper/papers.js';

export const app = document.getElementById('app');
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const MARK = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><path d="M2 9 17 4 13 17z" fill="#f2553a"/><path d="M17 4 30 13 13 17z" fill="#ff9a78"/><path d="M13 17 30 13 19 29z" fill="#c93a22"/></svg>';
export const brand = () => `<a class="brand" href="#/">${MARK}<span>折纸学堂</span></a>`;
export const toggles = () => `<button class="ib" data-t="sound" aria-label="${sound.on ? '关掉声音' : '打开声音'}" title="声音">${sound.on ? I.sound : I.mute}</button><button class="ib" data-t="night" aria-label="${theme.night ? '换成白天' : '换成夜晚'}" title="白天 / 夜晚">${theme.night ? I.sun : I.moon}</button>`;

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  if (b.dataset.t === 'sound') sound.toggle(); else theme.set(!theme.night);
  document.querySelectorAll('.toggles').forEach((x) => { x.innerHTML = toggles(); });
});

// 转场：一张对应颜色的纸从右下角翻上来盖住屏幕
let busy = false;
export function goTo(hash, id) {
  if (location.hash === hash || busy) return;
  if (calm()) { location.hash = hash; return; }
  busy = true;
  const color = id ? deskOf(id).bg : theme.night ? '#11133b' : '#15536f', w = document.createElement('div');
  w.className = 'wipe';
  w.innerHTML = '<i></i><i></i>';
  w.style.setProperty('--c', color);
  document.body.append(w);
  const from = 'polygon(100% 100%, 100% 100%, 100% 100%)', to = 'polygon(100% -110%, 100% 100%, -110% 100%)', ease = 'cubic-bezier(.6,.02,.2,1)';
  w.children[0].animate({ clipPath: [from, to] }, { duration: 430, easing: ease, fill: 'both' });
  w.children[1].animate({ clipPath: [from, to] }, { duration: 430, delay: 90, easing: ease, fill: 'both' });
  setTimeout(() => {
    location.hash = hash;
    requestAnimationFrame(() => requestAnimationFrame(() => { busy = false; const a = w.animate({ opacity: [1, 0] }, { duration: 320, easing: 'ease', fill: 'both' }); setTimeout(() => w.remove(), 340); }));
  }, 540);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-go]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault(); goTo(a.getAttribute('href'), a.dataset.go || null);
});

export function toast(html) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = html;
  document.body.append(t); setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4600);
}

export function applyDesk(el, id) {
  const d = deskOf(id);
  for (const k of ['bg', 'ink', 'soft', 'panel', 'line']) el.style.setProperty('--' + k, d[k]);
  el.classList.toggle('on-dark', d.dark);
  document.querySelector('meta[name=theme-color]').content = d.bg;
  return d;
}

/* ---- 选纸 ---- */
export const COLORS = [['朱红', '#d8372a'], ['桃粉', '#ee7f9c'], ['橘', '#f4842b'], ['藤黄', '#f3bf2c'], ['豆绿', '#86b93f'], ['石绿', '#1c8f61'], ['天青', '#4aa3df'], ['靛蓝', '#2360b8'], ['紫藤', '#7a5ccb'], ['赭石', '#a9602f'], ['墨', '#33343f'], ['素白', '#f4f5f8']];

const chips = new Map();
export function chip(color, pattern, size = 88) {
  const key = color + pattern + size;
  if (!chips.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, size, size);
    if (pattern && pattern !== 'plain') {
      const t = document.createElement('canvas'); t.width = t.height = size;
      const y = t.getContext('2d'); y.drawImage(patternCanvas(pattern), 0, 0, 300, 300, 0, 0, size, size);
      y.globalCompositeOperation = 'source-in'; y.fillStyle = patternInk(paperById(pattern), color); y.fillRect(0, 0, size, size);
      x.globalAlpha = 0.9; x.drawImage(t, 0, 0);
    }
    chips.set(key, `url(${c.toDataURL()})`);
  }
  return chips.get(key);
}

export function paperPicker(el, { color, pattern }, onPick) {
  const st = { color, pattern: pattern || 'plain' };
  const render = (open) => {
    el.innerHTML = `<button class="pp-btn" aria-expanded="${open}"><i style="background-image:${chip(st.color, st.pattern)}"></i>换张纸</button>
      <div class="pp" ${open ? '' : 'hidden'}><div class="pp-row" role="group" aria-label="纸的颜色">${COLORS.map(([n, c]) => `<button data-c="${c}" class="${c === st.color ? 'on' : ''}" style="background:${c}" title="${n}" aria-label="${n}"></button>`).join('')}</div>
      <div class="pp-pat" role="group" aria-label="花纹">${PAPERS.map((p) => `<button data-p="${p.id}" class="${p.id === st.pattern ? 'on' : ''}"><i style="background-image:${chip(st.color, p.id)}"></i>${p.name}</button>`).join('')}</div></div>`;
  };
  render(false);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (b.classList.contains('pp-btn')) return render(el.querySelector('.pp').hidden);
    if (b.dataset.c) st.color = b.dataset.c;
    if (b.dataset.p) st.pattern = b.dataset.p;
    render(true); onPick(st);
  });
  const away = (e) => { if (!el.contains(e.target)) { const p = el.querySelector('.pp'); if (p && !p.hidden) render(false); } };
  document.addEventListener('pointerdown', away);
  return () => document.removeEventListener('pointerdown', away);
}
