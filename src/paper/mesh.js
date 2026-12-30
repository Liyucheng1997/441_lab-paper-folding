// 把一步里所有的“片”合成一个网格。每片都细分过，动画时逐顶点计算，纸才能弯。
import * as THREE from 'three';
import { poseOps, placePoint } from '../engine/fold.js';

// 一片纸最多记 8 条边。到每条边的距离在三角形里是线性的，分开传给着色器再取最小，折边才画得准
const EDGES = 8;
const edgeLines = (poly) => {
  const out = [];
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 1e-5 && out.length < EDGES) out.push([-(b[1] - a[1]) / L, (b[0] - a[0]) / L, a[0], a[1]]); });
  return out;
};

export class PaperMesh {
  constructor(material) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.out = new Float64Array(6);
  }

  // h：细分后三角形的边长（纸面单位）。越小越软，顶点越多
  setPieces(pieces, box, h = 0.07) {
    const P = [], E0 = [], E1 = [], idx = [], ranges = [];
    for (const piece of pieces) {
      const poly = piece.poly, lines = edgeLines(poly), start = P.length / 2;
      let len = 0;
      for (let i = 0; i < poly.length; i++) for (let j = i + 1; j < poly.length; j++) len = Math.max(len, Math.hypot(poly[i][0] - poly[j][0], poly[i][1] - poly[j][1]));
      const n = Math.max(1, Math.min(48, Math.ceil(len / h)));
      for (let k = 1; k < poly.length - 1; k++) {
        const a = poly[0], b = poly[k], c = poly[k + 1], base = P.length / 2;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
          const u = i / n, v = j / n, w = 1 - u - v;
          const x = a[0] * w + b[0] * u + c[0] * v, y = a[1] * w + b[1] * u + c[1] * v;
          P.push(x, y);
          for (let e = 0; e < EDGES; e++) { const l = lines[e]; (e < 4 ? E0 : E1).push(l ? (x - l[2]) * l[0] + (y - l[3]) * l[1] : 9); }
        }
        const at = (i, j) => base + i * (n + 1) - (i * (i - 1)) / 2 + j;
        for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
          idx.push(at(i, j), at(i + 1, j), at(i, j + 1));
          if (j < n - i - 1) idx.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
        }
      }
      ranges.push([start, P.length / 2, piece]);
    }
    const N = P.length / 2, uv = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { uv[i * 2] = (P[i * 2] - box.x0) / box.w; uv[i * 2 + 1] = (P[i * 2 + 1] - box.y0) / box.h; }
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(P), 2));
    g.setAttribute('aE0', new THREE.BufferAttribute(new Float32Array(E0), 4));
    g.setAttribute('aE1', new THREE.BufferAttribute(new Float32Array(E1), 4));
    g.setIndex(idx);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.P = P; this.ranges = ranges;
  }

  // 按折叠进度摆放所有顶点，返回最低点的高度（用来让纸始终落在桌面上）
  pose(t, rigid) {
    const p = this.pos.array, n = this.nor.array, P = this.P, o = this.out;
    let minZ = Infinity;
    for (const [a, b, piece] of this.ranges) {
      const po = poseOps(piece, t, rigid);
      for (let i = a; i < b; i++) {
        placePoint(po, P[i * 2], P[i * 2 + 1], o);
        const k = i * 3;
        p[k] = o[0]; p[k + 1] = o[1]; p[k + 2] = o[2]; n[k] = o[3]; n[k + 1] = o[4]; n[k + 2] = o[5];
        if (o[2] < minZ) minZ = o[2];
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
    return minZ;
  }

  dispose() { this.mesh.geometry.dispose(); }
}

export function paperBox(paper) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of paper) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}
