// 纸的声音：全部用噪声合成，不加载音频文件。
let ac = null, master = null, noise = null, rustle = null, level = 0;
export const sound = {
  on: localStorage.getItem('origami-sound') !== 'off',
  toggle() { this.on = !this.on; localStorage.setItem('origami-sound', this.on ? 'on' : 'off'); if (master) master.gain.value = this.on ? 0.5 : 0; return this.on; },
};
function init() {
  if (ac) return true;
  if (!navigator.userActivation || !navigator.userActivation.hasBeenActive) return false;
  ac = new AudioContext();
  master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0);
  // 稀疏的小爆点叠在底噪上，听起来才像纸在响
  let e = 0;
  for (let i = 0; i < d.length; i++) { if (Math.random() < 0.0016) e = 0.4 + Math.random() * 0.6; e *= 0.9965; d[i] = (Math.random() * 2 - 1) * (0.12 + e); }
  const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3400; bp.Q.value = 0.6;
  rustle = ac.createGain(); rustle.gain.value = 0;
  src.connect(bp).connect(rustle).connect(master); src.start();
  setInterval(() => { level *= 0.72; rustle.gain.setTargetAtTime(Math.min(0.3, level), ac.currentTime, 0.04); }, 50);
  return true;
}
function hit(freq, dur, gain, type = 'bandpass', q = 0.8, delay = 0) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
function pluck(freq, delay) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 3.01;
  const g2 = ac.createGain(); g2.gain.value = 0.18;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
  o.connect(g); o2.connect(g2).connect(g); g.connect(master); o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
}
export function play(name, v = 0) {
  if (!sound.on || !init()) return;
  if (name === 'rustle') level = Math.min(0.32, level + Math.min(0.09, v * 4));
  if (name === 'press') { hit(2600, 0.12, 0.34); hit(260, 0.09, 0.5, 'lowpass'); }
  if (name === 'snip') { hit(5200, 0.07, 0.5, 'highpass'); hit(4200, 0.09, 0.6, 'highpass', 0.8, 0.13); }
  if (name === 'alive') [523.25, 587.33, 783.99, 880, 1046.5].forEach((f, i) => pluck(f, i * 0.085));
}
