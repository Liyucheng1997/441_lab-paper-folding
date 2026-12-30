// 作品墙和步骤胶片上的小图：共用一个离屏渲染器，画好后贴到各自的 2D 画布上。
import * as THREE from 'three';
import { Stage, makeRenderer, DEFAULT_DIR } from './stage.js';
import { Actor } from '../alive/actor.js';
import { finaleSet } from '../alive/finale.js';

const ALIVE_DIR = new THREE.Vector3(0.1, 0.12, 1).normalize();
let R = null;
function ctx() {
  if (!R) {
    const renderer = makeRenderer({ preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    R = { renderer, stage: new Stage(), w: 0, h: 0 };
  }
  return R;
}

function shoot(canvas, dir, center, radius, up = 0) {
  center = center.clone(); center.y -= radius * up;
  const { renderer, stage } = ctx(), w = canvas.width, h = canvas.height;
  if (R.w !== w || R.h !== h) { renderer.setSize(w, h); R.w = w; R.h = h; stage.camera.aspect = w / h; stage.camera.updateProjectionMatrix(); }
  stage.camera.position.copy(center).addScaledVector(dir, stage.fitDistance(radius, w / h, 0));
  stage.camera.lookAt(center);
  renderer.render(stage.scene, stage.camera);
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, w, h);
  c.drawImage(renderer.domElement, 0, 0);
}

// 某一步折完的样子（胶片用）
export function drawStep(lesson, k, look, canvas) {
  const { stage } = ctx(), f = lesson.frames[k];
  stage.root.visible = true;
  stage.setLesson(lesson, look);
  stage.setFrame(f, { guides: false, h: 0.5 });
  stage.update(1);
  const b = new THREE.Box3().setFromBufferAttribute(stage.paper.pos), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  shoot(canvas, new THREE.Vector3(...(f.cam || DEFAULT_DIR)).normalize(), c, Math.max(0.42, s.length() / 2));
}

// 作品墙上的一格：平时是折好的样子；鼠标移上来，从一张纸开始折一遍，然后活过来
export class Tile {
  constructor(canvas, lesson, look, bg) {
    Object.assign(this, { canvas, lesson, look, bg, t: 0, running: false });
  }
  ensure() {
    if (this.actor) return;
    const L = this.lesson;
    this.actor = new Actor({ id: L.id, faces: L.final, paper: L.paper, look: this.look, cutMap: L.textures && L.textures.cut });
    this.set = finaleSet(this.actor.rig.set, { bg: this.bg, size: this.actor.extent, sink: this.actor.rig.sink || 0, hang: this.actor.rig.hang, look: this.look });
    this.lift = Math.max(0.55, this.actor.extent * 0.75);
  }
  alive(T, k) {
    const { stage } = ctx();
    this.ensure();
    const { actor, set } = this;
    stage.root.visible = false;
    stage.scene.add(actor.root, set.group);
    actor.root.position.copy(actor.center); actor.root.position.z += this.lift;
    set.group.position.copy(actor.root.position);
    actor.update(T, k); set.update(T, k);
    shoot(this.canvas, ALIVE_DIR, actor.root.position, actor.extent * 0.72, 0.1);
    stage.scene.remove(actor.root, set.group);
  }
  poster() { this.alive(1.3, 1); }
  start() { this.t = 0; this.key = -1; this.running = true; }
  stop() { this.running = false; this.poster(); }
  tick(dt) {
    const F = this.lesson.frames, n = F.length - 1, per = Math.min(0.62, 4.2 / n);
    this.t += dt;
    const x = this.t / per, k = Math.floor(x);
    if (k >= n) { const a = this.t - n * per; this.alive(1.3 + a, 1); return; }
    const { stage } = ctx();
    stage.root.visible = true;
    if (this.key !== k) { this.key = k; stage.setLesson(this.lesson, this.look); stage.setFrame(F[k], { guides: false, h: 0.09 }); this.b0 = this.b1 || stage.bounds; this.b1 = stage.bounds; }
    const u = Math.min(1, (x - k) * 1.15);
    stage.update(u);
    const e = u * u * (3 - 2 * u);
    shoot(this.canvas, new THREE.Vector3(...(F[k].cam || DEFAULT_DIR)).normalize(), this.b0.c.clone().lerp(this.b1.c, e), Math.max(0.62, this.b0.r + (this.b1.r - this.b0.r) * e) * 1.18, 0.14);
  }
  dispose() { if (this.actor) { this.actor.dispose(); this.set.dispose(); } this.actor = null; }
}
