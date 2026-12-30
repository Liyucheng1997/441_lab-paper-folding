// 教程播放器：播放、拖纸角亲手折、折线箭头、最后一步让作品活过来。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { poseOps, placePoint } from './fold.js';
import { Stage, makeRenderer, DEFAULT_DIR } from './stage.js';
import { Actor } from '../alive/actor.js';
import { finaleSet } from '../alive/finale.js';
import { Confetti } from '../alive/props.js';

const SVG = 'http://www.w3.org/2000/svg';
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const out3 = (x) => 1 - (1 - clamp01(x)) ** 3;
const PATH_N = 28;

// 找出这一步里每个折叠动作“手该捏在哪里”，以及那一点走过的路线
function findMoves(frame) {
  const groups = new Map(), o = new Float64Array(6);
  if (frame.rev) return [];
  const at = (piece, pt, t) => { placePoint(poseOps(piece, t, frame.rigid), pt[0], pt[1], o); return new THREE.Vector3(o[0], o[1], o[2]); };
  for (const piece of frame.pieces) for (const a of piece.anims) {
    for (const pt of piece.poly) {
      const mid = (a.win[0] + a.win[1]) / 2;
      const t1 = a.bend && a.bend.kind === 'crease' ? mid : a.win[1];
      const d = at(piece, pt, a.win[0]).distanceTo(at(piece, pt, t1));
      const g = groups.get(a.id);
      if (!g || d > g.d + 1e-4) groups.set(a.id, { d, piece, pt, win: a.win, kind: a.bend ? a.bend.kind : 'free' });
    }
  }
  let list = [...groups.values()].filter((g) => g.d > 0.05);
  const rigidOne = frame.pieces.some((p) => p.anims.length > 1) && list.some((g, i) => list.some((h, j) => j > i && g.win[0] === h.win[0]));
  if (rigidOne) list = [list.sort((a, b) => b.d - a.d)[0]]; // 联动的动作只标一处
  return list.map((g) => ({ ...g, path: Array.from({ length: PATH_N + 1 }, (_, i) => at(g.piece, g.pt, g.win[0] + ((g.win[1] - g.win[0]) * i) / PATH_N)) }));
}

export class Viewer {
  constructor(el, { onChange, onSound, onAlive } = {}) {
    this.el = el;
    this.onChange = onChange || (() => {});
    this.onSound = onSound || (() => {});
    this.onAlive = onAlive || (() => {});
    this.renderer = makeRenderer();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(this.renderer.domElement);
    this.stage = new Stage();
    this.camera = this.stage.camera;
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.setAttribute('class', 'hints');
    el.appendChild(this.svg);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 1.2, maxDistance: 18 });
    this.controls.addEventListener('start', () => { this.fit = 0; });
    this.confetti = new Confetti();
    this.stage.scene.add(this.confetti.mesh);
    this.inset = { left: 0, right: 0, top: 0, bottom: 0 };
    Object.assign(this, { k: 0, t: 0, playing: false, delay: 0, speed: 1, auto: false, fit: 0, goalDir: null, spring: null, grab: null, moves: [], alive: null, time: 0, lastDrop: 0 });
    this.bindGrab();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    this.last = performance.now();
    const loop = (now) => { this.raf = requestAnimationFrame(loop); const dt = Math.max(0, now - this.last) / 1000; this.last = now; this.adapt(dt); this.tick(Math.min(0.05, dt)); };
    this.raf = requestAnimationFrame(loop);
  }

  // 连续掉帧就降像素比，老电脑也能顺着折
  adapt(dt) {
    if (dt > 0.2) return;
    this.slow = dt > 0.03 ? (this.slow || 0) + 1 : Math.max(0, (this.slow || 0) - 1);
    if (this.slow > 50 && this.renderer.getPixelRatio() > 1) { this.slow = 0; this.renderer.setPixelRatio(Math.max(1, this.renderer.getPixelRatio() - 0.5)); this.resize(); }
  }

  resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, i = this.inset;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // 侧栏占掉的地方不算数，纸要摆在剩下那块的正中
    this.camera.setViewOffset(w, h, -(i.left - i.right) / 2, -(i.top - i.bottom) / 2, w, h);
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (this.lesson) this.fit = 1;
  }
  setInsets(i) { Object.assign(this.inset, i); this.resize(); }
  fitDist(r) {
    const i = this.inset, free = { w: Math.max(80, this.w - i.left - i.right), h: Math.max(80, this.h - i.top - i.bottom) };
    return this.stage.fitDistance(r, free.w / free.h) * (this.h / free.h);
  }

  setLesson(lesson, look) {
    this.lesson = lesson;
    this.stage.setLesson(lesson, look);
    this.look = look;
    this.camera.position.set(...DEFAULT_DIR).normalize().multiplyScalar(this.fitDist(this.stage.paperR) * 1.5);
    this.controls.target.set(0, 0, 0);
    this.go(0, false);
  }
  setLook(look) { this.look = look; this.stage.setLook(look); if (this.alive) this.alive.actor.setLook(look); }

  resetView() { this.goalDir = new THREE.Vector3(...(this.alive ? this.aliveDir : this.lesson.frames[this.k].cam || DEFAULT_DIR)).normalize(); this.fit = 1; }

  go(k, play = true) {
    const frames = this.lesson.frames;
    this.k = Math.max(0, Math.min(frames.length - 1, k));
    const f = frames[this.k], last = this.k === frames.length - 1;
    this.endAlive();
    this.stage.setFrame(f);
    this.moves = findMoves(f);
    this.buildHints();
    this.t = 0; this.spring = null; this.grab = null;
    this.playing = play && !last;
    this.delay = play ? 0.45 : 0;
    clearTimeout(this.autoTimer);
    this.goalDir = new THREE.Vector3(...(f.cam || DEFAULT_DIR)).normalize();
    this.fit = 1;
    this.stage.update(0);
    if (last) this.startAlive();
    this.onChange();
  }

  /* ---- 活过来 ---- */
  startAlive() {
    const L = this.lesson, tex = this.stage.textures;
    const actor = new Actor({ id: L.id, faces: L.final, paper: L.paper, look: this.look, cutMap: tex && tex.cut, material: this.stage.mat });
    if (tex) this.stage.mat.map = tex.cut;
    const lift = Math.max(0.55, actor.extent * 0.75);
    const set = finaleSet(actor.rig.set, { bg: this.bg || '#ffffff', size: actor.extent, sink: actor.rig.sink || 0, hang: actor.rig.hang, look: this.look });
    this.stage.scene.add(actor.root, set.group);
    this.stage.root.visible = false;
    this.stage.shadowRange(Math.max(2.6, actor.extent * 2.6));
    this.alive = { actor, set, t: 0, lift };
    this.aliveDir = [0.1, 0.1, 1];
    this.goalDir = new THREE.Vector3(...this.aliveDir).normalize();
    this.fit = 2.4;
    this.onAlive(true);
    this.popped = false;
  }
  endAlive() {
    if (!this.alive) return;
    const { actor, set } = this.alive;
    this.stage.scene.remove(actor.root, set.group);
    actor.dispose(); set.dispose();
    this.stage.root.visible = true;
    this.stage.shadowRange(2.6);
    this.alive = null;
    this.onAlive(false);
  }

  seek(t) { this.playing = false; this.spring = null; this.setT(t); }
  setT(t) { this.sound(t); this.t = t; this.stage.update(t); this.onChange(); }
  sound(t) {
    const f = this.lesson.frames[this.k], dv = Math.abs(t - this.t);
    if (f.pieces.some((p) => p.anims.length)) {
      if (dv > 0) this.onSound('rustle', dv);
      for (const m of this.moves) if (this.t < m.win[1] - 0.03 && t >= m.win[1] - 0.03) this.onSound('press');
    } else if (typeof f.tex === 'function' && this.t < 0.5 && t >= 0.5) this.onSound('snip');
  }
  play() {
    this.byHand = false;
    if (this.k === this.lesson.frames.length - 1) { this.go(0, true); return; }
    if (this.t >= 1) this.t = 0;
    this.spring = null;
    this.playing = true; this.delay = this.t === 0 ? 0.25 : 0;
    this.stage.update(this.t); this.onChange();
  }
  pause() { this.playing = false; clearTimeout(this.autoTimer); this.onChange(); }
  showEnd(k) { this.go(k, false); if (!this.alive) { this.t = 1; this.stage.update(1); } this.onChange(); }

  duration() {
    const f = this.lesson.frames[this.k];
    if (!f.pieces.some((p) => p.anims.length)) return f.tex ? 1.1 : 0.5;
    const stagger = f.pieces.some((p) => p.anims.some((a) => a.win[0] > 0));
    return stagger ? 3.2 : 2.1;
  }

  /* ---- 拖纸角 ---- */
  toScreen(v, out = {}) {
    _v.copy(v).project(this.camera);
    out.x = (_v.x * 0.5 + 0.5) * this.w; out.y = (-_v.y * 0.5 + 0.5) * this.h;
    return out;
  }
  bindGrab() {
    const cv = this.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // 点到了哪片会动的纸？命中后，用那一点自己的运动轨迹来换算进度
    const pick = (e) => {
      if (this.alive || !this.moves.length) return null;
      const p = local(e);
      this.camera.updateMatrixWorld();
      ndc.set((p.x / this.w) * 2 - 1, -(p.y / this.h) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      const mesh = this.stage.paper.mesh;
      mesh.geometry.computeBoundingSphere(); mesh.geometry.boundingBox = null;
      this.stage.root.updateMatrixWorld();
      const hit = ray.intersectObject(mesh)[0];
      let piece = null, pt = null;
      if (hit) {
        const vi = hit.face.a, rg = this.stage.paper.ranges.find(([a, b]) => vi >= a && vi < b), P = this.stage.paper.P;
        if (rg && rg[2].anims.length) {
          piece = rg[2];
          // 取命中三角形的重心坐标，换回纸面坐标
          const g = mesh.geometry.attributes.position, A = new THREE.Vector3().fromBufferAttribute(g, hit.face.a), B = new THREE.Vector3().fromBufferAttribute(g, hit.face.b), C = new THREE.Vector3().fromBufferAttribute(g, hit.face.c);
          const bc = THREE.Triangle.getBarycoord(mesh.worldToLocal(hit.point.clone()), A, B, C, new THREE.Vector3());
          if (bc) pt = [0, 1].map((k) => P[hit.face.a * 2 + k] * bc.x + P[hit.face.b * 2 + k] * bc.y + P[hit.face.c * 2 + k] * bc.z);
        }
      }
      if (!pt) { // 捏提示圆点附近也算
        const m = this.moves.find((q) => { const s = this.handleAt(q); return s && Math.hypot(s.x - p.x, s.y - p.y) < 30; });
        if (!m) return null;
        piece = m.piece; pt = m.pt;
      }
      return { piece, pt, p };
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button || this.playing) return;
      const hit = pick(e);
      if (!hit) return;
      const f = this.lesson.frames[this.k], o = new Float64Array(6), N = 80;
      // 同一片纸可能先后参与几折，只跟着当前这一折走
      const now = this.t >= 0.995 ? 1 : this.t;
      const an = hit.piece.anims.find((a) => now < a.win[1] - 1e-3) || hit.piece.anims[hit.piece.anims.length - 1];
      const crease = an.bend && an.bend.kind === 'crease';
      const [w0, w1] = an.win, lo = crease && now > (w0 + w1) / 2 ? (w0 + w1) / 2 : w0, hi = crease && now <= (w0 + w1) / 2 ? (w0 + w1) / 2 : w1;
      const path = [];
      for (let i = 0; i <= N; i++) {
        const t = lo + ((hi - lo) * i) / N;
        placePoint(poseOps(hit.piece, t, f.rigid), hit.pt[0], hit.pt[1], o);
        path.push({ t, ...this.toScreen(_p.set(o[0], o[1], o[2] + this.stage.liftAt(t))) });
      }
      const len = path.reduce((s, q, i) => (i ? s + Math.hypot(q.x - path[i - 1].x, q.y - path[i - 1].y) : 0), 0);
      if (len < 24) return;
      const start = path.reduce((b, q) => (Math.abs(q.t - now) < Math.abs(b.t - now) ? q : b));
      this.grab = { path, dx: hit.p.x - start.x, dy: hit.p.y - start.y, lo, hi, t: now, crease };
      this.spring = null; this.fit = 0;
      this.controls.enabled = false;
      cv.setPointerCapture(e.pointerId);
      cv.classList.add('grabbing');
      e.stopImmediatePropagation();
    }, { capture: true });
    cv.addEventListener('pointermove', (e) => {
      const g = this.grab;
      if (!g) {
        const now = performance.now();
        if (!e.buttons && now - this.lastDrop > 60) { this.lastDrop = now; cv.classList.toggle('can-fold', !this.playing && !!pick(e)); }
        return;
      }
      const p = local(e), x = p.x - g.dx, y = p.y - g.dy;
      let best = null;
      for (const q of g.path) { const d = Math.hypot(q.x - x, q.y - y) + Math.abs(q.t - g.t) * 34; if (!best || d < best.d) best = { d, t: q.t }; }
      g.goal = best.t;
    });
    const up = () => {
      const g = this.grab;
      if (!g) return;
      this.grab = null; this.controls.enabled = true; cv.classList.remove('grabbing');
      const u = ((g.goal ?? this.t) - g.lo) / (g.hi - g.lo);
      // 折过一半就顺势压平，否则弹回去；压折痕的动作松手后会自己打开
      this.spring = { to: u > 0.42 ? (g.crease ? this.endOf(g) : g.hi) : g.lo };
      this.byHand = true;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
  }
  endOf(g) { const m = this.moves.find((q) => q.win[0] <= g.lo + 1e-6 && q.win[1] >= g.hi - 1e-6); return m ? m.win[1] : g.hi; }

  /* ---- 折的方向提示 ---- */
  handleAt(m) {
    if (!this.waiting(m)) return null;
    const v = m.path[this.pathStart(m)];
    return this.toScreen(_p.copy(v).setZ(v.z + this.stage.root.position.z));
  }
  // 还没做的动作：刚开始时全部提示，折过一个之后只提示下一个
  waiting(m) {
    if (this.t < 0.02) return true;
    return this.t < m.win[1] - 0.03 && this.moves.find((q) => this.t < q.win[1] - 0.03) === m;
  }
  pathStart(m) { return Math.min(PATH_N - 1, Math.round(clamp01((this.t - m.win[0]) / (m.win[1] - m.win[0])) * PATH_N)); }
  buildHints() {
    this.svg.innerHTML = '';
    this.hints = this.moves.map((m, i) => {
      const g = document.createElementNS(SVG, 'g');
      g.innerHTML = '<path class="hw"/><path class="hl"/><path class="ha"/><circle class="hp" r="11"/><circle class="hd" r="6"/>';
      g.style.setProperty('--i', i);
      this.svg.appendChild(g);
      return { m, g, el: [...g.children] };
    });
  }
  drawHints() {
    const show = !this.alive && !this.playing && !this.grab && !this.spring;
    for (const { m, g, el } of this.hints || []) {
      const i0 = this.pathStart(m), on = show && this.waiting(m) && !(m.kind === 'crease' && i0 > PATH_N * 0.4);
      const o = on ? 1 : 0;
      g.style.opacity = o;
      if (!o) continue;
      const lift = this.stage.root.position.z, n = m.kind === 'crease' ? PATH_N / 2 : PATH_N;
      const pts = m.path.slice(i0, n + 1).map((v) => this.toScreen(_p.copy(v).setZ(v.z + lift)));
      const a = pts[0], b = pts[pts.length - 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 12) { g.style.opacity = 0; continue; }
      // 从正上方看，纸角走的几乎是直线；把它撑成一道弧，才像折纸图上的箭头
      const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d, side = ny > 0 ? -1 : 1, bow = Math.min(46, d * 0.22) * side;
      const c = pts[Math.round((pts.length - 1) / 2)], cx = c.x + nx * bow, cy = c.y + ny * bow;
      const qx = 2 * cx - (a.x + b.x) / 2, qy = 2 * cy - (a.y + b.y) / 2;
      const path = `M${a.x} ${a.y}Q${qx} ${qy} ${b.x} ${b.y}`;
      const an = Math.atan2(b.y - qy, b.x - qx), H = 15, W = 0.5;
      const back = m.kind === 'crease' ? ` M${a.x} ${a.y}` : '';
      el[0].setAttribute('d', path); el[1].setAttribute('d', path + back);
      el[2].setAttribute('d', `M${b.x - H * Math.cos(an - W)} ${b.y - H * Math.sin(an - W)}L${b.x} ${b.y}L${b.x - H * Math.cos(an + W)} ${b.y - H * Math.sin(an + W)}`);
      for (const i of [3, 4]) { el[i].setAttribute('cx', a.x); el[i].setAttribute('cy', a.y); }
    }
  }

  tick(dt) {
    this.time += dt;
    if (this.playing) {
      if (this.delay > 0) this.delay -= dt;
      else {
        const t = Math.min(1, this.t + (dt * this.speed) / this.duration());
        if (t >= 1) {
          this.playing = false;
          if (this.auto && this.k < this.lesson.frames.length - 1) this.autoTimer = setTimeout(() => this.go(this.k + 1, true), 650 / this.speed);
        }
        this.setT(t);
      }
    } else if (this.grab && this.grab.goal != null) {
      const g = this.grab, a = 1 - Math.exp(-dt * 22);
      g.t = g.goal;
      const t = this.t + (g.goal - this.t) * a;
      if (Math.abs(t - this.t) > 1e-5) this.setT(t);
    } else if (this.spring) {
      const s = this.spring, d = s.to - this.t, v = Math.max(0.35, Math.abs(d) * 5) * dt;
      if (Math.abs(d) <= v) { this.spring = null; this.setT(s.to); } else this.setT(this.t + Math.sign(d) * v);
    }

    let center = this.stage.bounds.c, radius = this.stage.bounds.r;
    if (this.alive) {
      const A = this.alive, { actor, set } = A;
      A.t += dt;
      const rise = out3(A.t / 1.3), k = out3((A.t - 0.35) / 1.5);
      actor.root.position.copy(actor.center); actor.root.position.z += A.lift * rise + 0.004;
      const pop = A.t > 0.45 ? 1 + 0.16 * Math.exp(-(A.t - 0.45) * 4) * Math.sin((A.t - 0.45) * 13) : 1;
      actor.root.scale.setScalar(pop);
      actor.update(A.t, k);
      set.group.position.copy(actor.center); set.group.position.z += A.lift;
      set.update(A.t, out3((A.t - 0.3) / 1.4));
      if (!this.popped && A.t > 0.5) { this.popped = true; this.confetti.burst(actor.root.position, actor.extent * 0.8, [this.look.down, this.look.up, '#ffffff', '#ffd257', '#f2553a', '#4aa3df']); this.onSound('alive'); }
      center = _c.copy(actor.center); center.z += A.lift;
      radius = actor.extent * 0.72;
    }
    this.confetti.update(dt);

    if (this.fit > 0) {
      this.fit -= dt * 0.7;
      const a = 1 - Math.exp(-dt * 4.2), T = this.controls.target;
      T.lerp(center, a);
      _d.copy(this.camera.position).sub(T);
      const cur = _d.length(), goal = this.fitDist(radius);
      _d.normalize();
      if (this.goalDir) _d.lerp(this.goalDir, a).normalize();
      this.camera.position.copy(T).addScaledVector(_d, cur + (goal - cur) * a);
      if (this.fit <= 0) this.goalDir = null;
    }
    this.controls.update();
    this.renderer.render(this.stage.scene, this.camera);
    this.drawHints();
  }

  // 把当前画面存成一张图
  async snapshot(bg) {
    const cv = document.createElement('canvas'), src = this.renderer.domElement, S = 1200;
    cv.width = cv.height = S;
    const x = cv.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    this.renderer.render(this.stage.scene, this.camera);
    const r = src.width / this.w, i = this.inset, fw = (this.w - i.left - i.right) * r, fh = (this.h - i.top - i.bottom) * r, m = Math.min(fw, fh);
    x.drawImage(src, i.left * r + (fw - m) / 2, i.top * r + (fh - m) / 2, m, m, 0, 0, S, S);
    return new Promise((ok) => cv.toBlob(ok, 'image/png'));
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.autoTimer);
    this.ro.disconnect();
    this.controls.dispose();
    this.endAlive();
    this.stage.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove(); this.svg.remove();
  }
}
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3();
