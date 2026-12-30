// 舞台：灯光、桌面阴影、纸、折线。播放器和作品墙共用。
import * as THREE from 'three';
import { poseOps, placePoint, LAYER } from './fold.js';
import { PaperMesh, paperBox } from '../paper/mesh.js';
import { paperMaterial, setPaperColors, setPattern, CreaseMap } from '../paper/material.js';

export const DEFAULT_DIR = [0.16, -0.42, 1];
export const FOV = 28;
export const VALLEY = '#0a66d6', MOUNTAIN = '#d6331f';

export function setupLights(scene, r = 2.6) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe2def0, 1.75));
  const key = new THREE.DirectionalLight(0xfff6e8, 2.2);
  key.position.set(-2.6, 3.4, 5.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3.2;
  key.shadow.bias = -0.0008; key.shadow.normalBias = 0.0036;
  const c = key.shadow.camera;
  c.left = c.bottom = -r; c.right = c.top = r; c.near = 0.5; c.far = 16;
  scene.add(key, key.target);
  return key;
}

export function makeRenderer(opts = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', ...opts });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  return r;
}

function dashes(line, z, w, grow) {
  const { a, b, dir } = line, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
  const pat = dir === 'mountain' ? [0.085, 0.036, 0.016, 0.036] : [0.055, 0.036], pos = [];
  let u = -0.05, i = 0;
  while (u < L + 0.05) {
    const len = pat[i % pat.length];
    if (i % 2 === 0) {
      const u1 = u - grow, u2 = Math.min(u + len, L + 0.05) + grow;
      const P = (uu, s) => [a[0] + d[0] * uu + n[0] * w * s, a[1] + d[1] * uu + n[1] * w * s, z];
      pos.push(...P(u1, -1), ...P(u2, -1), ...P(u2, 1), ...P(u1, -1), ...P(u2, 1), ...P(u1, 1));
    }
    u += len; i++;
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

export function frameBounds(frame) {
  const o = new Float64Array(6), b = new THREE.Box3(), v = new THREE.Vector3(), pts = [];
  for (const p of frame.pieces) for (const t of [0, 1]) { const po = poseOps(p, t, true); for (const pt of p.poly) { placePoint(po, pt[0], pt[1], o); pts.push([o[0], o[1], o[2]]); b.expandByPoint(v.set(o[0], o[1], o[2])); } }
  const c = b.getCenter(new THREE.Vector3());
  return { c, r: Math.max(...pts.map((p) => Math.hypot(p[0] - c.x, p[1] - c.y, p[2] - c.z))) };
}

const LIFTS = 32;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export class Stage {
  constructor({ shadow = 0.24 } = {}) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    this.key = setupLights(this.scene);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.mat = paperMaterial();
    this.paper = new PaperMesh(this.mat);
    this.root.add(this.paper.mesh);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: shadow, color: 0x0b1030 }));
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.crease = new CreaseMap();
    this.guides = [];
  }

  setLesson(lesson, look) {
    this.lesson = lesson;
    this.box = paperBox(lesson.paper);
    this.paperR = Math.hypot(this.box.w, this.box.h) / 2;
    this.textures = lesson.textures || null;
    this.mat.alphaTest = this.textures ? 0.5 : 0; this.mat.alphaToCoverage = !!this.textures;
    this.mat.map = this.textures ? this.textures.plain || this.textures.cut : null;
    this.mat.needsUpdate = true;
    this.mat.userData.u.uCrease.value = this.crease.tex;
    if (look) this.setLook(look);
  }

  setLook({ up, down, pattern }) {
    setPaperColors(this.mat, up, down);
    setPattern(this.mat, pattern || 'plain', down, !!this.textures);
  }

  // 活过来以后布景更大，阴影范围也要跟着放大
  shadowRange(r) { const c = this.key.shadow.camera; if (c.right === r) return; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); }

  clearGuides() {
    for (const g of this.guides) { this.root.remove(g.mesh, g.halo); for (const m of [g.mesh, g.halo]) { m.geometry.dispose(); m.material.dispose(); } }
    this.guides = [];
  }

  setFrame(frame, { h = 0.055, guides = true } = {}) {
    this.frame = frame;
    this.clearGuides();
    const moving = frame.pieces.some((p) => p.anims.length);
    this.paper.setPieces(frame.pieces, this.box, moving && !frame.rigid ? h : 0.4);
    this.crease.draw(frame.creaseFaces || frame.faces || [], this.box);
    // 预先量好每个时刻纸的最低点：向后折时，整张纸会被自然地拿起来
    this.lifts = [];
    if (moving) for (let i = 0; i <= LIFTS; i++) this.lifts.push(Math.max(0, -this.paper.pose(i / LIFTS, frame.rigid)));
    else this.lifts.push(Math.max(0, -this.paper.pose(0, frame.rigid)));
    if (guides && !frame.rev) {
      const top = Math.max(...frame.pieces.map((p) => Math.abs(p.off0)));
      for (const line of frame.lines || []) {
        const mk = (color, w, z, order, grow) => { const m = new THREE.Mesh(dashes(line, z, w, grow), new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = order; this.root.add(m); return m; };
        this.guides.push({ line, halo: mk('#ffffff', 0.0145, top + LAYER * 2, 9, 0.007), mesh: mk(line.dir === 'mountain' ? MOUNTAIN : VALLEY, 0.0075, top + LAYER * 3, 10, 0) });
      }
    }
    this.bounds = frameBounds(frame);
  }

  liftAt(t) {
    const L = this.lifts;
    if (L.length === 1) return L[0];
    const x = clamp01(t) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x));
    return L[i] + (L[i + 1] - L[i]) * (x - i);
  }

  update(t) {
    const f = this.frame;
    if (!f) return;
    const tt = f.rev ? 1 - t : t;
    this.paper.pose(tt, f.rigid);
    this.root.position.z = this.liftAt(tt) + 0.004;
    for (const g of this.guides) {
      const [w0, w1] = g.line.win, o = 1 - clamp01((t - w0) / ((w1 - w0) * 0.25));
      g.mesh.material.opacity = o; g.halo.material.opacity = o * 0.85;
      g.mesh.visible = g.halo.visible = o > 0.01;
    }
    if (this.textures) this.mat.map = this.textures[typeof f.tex === 'function' ? f.tex(t) : f.tex || 'plain'] || this.textures.cut;
  }

  fitDistance(r, aspect, min = 0.42) {
    const v = (FOV * Math.PI) / 360, h = Math.atan(Math.tan(v) * aspect);
    return (Math.max(r, (this.paperR || 1) * min) / Math.sin(Math.min(v, h))) * 1.08;
  }

  dispose() { this.clearGuides(); this.paper.dispose(); this.crease.dispose(); this.mat.dispose(); this.ground.geometry.dispose(); this.ground.material.dispose(); this.key.shadow.map && this.key.shadow.map.dispose(); }
}
