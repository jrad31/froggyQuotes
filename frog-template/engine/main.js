// Frog template: the series' ink frog, generic. Reads video.json:
//   { "lang": "ar" | "fr", "lines": ["…", "…"]  (or "text": "…" to wrap automatically), "author": "…" (optional), "mood": "happy" }
// The ink hand writes the text (Arabic right to left, French left to right), it lifts to the top as the painting's inscription,
// and the frog's mood scene blooms below. ?preview=<mood> renders the mood scene alone (no text).
// Chinese Ink Wash (Lemo-Opuscar engine: comp.js + ink.js). 1080×1920, 24 fps. The one red is a prop (cup, streamers…).
import { makeComp, layerSet } from './comp.js';
import { mk, draw, TONE, blot, mass } from './ink.js';
import { clamp, lerp, ss, eio, eo, vnoise, mulberry } from '/core/lib.js';

const W = 1080, H = 1920, RED = '#B02E22';
const QS = new URLSearchParams(location.search);
const PREVIEW = QS.get('preview');
const ICON = QS.get('icon');           // ?icon=1: the app logo (his smiling face and a vermilion quotation mark), for FroggyQuotes
let CFG = {};
try { const r = await fetch(QS.get('content') || 'video.json'); if (r.ok) CFG = await r.json(); } catch (e) { CFG = {}; }
let VDUR = {};          // spoken length of each line (voice/dur.json, written by music/voice.py when "voice" is ar / fr / en)
if (!PREVIEW) try { const r = await fetch('voice/dur.json'); if (r.ok) VDUR = await r.json(); } catch (e) { VDUR = {}; }
const LANG0 = String(CFG.lang || 'ar').toLowerCase();
const LANG = LANG0.startsWith('ar') ? 'ar' : LANG0.startsWith('en') ? 'en' : 'fr';     // ar: right to left; fr, en: left to right
const RTL = LANG === 'ar';
let comp = () => {}; try { comp = makeComp(document.getElementById('c')); } catch (e) { /* events export runs without WebGL */ }
const A = layerSet(W, H), B = layerSet(W, H);
let CUR = A;
const INK = () => CUR.ink, MIST = () => ({ wet: CUR.cw, dry: CUR.cw, col: CUR.cc });
const seg = (t, a, b) => clamp((t - a) / (b - a));
const PROTO = CanvasRenderingContext2D.prototype.setTransform;
const CTX = () => [CUR.cw, CUR.cd, CUR.cc];
function withM(m, fn) {
  for (const c of CTX()) { c.setTransform = (a, b, c2, d, e, f) => PROTO.call(c, a * m[0], 0, 0, d * m[0], e * m[0] + m[1], f * m[0] + m[2]); c.setTransform(1, 0, 0, 1, 0, 0); }
  try { fn(); } finally { for (const c of CTX()) { delete c.setTransform; c.setTransform(1, 0, 0, 1, 0, 0); } }
}
const mul = (a, b) => [a[0] * b[0], a[0] * b[1] + a[1], a[0] * b[2] + a[2]];
const place = (x, y, s) => [s, x - s * 540, y - s * 1170];
const hop = (t, t0, h, d = .34) => { const k = seg(t, t0, t0 + d); return k > 0 && k < 1 ? -h * Math.sin(Math.PI * k) : 0; };
function ellipse(c, x, y, rx, ry, rot = 0, jit = 0, seed = 0) {
  c.beginPath();
  const cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i <= 48; i++) {
    const a = i / 48 * Math.PI * 2, k = 1 + (jit ? (vnoise(seed + i * .7) - .5) * jit : 0), ex = Math.cos(a) * rx * k, ey = Math.sin(a) * ry * k;
    const px = x + ex * cr - ey * sr, py = y + ex * sr + ey * cr; i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath();
}
function hole(c, x, y, r, a, soft = 1) {
  if (a <= .003 || r <= 0) return;
  c.save(); c.globalCompositeOperation = 'destination-out';
  const g = c.createRadialGradient(x, y, r * (1 - soft) * .999, x, y, r);
  g.addColorStop(0, `rgba(0,0,0,${clamp(a)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore();
}

// ====================== The text ======================
const FONT = 'Amiri';
const nonSpace = s => [...s].filter(c => !/\s/.test(c)).length;
const TX = document.createElement('canvas'); TX.width = W; TX.height = 2400; const tx = TX.getContext('2d');
let rows = [], TXH = 0, S_LIFT = .8;
if (!PREVIEW) {
  const all = (CFG.lines || []).join(' ') + ' ' + (CFG.text || '') + ' ' + (CFG.author || '');
  await document.fonts.load(`700 80px "${FONT}"`, all.trim() || 'a');
  const BASE = RTL ? 86 : 82, MAXW = 930;
  tx.font = `700 ${BASE}px "${FONT}"`; tx.direction = RTL ? 'rtl' : 'ltr';
  // "lines": one entry per line; "\n" inside an entry also starts a new line
  let lines = [].concat(CFG.lines || []).flatMap(l => String(l).split(/\r?\n/)).map(s => s.trim()).filter(Boolean);
  if (!lines.length && CFG.text) {                 // "text": wrapped to the page width; "\n" forces a new line
    for (const para of String(CFG.text).split(/\r?\n/)) {
      const words = para.trim().split(/\s+/).filter(Boolean); let cur = '';
      // wrap only when a line is clearly too long: up to 15 % over, the font shrinks a little instead (no lone last word)
      for (const w of words) { const tryL = cur ? cur + ' ' + w : w; if (tx.measureText(tryL).width > MAXW * 1.15 && cur) { lines.push(cur); cur = w; } else cur = tryL; }
      if (cur) lines.push(cur);
    }
  }
  if (!lines.length) lines = [RTL ? 'نص' : 'Texte'];
  let FS = Math.min(BASE, Math.floor(BASE * MAXW / Math.max(...lines.map(l => tx.measureText(l).width))));
  if (lines.length > 6) FS = Math.floor(FS * 6 / lines.length);
  const LH = FS * (RTL ? 1.8 : 1.45);
  rows = lines.map(s => ({ s, fs: FS, author: false }));
  if (CFG.author) rows.push({ s: String(CFG.author), fs: Math.round(FS * .62), author: true });
  let y = 60;
  for (const r of rows) {
    tx.font = `700 ${r.fs}px "${FONT}"`; r.w = tx.measureText(r.s).width;
    if (r.author) y += LH * .3;
    r.lh = r.author ? LH * .8 : LH; r.y = y + r.lh / 2; y += r.lh;
  }
  TXH = y + 50;
  tx.textAlign = 'center'; tx.textBaseline = 'middle'; tx.fillStyle = '#000'; tx.direction = RTL ? 'rtl' : 'ltr';
  for (const r of rows) { tx.font = `700 ${r.fs}px "${FONT}"`; tx.fillText(r.s, W / 2, r.y); }
  S_LIFT = Math.min(.8, 600 / TXH);
}

// ====================== The timeline ======================
let t = .45;
for (const [ri, r] of rows.entries()) {
  const n = nonSpace(r.s);
  let d = r.author ? clamp(.35 + .05 * n, .6, 1.2) : clamp((RTL ? .55 : .45) + n * (RTL ? .085 : .065), 1.1, 3.4);
  const vd = VDUR[String(ri)]; if (vd) d = Math.max(d, vd + .3);        // with a voice: the hand writes the line while it is spoken
  if (r.author) t += .2;
  r.t0 = t; r.t1 = t + d; t = r.t1 + .28;
}
const WEND = rows.length ? rows[rows.length - 1].t1 : 0;
const NCH = rows.reduce((a, r) => a + nonSpace(r.s), 0);
const LIFT = PREVIEW ? 0 : Math.max(WEND + .8, .45 + NCH / (RTL ? 11 : 14) + 1.2);
const MOVE = [LIFT, LIFT + .7], BLOOM = PREVIEW ? [0, .9] : [LIFT + .5, LIFT + 1.7];
const S0 = PREVIEW ? .5 : BLOOM[1] - .2;           // the scene's clock starts here (τ = t − S0)

function textXf(t) {
  const k = eio(seg(t, ...MOVE)), s0 = Math.min(1, 1500 / TXH);
  const s = lerp(s0, S_LIFT, k), y0 = H * .44 - TXH * s0 / 2, y1 = 70;
  return { s, x: W / 2 - (W / 2) * s, y: lerp(y0, y1, k) };
}
function drawText(L, t) {
  if (!rows.length) return;
  const { s, x, y } = textXf(t);
  for (const r of rows) {
    const p = seg(t, r.t0, r.t1); if (p <= 0) continue;
    const top = r.y - r.lh / 2, h = r.lh;
    let x0, x1;
    if (RTL) { x1 = W / 2 + r.w / 2 + 30; x0 = p >= 1 ? 0 : x1 - (r.w + 60) * p; }
    else { x0 = W / 2 - r.w / 2 - 30; x1 = p >= 1 ? W : x0 + (r.w + 60) * p; }
    const wetK = lerp(.55, .22, seg(t, r.t1, r.t1 + .5));
    for (const [c, a] of [[L.cd, .95], [L.cw, wetK]]) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a;
      c.drawImage(TX, x0, top, x1 - x0, h, x + x0 * s, y + top * s, (x1 - x0) * s, h * s);
    }
  }
  L.cd.globalAlpha = L.cw.globalAlpha = 1;
}
window.TEXTS = t => {
  if (!rows.length) return [];
  const { s, x, y } = textXf(t);
  return rows.filter(r => t >= r.t0).map((r, i) => ({ id: (r.author ? 'author' : 'line') + i, text: r.s, x0: x + (W / 2 - r.w / 2) * s, x1: x + (W / 2 + r.w / 2) * s, y0: y + (r.y - r.lh / 2) * s, y1: y + (r.y + r.lh / 2) * s }));
};

// ====================== The writing hand (the series' ink hand) ======================
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
function tipAt(t) {
  const { s, x, y } = textXf(t);
  const at = (r, u) => [x + (RTL ? W / 2 + r.w / 2 - r.w * u : W / 2 - r.w / 2 + r.w * u) * s, y + (r.y + r.fs * .22) * s];
  const off = [W + 260, H * .8], R = rows;
  if (t < R[0].t0) return lerpP(off, at(R[0], 0), eio(seg(t, 0, R[0].t0)));
  for (let i = 0; i < R.length; i++) {
    const r = R[i];
    if (t <= r.t1) return t >= r.t0 ? at(r, seg(t, r.t0, r.t1)) : lerpP(at(R[i - 1], 1), at(r, 0), eio(seg(t, R[i - 1].t1, r.t0)));
  }
  const last = R[R.length - 1];
  return lerpP(at(last, 1), off, eio(seg(t, last.t1, last.t1 + .9)));
}
const writing = t => rows.some(r => t > r.t0 && t < r.t1);
function drawHand(t) {
  if (!rows.length) return;
  const tp = Math.floor(t * 12 + 1e-6) / 12;
  let [hx, hy] = tipAt(tp);
  if (hx > W + 240) return;
  if (writing(tp)) { hx += Math.sin(tp * 31) * 4; hy += Math.sin(tp * 47 + 1) * 7 - Math.abs(Math.sin(tp * 19)) * 6; }
  const L = A.ink; let n = 0;
  const HS = 1.25, F = pts => pts.map(p => [p[0], -p[1], p[2]]);
  const P = pts => pts.map(p => [hx + p[0] * HS, hy + p[1] * HS, p[2] ?? 1]);
  const S = (pts, o) => mk(P(pts), { ...o, w: o.w * HS, seed: 4100 + (n++) * 97 });
  for (const c of [A.cw, A.cd, A.cc]) c.setTransform(1, 0, 0, 1, 0, 0);
  const fill = (c, pts, a) => { c.globalAlpha = a; c.fillStyle = '#000'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(hx + p[0] * HS, hy + p[1] * HS) : c.moveTo(hx + p[0] * HS, hy + p[1] * HS)); c.closePath(); c.fill(); c.globalAlpha = 1; };
  fill(A.cw, [[40, 40], [100, 22], [170, 40], [230, 110], [600, 520], [600, 900], [380, 900], [120, 220], [50, 130]], .22);
  draw(L, S(F([[4, -4], [150, -205], [210, -290]]), { w: 14, tone: TONE.nong, dry: .2, prof: 'even' }));
  draw(L, S(F([[0, 0], [22, -28]]), { w: 8, tone: TONE.jiao, dry: .1, prof: 'cone' }));
  draw(L, S(F([[40, -40], [78, -66], [118, -58], [128, -30]]), { w: 24, tone: TONE.nong, dry: .35, wet: .25, side: .8, darkDir: [0, 1], prof: 'brush' }));
  draw(L, S(F([[38, 8], [84, 2], [120, 22]]), { w: 22, tone: TONE.zhong, dry: .4, side: .8, darkDir: [0, -1], prof: 'brush' }));
  draw(L, S(F([[98, -96], [92, -60], [70, -34]]), { w: 18, tone: TONE.nong, dry: .4, prof: 'brush' }));
  draw(L, S([[150, 60], [200, 90], [230, 140]], { w: 16, tone: TONE.zhong, dry: .55, prof: 'tip' }));
  draw(L, S([[110, 22], [190, 50], [250, 120], [420, 320], [560, 500]], { w: 12, tone: TONE.zhong, dry: .65, prof: 'tip' }));
  draw(L, S([[50, 130], [120, 230], [260, 450], [360, 640]], { w: 10, tone: TONE.dan, dry: .7, prof: 'tip' }));
}

// ====================== The frog rig (the series' ink frog), design space 1080×1920, face centre FC ======================
const FC = [540, 1170], EYE = [[-195, -175], [195, -175]], ERX = 118, ERY = 82, DOME = 158, RX = 430, RZ = 300;
const TMP = document.createElement('canvas'); TMP.width = W; TMP.height = H; const tc = TMP.getContext('2d');
function shapesTo(shapes, holes = []) {
  tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, W, H); tc.fillStyle = '#000';
  for (const f of shapes) { f(tc); tc.fill(); }
  tc.globalCompositeOperation = 'destination-out'; for (const f of holes) { f(tc); tc.fill(); }
  tc.globalCompositeOperation = 'source-over';
}
function wash(dst, shapes, a, g0, g1, holes = []) {
  if (a <= 0) return;
  shapesTo(shapes, holes);
  tc.globalCompositeOperation = 'destination-in';
  const gr = tc.createLinearGradient(0, g0[0], 0, g0[1]); gr.addColorStop(0, `rgba(0,0,0,${g1[0]})`); gr.addColorStop(1, `rgba(0,0,0,${g1[1]})`);
  tc.fillStyle = gr; tc.fillRect(0, 0, W, H); tc.globalCompositeOperation = 'source-over';
  dst.setTransform(1, 0, 0, 1, 0, 0); dst.globalAlpha = clamp(a); dst.drawImage(TMP, 0, 0); dst.globalAlpha = 1;
}
const bodyPath = c => { const [x, y] = FC; c.beginPath(); c.moveTo(x, y + 230); c.bezierCurveTo(x + 300, y + 230, x + 470, y + 330, x + 470, y + 560); c.bezierCurveTo(x + 470, y + 660, x + 250, y + 700, x, y + 700); c.bezierCurveTo(x - 250, y + 700, x - 470, y + 660, x - 470, y + 560); c.bezierCurveTo(x - 470, y + 330, x - 300, y + 230, x, y + 230); c.closePath(); };

// e: yaw, tilt, droop, lid [l, r], slant (sad), frown (− = smile), skew (lopsided mouth), open, look [x, y], pup
function frogRig(e) {
  const yaw = e.yaw || 0, tilt = e.tilt || 0, L = INK();
  const lid = e.lid, slant = e.slant || 0, frown = e.frown || 0, skew = e.skew || 0, open = e.open || 0, look = e.look || [0, 0], pup = e.pup ?? 1;
  const cY = Math.cos(yaw), sY = Math.sin(yaw), cT = Math.cos(tilt), sT = Math.sin(tilt);
  const HC = [FC[0] + Math.sin(yaw) * 70, FC[1] + (e.droop || 0)];
  const rot = (x, y) => [HC[0] + x * cT - y * sT, HC[1] + x * sT + y * cT];
  const pj = (x, y, z) => { const x1 = x * cY + z * sY, z1 = -x * sY + z * cY; const [X, Y] = rot(x1, y); return [X, Y, z1]; };
  const zf = x => RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2));
  const hw = Math.hypot(RX * cY, RZ * sY), hs = hw / RX;
  const sil = (x, y) => rot(x * hs, y);
  let n = 0; const S = (pts, opt) => mk(pts, { ...opt, seed: 7000 + (n++) * 131 });
  const domeC = EYE.map(([ex, ey]) => pj(ex, ey, 40));
  const head = [c => ellipse(c, ...rot(0, 30), hw, 245, tilt, .05, 1), ...domeC.map((d, i) => c => ellipse(c, d[0], d[1], DOME, DOME * .92, tilt, .04, 9 + i * 8))];
  const eyes = EYE.map(([ex, ey], i) => {
    const sg = i ? 1 : -1, a0 = sg * .35, a = yaw + a0, fw = clamp(Math.cos(a) / Math.cos(a0)), off = (Math.sin(a) - Math.sin(a0)) * DOME * .55, d = domeC[i];
    return { cx: d[0] + off * cT, cy: d[1] + off * sT + 4, fw, sg, i };
  });
  if (e.light) { shapesTo([bodyPath, ...head]); for (const [c, b] of [[CUR.cd, 14], [CUR.cw, 26]]) { c.setTransform(1, 0, 0, 1, 0, 0); c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = e.light; c.filter = `blur(${b}px)`; c.drawImage(TMP, 0, 0); c.restore(); } }
  wash(CUR.cw, [bodyPath], .2, [FC[1] + 200, FC[1] + 700], [1, .55]);
  if (e.walk != null) {          // walking: two feet under the body, stepping in turn
    for (const k of [0, 1]) {
      const ph = e.walk + k * Math.PI, lift = Math.max(0, Math.sin(ph)) * 36, fx = FC[0] + (k ? 175 : -175) + Math.cos(ph) * 46, fy = FC[1] + 690 - lift;
      wash(CUR.cw, [c => ellipse(c, fx, fy, 100, 42, 0, .1, 3 + k)], .32, [fy - 42, fy + 42], [.8, 1]);
      draw(L, mk([[fx - 100, fy + 4, .6], [fx - 40, fy + 40, 1], [fx + 50, fy + 38, 1], [fx + 102, fy, .6]], { w: 12, tone: TONE.nong, dry: .4, prof: 'tip', seed: 830 + k }));
    }
  }
  const eyeHoles = eyes.filter(q => q.fw > .3).map(q => c => ellipse(c, q.cx, q.cy, ERX * q.fw, ERY, tilt, .02, 3));
  wash(CUR.cw, head, .34, [HC[1] - 340, HC[1] + 270], [.55, 1.05], eyeHoles);
  for (const [i, d] of domeC.entries()) {
    const sg = i ? 1 : -1, pts = [];
    for (let k = 0; k <= 10; k++) { const a = lerp(sg < 0 ? 200 : 340, sg < 0 ? 330 : 470, k / 10) * Math.PI / 180 + tilt; pts.push([d[0] + Math.cos(a) * DOME, d[1] + Math.sin(a) * DOME * .92, .7 + .5 * Math.sin(Math.PI * k / 10)]); }
    if (sg > 0) pts.reverse();
    draw(L, S(pts, { w: 22, tone: TONE.nong, dry: .35, wet: .25, side: .85, darkDir: [0, -1], prof: 'brush' }));
  }
  const cheek = sg => [[-350, -95, .6], [-425, -10, 1.1], [-410, 110, 1], [-330, 210, .7]].map(([x, y, p]) => [...sil(sg * -x, y), p]);
  draw(L, S(cheek(-1), { w: 26, tone: TONE.nong, dry: .4, wet: .3, side: .9, darkDir: [-1, 0], prof: 'brush' }));
  draw(L, S(cheek(1), { w: 26, tone: TONE.nong, dry: .4, wet: .3, side: .9, darkDir: [1, 0], prof: 'brush' }));
  draw(L, S([[-300, 235], [-120, 272], [100, 270], [280, 238]].map(([x, y]) => [...sil(x, y), 1]), { w: 12, tone: TONE.zhong, dry: .7, prof: 'tip' }));
  draw(L, mk([[FC[0] - 330, FC[1] + 250], [FC[0] - 440, FC[1] + 420], [FC[0] - 470, FC[1] + 640]].map(p => [...p, 1]), { w: 16, tone: TONE.zhong, dry: .6, prof: 'tip', seed: 811 }));
  draw(L, mk([[FC[0] + 330, FC[1] + 250], [FC[0] + 440, FC[1] + 420], [FC[0] + 470, FC[1] + 640]].map(p => [...p, 1]), { w: 16, tone: TONE.zhong, dry: .6, prof: 'tip', seed: 812 }));
  for (const q of eyes) {
    if (q.fw <= .3) continue;
    const { cx, cy, fw, sg, i } = q, rx = ERX * fw;
    for (const c of [CUR.cd, CUR.cw]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; ellipse(c, cx, cy, rx - 2, ERY - 2, tilt); c.fill(); c.restore(); }
    const lidY = cy - ERY + 2 * ERY * lid[i], yIn = lidY - slant, yOut = lidY + slant * .6;
    const xIn = cx - sg * (rx + 12), xOut = cx + sg * (rx + 12);
    const below = c => { c.beginPath(); c.moveTo(xIn, yIn); c.lineTo(xOut, yOut); c.lineTo(xOut, cy + 400); c.lineTo(xIn, cy + 400); c.closePath(); };
    const above = c => { c.beginPath(); c.moveTo(xIn, yIn); c.lineTo(xOut, yOut); c.lineTo(xOut, cy - 400); c.lineTo(xIn, cy - 400); c.closePath(); };
    for (const c of [CUR.cd, CUR.cw]) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); ellipse(c, cx, cy, rx - 6, ERY - 6, tilt); c.clip(); below(c); c.clip();
      c.globalAlpha = c === CUR.cd ? .95 : .4; c.fillStyle = '#000';
      c.beginPath(); c.ellipse(cx + look[0] * 52 * fw, cy + 14 + look[1] * 36, 40 * pup * Math.max(fw, .55), 40 * pup, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
    CUR.cw.save(); CUR.cw.setTransform(1, 0, 0, 1, 0, 0); ellipse(CUR.cw, cx, cy, rx + 3, ERY + 3, tilt); CUR.cw.clip(); above(CUR.cw); CUR.cw.clip();
    CUR.cw.globalAlpha = .5; CUR.cw.fillStyle = '#000'; CUR.cw.fillRect(cx - 300, cy - 300, 600, 600); CUR.cw.restore();
    const lo = []; for (let k = 0; k <= 8; k++) { const a = lerp(10, 170, k / 8) * Math.PI / 180; lo.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ERY, .6 + .4 * Math.sin(Math.PI * k / 8)]); }
    draw(L, S(lo, { w: 7, tone: TONE.zhong, dry: .5, prof: 'tip' }));
    draw(L, S([[xIn + sg * 14, yIn + 6], [lerp(xIn, xOut, .35), lerp(yIn, yOut, .35) - 3], [lerp(xIn, xOut, .7), lerp(yIn, yOut, .7) - 2], [xOut - sg * 14, yOut + 10]], { w: 17, tone: TONE.jiao, dry: .3, wet: .2, prof: 'even' }));
    draw(L, S([[cx - 80 * fw, cy + 104], [cx, cy + 120], [cx + 80 * fw, cy + 102]], { w: 6, tone: TONE.dan, dry: .75, prof: 'tip' }));
  }
  for (const sx of [-1, 1]) { const p = pj(sx * 40, -14, zf(sx * 40)); if (p[2] > 20) draw(L, S([[p[0] - 6 * sx, p[1] - 4], [p[0] + 6 * sx, p[1] + 4]], { w: 9, tone: TONE.nong, dry: .3, prof: 'dot' })); }
  const cw = [1, .3, 0, 0, .3, 1];
  const up = [[-335, 118, .6], [-200, 84, 1], [-60, 80, 1.1], [80, 82, 1.1], [210, 86, 1], [340, 122, .6]].map(([x, y, p], k) => [x, y + frown * cw[k] + skew * x / 335, p]);
  const lw = [1, .3, 0, .3, 1];
  const low = [[-310, 128], [-160, 158], [0, 170], [160, 158], [312, 130]].map(([x, y], k) => [x, y + frown * lw[k] + skew * x / 335 + open * 46 * (1 - (x / 320) ** 2)]);
  const P3 = ([x, y, p]) => { const q = pj(x, y, zf(x) * .97); return [q[0], q[1], p ?? 1, q[2]]; };
  const upV = up.map(P3).filter(p => p[3] > -10), lowV = low.map(P3).filter(p => p[3] > -10);
  if (upV.length > 1) {
    wash(CUR.cw, [c => { c.beginPath(); upV.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); [...lowV].reverse().forEach(p => c.lineTo(p[0], p[1])); c.closePath(); }], .5, [HC[1] + 80, HC[1] + 220], [.8, .45]);
    draw(L, S(upV.map(p => [p[0], p[1], p[2]]), { w: 18, tone: TONE.jiao, dry: .3, wet: .25, prof: 'press' }));
    if (lowV.length > 1) draw(L, S(lowV.map((p, k) => [p[0], p[1], k === 0 || k === lowV.length - 1 ? .5 : 1]), { w: 12, tone: TONE.nong, dry: .45, prof: 'tip' }));
  }
  // a single ink tear rolling from his right eye (our left)
  for (const [tk, q, sg] of [[e.tear || 0, eyes[0], -1], [e.tear2 || 0, eyes[1], 1]]) {     // tear: his right eye (our left); tear2: the other
    if (!(tk > 0 && tk < 1) || q.fw <= .3) continue;
    const x = q.cx + sg * (52 + tk * 18), y = q.cy + 70 + Math.pow(tk, 1.6) * 230;
    const c = CUR.cw; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .75 * (1 - Math.pow(tk, 4)); c.fillStyle = '#000';
    c.beginPath(); c.ellipse(x, y, 11, 15, 0, 0, Math.PI * 2); c.fill(); c.restore();
    draw(L, S([[q.cx + sg * 52, q.cy + 70, 1], [x - sg * 2, y - 10, 1]], { w: 5, tone: TONE.qing * 2, dry: .3, prof: 'tip' }));
  }
  // ---- style and extras: her lashes and blossom, his friend's glasses, blush, forehead wrinkles, a sweat drop ----
  for (const q of eyes) {
    if (q.fw <= .3) continue;
    const rx = ERX * q.fw, lidY = q.cy - ERY + 2 * ERY * lid[q.i];
    if (e.lashes) for (let k = 0; k < 3; k++) {
      const u = .5 + k * .22, x0 = q.cx + q.sg * rx * u, y0 = lidY + slant * .6 * u * (q.sg > 0 ? 1 : 1) - 6 + k * 5;
      draw(L, S([[x0, y0, 1], [x0 + q.sg * (24 + k * 8), y0 - 34 + k * 9, .3]], { w: 9, tone: TONE.jiao, dry: .3, prof: 'cone' }));
    }
    if (e.glasses) { const pts = []; for (let k = 0; k <= 22; k++) { const a = k / 22 * Math.PI * 2; pts.push([q.cx + Math.cos(a) * (rx + 28), q.cy + 4 + Math.sin(a) * (ERY + 32), 1]); } draw(L, S(pts, { w: 10, tone: TONE.jiao, dry: .3, prof: 'even' })); }
    if (e.blush > 0) {
      wash(CUR.cw, [c => ellipse(c, q.cx + q.sg * 30, q.cy + 160, 100 * q.fw, 46, 0, .1, 2)], .12 * e.blush, [q.cy + 110, q.cy + 210], [1, 1]);
      for (let k = 0; k < 4; k++) { const bx = q.cx + q.sg * 30 + (k - 1.5) * 34 * q.fw, by = q.cy + 160; draw(L, S([[bx + 10, by - 20, 1], [bx - 10, by + 20, 1]], { w: 6, tone: TONE.zhong, dry: .5, prof: 'tip' }), 1, e.blush); }
    }
    if (e.wrinkle > 0) for (let k = 0; k < 2; k++) {
      const y = q.cy - ERY - 34 - k * 24, w = (70 - k * 14) * q.fw;
      draw(L, S([[q.cx - w, y + 10, 1], [q.cx, y - 2, 1], [q.cx + w, y + 10, 1]], { w: 6, tone: TONE.zhong, dry: .55, prof: 'tip' }), 1, e.wrinkle);
    }
  }
  if (e.glasses && eyes[0].fw > .3 && eyes[1].fw > .3) draw(L, S([[eyes[0].cx + ERX * eyes[0].fw + 26, eyes[0].cy - 8, 1], [(eyes[0].cx + eyes[1].cx) / 2, eyes[0].cy - 26, 1], [eyes[1].cx - ERX * eyes[1].fw - 26, eyes[1].cy - 8, 1]], { w: 9, tone: TONE.jiao, dry: .3, prof: 'even' }));
  if (e.flower) {                // a plum blossom tucked on her right eye dome (five petals, ink)
    const d = domeC[1], fx = d[0] + 70, fy = d[1] - 120;
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2, px = fx + Math.cos(a) * 34, py = fy + Math.sin(a) * 34; wash(CUR.cw, [c => ellipse(c, px, py, 26, 26, 0, .1, k)], .2, [py - 26, py + 26], [.8, 1]); const arc = []; for (let j = 0; j <= 10; j++) { const b = a - 2.2 + j / 10 * 4.4; arc.push([px + Math.cos(b) * 26, py + Math.sin(b) * 26, 1]); } draw(L, S(arc, { w: 5, tone: TONE.nong, dry: .4, prof: 'tip' })); }
    blot(CUR.cd, fx, fy, 10, .9, 0, 1, 3);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; blot(CUR.cd, fx + Math.cos(a) * 16, fy + Math.sin(a) * 16, 3, .9, 0, 1, k + 5); }
  }
  if (e.sweat > 0 && e.sweat < 1) {      // a sweat drop slides down the side of his head
    const d = domeC[1], k = e.sweat, x = d[0] + 150 + k * 20, y = d[1] - 40 + Math.pow(k, 1.4) * 260;
    wash(CUR.cw, [c => { c.beginPath(); c.moveTo(x, y - 46); c.quadraticCurveTo(x + 26, y - 6, x + 22, y + 12); c.arc(x, y + 12, 22, 0, Math.PI); c.quadraticCurveTo(x - 26, y - 6, x, y - 46); c.closePath(); }], .3 * (1 - k * k), [y - 46, y + 34], [.6, 1]);
    draw(L, S([[x, y - 46, .4], [x + 24, y + 4, 1], [x + 12, y + 30, 1], [x - 12, y + 30, 1], [x - 24, y + 4, 1], [x, y - 46, .4]], { w: 6, tone: TONE.nong, dry: .35, prof: 'even' }), 1, 1 - k * k);
  }
  // ---- hands: palm (facepalm, one hand over the eyes, dragged down by drag) and hold (shocked: both hands on his head) ----
  const flen = (f, mode) => mode === 'point' ? (f === 0 ? 250 : 70) : mode === 'grip' ? 78 : 180 - Math.abs(f - 1.5) * 26;
  const hand = (H, dir, k, seed, sh, size = 1, mode = 'open') => {
    if (k <= 0) return;
    const ux = Math.cos(dir), uy = Math.sin(dir), vx = -uy, vy = ux;
    const wrist = [H[0] - ux * 120 * size, H[1] - uy * 120 * size];
    const mid = [lerp(sh[0], wrist[0], .5) + vx * 40, lerp(sh[1], wrist[1], .5) + vy * 40];
    // the hand is solid: clear the paper under it first, so the face behind doesn't show through
    for (const c of [CUR.cd, CUR.cw]) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = k; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#000';
      ellipse(c, H[0], H[1], 150 * size, 115 * size, dir); c.fill();
      c.lineWidth = 76 * size; c.beginPath(); c.moveTo(...sh); c.quadraticCurveTo(...mid, ...wrist); c.stroke();
      c.lineWidth = 46 * size;
      for (let f = 0; f < 4; f++) { const off = (f - 1.5) * 62 * size, len = flen(f, mode) * size, bx = H[0] + ux * 80 * size + vx * off, by = H[1] + uy * 80 * size + vy * off; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + ux * len * .9 + vx * off * .2, by + uy * len * .9 + vy * off * .2); c.stroke(); }
      c.beginPath(); c.moveTo(H[0] - vx * 80 * size, H[1] - vy * 80 * size); c.lineTo(H[0] - vx * 150 * size + ux * 60 * size, H[1] - vy * 150 * size + uy * 60 * size); c.stroke();
      c.restore();
    }
    draw(L, mk([[...sh, 1], [...mid, 1], [...wrist, .9]], { w: 84 * size, tone: .3, dry: .15, wet: .75, prof: 'robe', seed }), 1, k);
    draw(L, mk([[sh[0] + vx * 40, sh[1] + vy * 40, 1], [mid[0] + vx * 40, mid[1] + vy * 40, 1], [wrist[0] + vx * 36, wrist[1] + vy * 36, 1]], { w: 12, tone: TONE.nong, dry: .45, prof: 'tip', seed: seed + 1 }), 1, k);
    wash(CUR.cw, [c => ellipse(c, H[0], H[1], 150 * size, 115 * size, dir, .08, seed)], .4 * k, [H[1] - 150, H[1] + 150], [.85, 1]);
    for (let f = 0; f < 4; f++) {
      const off = (f - 1.5) * 62 * size, len = flen(f, mode) * size, bx = H[0] + ux * 80 * size + vx * off, by = H[1] + uy * 80 * size + vy * off;
      draw(L, mk([[bx, by, 1], [bx + ux * len * .55 + vx * off * .12, by + uy * len * .55 + vy * off * .12, 1], [bx + ux * len + vx * off * .22, by + uy * len + vy * off * .22, .55]], { w: 50 * size, tone: .32, dry: .15, wet: .7, prof: 'tip', seed: seed + 10 + f }), 1, k);
      draw(L, mk([[bx + vx * 22 * size, by + vy * 22 * size, 1], [bx + ux * len * .95 + vx * (off * .2 + 18 * size), by + uy * len * .95 + vy * (off * .2 + 18 * size), .5]], { w: 9, tone: TONE.nong, dry: .45, prof: 'tip', seed: seed + 20 + f }), 1, k);
    }
    const th = [H[0] - vx * 150 * size + ux * 10, H[1] - vy * 150 * size + uy * 10];
    draw(L, mk([[H[0] - vx * 80 * size, H[1] - vy * 80 * size, 1], [th[0], th[1], .6], [th[0] + ux * 60 * size, th[1] + uy * 60 * size, .4]], { w: 46 * size, tone: .32, dry: .15, wet: .7, prof: 'tip', seed: seed + 30 }), 1, k);
    const arc = []; for (let j = 0; j <= 12; j++) { const b = dir + Math.PI * .55 + j / 12 * Math.PI * .9; arc.push([H[0] + Math.cos(b) * 150 * size, H[1] + Math.sin(b) * 115 * size, 1]); }
    draw(L, mk(arc, { w: 12, tone: TONE.nong, dry: .4, prof: 'brush', seed: seed + 40 }), 1, k);
  };
  if (e.palm > 0) {
    const p = e.palm, face = rot(60, -120 + (e.drag || 0) * 260), rest = [FC[0] + 360, FC[1] + 600];
    hand([lerp(rest[0], face[0], p), lerp(rest[1], face[1], p)], lerp(-1.1, -2.1, p) + tilt * p, Math.min(1, p * 3), 1500, [FC[0] + 380, FC[1] + 420], 1.55);
  }
  if (e.hold > 0) {
    const p = e.hold;
    for (const sg of [-1, 1]) {
      const tgt = rot(sg * 470, -150), rest = [FC[0] + sg * 380, FC[1] + 560];
      hand([lerp(rest[0], tgt[0], p), lerp(rest[1], tgt[1], p)], -Math.PI / 2 + sg * .35 + tilt, Math.min(1, p * 3), 1600 + (sg > 0 ? 50 : 0), [FC[0] + sg * 400, FC[1] + 420], 1.05);
    }
  }
  if (e.belly > 0) {                     // laughing: both hands holding his belly
    const p = e.belly;
    for (const sg of [-1, 1]) {
      const tgt = [FC[0] + sg * 190, FC[1] + 470], rest = [FC[0] + sg * 380, FC[1] + 560];
      hand([lerp(rest[0], tgt[0], p), lerp(rest[1], tgt[1], p)], sg < 0 ? lerp(-1.4, .15, p) : lerp(-1.7, Math.PI - .15, p), Math.min(1, p * 3), 1800 + (sg > 0 ? 50 : 0), [FC[0] + sg * 400, FC[1] + 420], .95);
    }
  }
  if (e.point > 0) {                     // pointing at someone on our right
    const p = e.point, tgt = [FC[0] + 600, FC[1] + 240], rest = [FC[0] + 380, FC[1] + 560];
    hand([lerp(rest[0], tgt[0], p), lerp(rest[1], tgt[1], p)], lerp(-1.4, -.25, p), Math.min(1, p * 3), 1900, [FC[0] + 400, FC[1] + 420], .95, 'point');
  }
  if (e.raise > 0 || e.clap > 0) {       // dancing: arms up waving (armPh), or clapping in front
    const ph = e.armPh || 0, r = e.raise || 0, cl = e.clap || 0;
    for (const sg of [-1, 1]) {
      const w = Math.sin(ph + (sg > 0 ? Math.PI : 0));
      const up = [FC[0] + sg * (560 + w * 60), FC[1] - 470 + Math.cos(ph) * 30], mid = [FC[0] + sg * 80, FC[1] + 360], rest = [FC[0] + sg * 380, FC[1] + 560];
      let Hh = [lerp(rest[0], up[0], r), lerp(rest[1], up[1], r)]; Hh = [lerp(Hh[0], mid[0], cl), lerp(Hh[1], mid[1], cl)];
      const dir = lerp(lerp(-Math.PI / 2 + sg * .5, -Math.PI / 2 + sg * (.3 + w * .35), r), sg < 0 ? -.4 : Math.PI + .4, cl);
      hand(Hh, dir, Math.min(1, (r + cl) * 3), 2000 + (sg > 0 ? 50 : 0), [FC[0] + sg * 400, FC[1] + 420], .95);
    }
  }
  const mouthC = rot(Math.sin(yaw) * RZ * .9, 150);
  if (e.pipe > 0) {                      // a long pipe held at the corner of the mouth; its ember is the one red
    const out = e.pipeOut || 0, M0 = rot(240 + out * 90, 140 + out * 150), Bw = rot(640 + out * 90, 400 + out * 150);
    const Cq = [(M0[0] + Bw[0]) / 2 + 30, (M0[1] + Bw[1]) / 2 - 40];
    draw(L, mk([[...M0, .7], [...Cq, 1], [...Bw, 1]], { w: 18, tone: TONE.jiao, dry: .35, wet: .2, prof: 'even', seed: 1700 }), 1, e.pipe);
    const bw = c => { c.beginPath(); c.moveTo(Bw[0] - 40, Bw[1] - 70); c.lineTo(Bw[0] + 40, Bw[1] - 70); c.lineTo(Bw[0] + 30, Bw[1] + 10); c.quadraticCurveTo(Bw[0], Bw[1] + 26, Bw[0] - 30, Bw[1] + 10); c.closePath(); };
    wash(CUR.cw, [bw], .5 * e.pipe, [Bw[1] - 70, Bw[1] + 26], [.8, 1]);
    draw(L, mk([[Bw[0] - 40, Bw[1] - 70, 1], [Bw[0] - 30, Bw[1] + 10, 1], [Bw[0], Bw[1] + 24, 1], [Bw[0] + 30, Bw[1] + 10, 1], [Bw[0] + 40, Bw[1] - 70, 1]], { w: 9, tone: TONE.jiao, dry: .35, prof: 'even', seed: 1701 }), 1, e.pipe);
    const cc = CUR.cc; cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalAlpha = (.55 + .45 * (e.ember || 0)) * e.pipe; cc.fillStyle = RED; ellipse(cc, Bw[0], Bw[1] - 70, 36, 12); cc.fill(); cc.globalAlpha = 1;
    const ph = e.ph || 0;
    for (let s2 = 0; s2 < 2; s2++) { const pts = []; for (let j = 0; j <= 7; j++) pts.push([Bw[0] - 10 + s2 * 20 + Math.sin(j * .9 + ph * 2 + s2) * (10 + j * 3), Bw[1] - 90 - j * 40, 1]); draw(L, mk(pts, { w: 6, tone: TONE.qing * 1.6, dry: .8, prof: 'tip', seed: 1710 + s2, boil: Math.floor(ph * 12) * .07 }), 1, .7 * e.pipe); }
    const G = [lerp(M0[0], Bw[0], .45), lerp(M0[1], Bw[1], .45)], pd = Math.atan2(Bw[1] - M0[1], Bw[0] - M0[0]);
    hand(G, pd + Math.PI / 2 + .3, e.pipe, 1720, [FC[0] + 400, FC[1] + 420], .95, 'grip');
  }
  for (const a of (e.rings || [])) {     // smoke rings, rising and widening
    if (!(a > 0 && a < 3)) continue;
    const cx = mouthC[0] + a * 110, cy = mouthC[1] - 40 - a * 300, rx = 40 + a * 55, pts = [];
    for (let j = 0; j <= 20; j++) { const b = j / 20 * Math.PI * 2; pts.push([cx + Math.cos(b) * rx, cy + Math.sin(b) * rx * .42, 1]); }
    draw(L, mk(pts, { w: 12, tone: TONE.dan, dry: .55, wet: .3, prof: 'even', seed: 1730 }), 1, 1 - a / 3);
  }
  if (e.cloud > 0 && e.cloud < 3.5) {    // a long exhale: soft wet puffs drifting up
    for (let j = 0; j < 7; j++) { const u = e.cloud - j * .15; if (u <= 0) continue; const Rr = mulberry(1740 + j); blot(CUR.cw, mouthC[0] + 30 + u * (120 + Rr() * 140), mouthC[1] - 20 - u * (240 + Rr() * 160), 30 + u * 70, .22 * (1 - u / 3.5), Rr() * 3, .7, j); }
  }
  if (e.splat > 0) {                     // an ink drop has splashed on his head
    const d = domeC[1], k = eo(clamp(e.splat)), x = d[0] - 20, y = d[1] - 110;
    blot(CUR.cd, x, y, 95 * k, .9, .3, .7, 3);
    for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2; blot(CUR.cd, x + Math.cos(a) * 140 * k, y + Math.sin(a) * 70 * k, 14, .85, 0, 1, j + 9); }
    for (let j = 0; j < 3; j++) { const dx = x - 60 + j * 60, len = 60 + j * 50; draw(L, mk([[dx, y + 30, 1], [dx + 3, y + 30 + len * k, .5]], { w: 18, tone: TONE.jiao, dry: .2, prof: 'cone', seed: 1760 + j })); }
  }
  if (e.steam > 0) {                     // angry: puffs of steam from the top of his head
    const ph = e.ph || 0;
    domeC.forEach((d, i) => { for (let j = 0; j < 2; j++) { const u = (ph * .9 + j * .5 + i * .25) % 1, sg = i ? 1 : -1; blot(CUR.cw, d[0] + sg * (60 + u * 60), d[1] - 170 - u * 160, 26 + u * 40, .35 * (1 - u) * e.steam, u * 3, .8, j + i * 2); } });
  }
}

// ====================== Props (all in world space, 1080×1920) ======================
function ranges(dy = 0, a = 1, dx = 0) {
  const R1 = [[-60, 1060], [120, 960], [260, 1000], [420, 900], [600, 990], [760, 930], [980, 1010], [1140, 960]], R2 = [[-60, 1130], [180, 1070], [380, 1110], [640, 1050], [900, 1100], [1140, 1060]];
  const reps = dx ? [-1200, 0, 1200] : [0];
  for (const [R, base, al, sd, j] of [[R1, 1180, .2, 3, 10], [R2, 1260, .26, 7, 8]]) {
    const ox = dx ? ((dx % 1200) + 1200) % 1200 - 1200 : 0;
    for (const rp of reps) { const pts = R.map(([x, y]) => [x + ox + rp + (dx ? 1200 : 0), y + dy]); mass(CUR.cw, [...pts, [pts[pts.length - 1][0], base + dy], [pts[0][0], base + dy]], al * a, j, sd, [0, 900 + dy, 0, base + dy, 1, 0]); }
  }
}
// ---- props for the new moods ----
function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .9); c.bezierCurveTo(x - s * 1.4, y - s * .1, x - s * .7, y - s * 1.1, x, y - s * .45); c.bezierCurveTo(x + s * .7, y - s * 1.1, x + s * 1.4, y - s * .1, x, y + s * .9); c.closePath(); }
function hearts(τ, t0, x0, y0) {        // red hearts rising between them (the one red)
  if (τ < t0) return;
  const cc = CUR.cc; cc.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 9; i++) {
    const t = τ - t0 - i * .55; if (t < 0) continue;
    const k = (t % 3.2) / 3.2, R = mulberry(50 + i), x = x0 + (R() - .5) * 120 + Math.sin(t * 2.2 + i) * 30, y = y0 - k * 520, s = (16 + R() * 14) * Math.min(1, k * 5);
    cc.globalAlpha = .9 * (1 - Math.pow(k, 3)); cc.fillStyle = RED; heart(cc, x, y, s); cc.fill();
  }
  cc.globalAlpha = 1;
}
function plumBranch() {                // an ink plum branch from the top right, a few blossoms
  const L = INK();
  draw(L, mk([[1120, 760, 1], [980, 820, 1], [860, 800, .8], [760, 850, .5]], { w: 26, tone: TONE.jiao, dry: .5, wet: .2, side: .8, darkDir: [0, -1], prof: 'brush', seed: 140 }));
  draw(L, mk([[930, 815, 1], [890, 900, .7], [870, 960, .4]], { w: 14, tone: TONE.nong, dry: .55, prof: 'tip', seed: 141 }));
  for (const [x, y, i] of [[800, 830, 0], [880, 790, 1], [880, 945, 2], [990, 800, 3], [760, 870, 4]]) {
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + i, px = x + Math.cos(a) * 16, py = y + Math.sin(a) * 16; const arc = []; for (let j = 0; j <= 8; j++) { const b = a - 2 + j / 8 * 4; arc.push([px + Math.cos(b) * 13, py + Math.sin(b) * 13, 1]); } draw(L, mk(arc, { w: 3.5, tone: TONE.nong, dry: .4, prof: 'tip', seed: 150 + i * 5 + k })); }
    blot(CUR.cd, x, y, 5, .9, 0, 1, i);
  }
}
function tree(x, y, h, seed) {          // a small xieyi tree passing by
  const L = INK();
  draw(L, mk([[x, y, 1], [x - 6, y - h * .5, 1], [x + 4, y - h, .6]], { w: 16, tone: TONE.jiao, dry: .5, wet: .2, side: .8, darkDir: [-1, 0], prof: 'brush', seed }));
  const R = mulberry(seed);
  for (let k = 0; k < 9; k++) blot(CUR.cw, x + (R() - .5) * 120, y - h + (R() - .3) * 100, 26 + R() * 18, .3, R() * 3, .7, seed + k);
}
function wallProp(x0 = 770, y0 = 760, y1 = 1820) {   // a plain wall, its face pale wash, a few dry brick lines
  wash(CUR.cw, [c => { c.beginPath(); c.rect(x0, y0, W - x0 + 60, y1 - y0); }], .2, [y0, y1], [.8, 1]);
  const L = INK();
  draw(L, mk([[x0, y0, 1], [x0 + 3, (y0 + y1) / 2, 1], [x0 - 2, y1, 1]], { w: 22, tone: TONE.jiao, dry: .45, wet: .3, side: .8, darkDir: [1, 0], prof: 'robe', seed: 170 }));
  draw(L, mk([[x0, y0, 1], [W + 40, y0 - 4, 1]], { w: 14, tone: TONE.nong, dry: .5, prof: 'even', seed: 171 }));
  for (let r = 0, y = y0 + 80; y < y1 - 20; r++, y += 82) {
    draw(L, mk([[x0 + 10, y, 1], [W + 40, y + 2, 1]], { w: 5, tone: TONE.zhong, dry: .85, prof: 'even', seed: 180 + r }), 1, .8);
    for (let x = x0 + 60 + (r % 2) * 80; x < W; x += 160) draw(L, mk([[x, y, 1], [x + 2, y - 80, 1]], { w: 4, tone: TONE.zhong, dry: .85, prof: 'even', seed: 200 + r * 9 + x }), 1, .7);
  }
}
function cracks(x, y, n, grow = 1) {    // impact: a dark crater, crack lines growing with every hit
  if (n <= 0) return;
  const L = INK(), R = mulberry(77);
  wash(CUR.cw, [c => ellipse(c, x + 10, y, 26 + 8 * n, 48 + 12 * n, 0, .25, 9)], .35, [y - 120, y + 120], [1, 1]);
  for (let i = 0; i < 4 + n * 2; i++) {
    const a = (R() - .5) * Math.PI * 1.4, len = (60 + R() * 70 + n * 34) * grow, segs = 4, pts = [[x + 8, y, 1]];
    let px = x + 8, py = y;
    for (let s = 1; s <= segs; s++) { px += Math.cos(a + (R() - .5) * .8) * len / segs; py += Math.sin(a + (R() - .5) * .8) * len / segs; pts.push([Math.max(x, px), py, 1 - s / segs * .6]); }
    draw(L, mk(pts, { w: 7, tone: TONE.jiao, dry: .45, prof: 'tip', seed: 300 + i }));
  }
}
function dust(τ, t0, x, y) {
  const k = seg(τ, t0, t0 + .6); if (k <= 0 || k >= 1) return;
  const R = mulberry(Math.round(t0 * 100));
  for (let i = 0; i < 10; i++) { const a = Math.PI * (.5 + R()), r = 30 + R() * 110 * eo(k); blot(CUR.cd, x + Math.cos(a) * r, y + Math.sin(a) * r + k * 40, 3 + R() * 4, .8 * (1 - k), 0, 1, i); }
}
function dizzy(τ, x, y) {               // little ink stars circling his head
  for (let i = 0; i < 3; i++) {
    const a = τ * 4 + i * 2.1, px = x + Math.cos(a) * 120, py = y + Math.sin(a) * 30;
    for (let k = 0; k < 4; k++) { const b = k * Math.PI / 4 + τ; draw(INK(), mk([[px - Math.cos(b) * 14, py - Math.sin(b) * 14, 1], [px + Math.cos(b) * 14, py + Math.sin(b) * 14, 1]], { w: 4, tone: TONE.jiao, dry: .3, prof: 'tip', seed: 400 + i * 4 + k })); }
  }
}
function ground(y = 1780) {
  wash(CUR.cw, [c => { c.beginPath(); c.rect(-80, y, 1240, 400); }], .16, [y, H], [1, .4]);
  const pts = []; for (let i = 0; i <= 14; i++) { const x = lerp(-60, 1140, i / 14); pts.push([x, y + Math.sin(x * .006 + 1) * 8 + (vnoise(i * .9) - .5) * 10, 1]); }
  draw(INK(), mk(pts, { w: 16, tone: TONE.nong, dry: .55, wet: .25, side: .8, darkDir: [0, 1], prof: 'robe', seed: 41 }));
}
function grass(y = 1780) {
  const R = mulberry(5);
  for (let i = 0; i < 9; i++) { const x = 40 + R() * 1000; if (Math.abs(x - 540) < 330) continue; for (let k = -1; k <= 1; k++) draw(INK(), mk([[x + k * 8, y + 4, 1], [x + k * 18, y - 26 - R() * 18, .4]], { w: 6, tone: TONE.nong, dry: .5, prof: 'tip', seed: 60 + i * 3 + k }), 1, .8); }
}
function sun(x, y, r) {
  wash(CUR.cw, [c => ellipse(c, x, y, r, r, 0, .03, 2)], .12, [y - r, y + r], [.6, 1]);
  const pts = []; for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2 - 1.2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, .7 + .3 * Math.sin(k)]); }
  draw(INK(), mk(pts, { w: 9, tone: TONE.zhong, dry: .5, prof: 'brush', seed: 77 }));
}
function nightSky(a = .16) { for (const [c, k] of [[CUR.cd, .5], [CUR.cw, 1]]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = `rgba(0,0,0,${a * k})`; c.fillRect(0, 0, W, H); } }
function moon(x, y, r) {
  for (const c of [CUR.cd, CUR.cw]) { hole(c, x, y, r * 3.2, .8, 1); c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore(); }
  const pts = []; for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 1.6 + 2.2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, 1]); }
  draw(INK(), mk(pts, { w: 5, tone: TONE.dan, dry: .6, prof: 'tip', seed: 88 }));
}
function birds(τ) {
  const tp = Math.floor(τ * 12) / 12;
  [[200, 860, 0], [300, 900, 1.3], [880, 820, 2.1]].forEach(([x0, y0, ph], i) => {
    const x = x0 + τ * 26, y = y0 + Math.sin(τ * .8 + ph) * 10, f = Math.sin(tp * 9 + ph) * 8, s = 18 - i * 3;
    draw(INK(), mk([[x - s, y - f, .5], [x, y + 3, 1], [x + s, y - f, .5]], { w: 4, tone: TONE.nong, dry: .3, prof: 'tip', seed: 90 + i }));
  });
}
function cup(cx, cy, tp, k = 1) {      // in frog design space
  if (k <= 0) return;
  const c0 = c => { c.beginPath(); c.moveTo(cx - 95, cy - 70); c.lineTo(cx + 95, cy - 70); c.bezierCurveTo(cx + 92, cy + 40, cx + 70, cy + 95, cx, cy + 98); c.bezierCurveTo(cx - 70, cy + 95, cx - 92, cy + 40, cx - 95, cy - 70); c.closePath(); };
  for (const c of [CUR.cd, CUR.cw]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; c0(c); c.globalAlpha = .8; c.fill(); c.restore(); }
  const cc = CUR.cc; cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalAlpha = .9 * k; cc.fillStyle = RED; c0(cc); cc.fill();
  cc.globalAlpha = .35 * k; cc.fillStyle = '#5a120c'; ellipse(cc, cx, cy - 70, 92, 18); cc.fill(); cc.globalAlpha = 1;
  draw(INK(), mk([[cx - 96, cy - 70], [cx - 40, cy - 84], [cx + 40, cy - 84], [cx + 96, cy - 70], [cx + 40, cy - 56], [cx - 40, cy - 56], [cx - 96, cy - 70]].map(p => [...p, 1]), { w: 6, tone: TONE.nong, dry: .35, prof: 'even', seed: 160 }), 1, k);
  draw(INK(), mk([[cx + 92, cy - 40], [cx + 140, cy - 30], [cx + 140, cy + 20], [cx + 85, cy + 30]].map(p => [...p, 1]), { w: 13, tone: TONE.nong, dry: .45, prof: 'brush', seed: 161 }), 1, k);
  for (let s = 0; s < 3; s++) { const b = Math.floor(tp * 12) * .07 + s; const pts = []; for (let j = 0; j <= 6; j++) pts.push([cx - 40 + s * 40 + Math.sin(j * 1.1 + b) * 14, cy - 100 - j * 26, 1]); draw(INK(), mk(pts, { w: 7, tone: TONE.qing * 1.5, dry: .8, prof: 'tip', seed: 900 + s, boil: b }), 1, .8 * k); }
}
function rain(τ, a = 1) {
  const R = mulberry(11), c = CUR.cw; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = '#000'; c.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x0 = R() * 1300 - 100, sp = 1300 + R() * 500, ph = R(), len = 40 + R() * 50, y = ((ph * 2000 + τ * sp) % 2000) - 100, x = x0 - (y * .18);
    c.globalAlpha = (.12 + R() * .14) * a; c.lineWidth = 1.6 + R() * 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - len * .18, y + len); c.stroke();
  }
  c.restore();
}
function ripples(τ, y = 1800) {
  const R = mulberry(13);
  for (let i = 0; i < 9; i++) { const x = R() * 1080, p = (τ * .9 + R()) % 1, r = 8 + p * 46; const c = CUR.cw; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .35 * (1 - p); c.strokeStyle = '#000'; c.lineWidth = 2.5; ellipse(c, x, y + 30 + R() * 80, r, r * .22); c.stroke(); c.restore(); }
}
function leaf(τ, t0, t1) {
  const k = seg(τ, t0, t1); if (k <= 0) return;
  const x = lerp(900, 360, k) + Math.sin(k * 9) * 70, y = lerp(800, 1770, Math.min(1, k * 1.05)), rot = Math.sin(k * 9) * .9 + k * 3;
  const L = INK(), d = [Math.cos(rot) * 26, Math.sin(rot) * 26];
  draw(L, mk([[x - d[0], y - d[1], .3], [x + d[1] * .3, y - d[0] * .3, 1], [x + d[0], y + d[1], .3]], { w: 22, tone: TONE.zhong, dry: .3, wet: .4, prof: 'lens', seed: 120 }));
  draw(L, mk([[x - d[0] * 1.3, y - d[1] * 1.3, 1], [x + d[0], y + d[1], 1]], { w: 3, tone: TONE.jiao, dry: .4, prof: 'tip', seed: 121 }));
}
function firework(τ, t0, x, y, r = 170, seed = 1) {
  const k = seg(τ, t0, t0 + 1.1); if (k <= 0 || k >= 1) return;
  const R = mulberry(seed), L = INK(), e = 1 - Math.pow(1 - k, 3), fade = 1 - Math.pow(k, 2);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + R() * .2, r0 = r * e * .35, r1 = r * e * (.85 + R() * .3);
    draw(L, mk([[x + Math.cos(a) * r0, y + Math.sin(a) * r0 + k * 20, 1], [x + Math.cos(a) * r1, y + Math.sin(a) * r1 + k * 40, .4]], { w: 6, tone: TONE.jiao, dry: .7, prof: 'cone', seed: seed * 50 + i }), 1, fade);
    if (i % 3 === 0) blot(CUR.cd, x + Math.cos(a) * r1 * 1.05, y + Math.sin(a) * r1 * 1.05 + k * 50, 4, .8 * fade, 0, 1, i);
  }
  if (k < .15) hole(CUR.cw, x, y, 60, .6);
}
function confetti(τ, t0) {
  if (τ < t0) return;
  const R = mulberry(31), cc = CUR.cc; cc.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 46; i++) {
    const x0 = R() * 1080, sp = 260 + R() * 260, ph = R(), y = ((ph * 1100 + (τ - t0) * sp) % 1300) + 650, x = x0 + Math.sin(τ * 2 + i) * 24, rot = τ * (2 + R() * 4) + i;
    if (i % 3 === 0) { cc.save(); cc.translate(x, y); cc.rotate(rot); cc.globalAlpha = .85; cc.fillStyle = RED; cc.fillRect(-7, -3.5, 14, 7); cc.restore(); }
    else blot(CUR.cd, x, y, 4 + R() * 3, .75, rot, .6, i);
  }
  cc.globalAlpha = 1;
}
function burstLines(cx, cy, k) {      // surprise: short strokes radiating
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .13, r0 = 330 + 40 * eo(k), r1 = r0 + 90 * eo(k); draw(INK(), mk([[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, 1], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, .3]], { w: 10, tone: TONE.jiao, dry: .5, prof: 'cone', seed: 300 + i }), 1, 1 - k * k); }
}
function bubble(x, y, r, a = 1, seed = 0) {
  const pts = []; for (let k = 0; k <= 18; k++) { const q = k / 18 * Math.PI * 2; pts.push([x + Math.cos(q) * r, y + Math.sin(q) * r * .9, 1]); }
  draw(INK(), mk(pts, { w: Math.max(3, r * .09), tone: TONE.zhong, dry: .45, prof: 'even', seed: 700 + seed }), 1, a);
}

function laughLines(x, y, r) {          // short strokes flickering around his head (on twos)
  const tp = Math.floor(TNOW * 12), set = Math.floor(tp / 2) % 2;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + set * .39 - Math.PI / 2; if (Math.sin(a) > .5) continue;
    draw(INK(), mk([[x + Math.cos(a) * r, y + Math.sin(a) * r * .85, 1], [x + Math.cos(a) * (r + 70), y + Math.sin(a) * (r + 70) * .85, .3]], { w: 9, tone: TONE.jiao, dry: .45, prof: 'cone', seed: 600 + i + set * 8 }));
  }
}
function sparkle(x, y, k) {             // a four-point glint
  if (k <= 0 || k >= 1) return;
  const s = 60 * Math.sin(Math.PI * k);
  for (const [dx, dy] of [[1, 0], [0, 1]]) draw(INK(), mk([[x - dx * s, y - dy * s, .2], [x, y, 1], [x + dx * s, y + dy * s, .2]], { w: 8, tone: TONE.jiao, dry: .2, prof: 'lens', seed: 650 + dx }));
}
function inkDrop(x, y0, y1, k) {        // a big ink drop falling
  if (k <= 0 || k >= 1) return;
  const y = lerp(y0, y1, k * k);
  wash(CUR.cd, [c => { c.beginPath(); c.moveTo(x, y - 60); c.quadraticCurveTo(x + 26, y - 10, x + 22, y + 10); c.arc(x, y + 10, 22, 0, Math.PI); c.quadraticCurveTo(x - 26, y - 10, x, y - 60); c.closePath(); }], .9, [y - 60, y + 32], [.8, 1]);
}
let TNOW = 0;
const laughMotion = (τ, t0, t1 = 99) => {
  const A = τ < t0 ? 0 : lerp(2.5, 8, ss(seg(τ, t0, t0 + 1))) * (1 - .6 * ss(seg(τ, t1, t1 + 1.5)));
  return { shake: A * Math.sin(τ * 57), dy: -Math.abs(Math.sin(τ * 2 * Math.PI * 3.2)) * A * 2.2, tilt: A * .006 * Math.sin(τ * 23) };
};

// ====================== The moods ======================
// keys: [τ, expression]; extra(τ, tp) adds motion; bg/fg draw the set; cam(τ) → [zoom, pivot]; ev: sound cues [τ, type]
const D = { yaw: 0, tilt: 0, droop: 0, lid: .45, slant: 0, frown: 0, skew: 0, open: 0, look: [0, 0], pup: 1, blush: 0, wrinkle: 0, palm: 0, drag: 0, hold: 0, belly: 0, point: 0, raise: 0, pipe: 0, pipeOut: 0 };
const breathe = (τ, a, per) => a * Math.sin(2 * Math.PI * τ / per);
// head-wall: wind up, strike, recoil; the last hit stays against the wall
const BANGS = [1.0, 1.8, 2.5, 3.1, 3.65, 5.0], LASTB = 5.0;
function bangAt(τ) {
  let dx = 0, tl = 0;
  for (const b of BANGS) {
    if (τ >= b - .4 && τ < b + .3) {
      if (τ < b - .12) { const k = eio(seg(τ, b - .4, b - .12)); dx = -40 * k; tl = -.08 * k; }
      else if (τ < b) { const k = eo(seg(τ, b - .12, b)); dx = lerp(-40, 78, k); tl = lerp(-.08, .22, k); }
      else if (b !== LASTB) { const k = eio(seg(τ, b, b + .3)); dx = lerp(78, 0, k); tl = lerp(.22, 0, k); }
    }
  }
  if (τ >= LASTB) { dx = 78; tl = .22; }
  const hit = BANGS.reduce((a, b) => a + (τ >= b ? 1 : 0), 0);
  const squeeze = Math.max(0, ...BANGS.map(b => Math.sin(Math.PI * seg(τ, b - .04, b + .3))));
  return { dx, tl, hit, squeeze };
}
const MOODS = {
  happy: {
    dur: 8, frog: [540, 1400, .6], ev: [[.6, 'smile'], [3.0, 'close'], [4.6, 'open'], [4.75, 'hop'], [5.35, 'hop'], [7.2, 'end']],
    keys: [[0, {}], [.6, { lid: .32, frown: -30 }], [2.6, { lid: .32, frown: -32 }], [3.0, { lid: .9, frown: -36 }], [4.3, { lid: .88, frown: -36 }], [4.6, { lid: .28, frown: -34, open: .25 }], [6.5, { lid: .3, frown: -36, open: .2 }]],
    extra: τ => ({ tilt: .08 * Math.sin(2 * Math.PI * τ / 1.6) * ss(seg(τ, .6, 1.2)), droop: breathe(τ, 6, .8), dy: hop(τ, 4.75, 55) + hop(τ, 5.35, 55) }),
    bg: τ => { ranges(); sun(850, 960, 70); birds(τ); ground(); grass(); },
    cam: τ => [1 + .05 * eio(seg(τ, 0, 8)), [540, 1400]],
  },
  peaceful: {
    dur: 9, frog: [500, 1400, .6], ev: [[1.0, 'settle'], [2.2, 'close'], [6.0, 'open'], [7.0, 'glance'], [8.2, 'end']],
    keys: [[0, { lid: .5 }], [1.0, { lid: .55, frown: -8 }], [2.2, { lid: .95, frown: -12 }], [6.0, { lid: .95, frown: -12 }], [7.0, { lid: .6, frown: -10, look: [.6, .3] }], [8.0, { lid: .6, frown: -12 }]],
    extra: τ => ({ droop: breathe(τ, 7, 3.5) }),
    bg: τ => { sun(300, 1120, 80); ranges(40, 1.1); for (let i = 0; i < 2; i++) { const c = CUR.cd; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.translate(540 + Math.sin(τ * .2 + i) * 60, 1180 + i * 90); c.scale(6, 1); hole(c, 0, 0, 90, .5); c.restore(); } ground(); },
    fg: (τ, tp) => cup(FC[0] + 560, FC[1] + 560, tp),
    cam: τ => [1 + .06 * eio(seg(τ, 0, 9)), [500, 1350]],
  },
  lonely: {
    dur: 9, frog: [420, 1560, .36], ev: [[1.5, 'look'], [3.2, 'look'], [4.8, 'down'], [6.5, 'moon'], [6.9, 'leaf']],
    keys: [[0, { lid: .5 }], [1.5, { yaw: -.6, look: [-1, 0], lid: .5 }], [2.6, { yaw: -.6, look: [-1, 0], lid: .5 }], [3.2, { yaw: .6, look: [1, 0] }], [4.2, { yaw: .6, look: [1, 0] }], [4.8, { look: [0, .8], lid: .6, slant: 12, frown: 14, droop: 10 }], [6.5, { look: [.7, -.7], lid: .5, slant: 10, frown: 12 }], [8.5, { look: [.7, -.7], lid: .55, slant: 12, frown: 14 }]],
    extra: τ => ({}),
    bg: τ => { nightSky(.15); moon(800, 930, 62); ground(1810); leaf(τ, 1.0, 6.9); },
    cam: τ => [lerp(1.18, .96, eio(seg(τ, 0, 9))), [430, 1500]],
  },
  sad: {
    dur: 9, frog: [540, 1400, .6], ev: [[1.0, 'sink'], [3.5, 'sigh'], [4.2, 'tear'], [8.4, 'end']],
    keys: [[0, { lid: .5 }], [1.0, { lid: .6, slant: 18, frown: 22, look: [0, .4], droop: 12 }], [3.5, { lid: .66, slant: 28, frown: 38, droop: 26, look: [0, .5] }], [6, { lid: .7, slant: 30, frown: 40, droop: 32, look: [0, .2] }], [8.5, { lid: .7, slant: 30, frown: 40, droop: 32, look: [0, .2] }]],
    extra: τ => ({ tear: seg(τ, 4.2, 5.3) }),
    bg: τ => { nightSky(.1); ranges(0, .8); ground(); ripples(τ); },
    fg: τ => rain(τ),
    cam: τ => [1 + .08 * eio(seg(τ, 0, 9)), [540, 1300]],
  },
  celebrating: {
    dur: 8, frog: [540, 1420, .58], ev: [[.6, 'cheer'], [1.0, 'burst'], [2.2, 'burst'], [3.4, 'burst'], [5.0, 'burst'], [6.2, 'burst'], [.8, 'hop'], [1.5, 'hop'], [2.2, 'hop'], [3.6, 'hop'], [4.3, 'hop'], [5.6, 'hop'], [7.2, 'end']],
    keys: [[0, { lid: .4, frown: -20 }], [.6, { lid: .15, frown: -34, open: .8, look: [.4, -.8], pup: .85 }], [2.0, { lid: .15, frown: -36, open: .9, look: [-.5, -.8], pup: .85 }], [3.6, { lid: .85, frown: -38, open: .9 }], [4.6, { lid: .85, frown: -38, open: .9 }], [5.0, { lid: .2, open: .9, frown: -36 }], [7.5, { lid: .2, open: .8, frown: -36 }]],
    extra: τ => ({ tilt: .09 * Math.sin(2 * Math.PI * τ / 1.4) * ss(seg(τ, .5, 1)), dy: [.8, 1.5, 2.2, 3.6, 4.3, 5.6].reduce((a, h) => a + hop(τ, h, 65, .36), 0) }),
    bg: τ => { ranges(60, .8); ground(1800); [[1.0, 760, 900, 1], [2.2, 320, 850, 2], [3.4, 620, 780, 3], [5.0, 860, 860, 4], [6.2, 260, 900, 5]].forEach(([t0, x, y, s]) => firework(τ, t0, x, y, 170, s)); },
    fg: τ => confetti(τ, .8),
    cam: τ => [1 + .04 * eio(seg(τ, 0, 8)), [540, 1400]],
  },
  thinking: {
    dur: 8, frog: [470, 1420, .58], ev: [[.8, 'ponder'], [1.0, 'bubble'], [1.4, 'bubble'], [1.8, 'bubble'], [2.2, 'bubble'], [5.2, 'idea'], [7.2, 'end']],
    keys: [[0, {}], [.8, { look: [-.7, -.9], lid: .4, tilt: -.1, skew: 18 }], [2.5, { look: [.7, -.9], lid: .4, tilt: .08, skew: -14 }], [3.6, { look: [-.7, -.9], lid: .4, tilt: -.08, skew: 18 }], [4.8, { look: [0, -.6], lid: .45, skew: 10 }], [5.25, { lid: .1, pup: .8, open: .4, frown: -10 }], [6.0, { lid: .3, frown: -30, open: .15 }], [7.5, { lid: .3, frown: -32, open: .15 }]],
    extra: τ => ({}),
    bg: τ => { ranges(); ground(); },
    fg: τ => {
      const pop = seg(τ, 5.2, 5.5);
      [[1.0, 700, 1110, 14], [1.4, 750, 1040, 22], [1.8, 810, 960, 32]].forEach(([t0, x, y, r], i) => { const k = eo(seg(τ, t0, t0 + .3)); if (k > 0 && pop < 1) bubble(x, y - Math.sin(τ * 2 + i) * 4, r * k, 1 - pop, i); });
      const k = eo(seg(τ, 2.2, 2.6)); if (k > 0 && pop < 1) bubble(880, 820, 110 * k * (1 + .25 * pop), 1 - pop, 9);
      if (pop > 0 && pop < 1) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r0 = 60 + 120 * pop, r1 = r0 + 60; draw(INK(), mk([[880 + Math.cos(a) * r0, 820 + Math.sin(a) * r0, 1], [880 + Math.cos(a) * r1, 820 + Math.sin(a) * r1, .3]], { w: 7, tone: TONE.jiao, dry: .5, prof: 'cone', seed: 400 + i }), 1, 1 - pop); }
    },
    cam: τ => [1 + .05 * eio(seg(τ, 0, 8)), [540, 1300]],
  },
  surprised: {
    dur: 7, frog: [540, 1420, .6], ev: [[1.6, 'surprise'], [3.1, 'blink'], [3.45, 'blink'], [5.5, 'look'], [6.5, 'look']],
    keys: [[0, { lid: .5, look: [.3, .2] }], [1.4, { lid: .55, look: [.3, .2] }], [1.6, { lid: .02, pup: .55, open: .85 }], [2.6, { lid: .02, pup: .55, open: .85 }], [4.2, { lid: .2, pup: .7, open: .5 }], [5.5, { lid: .3, open: .3, look: [-.6, 0] }], [6.5, { lid: .3, open: .2, look: [.6, 0] }]],
    extra: τ => { const b = Math.max(Math.sin(Math.PI * seg(τ, 3.1, 3.3)), Math.sin(Math.PI * seg(τ, 3.45, 3.65))); return { dy: hop(τ, 1.6, 80, .42), blink: b, shake: τ > 1.6 && τ < 2.0 ? Math.sin(τ * 90) * 6 * (2.0 - τ) / .4 : 0 }; },
    bg: τ => { ranges(); ground(); },
    fg: (τ, tp, e, F) => burstLines(F[0], F[1] - 60, seg(τ, 1.6, 2.5)),
    cam: τ => [1 + .1 * eo(seg(τ, 1.6, 1.8)) - .04 * eio(seg(τ, 2, 7)), [540, 1300]],
  },
  sleepy: {
    dur: 8, frog: [540, 1420, .6], ev: [[2.8, 'nod'], [3.3, 'wake'], [4.8, 'yawn'], [6.4, 'asleep']],
    keys: [[0, { lid: .55 }], [1.5, { lid: .72, droop: 10 }], [2.8, { lid: .86, droop: 28, tilt: .05 }], [3.3, { lid: .3, droop: 0 }], [4.0, { lid: .6 }], [4.8, { lid: .95, open: .95, droop: -12, tilt: .05 }], [5.6, { lid: .85, open: 0, droop: 6 }], [6.4, { lid: 1, droop: 32, tilt: .1 }], [8, { lid: 1, droop: 34, tilt: .1 }]],
    extra: τ => ({ droop: breathe(τ, 5, 3) }),
    bg: τ => { nightSky(.15); moon(820, 940, 58); ground(); },
    fg: (τ, tp, e, F) => { if (τ > 6.6) for (let i = 0; i < 3; i++) { const p = ((τ - 6.6) * .5 + i / 3) % 1; bubble(F[0] + 230 + p * 60, F[1] - 220 - p * 260, 10 + p * 22, 1 - p, 20 + i); } },
    cam: τ => [1 + .05 * eio(seg(τ, 0, 8)), [540, 1350]],
  },
  lovely: {
    dur: 9, frog: [300, 1450, .43], style: { light: .9 },
    ev: [[.8, 'glance'], [1.6, 'glance2'], [2.0, 'shy'], [3.6, 'hearts'], [5.0, 'lean'], [6.6, 'bliss'], [8.3, 'end']],
    keys: [[0, { yaw: .25 }], [.8, { yaw: .25, look: [1, .1] }], [1.4, { yaw: .2, look: [-.3, .3], blush: .5 }], [2.4, { yaw: .4, look: [1, 0], lid: .5, pup: 1.25, frown: -20, blush: .7 }], [3.6, { yaw: .45, look: [1, 0], lid: .55, pup: 1.3, frown: -28, blush: 1 }], [6.0, { yaw: .45, look: [1, 0], lid: .55, pup: 1.3, frown: -28, blush: 1 }], [6.6, { yaw: .45, look: [1, 0], lid: .85, frown: -32, blush: 1 }], [9, { yaw: .45, lid: .85, frown: -32, blush: 1 }]],
    extra: τ => ({ tilt: .07 * ss(seg(τ, 5.2, 6.2)), droop: breathe(τ, 4, 3) }),
    cast: [{
      frog: [790, 1470, .4], style: { lashes: 1, flower: 1, light: .9 },
      keys: [[0, { yaw: -.25 }], [1.6, { yaw: -.3, look: [-1, .1] }], [2.0, { yaw: -.15, look: [.3, .4], lid: .5, blush: .6 }], [3.2, { yaw: -.4, look: [-1, 0], lid: .5, frown: -22, blush: .8 }], [5.0, { yaw: -.45, look: [-1, 0], lid: .8, frown: -28, blush: 1, tilt: -.12 }], [9, { yaw: -.45, look: [-1, 0], lid: .8, frown: -28, blush: 1, tilt: -.12 }]],
      extra: τ => ({ dx: -45 * ss(seg(τ, 4.8, 5.8)), droop: breathe(τ + 1, 4, 3) }),
    }],
    bg: τ => { nightSky(.08); moon(540, 880, 64); plumBranch(); ground(1790); },
    fg: τ => hearts(τ, 3.6, 545, 1300),
    cam: τ => [1 + .06 * eio(seg(τ, 0, 9)), [545, 1400]],
  },
  friends: {
    dur: 8.5, frog: [330, 1450, .47], style: { light: 1 },
    ev: [...Array.from({ length: 31 }, (_, i) => [i / 3.6, 'step']).filter(([t]) => t < 8.2), [2.4, 'look'], [3.0, 'laugh'], [5.2, 'hop'], [8.0, 'end']],
    keys: [[0, { yaw: .55, lid: .4, frown: -22, look: [1, 0] }], [2.4, { yaw: .7, lid: .38, frown: -26, look: [1, 0] }], [3.0, { yaw: .6, lid: .5, frown: -34, open: .5, look: [1, 0] }], [4.2, { yaw: .6, lid: .45, frown: -32, open: .2, look: [1, 0] }], [5.2, { yaw: .5, lid: .85, frown: -36, open: .4 }], [6.0, { yaw: .55, lid: .38, frown: -28, look: [1, 0] }], [8.5, { yaw: .55, lid: .38, frown: -28, look: [1, 0] }]],
    extra: τ => { const w = τ * 2 * Math.PI * 1.8; return { walk: w, dy: -Math.abs(Math.sin(w)) * 14 + hop(τ, 5.2, 60, .4), tilt: Math.sin(w) * .03 + (τ > 3 && τ < 4.2 ? Math.sin(τ * 22) * .03 : 0) }; },
    cast: [{
      frog: [745, 1470, .44], style: { glasses: 1, light: 1 },
      keys: [[0, { yaw: .55, lid: .42, frown: -18, look: [1, 0] }], [2.4, { yaw: -.45, lid: .4, frown: -26, look: [-1, 0] }], [3.0, { yaw: -.4, lid: .55, frown: -34, open: .55, look: [-1, 0] }], [4.2, { yaw: -.3, lid: .45, frown: -32, open: .2, look: [-1, 0] }], [5.2, { yaw: .2, lid: .85, frown: -36, open: .4 }], [6.0, { yaw: .55, lid: .4, frown: -26, look: [1, 0] }], [8.5, { yaw: .55, lid: .4, frown: -26, look: [1, 0] }]],
      extra: τ => { const w = τ * 2 * Math.PI * 1.8 + Math.PI / 2; return { walk: w, dy: -Math.abs(Math.sin(w)) * 14 + hop(τ, 5.2, 60, .4), tilt: Math.sin(w) * .03 + (τ > 3 && τ < 4.2 ? Math.sin(τ * 22 + 1) * .03 : 0) }; },
    }],
    bg: τ => { ranges(40, .9, -τ * 30); for (let i = 0; i < 4; i++) { const x = ((1400 + i * 420 - τ * 120) % 1680 + 1680) % 1680 - 200; tree(x, 1290, 170 + (i % 2) * 50, 500 + i); } ground(1800); },
    cam: τ => [1, [540, 1400]],
  },
  facepalm: {
    dur: 8, frog: [540, 1430, .6],
    ev: [[1.0, 'notice'], [1.95, 'slap'], [2.4, 'shake'], [4.6, 'drag'], [6.6, 'drop'], [7.4, 'end']],
    keys: [[0, { lid: .45, look: [.4, .2] }], [1.0, { lid: .5, look: [.8, .2], yaw: .2 }], [1.6, { lid: .62, look: [0, 0], frown: 12, slant: -8 }], [1.75, { lid: .65, frown: 12, slant: -8 }], [1.95, { palm: 1, lid: .9, frown: 16 }], [4.6, { palm: 1, lid: .9, frown: 18 }], [6.0, { palm: 1, drag: 1, lid: .78, frown: 24 }], [6.6, { palm: 0, drag: 1, lid: .72, frown: 26 }], [8, { palm: 0, drag: 1, lid: .72, frown: 26 }]],
    extra: τ => ({ tilt: τ > 2.3 && τ < 4.4 ? Math.sin((τ - 2.3) * 2 * Math.PI * 1.1) * .07 * Math.sin(Math.PI * seg(τ, 2.3, 4.4)) : 0 }),
    bg: τ => { ranges(); ground(); },
    cam: τ => [1 + .05 * eio(seg(τ, 0, 8)) + .03 * eo(seg(τ, 1.95, 2.05)) * (1 - seg(τ, 2.05, 2.4)), [540, 1300]],
  },
  shocked: {
    dur: 7, frog: [540, 1460, .5],
    ev: [[1.0, 'notice'], [1.45, 'shock'], [2.05, 'zoom'], [2.65, 'zoom'], [3.2, 'sweat']],
    keys: [[0, { lid: .45, look: [.2, .1] }], [1.0, { lid: .45, look: [.9, 0], yaw: .15 }], [1.3, { lid: .4, look: [.9, 0], yaw: .15 }], [1.45, { lid: 0, pup: .42, open: 1.15, wrinkle: 1, hold: 1, look: [0, 0] }], [7, { lid: .02, pup: .45, open: 1.1, wrinkle: 1, hold: 1, look: [0, .05] }]],
    extra: τ => ({ shake: τ > 1.45 ? Math.sin(τ * 70) * 3 : 0, sweat: seg(τ, 3.2, 5.2) }),
    bg: τ => { ranges(); ground(); },
    cam: τ => [1 + .12 * eo(seg(τ, 1.45, 1.53)) + .14 * eo(seg(τ, 2.05, 2.13)) + .16 * eo(seg(τ, 2.65, 2.73)), [540, 1300]],
  },
  headwall: {
    dur: 8.5, frog: [420, 1440, .55], style: { light: 1 },
    ev: [...BANGS.map(b => [b, 'bang']), [5.8, 'slide'], [6.2, 'dizzy']],
    keys: [[0, { yaw: .85, look: [1, 0], lid: .5, frown: 18, skew: -14 }], [5.0, { yaw: .85, look: [1, 0], lid: .55, frown: 24, skew: -18 }], [5.8, { yaw: .85, lid: .7, frown: 26, open: .25 }], [6.6, { yaw: .6, lid: .62, frown: 24, open: .3, look: [-.5, -.5] }], [8.5, { yaw: .6, lid: .65, frown: 24, open: .3, look: [.4, -.4] }]],
    extra: τ => { const b = bangAt(τ); return { dx: b.dx, tilt: b.tl + .1 * ss(seg(τ, 5.8, 7)), dy: 70 * ss(seg(τ, 5.8, 7.2)), blink: τ < 5.8 ? b.squeeze : 0 }; },
    bg: τ => { wallProp(); cracks(772, 1420, bangAt(τ).hit); BANGS.forEach(t0 => dust(τ, t0, 775, 1420)); },
    fg: (τ, tp, e, F) => { if (τ > 6.0) dizzy(τ, F[0] + 40, F[1] - 130); },
    cam: τ => { let o = 0; for (const b of BANGS) { const k = seg(τ, b, b + .35); if (k > 0 && k < 1) o += Math.sin(k * 40) * 14 * (1 - k) * (b === LASTB ? 1.8 : 1); } return [1 + .04 * eio(seg(τ, 0, 8.5)), [540, 1350], [o, o * .4]]; },
  },
  laugh: {
    dur: 8.5, frog: [540, 1440, .55],
    ev: [[1.15, 'snort'], [1.6, 'chuckle'], [2.5, 'burst'], [4.0, 'tears'], [6.0, 'flop'], [7.6, 'end']],
    keys: [[0, { lid: .42, frown: -14, look: [.3, .2] }], [1.0, { lid: .45, frown: -18, skew: 12, look: [.6, .3] }], [1.15, { lid: .6, frown: -22, skew: 12, open: .15 }], [1.6, { lid: .7, frown: -28, open: .45 }], [2.5, { lid: .95, frown: -40, open: 1.3, droop: -25 }], [3.0, { lid: .95, frown: -42, open: 1.45, droop: -30, belly: 1 }], [6.0, { lid: .95, frown: -44, open: 1.5, droop: -20, belly: 1 }], [7.2, { lid: .9, frown: -40, open: .8, belly: 1 }], [8.5, { lid: .9, frown: -40, open: .7, belly: 1 }]],
    extra: τ => {
      const m = laughMotion(τ, 1.5, 7.0), flop = ss(seg(τ, 6.0, 6.6)) * (1 - ss(seg(τ, 7.4, 8.2)));
      return { ...m, dy: m.dy + hop(τ, 1.15, 12, .2) + 45 * flop, dx: -40 * flop, tilt: m.tilt - .42 * flop, tear: seg(τ, 4.0, 5.4), tear2: seg(τ, 4.3, 5.7) };
    },
    bg: τ => { ranges(); ground(); },
    fg: (τ, tp, e, F) => { if (τ > 2.5 && τ < 7.4) laughLines(F[0] + (e.dx || 0) * 0, F[1] - 10, 290); },
    cam: τ => [1 + .04 * eio(seg(τ, 0, 8.5)) + .05 * eo(seg(τ, 2.5, 2.6)) * (1 - seg(τ, 2.6, 3.2)), [540, 1350]],
  },
  laughVs: {
    dur: 9, frog: [320, 1450, .46], style: { light: 1 },
    ev: [[.15, 'drop'], [.42, 'splat'], [1.3, 'laugh'], [3.0, 'steam'], [3.5, 'tears'], [5.0, 'humph'], [8.3, 'end']],
    keys: [[0, { yaw: .45, lid: .45, look: [1, -.4] }], [.5, { yaw: .45, lid: .2, look: [1, -.2], open: .3 }], [.9, { yaw: .45, lid: .5, frown: -20, skew: 14, open: .1, look: [1, 0] }], [1.3, { yaw: .45, lid: .95, frown: -38, open: 1.3, droop: -18, point: 1 }], [4.0, { yaw: .45, lid: .95, frown: -40, open: 1.45, droop: -26, point: 1 }], [5.6, { yaw: .45, lid: .9, frown: -40, open: .9, belly: 1 }], [7.0, { yaw: .45, lid: .85, frown: -36, open: .6, belly: 1 }], [9, { yaw: .45, lid: .85, frown: -36, open: .6, belly: 1 }]],
    extra: τ => ({ ...laughMotion(τ, 1.3, 7.0), tear: seg(τ, 3.5, 4.9), tear2: seg(τ, 3.8, 5.2) }),
    cast: [{
      frog: [775, 1470, .44], style: { light: 1 },
      keys: [[0, { yaw: -.25, lid: .45, look: [0, -.6] }], [.42, { yaw: -.25, lid: .1, look: [0, -.8], open: .3 }], [1.2, { yaw: -.3, lid: .55, look: [-1, 0], frown: 20, slant: -14, blush: .6 }], [3.0, { yaw: -.3, lid: .55, look: [-1, 0], frown: 26, slant: -20, blush: .9 }], [5.0, { yaw: .5, lid: .6, look: [1, 0], frown: 28, slant: -16, blush: 1 }], [9, { yaw: .5, lid: .6, look: [1, 0], frown: 28, slant: -16, blush: 1 }]],
      extra: τ => ({ splat: seg(τ, .42, .62), steam: τ > 3 ? ss(seg(τ, 3, 3.4)) : 0, ph: τ, shake: τ > .42 && τ < .7 ? Math.sin(τ * 80) * 5 : 0 }),
    }],
    bg: τ => { ranges(); ground(1800); },
    fg: τ => inkDrop(840, 700, 1300, seg(τ, .15, .42)),
    cam: τ => [1 + .04 * eio(seg(τ, 0, 9)), [540, 1400]],
  },
  wink: {
    dur: 6.5, frog: [540, 1440, .6],
    ev: [[1.62, 'wink'], [4.05, 'wink'], [6.0, 'end']],
    keys: [[0, { lid: .45, frown: -10 }], [.8, { lid: .4, frown: -18, skew: 10, tilt: .06 }], [1.5, { lid: .4, frown: -22, skew: 14, tilt: .08 }], [1.62, { lid: [.95, .38], frown: -28, skew: 18, tilt: .1 }], [1.95, { lid: [.95, .38], frown: -28, skew: 18, tilt: .1 }], [2.15, { lid: .4, frown: -24, skew: 14, tilt: .06 }], [3.6, { lid: .42, frown: -22, skew: 10, tilt: -.05, look: [.25, 0] }], [3.9, { lid: .42, frown: -24, skew: 12, tilt: .05 }], [4.05, { lid: [.95, .4], frown: -30, skew: 18, tilt: .1, blush: .3 }], [4.4, { lid: [.95, .4], frown: -30, skew: 18, tilt: .1, blush: .3 }], [4.6, { lid: .42, frown: -28, skew: 14, tilt: .06, blush: .3 }], [6.5, { lid: .42, frown: -28, skew: 14, tilt: .06, blush: .3 }]],
    extra: τ => ({ dy: hop(τ, 4.05, 14, .3) }),
    bg: τ => { ranges(); ground(); },
    fg: τ => { sparkle(330, 1230, seg(τ, 1.62, 2.1)); sparkle(330, 1230, seg(τ, 4.05, 4.55)); sparkle(290, 1300, seg(τ, 4.15, 4.6)); },
    cam: τ => [1 + .05 * eio(seg(τ, 0, 6.5)), [540, 1350]],
  },
  smoke: {
    dur: 9.5, frog: [500, 1440, .58],
    ev: [[1.2, 'inhale'], [2.9, 'ring'], [3.5, 'ring'], [4.1, 'ring'], [5.4, 'inhale'], [6.9, 'exhale'], [9.0, 'end']],
    keys: [[0, { yaw: .15, lid: .6, frown: -6, pipe: 1 }], [1.2, { yaw: .15, lid: .8, frown: -4, pipe: 1 }], [2.6, { yaw: .15, lid: .8, frown: -4, pipe: 1 }], [2.9, { yaw: .15, lid: .65, pipe: 1, pipeOut: 1, open: .25, look: [.3, -.3] }], [5.0, { yaw: .15, lid: .62, pipe: 1, pipeOut: 1, open: .2, look: [.3, -.3] }], [5.4, { yaw: .15, lid: .75, pipe: 1 }], [6.6, { yaw: .15, lid: .82, pipe: 1 }], [6.9, { yaw: .15, lid: .6, pipe: 1, pipeOut: 1, open: .3, look: [0, -.2] }], [9.5, { yaw: .15, lid: .62, pipe: 1, pipeOut: 1, open: .1, frown: -10 }]],
    extra: τ => ({ ember: Math.max(Math.sin(Math.PI * seg(τ, 1.2, 2.6)), Math.sin(Math.PI * seg(τ, 5.4, 6.6))), rings: [τ - 2.9, τ - 3.5, τ - 4.1], cloud: τ - 6.9, ph: τ, droop: breathe(τ, 5, 3.5) }),
    bg: τ => { ranges(); ground(); },
    cam: τ => [1 + .06 * eio(seg(τ, 0, 9.5)), [520, 1300]],
  },
  dance: {
    dur: 8, frog: [540, 1440, .52], style: { light: 1 },
    ev: [...Array.from({ length: 16 }, (_, i) => [i * .5, 'beat']), [4.0, 'claps'], [6.0, 'hops'], [7.6, 'end']],
    keys: [[0, { lid: .4, frown: -20 }], [.5, { lid: .9, frown: -34, raise: 1 }], [3.8, { lid: .9, frown: -36, raise: 1 }], [4.1, { lid: .35, frown: -36 }], [5.9, { lid: .35, frown: -34 }], [6.1, { lid: .85, frown: -38, raise: 1, open: .5 }], [8, { lid: .85, frown: -38, raise: 1, open: .4 }]],
    extra: τ => ({
      walk: τ * 2 * Math.PI, dx: 45 * Math.sin(τ * Math.PI), tilt: .12 * Math.sin(τ * Math.PI + .6), yaw: .3 * Math.sin(τ * Math.PI * .5), armPh: τ * 2 * Math.PI,
      dy: -Math.abs(Math.sin(τ * 2 * Math.PI)) * 20 + [6.0, 6.5, 7.0, 7.5].reduce((a, h) => a + hop(τ, h, 45, .3), 0),
      clap: τ > 4.05 && τ < 5.95 ? .35 + .65 * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (τ - 4) / .5)), 3) : 0,
    }),
    bg: τ => { ranges(); ground(1800); },
    cam: τ => [1 + .03 * Math.abs(Math.sin(τ * 2 * Math.PI)) * (τ > .5 ? 1 : 0), [540, 1400]],
  },
};
const MOOD_NAME = MOODS[PREVIEW || CFG.mood] ? (PREVIEW || CFG.mood) : 'happy';
const MOOD = MOODS[MOOD_NAME];
const DUR = S0 + MOOD.dur;

const exprAt = τ => exprFrom(τ, MOOD.keys, MOOD.extra);
function exprFrom(τ, K, extraF) {
  const arr = v => typeof v === 'number' ? [v, v] : v;
  const full = o => { const r = { ...D, ...o }; r.lid = arr(r.lid); return r; };
  let e = full(K[K.length - 1][1]);
  if (τ <= K[0][0]) e = full(K[0][1]);
  else for (let i = 1; i < K.length; i++) {
    if (τ <= K[i][0]) {
      const a = full(K[i - 1][1]), b = full(K[i][1]), k = eio(seg(τ, K[i - 1][0], K[i][0]));
      e = {}; for (const key in a) e[key] = Array.isArray(a[key]) ? a[key].map((v, j) => lerp(v, b[key][j], k)) : lerp(a[key], b[key], k);
      break;
    }
  }
  const x = extraF ? extraF(τ) : {};
  const { tilt = 0, droop = 0, yaw = 0, blink = 0, ...rest } = x;      // tilt, droop, yaw add to the keys; the rest passes through
  e.tilt += tilt; e.droop += droop; e.yaw += yaw;
  Object.assign(e, { dx: 0, dy: 0, tear: 0, tear2: 0, shake: 0, sweat: 0 }, rest);
  let lid = arr(e.lid);
  if (blink) lid = lid.map(v => lerp(v, 1, blink));
  e.lid = lid;
  return e;
}

// ====================== The scene ======================
function scene(t) {
  const τ = t - S0, tp = Math.floor(τ * 12 + 1e-6) / 12; TNOW = Math.max(0, τ); const e = exprAt(Math.max(0, tp));
  const [z, P, off = [0, 0]] = MOOD.cam(Math.max(0, τ)), cam = [z, P[0] - z * P[0] + off[0], P[1] - z * P[1] + off[1]];
  const [fx, fy, fs] = MOOD.frog, F = [fx + (e.shake || 0) + (e.dx || 0), fy + (e.dy || 0)];
  withM(cam, () => MOOD.bg(Math.max(0, τ), tp));
  drawText(CUR, t);
  const cast = front => (MOOD.cast || []).filter(c => !!c.front === front).forEach(c => {      // the other frogs (her, his friend…)
    const ce = { ...exprFrom(Math.max(0, tp), c.keys, c.extra), ...(c.style || {}) }, [cx, cy, cs] = c.frog;
    withM(mul(cam, place(cx + (ce.dx || 0) + (ce.shake || 0), cy + (ce.dy || 0), cs)), () => frogRig(ce));
  });
  cast(false);
  withM(mul(cam, place(F[0], F[1], fs)), () => { frogRig({ ...e, ...(MOOD.style || {}) }); });
  cast(true);
  if (MOOD.fg) {
    const frogFg = MOOD_NAME === 'peaceful';
    withM(frogFg ? mul(cam, place(F[0], F[1], fs)) : cam, () => MOOD.fg(Math.max(0, τ), tp, e, [F[0], F[1] - 100 * fs / .6]));
  }
}
function drawIcon() {
  CUR = A;
  withM(place(540, 1210, .72), () => frogRig({ ...D, lid: [.34, .34], frown: -30, open: .12, look: [0, .05] }));
  const R = [176, 46, 34], cc = A.cc;     // a closing quotation mark in vermilion: a round head and a tapering tail each
  cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalAlpha = .92; cc.fillStyle = '#B02E22';
  for (const x of [735, 820]) {
    cc.beginPath(); cc.arc(x, 830, 30, 0, Math.PI * 2); cc.fill();
    draw(A.ink, mk([[x + 24, 840, 1], [x + 20, 882, .8], [x - 10, 922, .3]], { w: 28, tone: .95, dry: .1, prof: 'cone', color: R, seed: x + 1 }));
  }
  cc.globalAlpha = 1;
  comp(A, null, { paper: [0, 0, 1], bleed: 9, rim: 1.1, vig: .12, warm: .5 });
}
function render(t) {
  if (ICON) return drawIcon();
  A.clear();
  let trans = null;
  const bc = [MOOD.frog[0], MOOD.frog[1] + 300];
  if (t < BLOOM[0]) { CUR = A; drawText(A, t); if (t < MOVE[0] + .2) drawHand(t); }
  else if (t < BLOOM[1]) {
    CUR = A; drawText(A, t);
    B.clear(); CUR = B; scene(t); CUR = A;
    trans = [bc[0], bc[1], eo(seg(t, ...BLOOM)) * 3200, 1];
  } else { CUR = A; scene(t); }
  comp(A, trans ? B : null, { paper: [0, 0, 1], bleed: 9, rim: 1.1, bleedB: 9, rimB: 1.1, vig: .24, warm: .5, trans: trans || [0, 0, 0, 0] });
}

window.DUR = DUR;
window.MOODS = Object.keys(MOODS);
window.EV = [
  ...rows.map((r, i) => ({ t: r.t0, t1: r.t1, type: r.author ? 'author' : 'line', n: nonSpace(r.s), i, text: r.s })),
  ...(PREVIEW ? [] : [{ t: MOVE[0], type: 'lift' }]), { t: BLOOM[0], type: 'bloom' }, { t: S0, type: 'scene', mood: MOOD_NAME, lang: LANG },
  ...MOOD.ev.map(([τ, type]) => ({ t: S0 + τ, type })),
];
window.render = render;
window.READY = true;
