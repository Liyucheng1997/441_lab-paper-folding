// 学习进度、每个作品选过的纸、昼夜。都存在浏览器本地。
import { LOOKS } from './looks.js';
import { mix, luma } from './paper/papers.js';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 隐私模式下存不了就算了 */ } };

const done = new Set(read('origami-done', []));
const papers = read('origami-papers', {});
export const store = {
  isDone: (id) => done.has(id),
  markDone(id) { const fresh = !done.has(id); if (fresh) { done.add(id); write('origami-done', [...done]); } return fresh; },
  count: (ids) => ids.filter((i) => done.has(i)).length,
  look: (id) => ({ ...LOOKS[id], ...papers[id] }),
  setLook(id, { up, down, pattern }) { papers[id] = { up, down, pattern }; write('origami-papers', papers); },
};

export const theme = {
  get night() { return document.documentElement.dataset.theme === 'dark'; },
  set(night) { document.documentElement.dataset.theme = night ? 'dark' : 'light'; localStorage.setItem('origami-theme', night ? 'dark' : 'light'); window.dispatchEvent(new Event('themechange')); },
};

// 桌面色 → 整页配色：晚上把桌面压暗，字色按明暗自动取
export function deskOf(id, night = theme.night) {
  const base = LOOKS[id].bg, bg = night ? mix(base, '#0d1130', 0.68) : base, dark = luma(bg) < 0.56;
  return { bg, dark, ink: dark ? '#ffffff' : mix(base, '#10122b', 0.88), soft: dark ? mix(bg, '#ffffff', 0.74) : mix(bg, '#10122b', 0.68), panel: dark ? mix(bg, '#ffffff', 0.12) : mix(bg, '#ffffff', 0.55), line: dark ? mix(bg, '#ffffff', 0.24) : mix(bg, '#10122b', 0.16) };
}
