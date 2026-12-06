// Original instrumental Christmas cue for door 6 (24 s, 80 bpm, 4/4, D major, 8 bars).
// Pure synthesis, no samples: FM celesta/bells for the melody, detuned-saw string pad,
// Karplus-Strong pizzicato bass, filtered-noise sleigh bells, Schroeder reverb.
// Usage: node src/music.mjs <out.wav>
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2] || 'build/music.wav';
const SR = 44100, DUR = 24, N = SR * DUR, BEAT = 0.75, BAR = 3;
const L = new Float32Array(N), R = new Float32Array(N);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
let seed = 6; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function put(i, v, p) { if (i < 0 || i >= N) return; const a = (p + 1) * Math.PI / 4; L[i] += v * Math.cos(a); R[i] += v * Math.sin(a); }

// FM bell: ratio 1 -> celesta-like, ratio 3.5 -> glockenspiel, ratio 1.4 -> church bell
function bell(t0, m, amp, p, { ratio = 1, index = 1.2, decay = 2.2, len = 3.5 } = {}) {
  const f = mtof(m), s0 = Math.round(t0 * SR), n = Math.round(len * SR);
  for (let k = 0; k < n; k++) {
    const t = k / SR, env = Math.exp(-t * decay) * Math.min(1, t * 300);
    const I = index * Math.exp(-t * 3);
    const v = Math.sin(2 * Math.PI * f * t + I * Math.sin(2 * Math.PI * f * ratio * t)) * env
      + 0.18 * Math.sin(2 * Math.PI * f * 2.0 * t) * Math.exp(-t * decay * 2.5);
    put(s0 + k, v * amp, p);
  }
}

// band-limited saw wavetable for strings
const TAB = 4096, saw = new Float32Array(TAB);
for (let h = 1; h <= 20; h++) for (let i = 0; i < TAB; i++) saw[i] += Math.sin(2 * Math.PI * h * i / TAB) / h;
function strings(t0, t1, m, amp, p) {
  const f = mtof(m), s0 = Math.round(t0 * SR), rel = 0.9, s1 = Math.round((t1 + rel * 3) * SR);
  const det = [-9, -3, 4, 10].map(c => Math.pow(2, c / 1200)), ph = det.map(() => rnd() * TAB);
  const a = 1 - Math.exp(-2 * Math.PI * 1700 / SR); let lp = 0, lp2 = 0;
  const held = t1 - t0;
  for (let k = s0; k < s1 && k < N; k++) {
    const t = (k - s0) / SR;
    let env = Math.min(1, t / 0.55); if (t > held) env *= Math.exp(-(t - held) / rel * 1.6);
    const vib = 1 + 0.0035 * Math.sin(2 * Math.PI * 5.1 * t + m) * Math.min(1, t / 1.2);
    let v = 0;
    for (let d = 0; d < det.length; d++) { ph[d] = (ph[d] + f * det[d] * vib / SR * TAB) % TAB; v += saw[ph[d] | 0]; }
    lp += a * (v - lp); lp2 += a * (lp - lp2);
    put(k, lp2 * env * amp, p);
  }
}

// Karplus-Strong pluck (pizzicato bass)
function pluck(t0, m, amp, p, len = 1.4) {
  const f = mtof(m), per = Math.round(SR / f), buf = new Float32Array(per);
  let prev = 0; for (let i = 0; i < per; i++) { const x = rnd() * 2 - 1; prev = 0.5 * prev + 0.5 * x; buf[i] = prev; }
  const s0 = Math.round(t0 * SR), n = Math.round(len * SR); let idx = 0;
  for (let k = 0; k < n; k++) {
    const nx = (idx + 1) % per, v = buf[idx];
    buf[idx] = 0.994 * 0.5 * (buf[idx] + buf[nx]); idx = nx;
    put(s0 + k, v * amp * Math.min(1, k / 40) * Math.exp(-k / SR * 1.6), p);
  }
}

// sleigh bell shake: high-passed noise burst + a few metallic partials
function jingle(t0, amp, p) {
  const s0 = Math.round(t0 * SR), n = Math.round(0.22 * SR); let x1 = 0, y1 = 0, y2 = 0;
  const parts = [5200, 6650, 7900].map(f => f * (0.97 + rnd() * 0.06));
  for (let k = 0; k < n; k++) {
    const t = k / SR, x = rnd() * 2 - 1;
    y1 = 0.92 * (y1 + x - x1); x1 = x; y2 = 0.92 * y2 + 0.08 * y1;
    let v = (y1 - y2) * Math.exp(-t * 28);
    for (const f of parts) v += 0.12 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 18);
    put(s0 + k, v * amp * Math.min(1, k / 60), p);
  }
}

// ---- score ----
const chords = [ // [start bar, length bars, notes]
  [0, 1, [57, 62, 66]], [1, 1, [54, 59, 62]], [2, 1, [55, 59, 62]], [3, 1, [52, 57, 61]],
  [4, 1, [57, 62, 66]], [5, 1, [55, 59, 62]], [6, .5, [55, 59, 64]], [6.5, .5, [52, 57, 61]], [7, 1, [50, 57, 62, 66]],
];
const roots = [38, 35, 43, 45, 38, 43, 40, 45, 38]; // D B G A D G E A D
chords.forEach(([b, len, notes], ci) => {
  const t0 = b * BAR, t1 = (b + len) * BAR + 0.15;
  notes.forEach((m, j) => strings(t0, ci === chords.length - 1 ? t1 + 1 : t1, m, 0.030, -0.5 + j * 0.35));
  strings(t0, t1, roots[ci] + 12, 0.020, 0);
  // pizzicato bass on beats 1 and 3
  for (let beat = 0; beat < len * 4; beat += 2) pluck(t0 + beat * BEAT, roots[ci], 0.32, -0.1);
});

const melody = [ // [bar, beat, midi, beats]
  [0, 0, 69, 1], [0, 1, 78, 1], [0, 2, 76, .5], [0, 2.5, 74, .5], [0, 3, 69, 1],
  [1, 0, 71, 1], [1, 1, 74, 1], [1, 2, 78, 1.5], [1, 3.5, 76, .5],
  [2, 0, 74, 1], [2, 1, 71, 1], [2, 2, 67, 1], [2, 3, 71, 1],
  [3, 0, 73, 1.5], [3, 1.5, 76, .5], [3, 2, 81, 2],
  [4, 0, 78, 1], [4, 1, 81, 1], [4, 2, 79, .5], [4, 2.5, 78, .5], [4, 3, 76, 1],
  [5, 0, 74, 1], [5, 1, 79, 1], [5, 2, 83, 1.5], [5, 3.5, 81, .5],
  [6, 0, 79, 1], [6, 1, 76, 1], [6, 2, 73, 1], [6, 3, 76, 1],
  [7, 0, 74, 4],
];
for (const [b, beat, m, len] of melody) {
  const t = b * BAR + beat * BEAT, dec = len >= 1.5 ? 1.1 : 2.2;
  bell(t, m, 0.20, 0.1, { ratio: 1, index: 1.1, decay: dec, len: 3.5 });
  bell(t, m + 12, 0.045, 0.25, { ratio: 3.5, index: 0.8, decay: dec * 1.6, len: 2.5 });
}
// church bell on the downbeats of bars 1, 5 and the final bar
for (const b of [0, 4, 7]) bell(b * BAR, 50, 0.10, -0.3, { ratio: 1.4, index: 2.6, decay: 0.8, len: 4.5 });
// sleigh bells from bar 2 to the end of bar 7, on eighth notes
for (let t = BAR; t < 7 * BAR - 0.01; t += BEAT / 2) {
  const onBeat = Math.abs((t / BEAT) - Math.round(t / BEAT)) < 1e-6;
  jingle(t, onBeat ? 0.05 : 0.03, 0.45);
}
// glockenspiel chimes as each coin stack rises (picture: 10.5 s + i * 0.75 s)
[81, 83, 86, 88, 90].forEach((m, i) => bell(10.5 + i * BEAT, m, 0.09, 0.35 - i * 0.12, { ratio: 3.5, index: 1.0, decay: 2.6, len: 2.5 }));
// soft hops for the frog climbing the stacks (16 s .. 19 s), then a sparkle run at the top
for (let i = 0; i < 5; i++) {
  const s0 = Math.round((16 + i * BEAT) * SR), n = Math.round(0.14 * SR); let ph = 0;
  for (let k = 0; k < n; k++) { const t = k / SR, f = 520 + 1400 * t / 0.14 + i * 60; ph += 2 * Math.PI * f / SR; put(s0 + k, Math.sin(ph) * 0.05 * Math.sin(Math.PI * k / n), 0.4); }
}
[86, 88, 90, 93, 95, 98].forEach((m, i) => bell(19.75 + i * 0.07, m, 0.05, 0.4, { ratio: 3.5, index: 0.7, decay: 3, len: 2 }));

// ---- reverb (Schroeder) ----
function reverb(x, off) {
  const y = new Float32Array(N);
  for (const d0 of [1557, 1617, 1491, 1422]) {
    const d = d0 + off, buf = new Float32Array(d); let i = 0, lp = 0;
    for (let k = 0; k < N; k++) { const o = buf[i]; lp = 0.75 * o + 0.25 * lp; buf[i] = x[k] + lp * 0.82; i = (i + 1) % d; y[k] += o * 0.25; }
  }
  for (const d0 of [225, 556]) {
    const d = d0 + off, buf = new Float32Array(d); let i = 0;
    for (let k = 0; k < N; k++) { const b = buf[i], v = y[k] + b * 0.5; buf[i] = v; y[k] = b - v * 0.5; i = (i + 1) % d; }
  }
  return y;
}
const rl = reverb(L, 0), rr = reverb(R, 23);
let peak = 0;
for (let k = 0; k < N; k++) {
  const t = k / SR, fade = Math.min(1, t / 0.25) * Math.min(1, (DUR - t) / 1.4);
  L[k] = (L[k] + rl[k] * 0.32) * fade; R[k] = (R[k] + rr[k] * 0.32) * fade;
  peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k]));
}
const gain = 0.89 / peak;
const data = Buffer.alloc(N * 4);
for (let k = 0; k < N; k++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[k] * gain)) * 32767), k * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[k] * gain)) * 32767), k * 4 + 2);
}
const hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write('WAVE', 8); hdr.write('fmt ', 12);
hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(SR, 24);
hdr.writeUInt32LE(SR * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(data.length, 40);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([hdr, data]));
console.log('wrote', out, 'peak before gain', peak.toFixed(3));
