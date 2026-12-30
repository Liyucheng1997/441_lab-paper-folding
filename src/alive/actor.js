// 演员：一个折好的作品 + 它的动法。首页的纸剧场、教程最后一步、作品墙都用它。
import * as THREE from 'three';
import { ap, centroid, staticPieces, splitFaces } from '../engine/fold.js';
import { PaperMesh, paperBox } from '../paper/mesh.js';
import { paperMaterial, setPaperColors, setPattern } from '../paper/material.js';
import { RIGS, blink } from './rigs.js';

const INK = new THREE.MeshStandardMaterial({ color: 0x1b1a22, roughness: 0.5 });
const SPARK = new THREE.MeshBasicMaterial({ color: 0xffffff });
const PINK = new THREE.MeshStandardMaterial({ color: 0xf0647c, roughness: 0.8 });
const CHEEK = new THREE.MeshStandardMaterial({ color: 0xf58a7a, roughness: 0.9, transparent: true, opacity: 0.75 });
const disc = new THREE.CircleGeometry(1, 28);

function makeFace(list, z) {
  const g = new THREE.Group(), eyes = [];
  const add = (geo, mat, x, y, sx, sy, dz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z + dz); m.scale.set(sx, sy, 1); g.add(m); return m; };
  for (const f of list) {
    if (f.k === 'eye') {
      const e = new THREE.Group();
      e.position.set(f.x, f.y, z);
      const a = new THREE.Mesh(disc, INK); a.scale.set(f.r * (f.cat ? 0.86 : 1), f.r * (f.cat ? 1.15 : 1), 1);
      const b = new THREE.Mesh(disc, SPARK); b.scale.setScalar(f.r * 0.32); b.position.set(-f.r * 0.28, f.r * 0.34, 0.002);
      e.add(a, b); g.add(e); eyes.push(e);
    } else if (f.k === 'nose') add(disc, f.pink ? PINK : INK, f.x, f.y, f.w, f.h);
    else if (f.k === 'cheek') add(disc, CHEEK, f.x, f.y, f.r * 1.2, f.r * 0.8);
    else if (f.k === 'tongue') {
      const s = new THREE.Shape(); s.moveTo(-1, 0); s.lineTo(1, 0); s.lineTo(1, -1); s.absarc(0, -1, 1, 0, Math.PI, true); s.lineTo(-1, 0);
      add(new THREE.ShapeGeometry(s, 12), PINK, f.x, f.y, f.w, f.h * 0.55, -0.002);
    } else if (f.k === 'whisker') { const m = add(new THREE.PlaneGeometry(1, 1), INK, f.x + f.l / 2, f.y, Math.abs(f.l), 0.009); m.rotation.z = f.a; }
    else if (f.k === 'mouth') {
      for (const s of [-1, 1]) add(new THREE.RingGeometry(0.036, 0.047, 20, 1, Math.PI, Math.PI), INK, f.x + s * 0.041, f.y + 0.012, 1, 1);
    }
  }
  g.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  return { g, eyes };
}

export class Actor {
  // finalFaces：折完最后一步的面；look：{ up, down, pattern }；cutMap：剪纸的镂空贴图
  constructor({ id, faces, paper, look, cutMap, detail = 1, material }) {
    this.id = id;
    this.rig = RIGS[id] || { size: 1, h: 0.2, part: () => 'a' };
    if (this.rig.split) faces = splitFaces(faces, this.rig.split);
    this.own = !material;
    this.mat = material || paperMaterial();
    this.isCut = !!cutMap;
    if (cutMap && !material) { this.mat.map = cutMap; this.mat.alphaTest = 0.5; this.mat.alphaToCoverage = true; }
    this.paper = new PaperMesh(this.mat);
    const pieces = staticPieces(faces);
    this.paper.setPieces(pieces, paperBox(paper), this.rig.h / detail);
    this.paper.pose(1, true);
    this.base = this.paper.pos.array.slice();
    this.baseN = this.paper.nor.array.slice();
    this.parts = this.paper.ranges.map(([a, b, p]) => { const c = centroid(p.poly); return [a, b, this.rig.part({ c, p: ap(p.m1, c), tags: p.tags, layer: p.layer })]; });

    const box = new THREE.Box3().setFromArray(this.base);
    this.center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    this.extent = Math.max(size.x, size.y, size.z);
    this.top = box.max.z;

    // root 放在世界里；body 负责朝向和动作；inner 把模型中心挪到原点
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.inner = new THREE.Group();
    this.inner.position.copy(this.center).negate();
    this.root.add(this.body); this.body.add(this.inner); this.inner.add(this.paper.mesh);
    if (this.rig.face) {
      const f = makeFace(this.rig.face, this.top + 0.008);
      this.face = f; this.faceHold = new THREE.Group(); this.faceHold.add(f.g); this.inner.add(this.faceHold);
      this.faceHold.matrixAutoUpdate = false;
    }
    if (look) this.setLook(look);
    this.phase = 0;
    const or = this.rig.orient;
    this.qTo = new THREE.Quaternion();
    if (or) or.isMatrix4 ? this.qTo.setFromRotationMatrix(or) : this.qTo.setFromEuler(new THREE.Euler(...or));
    this.o = { p: new THREE.Vector3(), r: new THREE.Euler(), s: 1, m: null };
    this.update(0, 0);
  }

  setLook({ up, down, pattern }) {
    setPaperColors(this.mat, up, down);
    setPattern(this.mat, pattern || 'plain', down, this.isCut);
  }

  // T：秒；k：幅度；turn：朝向过渡（默认跟着 k）
  update(T, k = 1, turn = Math.min(1, k)) {
    const rig = this.rig, P = this.paper.pos.array, N = this.paper.nor.array, B = this.base, BN = this.baseN;
    T += this.phase;
    const M = {};
    if (rig.pose) rig.pose(M, T, k);
    const S = rig.frame ? rig.frame(T, k) : null, v = [0, 0, 0];
    if (rig.pose || rig.warp || k === 0) {
      for (const [a, b, part] of this.parts) {
        const m = M[part], e = m && m.elements;
        for (let i = a * 3; i < b * 3; i += 3) {
          let x = B[i], y = B[i + 1], z = B[i + 2], nx = BN[i], ny = BN[i + 1], nz = BN[i + 2];
          if (e) {
            const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13]; z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y;
            const A = e[0] * nx + e[4] * ny + e[8] * nz, C = e[1] * nx + e[5] * ny + e[9] * nz; nz = e[2] * nx + e[6] * ny + e[10] * nz; nx = A; ny = C;
          }
          if (rig.warp && k > 0) { v[0] = x; v[1] = y; v[2] = z; rig.warp(v, part, T, k, S); x = v[0]; y = v[1]; z = v[2]; }
          P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = nx; N[i + 1] = ny; N[i + 2] = nz;
        }
      }
      if (rig.warp && k > 0) this.paper.mesh.geometry.computeVertexNormals();
      this.paper.pos.needsUpdate = this.paper.nor.needsUpdate = true;
    }
    const o = this.o;
    o.p.set(0, 0, 0); o.r.set(0, 0, 0); o.s = 1; o.m = null;
    if (rig.move) rig.move(o, T, k);
    this.body.position.copy(o.p).multiplyScalar(this.extent);
    this.body.scale.setScalar(o.s);
    const q = this.body.quaternion.identity();
    if (o.m) q.slerp(_q.setFromRotationMatrix(o.m), turn);
    else { q.slerp(this.qTo, turn); q.premultiply(_q.setFromEuler(o.r)); }
    if (this.face) {
      for (const e of this.face.eyes) e.scale.y = k > 0 ? blink(T) : 1;
      const on = M[rig.face[0].on];
      this.faceHold.matrix.copy(on || _I);
      this.faceHold.matrixWorldNeedsUpdate = true;
    }
  }

  dispose() { this.paper.dispose(); if (this.own) this.mat.dispose(); }
}
const _q = new THREE.Quaternion(), _I = new THREE.Matrix4();
