// 自检：跑完每个教程的所有步骤，检查纸有没有被“撕开”、自定义动画终点是否与折叠结果一致。
import { build, tears, isFlat, poseOps, placePoint } from '../src/engine/fold.js';
import { ORIGAMI } from '../src/models/origami.js';
import { CUTS, foldSteps } from '../src/cut/patterns.js';

let fail = 0;

// 纸在弯折的中途也不能裂开：原本连着的两片，共用的那条边要始终在一起（只差层高）
const seams = (pieces) => {
  const out = [];
  pieces.forEach((f, i) => f.poly.forEach((a, k) => {
    const b = f.poly[(k + 1) % f.poly.length], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    pieces.forEach((g, j) => {
      if (j <= i) return;
      const hit = g.poly.some((p, e) => { const q = g.poly[(e + 1) % g.poly.length], dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy, t = ((mid[0] - p[0]) * dx + (mid[1] - p[1]) * dy) / L; return L > 1e-8 && t > 0.02 && t < 0.98 && Math.hypot(p[0] + dx * t - mid[0], p[1] + dy * t - mid[1]) < 1e-6; });
      if (hit) out.push([f, g, mid]);
    });
  }));
  return out;
};
const midTear = (frame) => {
  let worst = 0; const A = [], B = [];
  const S = seams(frame.pieces);
  for (const t of [0.12, 0.3, 0.45, 0.55, 0.7, 0.88]) for (const [f, g, m] of S) {
    placePoint({ ...poseOps(f, t, frame.rigid), off: 0 }, m[0], m[1], A); placePoint({ ...poseOps(g, t, frame.rigid), off: 0 }, m[0], m[1], B);
    worst = Math.max(worst, Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]));
  }
  return worst;
};
const run = (name, model) => {
  let b;
  try { b = build(model); } catch (e) { console.log(`✗ ${name}: 运行出错`, e); fail++; return; }
  const notes = [];
  b.frames.forEach((f, i) => {
    const t = tears(b.states[i + 1]);
    if (t.length && !f.allowTear) { notes.push(`  第${i + 1}步「${f.title}」撕裂 ${t.length} 处，例如 ${JSON.stringify(t[0])}`); fail++; }
    if (f.animErr > 1e-6) { notes.push(`  第${i + 1}步动画终点误差 ${f.animErr}`); fail++; }
    const w = midTear(f);
    if (f.rigid && w > 0.02 && process.argv.includes('-v')) notes.push(`  （提示）第${i + 1}步「${f.title}」是联动动作，中途有 ${w.toFixed(3)} 的近似误差`);
    if (!f.rigid && !f.allowTear) { if (w > 1e-6) { notes.push(`  第${i + 1}步「${f.title}」弯折中途裂开 ${w.toFixed(3)}`); fail++; } }
    const moved = f.pieces.filter((p) => p.anims.length).length;
    if (model.steps[i].ops && !moved) { notes.push(`  第${i + 1}步「${f.title}」没有任何面在动`); fail++; }
  });
  const last = b.states[b.states.length - 1];
  console.log(`${notes.length ? '✗' : '✓'} ${name}: ${b.frames.length} 步, 最终 ${last.length} 片, 最高 ${Math.max(...last.filter((f) => isFlat(f.m)).map((f) => f.layer)) + 1} 层`);
  notes.forEach((n) => console.log(n));
};
for (const m of ORIGAMI) run(m.name, m);
for (const c of CUTS) run('剪纸·' + c.name, { paper: c.paper, steps: foldSteps(c.fold) });
console.log(fail ? `\n${fail} 个问题` : '\n全部通过');
process.exit(fail ? 1 : 0);
