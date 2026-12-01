// FroggyQuotes driver: runs inside the app's WebView, next to the ink engine (main.js).
//   ?phase=layout : report the laid-out lines (for the phone's text-to-speech), then stop.
//   ?phase=render : render every frame, encode H.264 (WebCodecs) into an MP4 (mp4-muxer), mix the audio (Web Audio),
//                   and hand both to Android, which adds the AAC track and writes the final video.
// Android side: window.Android (RenderActivity.Bridge). Without it (desktop test), results go to window.FQ_RESULT.
import { Muxer, ArrayBufferTarget } from './mp4-muxer.mjs';

const QS = new URLSearchParams(location.search);
const PHASE = QS.get('phase') || 'render';
const FPS = 24, SR = 48000;
const A = window.Android || {
  onLayout: j => (window.FQ_LAYOUT = JSON.parse(j)), onProgress: () => {}, onStatus: () => {},
  onVideoChunk: () => {}, onVideoDone: () => {}, onAudioChunk: () => {}, onAudioDone: () => {}, onError: m => (window.FQ_ERROR = m),
};
const fail = e => { console.error(e); A.onError(String(e && e.stack || e)); };
const until = cond => new Promise(r => { const k = () => cond() ? r() : setTimeout(k, 30); k(); });
const yieldNow = () => new Promise(r => setTimeout(r, 0));

// bytes → base64, in slices small enough for String.fromCharCode
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function sendBytes(u8, send, done, ...doneArgs) {
  const CH = 512 * 1024;
  for (let i = 0; i < u8.length; i += CH) { send(b64(u8.subarray(i, i + CH))); if ((i / CH) % 8 === 7) await yieldNow(); }
  done(...doneArgs);
}

// ---------------- the music and effects, mixed to the film's timeline ----------------
const BED = { sad: 'minor', lonely: 'minor', peaceful: 'calm', sleepy: 'calm', lovely: 'calm' };
async function load(ctx, url) { const r = await fetch(url); if (!r.ok) throw new Error('missing ' + url); return ctx.decodeAudioData(await r.arrayBuffer()); }
async function mixAudio(DUR, EV) {
  const n = Math.ceil(DUR * SR), ctx = new OfflineAudioContext(2, n, SR);
  const scene = EV.find(e => e.type === 'scene'), mood = scene.mood, lift = (EV.find(e => e.type === 'lift') || {}).t;
  const lines = EV.filter(e => e.type === 'line' || e.type === 'author');
  let vdur = {}; try { const r = await fetch('voice/dur.json'); if (r.ok) vdur = await r.json(); } catch (e) { }
  const voice = Object.keys(vdur).length > 0;
  const bus = ctx.createDynamicsCompressor(); bus.threshold.value = -16; bus.ratio.value = 3; bus.attack.value = .01; bus.release.value = .25;
  bus.connect(ctx.destination);
  // the voice gets its own compressor (speech has sharp peaks; this keeps it present and lets the film reach its level)
  const vcomp = ctx.createDynamicsCompressor(); vcomp.threshold.value = -28; vcomp.ratio.value = 4; vcomp.knee.value = 6; vcomp.attack.value = .003; vcomp.release.value = .2;
  const vgain = ctx.createGain(); vgain.gain.value = 1.8; vcomp.connect(vgain); vgain.connect(bus);
  const play = (buf, at, gain = 1, offset = 0, dur, fadeIn = 0, fadeOut = 0, dest = bus) => {
    const s = ctx.createBufferSource(); s.buffer = buf; const g = ctx.createGain(); s.connect(g); g.connect(dest);
    const len = dur ?? buf.duration - offset, t0 = Math.max(0, at);
    g.gain.setValueAtTime(fadeIn ? 0 : gain, t0); if (fadeIn) g.gain.linearRampToValueAtTime(gain, t0 + fadeIn);
    if (fadeOut) { g.gain.setValueAtTime(gain, Math.max(t0, t0 + len - fadeOut)); g.gain.linearRampToValueAtTime(0, t0 + len); }
    s.start(t0, offset, len);
  };
  const bedName = BED[mood] || 'bright';
  const [stem, scratch] = await Promise.all([load(ctx, `audio/scene_${mood}.m4a`), load(ctx, 'audio/scratch.m4a')]);
  if (lift != null) {                                   // writing-time music (not under a voice), then the lift's glissando and gong into the scene
    const [bed, liftShot] = await Promise.all([load(ctx, `audio/bed_${bedName}.m4a`), load(ctx, `audio/lift_${bedName}.m4a`)]);
    if (!voice) play(bed, 0, .9, 0, Math.min(bed.duration, lift + .6), 0, 1.0);
    play(liftShot, lift - .1, .9);
  }
  for (const L of lines) {                              // pen on paper under every line being written
    const d = Math.max(.3, L.t1 - L.t);
    play(scratch, L.t, voice ? .35 : .55, (L.i * 1.3) % 3, Math.min(d, scratch.duration - 3), .05, .1);
  }
  if (voice) for (const L of lines) {                   // the phone's voice, one file per line
    if (!(String(L.i) in vdur)) continue;
    try { const v = await load(ctx, `voice/${L.i}.wav`); let pk = 0; for (let c = 0; c < v.numberOfChannels; c++) { const d = v.getChannelData(c); for (let k = 0; k < d.length; k += 4) pk = Math.max(pk, Math.abs(d[k])); } play(v, L.t + .05, pk > 0 ? .85 / pk : 1, 0, undefined, 0, 0, vcomp); }
    catch (e) { console.warn('voice line', L.i, e); }
  }
  play(stem, scene.t, .95, 0, Math.min(stem.duration, DUR - scene.t), 0, .5);   // the mood's own music and effects
  const out = await ctx.startRendering();
  // level: about −14 LUFS (≈ −14.5 dBFS RMS over the sounding part), peaks kept under −1 dBFS
  const L0 = out.getChannelData(0), R0 = out.getChannelData(1); let e = 0, c = 0, pk = 0;
  for (let i = 0; i < n; i++) { const m = (L0[i] + R0[i]) * .5, a = Math.abs(m); pk = Math.max(pk, Math.abs(L0[i]), Math.abs(R0[i])); if (a > .003) { e += m * m; c++; } }
  // gain to the level target; the tanh below rounds off whatever rare peaks that pushes past full scale (up to ~3 dB)
  const rms = Math.sqrt(e / Math.max(1, c)) || 1e-4, gain = Math.min(.175 / rms, 1.3 / Math.max(pk, 1e-4));
  const pcm = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) { const l = Math.tanh(L0[i] * gain * 1.05) / 1.05, r = Math.tanh(R0[i] * gain * 1.05) / 1.05; pcm[2 * i] = Math.max(-32767, Math.min(32767, l * 32767)); pcm[2 * i + 1] = Math.max(-32767, Math.min(32767, r * 32767)); }
  return new Uint8Array(pcm.buffer);
}

// ---------------- the picture: every frame, encoded on the phone ----------------
async function pickConfig() {
  const tries = [
    { codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 8e6 },
    { codec: 'avc1.4d0028', width: 1080, height: 1920, bitrate: 8e6 },
    { codec: 'avc1.42e028', width: 1080, height: 1920, bitrate: 8e6 },
    { codec: 'avc1.4d001f', width: 720, height: 1280, bitrate: 5e6 },
    { codec: 'avc1.42e01f', width: 720, height: 1280, bitrate: 5e6 },
  ];
  for (const c of tries) {
    const cfg = { ...c, framerate: FPS, avc: { format: 'avc' } };
    try { const s = await VideoEncoder.isConfigSupported(cfg); if (s.supported) return cfg; } catch (e) { }
  }
  throw new Error('This phone cannot encode H.264 video in the WebView (WebCodecs).');
}
async function renderVideo(DUR) {
  const cfg = await pickConfig(), canvas = document.getElementById('c');
  const scaled = cfg.width !== canvas.width;
  const small = scaled ? new OffscreenCanvas(cfg.width, cfg.height) : null, sctx = small && small.getContext('2d');
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: cfg.width, height: cfg.height, frameRate: FPS }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let encErr = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => (encErr = e) });
  enc.configure(cfg);
  const N = Math.ceil(DUR * FPS);
  A.onStatus(`video ${cfg.width}x${cfg.height} ${cfg.codec}`);
  for (let i = 0; i < N; i++) {
    if (encErr) throw encErr;
    window.render(i / FPS);
    let src = canvas;
    if (scaled) { sctx.drawImage(canvas, 0, 0, cfg.width, cfg.height); src = small; }
    const vf = new VideoFrame(src, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 }); vf.close();
    while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 5));
    if (i % 3 === 0) { A.onProgress(i / N); await yieldNow(); }
  }
  await enc.flush(); enc.close();
  if (encErr) throw encErr;
  muxer.finalize();
  return new Uint8Array(muxer.target.buffer);
}

async function main() {
  await until(() => window.READY && window.EV && window.DUR);
  await document.fonts.ready;
  const EV = window.EV, DUR = window.DUR;
  if (PHASE === 'layout') {
    A.onLayout(JSON.stringify(EV.filter(e => e.type === 'line' || e.type === 'author').map(e => ({ i: e.i, text: e.text }))));
    return;
  }
  A.onStatus('audio'); A.onProgress(0);
  const pcm = await mixAudio(DUR, EV);
  const mp4 = await renderVideo(DUR);
  A.onProgress(1); A.onStatus('saving');
  await sendBytes(pcm, b => A.onAudioChunk(b), (sr, ch) => A.onAudioDone(sr, ch), SR, 2);
  await sendBytes(mp4, b => A.onVideoChunk(b), () => A.onVideoDone());
  window.FQ_RESULT = { mp4, pcm };
}
main().catch(fail);
