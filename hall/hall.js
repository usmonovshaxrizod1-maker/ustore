// UStorE 3D zal: mijoz do'kon ichida erkin yuradi. Yorug'lik va soyalar oldindan nuqtalarga yozib qo'yiladi,
// shuning uchun telefon har kadrda deyarli hech narsa hisoblamaydi; hammasi ~15 ta chizish buyrug'iga yig'ilgan.
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, Group, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, CanvasTexture, Color, SRGBColorSpace, RepeatWrapping, Raycaster, Vector2, Vector3, DoubleSide, LinearMipmapLinearFilter, Fog } from 'three';

const V = (hex) => new Color(hex), mix = (a, b, t) => `#${V(a).lerp(V(b), t).getHexString()}`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function texture(c, repeat) {
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping; return t;
}

/* ---------- Yig'uvchi: hamma quti va tekislik bitta geometriyaga qo'shiladi ---------- */
class Batch {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, uv, cols) { // a-chap past, b-o'ng past, c-o'ng tepa, d-chap tepa
    const n = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    for (const k of cols) this.c.push(k.r, k.g, k.b); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // Quti: har yuzning yorug'ligi yo'nalishi va balandligiga qarab yoziladi (polga yaqin joy qorong'iroq).
  box(M, x, y, z, w, h, d, hex, { scale = 1, flat = false, skip = '' } = {}) {
    const base = V(hex), X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2];
    const lit = (n, yy) => { if (flat) return base; const dir = n === 't' ? 1 : n === 'b' ? 0.26 : n === 'f' ? 0.74 : n === 'k' ? 0.5 : 0.58; return base.clone().multiplyScalar(dir * (n === 't' ? 1 : 0.62 + 0.38 * clamp(yy / 0.9, 0, 1))); };
    const put = (n, pts, uw, uh) => { if (skip.includes(n)) return; const cols = pts.map((q) => lit(n, q[1])); this.quad(...pts.map((q) => M(q)), [x * 0.37 * scale, y * 0.61 * scale, x * 0.37 * scale + uw * scale, y * 0.61 * scale + uh * scale], cols); };
    put('f', [[X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]], w, h);
    put('k', [[X[1], Y[0], Z[0]], [X[0], Y[0], Z[0]], [X[0], Y[1], Z[0]], [X[1], Y[1], Z[0]]], w, h);
    put('r', [[X[1], Y[0], Z[1]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[1], Y[1], Z[1]]], d, h);
    put('l', [[X[0], Y[0], Z[0]], [X[0], Y[0], Z[1]], [X[0], Y[1], Z[1]], [X[0], Y[1], Z[0]]], d, h);
    put('t', [[X[0], Y[1], Z[1]], [X[1], Y[1], Z[1]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]]], w, d);
    put('b', [[X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[0], Z[1]], [X[0], Y[0], Z[1]]], w, d);
  }
  // Oldga qaragan tekislik (yozuv, narx, soya).
  face(M, x, y, z, w, h, uv, top = '#ffffff', bottom = top) { const t = V(top), b = V(bottom); this.quad(M([x - w / 2, y, z]), M([x + w / 2, y, z]), M([x + w / 2, y + h, z]), M([x - w / 2, y + h, z]), uv, [b, b, t, t]); }
  // Tovar: surat oldga bo'rtgan yarim silindrga o'raladi, yurganda haqiqiy idishdek aylanib ko'rinadi.
  bulge(M, x, y, z, w, h, uv, depth, light) {
    const N = depth ? 8 : 1, n = this.p.length / 3;
    for (let k = 0; k <= N; k++) {
      const t = k / N, s = t * 2 - 1, zz = z + depth * Math.sqrt(Math.max(0, 1 - s * s)), edge = depth ? 1 - 0.3 * s * s * s * s : 1;
      for (const v of [0, 1]) { this.p.push(...M([x + s * w / 2, y + v * h, zz])); this.u.push(uv[0] + (uv[2] - uv[0]) * t, uv[1] + (uv[3] - uv[1]) * v); const l = light * edge * (v ? 1 : 0.86); this.c.push(l, l, l); }
      if (k < N) { const a = n + k * 2; this.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    }
  }
  mesh(material) {
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); const m = new Mesh(g, material); m.matrixAutoUpdate = false; return m;
  }
}

/* ---------- Materiallar: hammasi shu yerda chiziladi, fayl yuklanmaydi ---------- */
function woodCanvas(tone) {
  const c = canvas(512, 512), x = c.getContext('2d'); x.fillStyle = tone; x.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 4; p++) {
    const y0 = p * 128, l = (rnd() - 0.5) * 0.12; x.fillStyle = l > 0 ? `rgba(255,240,215,${l})` : `rgba(60,30,5,${-l})`; x.fillRect(0, y0, 512, 128);
    for (let i = 0; i < 46; i++) { const y = y0 + rnd() * 126, a = 0.03 + rnd() * 0.09, amp = 1 + rnd() * 3, f = 0.5 + rnd(); x.strokeStyle = `rgba(84,48,16,${a})`; x.lineWidth = 0.6 + rnd() * 1.6; x.beginPath(); for (let k = 0; k <= 512; k += 32) x.lineTo(k, y + Math.sin(k / 512 * Math.PI * 2 * Math.ceil(f * 2) + i) * amp); x.stroke(); }
    x.fillStyle = 'rgba(40,20,5,.34)'; x.fillRect(0, y0, 512, 1.6);
  }
  return c;
}
function floorCanvas(tone, wood) {
  if (wood) return woodCanvas(tone);
  const c = canvas(1024, 1024), x = c.getContext('2d'); x.fillStyle = tone; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const l = (rnd() - 0.5) * 0.07; x.fillStyle = l > 0 ? `rgba(255,255,255,${l})` : `rgba(70,55,35,${-l})`; x.fillRect(i * 512, j * 512, 512, 512); }
  for (let i = 0; i < 260; i++) { const r = 14 + rnd() * 90, a = 0.012 + rnd() * 0.018, X = rnd() * 1024, Y = rnd() * 1024, g = x.createRadialGradient(X, Y, 0, X, Y, r); const k = rnd() > 0.5 ? '255,255,255' : '96,76,48'; g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); }
  x.fillStyle = 'rgba(60,48,34,.36)'; for (const k of [0, 512]) { x.fillRect(k, 0, 2.4, 1024); x.fillRect(0, k, 1024, 2.4); }
  return c;
}
function viewCanvas(night) { // derazadan tashqari: xiralashgan ko'cha va daraxtlar
  const c = canvas(512, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  (night ? [['0', '#0b1430'], ['.6', '#1b2a52'], ['1', '#10182c']] : [['0', '#dff0fb'], ['.55', '#eef6ee'], ['.72', '#b9c3b4'], ['1', '#9aa19a']]).forEach(([k, v]) => g.addColorStop(+k, v)); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 170; i++) { const X = rnd() * 512, Y = 30 + rnd() * 130, r = 12 + rnd() * 34, q = x.createRadialGradient(X, Y, 0, X, Y, r), k = night ? `${40 + rnd() * 60 | 0},${60 + rnd() * 50 | 0},${110 + rnd() * 60 | 0}` : `${96 + rnd() * 80 | 0},${140 + rnd() * 70 | 0},${70 + rnd() * 50 | 0}`; q.addColorStop(0, `rgba(${k},.42)`); q.addColorStop(1, `rgba(${k},0)`); x.fillStyle = q; x.fillRect(X - r, Y - r, r * 2, r * 2); }
  return c;
}
function leafCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d');
  for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.7, r = 26 + rnd() * 92, X = 128 + Math.cos(a) * r, Y = 236 + Math.sin(a) * r * 1.75, s = 13 + rnd() * 16, g = 58 + rnd() * 74; x.save(); x.translate(X, Y); x.rotate(a + (rnd() - 0.5) * 1.5); x.fillStyle = `rgb(${g * 0.62 | 0},${g | 0},${g * 0.5 | 0})`; x.beginPath(); x.ellipse(0, 0, s, s * 0.42, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore(); }
  return c;
}

/* ---------- Rasm: oq foni bo'lsa olib tashlanadi, bo'sh chetlari qirqiladi ---------- */
const CELL = 256, GRID = 8;
function cutPhoto(img) {
  const S = CELL, c = canvas(S, S), x = c.getContext('2d', { willReadFrequently: true }), k = Math.min(S / img.width, S / img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
  x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), a = d.data, at = (X, Y) => (Y * w + X) * 4;
  const corners = [at(1, 1), at(w - 2, 1), at(1, h - 2), at(w - 2, h - 2)]; let photo = false;
  if (corners.filter((i) => a[i + 3] < 30).length < 2) {
    const ref = [0, 1, 2].map((q) => corners.map((i) => a[i + q]).sort((m, n) => m - n)[2]), far = (i) => Math.abs(a[i] - ref[0]) + Math.abs(a[i + 1] - ref[1]) + Math.abs(a[i + 2] - ref[2]);
    const seen = new Uint8Array(w * h), stack = []; const push = (X, Y) => { const n = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !seen[n] && far(n * 4) < 46) { seen[n] = 1; stack.push(n); } };
    for (let X = 0; X < w; X++) { push(X, 0); push(X, h - 1); } for (let Y = 0; Y < h; Y++) { push(0, Y); push(w - 1, Y); }
    let area = 0; while (stack.length) { const n = stack.pop(), X = n % w, Y = (n / w) | 0; area++; push(X + 1, Y); push(X - 1, Y); push(X, Y + 1); push(X, Y - 1); }
    photo = area < w * h * 0.12 || area > w * h * 0.97;
    if (!photo) for (let n = 0; n < w * h; n++) { if (seen[n]) a[n * 4 + 3] = 0; else { const X = n % w, Y = (n / w) | 0; if ((X && seen[n - 1]) || (X < w - 1 && seen[n + 1]) || (Y && seen[n - w]) || (Y < h - 1 && seen[n + w])) a[n * 4 + 3] = Math.min(255, far(n * 4) * 2.4); } }
  }
  let L = w, R = 0, T = h, B = 0; for (let n = 0; n < w * h; n++) if (a[n * 4 + 3] > 40) { const X = n % w, Y = (n / w) | 0; if (X < L) L = X; if (X > R) R = X; if (Y < T) T = Y; if (Y > B) B = Y; }
  if (R - L < 8 || B - T < 8) return null; x.putImageData(d, 0, 0);
  return { c, L, T, w: R - L + 1, h: B - T + 1, photo, ratio: (R - L + 1) / (B - T + 1) };
}
const loadImage = (url, ms = 9000) => new Promise((done) => { if (!url) return done(null); const i = new Image(), end = (v) => { clearTimeout(t); done(v); }, t = setTimeout(() => end(null), ms); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => end(i); i.onerror = () => end(null); i.src = url; });

/* ---------- Jihozlar. Har biri tovar joylarini (x, y, z, eni, bo'yi) qaytaradi ---------- */
const FIX = {
  javon: { n: 8, w: 1.96, d: 0.5, build(b, M, s) {
    b.wood.box(M, 0, 0.1, -0.21, 1.9, 1.98, 0.04, s.wood, {}); for (const x of [-0.96, 0.96]) b.wood.box(M, x, 0, 0, 0.045, 2.08, 0.48, s.wood);
    b.plain.box(M, 0, 0, 0.0, 1.88, 0.1, 0.44, '#23262b'); const ys = [0.1, 0.56, 1.01, 1.45], out = [];
    ys.forEach((y, i) => { b.wood.box(M, 0, y, 0.0, 1.88, 0.032, 0.45, s.wood); b.plain.box(M, 0, y - 0.004, 0.229, 1.88, 0.042, 0.012, '#f3f4f5'); const top = (ys[i + 1] || 1.88) - 0.006; b.glow.box(M, 0, top - 0.012, 0.19, 1.8, 0.01, 0.02, s.led, { flat: true }); b.shade.face(M, 0, y + 0.03, -0.187, 1.88, top - y - 0.03, [0, 0, 1, 1]); for (const x of [-0.47, 0.47]) out.push({ x, y: y + 0.033, z: 0.02, w: 0.88, h: Math.min(0.36, top - y - 0.07), rows: 2, tag: [x, y - 0.03, 0.242] }); });
    b.wood.box(M, 0, 1.88, 0.0, 1.88, 0.2, 0.46, s.wood); s.sign(M, 0, 1.885, 0.236, 1.8, 0.19); return out; } },
  sovutgich: { n: 6, w: 1.96, d: 0.7, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.3, 1.92, 2.2, 0.08, '#e9eef2'); for (const x of [-0.95, 0.95]) b.plain.box(M, x, 0, 0, 0.06, 2.2, 0.68, '#1d2126'); b.plain.box(M, 0, 0, 0.02, 1.86, 0.24, 0.62, '#1d2126'); b.plain.box(M, 0, 2.0, 0, 1.86, 0.2, 0.68, s.band); s.sign(M, 0, 2.005, 0.345, 1.8, 0.19);
    const ys = [0.24, 0.83, 1.4], out = []; for (const x of [-0.9, 0.9, 0]) b.glow.box(M, x, 0.26, x ? 0.26 : 0.27, 0.022, 1.7, 0.02, '#eaf6ff', { flat: true });
    ys.forEach((y, i) => { b.plain.box(M, 0, y, -0.02, 1.84, 0.02, 0.5, '#f7fbff'); const top = ys[i + 1] || 2; b.shade.face(M, 0, y + 0.02, -0.255, 1.84, top - y - 0.02, [0, 0, 1, 1]); for (const x of [-0.46, 0.46]) out.push({ x, y: y + 0.022, z: 0.04, w: 0.84, h: 0.42, rows: 2, tag: [x, y - 0.045, 0.24], light: 1.06 }); });
    for (const x of [-0.46, 0.46]) { b.glass.face(M, x, 0.25, 0.335, 0.89, 1.74, [0, 0, 1, 1]); b.plain.box(M, x > 0 ? 0.05 : -0.05, 0.85, 0.355, 0.022, 0.55, 0.022, '#c9ced3'); } return out; } },
  ilgich: { n: 4, w: 1.96, d: 0.62, build(b, M, s) {
    for (const x of [-0.94, 0.94]) { b.plain.box(M, x, 0, 0, 0.035, 1.78, 0.035, s.metal); b.plain.box(M, x, 0, 0, 0.05, 0.03, 0.56, s.metal); } b.plain.box(M, 0, 1.74, 0, 1.9, 0.032, 0.032, s.metal); b.wood.box(M, 0, 0.16, 0, 1.84, 0.03, 0.42, s.wood); b.wood.box(M, 0, 1.96, 0, 1.2, 0.2, 0.03, s.wood); b.plain.box(M, 0, 1.77, 0, 0.02, 0.2, 0.02, s.metal); s.sign(M, 0, 1.965, 0.018, 1.16, 0.19);
    return [-0.69, -0.23, 0.23, 0.69].map((x) => { b.plain.box(M, x, 1.66, 0.02, 0.012, 0.09, 0.012, s.metal); return { x, y: 0.66, z: 0.02, w: 0.45, h: 1.0, rows: 2, one: true, hang: true, tag: [x, 0.2, 0.212] }; }); } },
  poyabzal: { n: 9, w: 1.96, d: 0.42, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.17, 1.94, 2.08, 0.05, s.wall2); b.wood.box(M, 0, 0, 0, 1.94, 0.2, 0.36, s.wood); const out = [];
    [0.5, 0.96, 1.42].forEach((y) => { b.wood.box(M, 0, y, 0, 1.88, 0.028, 0.32, s.wood); b.glow.box(M, 0, y - 0.012, 0.12, 1.8, 0.01, 0.018, s.led, { flat: true }); b.shade.face(M, 0, y + 0.028, -0.143, 1.9, 0.43, [0, 0, 1, 1]); for (const x of [-0.63, 0, 0.63]) out.push({ x, y: y + 0.03, z: 0, w: 0.5, h: 0.3, rows: 1, one: true, tag: [x, y - 0.045, 0.166] }); }); b.plain.box(M, 0, 1.88, -0.08, 1.94, 0.2, 0.14, s.band); s.sign(M, 0, 1.885, -0.008, 1.8, 0.19); return out; } },
  vitrina: { n: 6, w: 1.7, d: 0.56, build(b, M, s) {
    b.wood.box(M, 0, 0, 0, 1.66, 0.62, 0.52, s.wood); b.plain.box(M, 0, 0.62, 0, 1.68, 0.03, 0.54, '#1f2328'); for (const x of [-0.82, 0.82]) for (const z of [-0.25, 0.25]) b.plain.box(M, x, 0.65, z, 0.022, 1.25, 0.022, '#1f2328'); b.plain.box(M, 0, 1.9, 0, 1.68, 0.2, 0.54, s.band); s.sign(M, 0, 1.905, 0.276, 1.62, 0.19); b.plain.box(M, 0, 0.65, -0.255, 1.62, 1.25, 0.012, '#eef1f4');
    const out = []; [0.65, 1.27].forEach((y, i) => { if (i) b.glass.face(M, 0, y - 0.012, 0.24, 1.62, 0.014, [0, 0, 1, 1]); if (i) b.plain.box(M, 0, y - 0.012, 0, 1.62, 0.012, 0.48, '#dfe8ee'); b.glow.box(M, 0, y + 0.6, 0.2, 1.56, 0.01, 0.018, '#fff6e6', { flat: true }); b.shade.face(M, 0, y, -0.246, 1.62, 0.61, [0, 0, 1, 1]); for (const x of [-0.53, 0, 0.53]) out.push({ x, y, z: 0, w: 0.44, h: 0.4, rows: 1, one: true, light: 1.08, tag: [x, y + 0.004, 0.235] }); }); b.glass.face(M, 0, 0.65, 0.262, 1.62, 1.25, [0, 0, 1, 1]); return out; } },
  stol: { n: 4, w: 1.7, d: 1.0, build(b, M, s) {
    b.wood.box(M, 0, 0.7, 0, 1.66, 0.05, 0.92, s.wood); for (const x of [-0.76, 0.76]) for (const z of [-0.4, 0.4]) b.plain.box(M, x, 0, z, 0.045, 0.7, 0.045, '#22262b'); b.wood.box(M, 0, 0.75, -0.24, 1.3, 0.24, 0.4, s.wood); b.wood.box(M, 0, 0.18, 0, 1.52, 0.03, 0.8, s.wood); b.plain.box(M, 0, 0.99, -0.42, 0.02, 0.72, 0.02, s.metal); b.wood.box(M, 0, 1.66, -0.42, 1.24, 0.2, 0.03, s.wood); s.sign(M, 0, 1.665, -0.402, 1.2, 0.19);
    return [[-0.32, 0.99, -0.22], [0.32, 0.99, -0.22], [-0.42, 0.75, 0.24], [0.42, 0.75, 0.24]].map(([x, y, z]) => ({ x, y, z, w: 0.58, h: 0.42, rows: 1, tag: [x, y + 0.002, z + 0.18] })); } },
  devor: { n: 9, w: 1.96, d: 0.3, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.11, 1.94, 2.08, 0.05, s.wall2); for (let i = 0; i < 9; i++) b.plain.box(M, 0, 0.3 + i * 0.19, -0.083, 1.94, 0.008, 0.004, '#8d949b', { flat: true }); b.wood.box(M, 0, 0, 0, 1.94, 0.22, 0.24, s.wood); b.plain.box(M, 0, 1.88, -0.04, 1.94, 0.2, 0.12, s.band); s.sign(M, 0, 1.885, 0.022, 1.8, 0.19); const out = [];
    [0.34, 0.86, 1.36].forEach((y) => { for (const x of [-0.63, 0, 0.63]) { b.plain.box(M, x, y + 0.44, 0.0, 0.012, 0.012, 0.17, s.metal); out.push({ x, y, z: -0.03, w: 0.54, h: 0.38, rows: 2, gap: 0.05, one: true, tag: [x, y - 0.118, -0.02] }); } }); return out; } },
  quti: { n: 6, w: 1.96, d: 0.9, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.05, 1.86, 0.4, 0.7, '#23262b'); const out = []; [[0.4, 0.2], [0.72, -0.2]].forEach(([y, z]) => { for (const x of [-0.63, 0, 0.63]) { b.wood.box(M, x, y, z, 0.6, 0.14, 0.38, s.wood); out.push({ x, y: y + 0.13, z: z - 0.02, w: 0.54, h: 0.26, rows: 2, gap: 0.11, tag: [x, y + 0.012, z + 0.196] }); } }); b.plain.box(M, 0, 0.72, -0.4, 0.03, 1.2, 0.03, s.metal); b.wood.box(M, 0, 1.88, -0.4, 1.5, 0.2, 0.04, s.wood); s.sign(M, 0, 1.885, -0.378, 1.44, 0.19); return out; } },
};

/* ---------- Zal ---------- */
export function createHall(host, opt) {
  const { items, shopName, cashier, look, onPick, onMove, onReady, onFail, quality = 0 } = opt;
  seed = 7;
  const primary = look.primary || '#1f5ce6', night = !!look.dark;
  const deep = mix(primary, '#05080c', 0.66), S = { wood: look.wood || '#d2a877', wall: look.wall || (night ? '#2a2c33' : '#efece6'), wall2: night ? '#3a3d45' : '#f4f2ee', band: deep, ceiling: night ? '#0c0d11' : mix(primary, '#0d1013', 0.965), metal: '#b9bec4', led: night ? '#ffdfa6' : '#fff3da', floor: look.floor || (night ? '#4a453f' : '#d9cfbf') };

  let renderer; try { renderer = new WebGLRenderer({ antialias: quality < 3, powerPreference: 'high-performance', alpha: false, stencil: false }); } catch (_) { onFail?.('webgl'); return null; }
  const el = renderer.domElement; el.className = 'hl-canvas'; host.prepend(el); renderer.autoClear = false;
  const scene = new Scene(), fogTone = night ? '#15161b' : mix(S.wall, '#cfcac0', 0.5); scene.background = V(fogTone); scene.fog = new Fog(fogTone, 9, 34);
  const cam = new PerspectiveCamera(62, 1, 0.08, 60), world = new Group(); scene.add(world);

  /* Joylashuv: chap devor, orqa devor, o'ng devor, ko'p bo'lsa o'rtada orol. Bo'sh jihoz qo'yilmaydi. */
  const groups = new Map(); for (const it of items) { const k = `${it.fixture}|${it.section}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  const units = []; for (const [k, list] of groups) { const [type, section] = [k.slice(0, k.indexOf('|')), k.slice(k.indexOf('|') + 1)], per = (FIX[type] || FIX.javon).n, count = Math.ceil(list.length / per); for (let i = 0; i < count; i++) units.push({ type: FIX[type] ? type : 'javon', section, items: list.slice(Math.floor(i * list.length / count), Math.floor((i + 1) * list.length / count)) }); }
  const island = units.length > 9, W = island ? 8.4 : 5.7, STEP = 2.12, back = island ? [-2.15, 0, 2.15] : [-1.05, 1.05]; let rows = 1; const room = (r) => r + back.length + Math.max(0, r - 1) + (island ? r * 2 : 0);
  while (room(rows) < units.length) rows++;
  const L = 2.9 + rows * STEP + (island ? 2.5 : 1.3), H = 3.7, z0 = -3.3, spots = [];
  for (let i = 0; i < rows; i++) spots.push({ x: -W / 2 + 0.34, z: z0 - i * STEP, r: Math.PI / 2 });
  for (const x of back) spots.push({ x, z: -L + 0.36, r: 0 });
  for (let i = rows - 1; i > 0; i--) spots.push({ x: W / 2 - 0.34, z: z0 - i * STEP, r: -Math.PI / 2 });
  if (island) for (let i = 0; i < rows; i++) spots.push({ x: 0.31, z: z0 - i * STEP, r: Math.PI / 2 }, { x: -0.31, z: z0 - i * STEP, r: -Math.PI / 2 });

  const B = { wood: new Batch(), plain: new Batch(), glow: new Batch(), shade: new Batch(), glass: new Batch(), sign: new Batch(), tag: new Batch(), goods: new Batch(), floor: new Batch(), over: new Batch(), wall: new Batch(), view: new Batch(), leaf: new Batch() };
  const solid = [], places = [], sections = [];
  const at = (x, z, r) => { const c = Math.cos(r), s = Math.sin(r); return (q) => [x + q[0] * c + q[2] * s, q[1], z - q[0] * s + q[2] * c]; }, I = at(0, 0, 0);

  /* Yozuvlar bitta suratda: 16 qator */
  const signC = canvas(1024, 2048), sx = signC.getContext('2d'), signRow = new Map();
  const signUV = (text, icon = '') => { const key = icon + text; if (!signRow.has(key)) { const r = signRow.size % 16; signRow.set(key, r); sx.fillStyle = deep; sx.fillRect(0, r * 128, 1024, 128); const g = sx.createLinearGradient(0, r * 128, 0, r * 128 + 128); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); sx.fillStyle = g; sx.fillRect(0, r * 128, 1024, 128); let size = 74; const font = () => { sx.font = `750 ${size}px ${look.font || 'system-ui, sans-serif'}`; }; font(); while (sx.measureText(text).width > 940 && size > 34) { size -= 4; font(); } sx.fillStyle = '#fff'; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText(text, 512, r * 128 + 68, 960); } const r = signRow.get(key); return [0, 1 - (r + 1) / 16 + 0.002, 1, 1 - r / 16 - 0.002]; };

  units.forEach((u, i) => {
    const s = spots[i]; if (!s) return; const f = FIX[u.type], M = at(s.x, s.z, s.r);
    const slots = f.build(B, M, { ...S, sign: (m, x, y, z, w, h) => B.sign.face(m, x, y, z, w, h, signUV(u.section)) });
    const side = Math.abs(Math.sin(s.r)) > 0.5, w = side ? f.d : f.w, d = side ? f.w : f.d; solid.push([s.x - w / 2, s.x + w / 2, s.z - d / 2, s.z + d / 2]);
    const front = [Math.sin(s.r), Math.cos(s.r)]; if (!sections.some((q) => q.name === u.section)) sections.push({ name: u.section, x: s.x + front[0] * 1.95, z: s.z + front[1] * 1.95, yaw: s.r });
    // Tovar kam bo'lsa ham javon to'la turadi: bitta tovar yonma-yon bir necha joyni egallaydi.
    slots.forEach((slot, k) => { const it = u.items[Math.floor(k * u.items.length / slots.length)]; places.push({ it, slot, M, yaw: s.r, first: k === 0 || it !== u.items[Math.floor((k - 1) * u.items.length / slots.length)] }); });
  });

  /* Kassa */
  const kx = W / 2 - 1.0, kz = -1.55, K = at(kx, kz, 0);
  B.plain.box(K, 0, 0, 0, 0.86, 0.86, 1.9, deep); B.wood.box(K, -0.44, 0.06, 0, 0.02, 0.76, 1.82, S.wood); B.wood.box(K, 0, 0.06, 0.955, 0.8, 0.76, 0.02, S.wood); B.plain.box(K, 0, 0.86, 0, 0.94, 0.05, 1.98, '#e9eaec'); B.plain.box(K, -0.12, 0.912, -0.35, 0.46, 0.012, 1.0, '#1b1e22');
  B.plain.box(K, 0.2, 0.91, 0.55, 0.05, 0.22, 0.05, '#23272c'); B.plain.box(K, 0.2, 1.1, 0.55, 0.05, 0.3, 0.42, '#15181c'); B.glow.box(K, 0.172, 1.12, 0.55, 0.004, 0.26, 0.38, mix(primary, '#ffffff', 0.35), { flat: true }); B.plain.box(K, -0.28, 0.91, 0.62, 0.1, 0.07, 0.17, '#1d2126');
  for (const x of [-0.6, 0.6]) B.plain.box(K, x, 2.62, 0, 0.014, H - 2.62, 0.014, '#2a2d31'); B.plain.box(K, 0, 2.3, 0, 1.7, 0.34, 0.05, deep); B.sign.face(K, 0, 2.31, 0.028, 1.66, 0.32, signUV(cashier)); { const back = at(kx, kz, Math.PI); B.sign.face(back, 0, 2.31, 0.028, 1.66, 0.32, signUV(cashier)); }
  solid.push([kx - 0.48, kx + 0.48, kz - 1, kz + 1]);

  /* Xona */
  const X0 = -W / 2, X1 = W / 2, Z1 = 1.6, tone = (hex, k) => { const c = V(hex).multiplyScalar(k); return `#${c.getHexString()}`; };
  const floorUV = [X0 / 2.4, -Z1 / 2.4, X1 / 2.4, L / 2.4]; const white = V('#ffffff'); B.floor.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, -L], [X0, 0, -L], floorUV, [white, white, white, white]);
  const wallTop = tone(S.wall, 1), wallLow = tone(S.wall, 0.66), dim = tone(S.wall, 0.8);
  B.wall.face(at(0, -L, 0), 0, 0, 0, W, H, [0, 0, W / 2, 1], wallTop, wallLow); B.wall.face(at(X0, (Z1 - L) / 2, Math.PI / 2), 0, 0, 0, L + Z1, H, [0, 0, (L + Z1) / 2, 1], wallTop, wallLow); B.wall.face(at(0, Z1, Math.PI), 0, 0, 0, W, H, [0, 0, W / 2, 1], dim, wallLow);
  { const M = at(X1, (Z1 - L) / 2, -Math.PI / 2); B.wall.face(M, 0, 0, 0, L + Z1, H, [0, 0, (L + Z1) / 2, 1], wallTop, wallLow);
    const wz = at(X1 - 0.02, -1.2, -Math.PI / 2); B.view.face(wz, 0, 0.35, 0, 4.4, 2.6, [0, 0, 1, 1]); for (let i = 0; i <= 4; i++) B.plain.box(wz, -2.2 + i * 1.1, 0.35, 0.03, 0.06, 2.6, 0.07, '#23272b'); for (const y of [0.31, 2.2, 2.92]) B.plain.box(wz, 0, y, 0.03, 4.46, 0.06, 0.07, '#23272b'); }
  for (let x = X0 + 0.1; x < X1; x += 0.19) B.wood.box(I, x, 2.35, -L + 0.03, 0.12, H - 2.35, 0.05, S.wood, { skip: 'kb' });
  B.plain.box(I, 0, 2.5, -L + 0.09, Math.min(4.6, W - 1), 0.62, 0.06, deep); B.sign.face(I, 0, 2.525, -L + 0.125, Math.min(4.55, W - 1.05), 0.57, signUV(shopName, '*')); B.glow.box(I, 0, 2.48, -L + 0.1, Math.min(4.6, W - 1), 0.014, 0.05, S.led, { flat: true });
  const ceil = V(S.ceiling); B.plain.quad([X0, H, -L], [X1, H, -L], [X1, H, Z1], [X0, H, Z1], [0, 0, 1, 1], [ceil, ceil, ceil, ceil]); for (let z = 0.4; z > -L; z -= 2.4) B.plain.box(I, 0, H - 0.2, z, W, 0.2, 0.12, S.ceiling, { skip: 'tlr' }); B.plain.box(I, W / 2 - 0.5, H - 0.42, -L / 2, 0.3, 0.24, L, mix(S.ceiling, '#8a9298', 0.16), { skip: 't' });
  const lamps = []; for (const x of island ? [-2.2, 2.2] : [-1.15, 1.15]) for (let z = -0.6; z > -L + 0.8; z -= 2.5) { lamps.push([x, z]); B.plain.box(I, x, 3.06, z, 0.09, 0.05, 1.75, '#2b2f34'); B.glow.box(I, x, 3.045, z, 0.07, 0.016, 1.7, night ? '#ffe2b0' : '#ffffff', { flat: true }); for (const d of [-0.7, 0.7]) B.plain.box(I, x, 3.1, z + d, 0.008, H - 3.1, 0.008, '#3a3e43'); }
  const plant = (x, z, s = 1) => { B.plain.box(I, x, 0, z, 0.32 * s, 0.36 * s, 0.32 * s, night ? '#5a5148' : '#e6e1d8'); for (const r of [0.3, 1.35, 2.4]) { B.leaf.face(at(x, z, r), 0, 0.3 * s, 0, 1.05 * s, 1.15 * s, [0, 0, 1, 1], '#ffffff', '#8c9188'); } solid.push([x - 0.2, x + 0.2, z - 0.2, z + 0.2]); };
  plant(X0 + 0.42, -1.35, 1.05); plant(X1 - 0.4, 0.9); if (!island) { plant(X0 + 0.42, -L + 0.45, 0.9); plant(X1 - 0.42, -L + 0.45, 0.9); }

  /* Poldagi yumshoq soyalar va chiroq dog'lari: bitta surat */
  const PX = 44, sc = canvas(Math.round(W * PX), Math.round((L + Z1) * PX)), o = sc.getContext('2d'), toX = (x) => (x - X0) * PX, toY = (z) => (z + L) * PX;
  for (const [x, z] of lamps) { const g = o.createRadialGradient(0, 0, 0, 0, 0, 2.1 * PX); g.addColorStop(0, `rgba(255,${night ? 226 : 250},${night ? 170 : 238},${night ? 0.2 : 0.26})`); g.addColorStop(1, 'rgba(255,250,238,0)'); o.save(); o.translate(toX(x), toY(z)); o.scale(0.72, 1.1); o.fillStyle = g; o.fillRect(-3 * PX, -3 * PX, 6 * PX, 6 * PX); o.restore(); }
  o.shadowOffsetX = 5000; const drop = (r, blur, a, grow) => { o.shadowColor = `rgba(20,14,8,${a})`; o.shadowBlur = blur; o.fillStyle = '#000'; o.fillRect(toX(r[0] - grow) - 5000, toY(r[2] - grow), (r[1] - r[0] + grow * 2) * PX, (r[3] - r[2] + grow * 2) * PX); };
  for (const r of solid) { drop(r, 34, 0.42, 0.1); drop(r, 9, 0.5, 0.01); } for (const r of [[X0 - 1, X0, -L, Z1], [X1, X1 + 1, -L, Z1], [X0, X1, -L - 1, -L]]) drop(r, 46, 0.55, 0.06);
  B.over.quad([X0, 0.004, Z1], [X1, 0.004, Z1], [X1, 0.004, -L], [X0, 0.004, -L], [0, 0, 1, 1], [white, white, white, white]);

  const shadeC = canvas(4, 64), hx = shadeC.getContext('2d'), sg = hx.createLinearGradient(0, 0, 0, 64); sg.addColorStop(0, 'rgba(255,236,200,.42)'); sg.addColorStop(0.3, 'rgba(255,236,200,.05)'); sg.addColorStop(0.55, 'rgba(25,14,4,.1)'); sg.addColorStop(1, 'rgba(25,14,4,.5)'); hx.fillStyle = sg; hx.fillRect(0, 0, 4, 64);
  const glassC = canvas(128, 256), gx = glassC.getContext('2d'); gx.fillStyle = 'rgba(210,232,240,.07)'; gx.fillRect(0, 0, 128, 256); gx.fillStyle = 'rgba(255,255,255,.13)'; gx.beginPath(); gx.moveTo(18, 256); gx.lineTo(86, 0); gx.lineTo(112, 0); gx.lineTo(44, 256); gx.fill(); gx.fillStyle = 'rgba(255,255,255,.07)'; gx.beginPath(); gx.moveTo(58, 256); gx.lineTo(126, 0); gx.lineTo(128, 0); gx.lineTo(128, 60); gx.lineTo(76, 256); gx.fill();

  const atlasC = canvas(CELL * GRID, CELL * GRID), ax = atlasC.getContext('2d'), tagC = canvas(2048, 1024), tx = tagC.getContext('2d');
  const T = { wood: texture(woodCanvas('#ffffff'), true), floor: texture(floorCanvas('#ffffff', look.woodFloor), true), sign: texture(signC), atlas: texture(atlasC), tag: texture(tagC), over: texture(sc), shade: texture(shadeC), glass: texture(glassC), view: texture(viewCanvas(night)), leaf: texture(leafCanvas()) };
  const mat = (o2) => new MeshBasicMaterial({ vertexColors: true, ...o2 });
  const Mt = { wood: mat({ map: T.wood }), plain: mat({}), glow: mat({ fog: false }), wall: mat({ side: DoubleSide }), sign: mat({ map: T.sign }), view: mat({ map: T.view, fog: false }), shade: mat({ map: T.shade, transparent: true, depthWrite: false }), glass: mat({ map: T.glass, transparent: true, depthWrite: false }), tag: mat({ map: T.tag }), leaf: mat({ map: T.leaf, alphaTest: 0.5, side: DoubleSide }), goods: mat({ map: T.atlas, alphaTest: 0.42, alphaToCoverage: quality < 3, side: DoubleSide }), floor: mat({ map: T.floor, color: S.floor, transparent: true, opacity: night ? 0.8 : 0.86 }), over: mat({ map: T.over, transparent: true, depthWrite: false }) };

  /* ---------- Tovarlarni terish ---------- */
  const cells = new Map(), faceOwner = []; let goods = null, goodsMirror = null;
  const mirror = new Group(); mirror.scale.y = -1; mirror.updateMatrix(); mirror.matrixAutoUpdate = false; scene.add(mirror);
  const tagCells = new Map(), tagOf = (it) => { if (!tagCells.has(it.id)) tagCells.set(it.id, drawTag(tagCells.size % 80, it)); return tagCells.get(it.id); };
  function drawTag(i, it) { const c = i % 8, r = (i / 8) | 0, X = c * 256, Y = r * 102; tx.fillStyle = it.off ? '#ffe14d' : '#ffffff'; tx.fillRect(X + 1, Y + 1, 254, 100); tx.textAlign = 'left'; tx.textBaseline = 'alphabetic'; tx.fillStyle = '#5b6068'; tx.font = '600 21px system-ui, sans-serif'; let n = it.name; while (tx.measureText(n).width > 228 && n.length > 4) n = `${n.slice(0, -2).trimEnd()}…`; tx.fillText(n, X + 14, Y + 32); tx.fillStyle = '#111418'; let size = 50; do { tx.font = `800 ${size}px system-ui, sans-serif`; size -= 3; } while (tx.measureText(it.price).width > 230 && size > 24); tx.fillText(it.price, X + 13, Y + 82); return [X / 2048 + 0.001, 1 - (Y + 101) / 1024, (X + 255) / 2048, 1 - (Y + 1) / 1024]; }
  function placeGoods() {
    const b = new Batch(), tb = new Batch(); faceOwner.length = 0;
    places.forEach((p, i) => {
      const { it, slot, M } = p, cell = cells.get(it.id); const tw = 0.3, th = 0.12; tb.face(M, slot.tag[0], slot.tag[1], slot.tag[2], tw, th, p.tagUV || (p.tagUV = tagOf(it)));
      if (!cell) return; let h = slot.h * (it.size || 1), w = h * cell.ratio; const maxW = slot.hang ? 0.62 : slot.one ? slot.w : Math.min(slot.w, 0.42); if (w > maxW) { w = maxW; h = w / cell.ratio; }
      const n = slot.one ? 1 : clamp(Math.floor(slot.w / (w * 1.07)), 1, 6), y = slot.hang ? slot.y + slot.h - h : slot.y, depth = cell.photo || slot.hang ? 0 : Math.min(0.11, w * 0.34);
      for (let row = slot.rows - 1; row >= 0; row--) for (let k = 0; k < n; k++) {
        const x = slot.x + (k - (n - 1) / 2) * w * 1.07, z = slot.z - row * (slot.gap || Math.min(0.14, depth * 1.5 + 0.05)), before = b.i.length / 3;
        if (cell.photo) b.bulge(M, x, y, z + 0.03, w * 0.94, h * 0.94, cell.uv, 0, 0.96 - row * 0.3); else b.bulge(M, x, y, z, w, h, cell.uv, depth, (slot.light || 1) * (1 - row * 0.36));
        for (let t = before; t < b.i.length / 3; t++) faceOwner[t] = p;
      }
    });
    for (const g of [goods, goodsMirror]) if (g) { g.parent.remove(g); g.geometry.dispose(); }
    goods = b.mesh(Mt.goods); world.add(goods); goodsMirror = new Mesh(goods.geometry, Mt.goods); goodsMirror.matrixAutoUpdate = false; mirror.add(goodsMirror);
    if (!B.tag.done) { B.tag = tb; B.tag.done = true; const m = tb.mesh(Mt.tag); world.add(m); T.tag.needsUpdate = true; }
  }
  for (const k of ['wall', 'view', 'wood', 'plain', 'glow', 'sign', 'leaf']) { const m = B[k].mesh(Mt[k]); world.add(m); if (k !== 'leaf') { const r = new Mesh(m.geometry, Mt[k]); r.matrixAutoUpdate = false; mirror.add(r); } }
  { const f = B.floor.mesh(Mt.floor); f.renderOrder = 1; world.add(f); const ov = B.over.mesh(Mt.over); ov.renderOrder = 2; world.add(ov); const sh = B.shade.mesh(Mt.shade); sh.renderOrder = 3; world.add(sh); const gl = B.glass.mesh(Mt.glass); gl.renderOrder = 5; world.add(gl); }

  /* ---------- Aravacha: ekran pastida, o'z sahnasida ---------- */
  const cartScene = new Scene(), cartCam = new PerspectiveCamera(50, 1, 0.05, 6), cart = new Group(); cartScene.add(cart); let cartGoods = null;
  { const b = new Batch(), wire = '#aeb6bd', w1 = 0.36, w2 = 0.27, dp = 0.78, h0 = 0.3; const bar = (a, c, t = 0.0045, hex = wire) => { // ikki nuqta orasidagi sim
      const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], len = Math.hypot(...d), u = d.map((v) => v / len), up = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], r = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]], rl = Math.hypot(...r), R = r.map((v) => v / rl), U = [R[1] * u[2] - R[2] * u[1], R[2] * u[0] - R[0] * u[2], R[0] * u[1] - R[1] * u[0]];
      b.box((q) => [0, 1, 2].map((k) => a[k] + R[k] * q[0] + U[k] * q[1] + u[k] * q[2]), 0, -t, len / 2, t * 2, t * 2, len, hex, { flat: false }); };
    const top = (t, s) => [s * (w1 + (w2 - w1) * t), h0 - 0.03 * t, -dp * t], low = (t, s) => [s * (w1 - 0.08 + (w2 - w1) * t), 0, -0.06 - (dp - 0.14) * t];
    for (const s of [-1, 1]) { bar(top(0, s), top(1, s), 0.008); bar(low(0, s), low(1, s), 0.006); for (let i = 0; i <= 9; i++) bar(top(i / 9, s), low(i / 9, s), 0.0032); for (const f of [0.36, 0.7]) bar(top(0, s).map((v, k) => v + (low(0, s)[k] - v) * f), top(1, s).map((v, k) => v + (low(1, s)[k] - v) * f), 0.0032); }
    bar(top(1, -1), top(1, 1), 0.008); bar(low(1, -1), low(1, 1), 0.006); bar(low(0, -1), low(0, 1), 0.006); for (let i = 1; i < 8; i++) { const k = i / 4 - 1, m = (p) => [p[0] * k, p[1], p[2]]; bar(m(top(1, 1)), m(low(1, 1)), 0.0032); bar(m(low(0, 1)), m(low(1, 1)), 0.0032); } for (let i = 1; i < 6; i++) bar(low(i / 6, -1), low(i / 6, 1), 0.0032);
    for (const s of [-1, 1]) bar(top(0, s), [s * w1, h0 + 0.03, 0.07], 0.011, '#80888f'); bar([-w1 - 0.03, h0 + 0.035, 0.075], [w1 + 0.03, h0 + 0.035, 0.075], 0.021, mix(primary, '#101418', 0.25)); cart.add(b.mesh(mat({}))); }
  function fillCart(list) { // savatdagi tovarlar: ko'pi bilan 8 ta ko'rinadi
    if (cartGoods) { cart.remove(cartGoods); cartGoods.geometry.dispose(); cartGoods = null; } const seen = list.filter((c) => cells.has(c.id)).slice(-8); if (seen.length) { const b = new Batch(), pos = [[-0.13, -0.56], [0.12, -0.52], [0, -0.4], [-0.17, -0.34], [0.18, -0.3], [-0.05, -0.24], [0.1, -0.16], [-0.16, -0.14]]; seen.forEach((c, i) => { const cell = cells.get(c.id), h = Math.min(0.23, 0.2 / cell.ratio), w = h * cell.ratio; b.bulge(at(pos[i][0], pos[i][1], (i % 3 - 1) * 0.22), 0, 0.012, 0, w, h, cell.uv, cell.photo ? 0 : w * 0.32, 1); }); cartGoods = b.mesh(Mt.goods); cart.add(cartGoods); } bump = 1; wake(); }

  /* ---------- Yurish ---------- */
  const me = { x: island ? -2.2 : -0.55, z: 0.75, yaw: 0, pitch: -0.13, vx: 0, vz: 0 }, input = { x: 0, y: 0, turn: 0 }; let goal = null, look2 = null, bump = 0, sway = 0, alive = true, raf = 0, idle = 0, last = 0, tier = quality, slow = 0, frames = 0, sum = 0;
  const R = 0.46, free = (x, z) => x > X0 + R && x < X1 - R && z < Z1 - 0.5 && z > -L + R && !solid.some((s) => x > s[0] - R && x < s[1] + R && z > s[2] - R && z < s[3] + R);
  if (!free(me.x, me.z)) me.x = -2.3;
  function step(dt) {
    let fx = input.x, fz = input.y; const busy = Math.hypot(fx, fz) > 0.04;
    if (busy) { goal = null; look2 = null; } else if (goal) { const dx = goal.x - me.x, dz = goal.z - me.z, d = Math.hypot(dx, dz); if (d < 0.08) goal = null; else { const k = Math.min(1, d / 0.9), c = Math.cos(me.yaw), s = Math.sin(me.yaw), wx = dx / d * k, wz = dz / d * k; fx = wx * c - wz * s; fz = -(wx * s + wz * c); } }
    if (input.turn) { me.yaw += input.turn * dt * 1.7; look2 = null; }
    if (look2) { // uzoqqa borayotganda yo'lga, yetay deganda tovarga qaraladi
      const gx = goal ? goal.x - me.x : 0, gz = goal ? goal.z - me.z : 0, far = Math.hypot(gx, gz) > 1.5, to = far ? { yaw: Math.atan2(-gx, -gz), pitch: -0.12 } : look2; let dy = to.yaw - me.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); me.yaw += dy * Math.min(1, dt * 4.5); me.pitch += (to.pitch - me.pitch) * Math.min(1, dt * 4.5); if (Math.abs(dy) < 0.004 && !goal) look2 = null; }
    const sp = 2.5, c = Math.cos(me.yaw), s = Math.sin(me.yaw), tx2 = (fx * c - fz * s) * sp, tz = (-fx * s - fz * c) * sp, k = Math.min(1, dt * 9); me.vx += (tx2 - me.vx) * k; me.vz += (tz - me.vz) * k;
    const nx = me.x + me.vx * dt, nz = me.z + me.vz * dt; let stuck = 0; if (free(nx, me.z)) me.x = nx; else { me.vx = 0; stuck++; } if (free(me.x, nz)) me.z = nz; else { me.vz = 0; stuck++; } if (stuck === 2 && goal) goal = null;
    // Rastaga yaqin kelinsa aravacha pastga tushib, pastki javonni to'smaydi.
    const ahead = !free(me.x - Math.sin(me.yaw) * 1.55, me.z - Math.cos(me.yaw) * 1.55) ? 1 : 0, was = cartLow; cartLow += (ahead - cartLow) * Math.min(1, dt * 5); if (Math.abs(ahead - cartLow) < 0.004) cartLow = ahead;
    const v = Math.hypot(me.vx, me.vz); sway += v * dt * 5; bump = Math.max(0, bump - dt * 2.6); return v > 0.012 || busy || goal || look2 || input.turn || bump > 0 || cartLow !== was;
  }
  function draw() {
    cam.position.set(me.x, 1.58, me.z); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); renderer.clear(); renderer.render(scene, cam);
    cart.position.set(Math.sin(sway) * 0.004, cartY - cartLow * 0.3 + Math.abs(Math.cos(sway)) * 0.004 - Math.sin(bump * Math.PI) * 0.016, cartZ); renderer.clearDepth(); renderer.render(cartScene, cartCam);
  }
  function setTier(t) { tier = clamp(t, 0, 4); mirror.visible = tier < 2; Mt.floor.transparent = tier < 2; Mt.floor.opacity = tier < 2 ? (night ? 0.8 : 0.86) : 1; Mt.floor.needsUpdate = true; resize(); }
  function frame(now) {
    raf = 0; if (!alive) return; const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now; const moving = step(dt); draw();
    // Sekin qurilma: sifat bosqichma-bosqich tushadi, yurish silliq qoladi.
    if (moving && raw < 400) { sum += raw; if (++frames >= 24) { const avg = sum / frames; frames = sum = 0; slow = avg > 24 ? slow + 1 : 0; if (slow >= 2 && tier < 4) { slow = 0; setTier(tier + 1); } } }
    idle = moving ? 0 : idle + 1; onMove?.(near()); if (idle < 6) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!alive) return; idle = 0; if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame); } }
  const near = () => ({ cashier: Math.hypot(me.x - kx, me.z - kz) < 2.1, tier });
  let cartY = -0.6, cartZ = -0.95, cartLow = 0;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const dpr = Math.min(devicePixelRatio || 1, [2, 1.6, 1.3, 1, 0.8][tier]); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); const tall = h > w; cam.aspect = cartCam.aspect = w / h; cam.fov = tall ? 76 : 58; cartCam.fov = tall ? 58 : 46; cartY = tall ? -0.86 : -0.73; cartZ = tall ? -0.98 : -0.98; cam.updateProjectionMatrix(); cartCam.updateProjectionMatrix(); draw(); wake();
  }

  /* ---------- Bosish: tovar yoki pol ---------- */
  const ray = new Raycaster(), v2 = new Vector2();
  function tap(px, py) {
    const r = el.getBoundingClientRect(); v2.set((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1); cam.updateMatrixWorld(); ray.setFromCamera(v2, cam);
    const hit = goods && ray.intersectObject(goods, false).find((h) => solidAt(h)); const o3 = ray.ray, t = o3.direction.y < -0.02 ? -o3.origin.y / o3.direction.y : Infinity;
    if (hit && hit.distance < 9) { const p = faceOwner[hit.faceIndex]; if (p) { walkTo(p); onPick?.(p.it.id); return; } }
    if (t < 16) { goal = { x: clamp(o3.origin.x + o3.direction.x * t, X0 + R, X1 - R), z: clamp(o3.origin.z + o3.direction.z * t, -L + R, Z1 - 0.6) }; wake(); }
  }
  // Suratning shaffof joyi bosilsa, orqasidagi tovar olinadi.
  const pixel = canvas(1, 1).getContext('2d', { willReadFrequently: true });
  function solidAt(h) { if (!h.uv) return true; pixel.clearRect(0, 0, 1, 1); pixel.drawImage(atlasC, h.uv.x * atlasC.width, (1 - h.uv.y) * atlasC.height, 1, 1, 0, 0, 1, 1); return pixel.getImageData(0, 0, 1, 1).data[3] > 60; }
  function walkTo(p) { const f = [Math.sin(p.yaw), Math.cos(p.yaw)], q = p.M([p.slot.x, p.slot.y + p.slot.h / 2, p.slot.z]), d = 1.35, gx2 = q[0] + f[0] * d, gz = q[2] + f[1] * d; if (free(gx2, gz)) goal = { x: gx2, z: gz }; look2 = { yaw: p.yaw, pitch: clamp(Math.atan2(q[1] - 1.58, d) + 0.02, -0.75, 0.3) - 0.16 }; wake(); }
  function goSection(name) { const s = sections.find((q) => q.name === name); if (!s) return; let { x, z } = s; for (let k = 0; k < 8 && !free(x, z); k++) { x -= Math.sin(s.yaw) * 0.15; z -= Math.cos(s.yaw) * 0.15; } Object.assign(me, { x, z, yaw: s.yaw, pitch: -0.08, vx: 0, vz: 0 }); goal = look2 = null; wake(); }
  const v3 = new Vector3(); function screenOf(id) { const p = places.find((q) => q.it.id === id); if (!p?.slot) return null; v3.set(...p.M([p.slot.x, p.slot.y + p.slot.h / 2, p.slot.z])).project(cam); return v3.z < 1 ? { x: (v3.x + 1) / 2 * host.clientWidth, y: (1 - v3.y) / 2 * host.clientHeight } : null; }

  /* ---------- Rasmlar ---------- */
  (async () => {
    placeGoods(); setTier(tier); let done = 0; const queue = places.map((p) => p.it).filter((it, i, a) => a.findIndex((q) => q.id === it.id) === i).slice(0, GRID * GRID), total = queue.length || 1, started = performance.now(); let shown = false;
    const put = (it, i, img) => { const cut = img && cutPhoto(img); if (!cut) return; const X = (i % GRID) * CELL, Y = ((i / GRID) | 0) * CELL, k = Math.min((CELL - 6) / cut.w, (CELL - 6) / cut.h), w = cut.w * k, h = cut.h * k, S2 = CELL * GRID; ax.drawImage(cut.c, cut.L, cut.T, cut.w, cut.h, X + 3, Y + 3, w, h); cells.set(it.id, { ratio: cut.ratio, photo: cut.photo, uv: [(X + 3) / S2, 1 - (Y + 3 + h) / S2, (X + 3 + w) / S2, 1 - (Y + 3) / S2] }); };
    const show = () => { T.atlas.needsUpdate = true; placeGoods(); if (!shown) { shown = true; draw(); onReady?.({ sections: sections.map((s) => s.name) }); } wake(); };
    await Promise.all(queue.map(async (it, i) => { const img = await loadImage(it.img); if (!alive) return; try { put(it, i, img); } catch (_) { /* begona rasm: joyi bo'sh qoladi */ } done++; opt.onProgress?.(done / total); if (!shown && performance.now() - started > 4500 && done > total * 0.6) show(); }));
    if (alive) show();
  })();

  el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (alive) onFail?.('lost'); }); const ro = new ResizeObserver(resize); ro.observe(host);
  return {
    input, wake, tap, goSection, fillCart, screenOf, turn(dx, dy) { me.yaw += dx * 0.0042; me.pitch = clamp(me.pitch + dy * 0.0034, -0.85, 0.6); look2 = null; wake(); }, setTier, state: () => ({ ...me, tier, units: units.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, L }), place: (x, z, yaw, pitch = -0.05) => { Object.assign(me, { x, z, yaw, pitch }); wake(); },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); for (const s of [scene, cartScene]) s.traverse((m) => m.geometry?.dispose()); Object.values(Mt).forEach((m) => m.dispose()); Object.values(T).forEach((t) => t.dispose()); renderer.dispose(); renderer.forceContextLoss(); el.remove(); },
  };
}
