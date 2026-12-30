// 纸的材质：两面不同色、印花、纤维、折边高光、折痕、背光时透光。
import * as THREE from 'three';
import { fiberTexture, patternTexture, patternInk, paperById } from './papers.js';

let white = null;
const whiteTex = () => { if (!white) { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 4, 4); white = new THREE.CanvasTexture(c); } return white; };

export function paperMaterial(opts = {}) {
  const u = {
    uUp: { value: new THREE.Color(opts.up || '#ffffff') },
    uDown: { value: new THREE.Color(opts.down || opts.up || '#ffffff') },
    uFiber: { value: fiberTexture() },
    uPat: { value: patternTexture('plain') },
    uInk: { value: new THREE.Color('#ffffff') },
    uPatK: { value: new THREE.Vector3(0, 0, 1.5) }, // 正面强度、反面强度、密度
    uCrease: { value: whiteTex() },
    uEdge: { value: opts.edge ?? 0.011 },
    uTrans: { value: opts.trans ?? 0.42 },
    uGrain: { value: opts.grain ?? 1 },
    uGlow: { value: 0 },
  };
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.86, metalness: 0, ...opts.mat });
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aP; attribute vec4 aE0, aE1; varying vec2 vP; varying vec2 vU1; varying vec4 vE0, vE1;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP; vU1 = uv; vE0 = aE0; vE1 = aE1;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uUp, uDown, uInk, uPatK; uniform sampler2D uFiber, uPat, uCrease; uniform float uEdge, uTrans, uGrain, uGlow;
        varying vec2 vP; varying vec2 vU1; varying vec4 vE0, vE1;`)
      .replace('#include <map_fragment>', `
        vec3 pc = gl_FrontFacing ? uUp : uDown;
        float patA = texture2D(uPat, vP * uPatK.z).a * (gl_FrontFacing ? uPatK.x : uPatK.y);
        pc = mix(pc, uInk, patA);
        float fib = texture2D(uFiber, vP * 1.35).r - 0.5;
        pc *= 1.0 + fib * 0.30 * uGrain;
        float cr = texture2D(uCrease, vU1).r - 0.5;
        pc *= 1.0 + cr * 0.55;
        vec4 vm = min(vE0, vE1); float vEdge = min(min(vm.x, vm.y), min(vm.z, vm.w));
        float fw = length(fwidth(vP)) * 0.75;
        float e0 = smoothstep(0.0, uEdge + fw, vEdge);
        float e1 = 1.0 - smoothstep(0.0, fw * 1.4 + uEdge * 0.22, vEdge);
        pc *= mix(0.86, 1.0, e0);
        pc = mix(pc, pc * 0.62, e1 * 0.75);
        diffuseColor.rgb *= pc;
        #include <map_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { // 纤维和折痕带来的微小起伏
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float hgt = fib * 0.0036 * uGrain + cr * 0.004;
          float hx = dFdx(hgt), hy = dFdy(hgt);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 g = sign(det) * (hx * r1 + hy * r2);
          normal = normalize(abs(det) * normal - g);
        }`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float back = max(0.0, dot(-normal, directionalLights[0].direction));
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * back * uTrans * RECIPROCAL_PI;
        #endif
        outgoingLight += diffuseColor.rgb * uGlow;
        #include <opaque_fragment>`);
  };
  return m;
}

export function setPaperColors(m, up, down) { m.userData.u.uUp.value.set(up); m.userData.u.uDown.value.set(down); }

// both：两面都印花（剪纸用），否则只印有颜色的那一面
export function setPattern(m, id, color, both = false) {
  const p = paperById(id), u = m.userData.u, on = p.id !== 'plain';
  u.uPat.value = patternTexture(p.id);
  u.uInk.value.set(on ? patternInk(p, color) : '#ffffff');
  u.uPatK.value.set(on && both ? 0.9 : 0, on ? 0.9 : 0, p.scale || 1);
}

/* 折痕贴图：在整张纸的坐标里，把已经折过的线都画成一道浅浅的压痕 */
export class CreaseMap {
  constructor(size = 1024) {
    this.cv = document.createElement('canvas');
    this.cv.width = this.cv.height = size;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.anisotropy = 8;
  }
  draw(faces, box) {
    const S = this.cv.width, ctx = this.cv.getContext('2d');
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
    const X = (p) => [((p[0] - box.x0) / box.w) * S, (1 - (p[1] - box.y0) / box.h) * S];
    const segs = [];
    for (const f of faces) {
      if (faces.length > 1) f.poly.forEach((a, i) => segs.push([a, f.poly[(i + 1) % f.poly.length]]));
      segs.push(...f.creases);
    }
    for (const [w, c, o] of [[7, 'rgba(0,0,0,0.10)', 0], [2.6, 'rgba(0,0,0,0.42)', 0], [2.2, 'rgba(255,255,255,0.5)', 2.2]]) {
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath();
      for (const [a, b] of segs) { const p = X(a), q = X(b); ctx.moveTo(p[0] + o, p[1] + o); ctx.lineTo(q[0] + o, q[1] + o); }
      ctx.stroke();
    }
    this.tex.needsUpdate = true;
    return this.tex;
  }
  dispose() { this.tex.dispose(); }
}
