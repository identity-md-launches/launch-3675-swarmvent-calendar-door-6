// Renders src/scene.html frame by frame in headless Chromium (DevTools protocol over
// --remote-debugging-pipe, no network port) and pipes the frames into ffmpeg (H.264).
// Usage: node src/render.mjs <out.mp4> [fps] [duration] [stills-dir times...]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || 'build/video_noaudio.mp4';
const FPS = Number(process.argv[3] || 30);
const DUR = Number(process.argv[4] || 24);
const stillsDir = process.argv[5];
const stillTimes = process.argv.slice(6).map(Number);

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = path.join(os.homedir(), '.cache', 'ms-playwright');
  const cands = [];
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).sort().reverse()) {
    for (const rel of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux64/chrome', 'chrome-linux/chrome'])
      cands.push(path.join(base, d, rel));
  }
  cands.push('/usr/bin/chromium', '/usr/bin/google-chrome');
  const hit = cands.find(c => fs.existsSync(c));
  if (!hit) throw new Error('No Chromium found; set CHROME=/path/to/chrome');
  return hit;
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'advent-chrome-'));
const chrome = spawn(findChrome(), [
  '--headless', '--no-sandbox', '--disable-gpu', '--remote-debugging-pipe', '--hide-scrollbars',
  '--mute-audio', '--no-first-run', `--user-data-dir=${profile}`, '--window-size=1080,1080', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
chrome.stdio[2].resume();

let nextId = 1; const pending = new Map(); let chunks = [];
chrome.stdio[4].on('data', d => {
  let start = 0, i;
  while ((i = d.indexOf(0, start)) >= 0) {
    chunks.push(d.subarray(start, i));
    const msg = JSON.parse(Buffer.concat(chunks).toString('utf8')); chunks = [];
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    }
    start = i + 1;
  }
  if (start < d.length) chunks.push(d.subarray(start));
});
function send(method, params = {}, sessionId) {
  const id = nextId++;
  const msg = { id, method, params }; if (sessionId) msg.sessionId = sessionId;
  return new Promise((res, rej) => { pending.set(id, { res, rej }); chrome.stdio[3].write(JSON.stringify(msg) + '\0'); });
}

const url = pathToFileURL(path.join(here, 'scene.html')).href;
const { targetId } = await send('Target.createTarget', { url });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId);
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};
for (let k = 0; k < 200; k++) {
  try { if (await evaluate('window.ready === true')) break; } catch { }
  await new Promise(r => setTimeout(r, 100));
}
if (!(await evaluate('window.ready === true'))) throw new Error('scene did not load');

if (stillsDir) {
  fs.mkdirSync(stillsDir, { recursive: true });
  for (const t of stillTimes) {
    const data = await evaluate(`frame(${t}, 0.92)`);
    fs.writeFileSync(path.join(stillsDir, `still_${String(t).replace('.', '_')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log('stills written');
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = Math.round(FPS * DUR);
  for (let f = 0; f < total; f++) {
    const data = await evaluate(`frame(${f / FPS}, 0.95)`);
    const buf = Buffer.from(data.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 90 === 0) console.log(`frame ${f}/${total}`);
  }
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  if (code !== 0) throw new Error('ffmpeg failed: ' + code);
  console.log('wrote', out);
}
chrome.kill('SIGKILL');
fs.rmSync(profile, { recursive: true, force: true });
process.exit(0);
