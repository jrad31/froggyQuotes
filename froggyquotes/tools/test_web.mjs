// Desktop test of the app's video pipeline (the same web engine and WebCodecs/Web Audio code the phone runs):
//   node tools/test_web.mjs <config.json> <out_dir> [voice_dir]
//   voice_dir: <n>.wav files and dur.json standing in for the phone's recorded voice (served as /web/voice/…)
// Serves android/app/src/main/assets/web like the app does (video.json = the config), runs ?phase=render in headless Chrome,
// and writes <out_dir>/video_only.mp4 and <out_dir>/audio.wav (what Android would merge).
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { pathToFileURL, fileURLToPath } from 'url';
const LIB = process.env.LIB || path.join(process.env.HOME || process.env.USERPROFILE, 'lemo-opuscar');
const require = createRequire(path.join(LIB, 'package.json'));
const { chromium } = require('playwright-core');
const { EXE, ARGS } = await import(pathToFileURL(path.join(LIB, 'core/render/browser.mjs')).href);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(HERE, '..', 'android', 'app', 'src', 'main', 'assets', 'web');
const [cfgPath, outDir, voiceDir] = process.argv.slice(2);
const cfg = fs.readFileSync(cfgPath);
fs.mkdirSync(outDir, { recursive: true });
const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', ttf: 'font/ttf', m4a: 'audio/mp4', wav: 'audio/wav', txt: 'text/plain' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/web/video.json') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(cfg); }
  if (p.startsWith('/web/voice/')) {
    const v = voiceDir && path.join(voiceDir, p.slice('/web/voice/'.length));
    if (!v || !fs.existsSync(v)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(v).slice(1)] || 'application/octet-stream' }); return fs.createReadStream(v).pipe(res);
  }
  const f = path.join(WEB, p.replace(/^\/web\//, ''));
  if (!p.startsWith('/web/') || !f.startsWith(WEB) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ executablePath: EXE, args: ARGS });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
const t0 = Date.now();
await page.goto(`http://localhost:${port}/web/index.html?phase=render`);
const support = await page.evaluate(async () => (await VideoEncoder.isConfigSupported({ codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 8e6, framerate: 24, avc: { format: 'avc' } })).supported).catch(e => String(e));
console.log('H.264 1080x1920 supported here:', support);
await page.waitForFunction(() => window.FQ_RESULT || window.FQ_ERROR, null, { timeout: 30 * 60 * 1000, polling: 1000 });
const err = await page.evaluate(() => window.FQ_ERROR || null);
if (err) { console.log('ERROR', err); await browser.close(); server.close(); process.exit(1); }
const [mp4, pcm, dur] = await page.evaluate(() => {
  const b = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  return [b(window.FQ_RESULT.mp4), b(window.FQ_RESULT.pcm), window.DUR];
});
fs.writeFileSync(path.join(outDir, 'video_only.mp4'), Buffer.from(mp4, 'base64'));
const p16 = Buffer.from(pcm, 'base64'), hdr = Buffer.alloc(44);       // a WAV header around the PCM
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + p16.length, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
hdr.writeUInt32LE(48000, 24); hdr.writeUInt32LE(48000 * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(p16.length, 40);
fs.writeFileSync(path.join(outDir, 'audio.wav'), Buffer.concat([hdr, p16]));
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s: film ${dur.toFixed(2)} s, video ${(mp4.length * .75 / 1e6).toFixed(1)} MB`);
await browser.close(); server.close();
