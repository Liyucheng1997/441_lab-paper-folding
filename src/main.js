import './style.css';
import { home } from './pages/home.js';
import { lessonPage } from './pages/lesson.js';
import { freePage } from './pages/free.js';

let leave = null;
function route() {
  if (leave) { leave(); leave = null; }
  const h = location.hash.replace(/^#\/?/, '').split('/');
  document.documentElement.classList.toggle('in-desk', !!h[1] || h[0] === 'free');
  window.scrollTo(0, 0);
  if (h[0] === 'o' && h[1]) leave = lessonPage('origami', h[1]);
  else if (h[0] === 'c' && h[1]) leave = lessonPage('cut', h[1]);
  else if (h[0] === 'free') leave = freePage();
  else leave = home(h[0] === 'cut' ? 'cut' : null);
}
window.addEventListener('hashchange', route);
route();
