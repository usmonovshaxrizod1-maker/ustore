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
  bulge(M, x, y, z, w, h, uv, depth, light, arc = 8) {
    const N = depth ? arc : 1, n = this.p.length / 3;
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
function cutPhoto(img, S = 256) {
  const c = canvas(S, S), x = c.getContext('2d', { willReadFrequently: true }), k = Math.min(S / img.width, S / img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
  x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), a = d.data, at = (X, Y) => (Y * w + X) * 4;
  const corners = [at(1, 1), at(w - 2, 1), at(1, h - 2), at(w - 2, h - 2)]; let photo = false;
  if (corners.filter((i) => a[i + 3] < 30).length < 2) {
    const ref = [0, 1, 2].map((q) => corners.map((i) => a[i + q]).sort((m, n) => m - n)[2]), far = (i) => Math.abs(a[i] - ref[0]) + Math.abs(a[i + 1] - ref[1]) + Math.abs(a[i + 2] - ref[2]);
    const flood = (tol) => { const seen = new Uint8Array(w * h), stack = []; let area = 0; const push = (X, Y) => { const n = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !seen[n] && far(n * 4) < tol) { seen[n] = 1; stack.push(n); } };
      for (let X = 0; X < w; X++) { push(X, 0); push(X, h - 1); } for (let Y = 0; Y < h; Y++) { push(0, Y); push(w - 1, Y); }
      while (stack.length) { const n = stack.pop(), X = n % w, Y = (n / w) | 0; area++; push(X + 1, Y); push(X - 1, Y); push(X, Y + 1); push(X, Y - 1); } return { seen, area }; };
    // Oq qopqoqli idish oq fonga qo'shilib ketmasin: farq katta bo'lsa ehtiyotkor (tor) kesim, u ham bo'lmasa surat o'z holida qoladi.
    let { seen, area } = flood(46); const strict = flood(12), all = w * h; if ((all - strict.area) - (all - area) > (all - strict.area) * 0.1) ({ seen, area } = strict); const third = flood(5); if ((all - third.area) - (all - area) > (all - third.area) * 0.16) area = 0;
    photo = area < w * h * 0.12 || area > w * h * 0.97;
    if (!photo) for (let n = 0; n < w * h; n++) { if (seen[n]) a[n * 4 + 3] = 0; else { const X = n % w, Y = (n / w) | 0; if ((X && seen[n - 1]) || (X < w - 1 && seen[n + 1]) || (Y && seen[n - w]) || (Y < h - 1 && seen[n + w])) a[n * 4 + 3] = Math.min(255, far(n * 4) * 2.4); } }
  }
  let L = w, R = 0, T = h, B = 0; for (let n = 0; n < w * h; n++) if (a[n * 4 + 3] > 40) { const X = n % w, Y = (n / w) | 0; if (X < L) L = X; if (X > R) R = X; if (Y < T) T = Y; if (Y > B) B = Y; }
  if (R - L < 8 || B - T < 8) return null; x.putImageData(d, 0, 0);
  return { c, L, T, w: R - L + 1, h: B - T + 1, photo, ratio: (R - L + 1) / (B - T + 1) };
}
const loadImage = (url, ms = 9000) => new Promise((done) => { if (!url) return done(null); const i = new Image(), end = (v) => { clearTimeout(t); done(v); }, t = setTimeout(() => end(null), ms); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => end(i); i.onerror = () => end(null); i.src = url; });

/* ---------- Jihozlar. Har biri polkalarini (balandligi, eni, bo'yi) qaytaradi; tovarlar polkaga soniga qarab teriladi ---------- */
const FIX = {
  javon: { w: 1.96, d: 0.5, build(b, M, s) {
    b.wood.box(M, 0, 0.1, -0.21, 1.9, 1.98, 0.04, s.wood, {}); for (const x of [-0.96, 0.96]) b.wood.box(M, x, 0, 0, 0.045, 2.08, 0.48, s.wood);
    b.plain.box(M, 0, 0, 0.0, 1.88, 0.1, 0.44, '#23262b'); const ys = [0.1, 0.56, 1.01, 1.45], out = [];
    ys.forEach((y, i) => { b.wood.box(M, 0, y, 0.0, 1.88, 0.032, 0.45, s.wood); b.plain.box(M, 0, y - 0.004, 0.229, 1.88, 0.042, 0.012, '#f3f4f5'); const top = (ys[i + 1] || 1.88) - 0.006; b.glow.box(M, 0, top - 0.012, 0.19, 1.8, 0.01, 0.02, s.led, { flat: true }); b.shade.face(M, 0, y + 0.03, -0.187, 1.88, top - y - 0.03, [0, 0, 1, 1]); out.push({ y: y + 0.033, z: 0.04, w: 1.84, h: Math.min(0.345, top - y - 0.08), rows: 2, tag: [y - 0.03, 0.242], label: [top - 0.1, 0.237] }); });
    b.wood.box(M, 0, 1.88, 0.0, 1.88, 0.2, 0.46, s.wood); s.sign(M, 0, 1.885, 0.236, 1.8, 0.19); return out; } },
  sovutgich: { w: 1.96, d: 0.7, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.3, 1.92, 2.2, 0.08, '#e9eef2'); for (const x of [-0.95, 0.95]) b.plain.box(M, x, 0, 0, 0.06, 2.2, 0.68, '#1d2126'); b.plain.box(M, 0, 0, 0.02, 1.86, 0.24, 0.62, '#1d2126'); b.plain.box(M, 0, 2.0, 0, 1.86, 0.2, 0.68, s.band); s.sign(M, 0, 2.005, 0.345, 1.8, 0.19);
    const ys = [0.24, 0.83, 1.4], out = []; for (const x of [-0.9, 0.9, 0]) b.glow.box(M, x, 0.26, x ? 0.26 : 0.27, 0.022, 1.7, 0.02, '#eaf6ff', { flat: true });
    ys.forEach((y, i) => { b.plain.box(M, 0, y, -0.02, 1.84, 0.02, 0.5, '#f7fbff'); const top = ys[i + 1] || 2; b.shade.face(M, 0, y + 0.02, -0.255, 1.84, top - y - 0.02, [0, 0, 1, 1]); out.push({ y: y + 0.022, z: 0.04, w: 1.74, h: 0.42, rows: 2, tag: [y - 0.045, 0.24], light: 1.06, label: [top - 0.07, 0.25] }); });
    for (const x of [-0.46, 0.46]) { b.glass.face(M, x, 0.25, 0.335, 0.89, 1.74, [0, 0, 1, 1]); b.plain.box(M, x > 0 ? 0.05 : -0.05, 0.85, 0.355, 0.022, 0.55, 0.022, '#c9ced3'); } return out; } },
  // Kiyim ikki qator ilgichda osiladi: ko'p bo'lsa yonboshlab zich, kam bo'lsa ketma-ket (o'lchamlari ortida) turadi.
  ilgich: { w: 1.96, d: 0.62, build(b, M, s) {
    for (const x of [-0.95, 0.95]) { b.plain.box(M, x, 0, 0, 0.035, 2.02, 0.035, s.metal); b.plain.box(M, x, 0, 0, 0.05, 0.03, 0.58, s.metal); } b.wood.box(M, 0, 2.02, 0, 1.92, 0.2, 0.05, s.wood); s.sign(M, 0, 2.025, 0.03, 1.8, 0.19); b.plain.box(M, 0, 0.03, 0, 1.86, 0.02, 0.5, '#2a2e34');
    return [0.985, 1.925].map((y) => { b.plain.box(M, 0, y, 0, 1.9, 0.026, 0.026, s.metal); return { y: y - 0.055 - 0.74, z: 0.02, w: 1.84, h: 0.74, rows: 3, hang: y, tag: [y + 0.022, 0.034], label: [y - 0.09, 0.24] }; }); } },
  poyabzal: { w: 1.96, d: 0.42, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.17, 1.94, 2.08, 0.05, s.wall2); b.wood.box(M, 0, 0, 0, 1.94, 0.12, 0.36, s.wood); const out = [];
    [0.2, 0.62, 1.04, 1.46].forEach((y) => { b.wood.box(M, 0, y, 0, 1.88, 0.028, 0.32, s.wood); b.glow.box(M, 0, y - 0.012, 0.12, 1.8, 0.01, 0.018, s.led, { flat: true }); b.shade.face(M, 0, y + 0.028, -0.143, 1.9, 0.39, [0, 0, 1, 1]); out.push({ y: y + 0.03, z: 0.02, w: 1.86, h: 0.29, rows: 1, tag: [y - 0.045, 0.166], label: [y + 0.338, 0.15] }); }); b.plain.box(M, 0, 1.88, -0.08, 1.94, 0.2, 0.14, s.band); s.sign(M, 0, 1.885, -0.008, 1.8, 0.19); return out; } },
  vitrina: { w: 1.7, d: 0.56, build(b, M, s) {
    b.wood.box(M, 0, 0, 0, 1.66, 0.62, 0.52, s.wood); b.plain.box(M, 0, 0.62, 0, 1.68, 0.03, 0.54, '#1f2328'); for (const x of [-0.82, 0.82]) for (const z of [-0.25, 0.25]) b.plain.box(M, x, 0.65, z, 0.022, 1.25, 0.022, '#1f2328'); b.plain.box(M, 0, 1.9, 0, 1.68, 0.2, 0.54, s.band); s.sign(M, 0, 1.905, 0.276, 1.62, 0.19); b.plain.box(M, 0, 0.65, -0.255, 1.62, 1.25, 0.012, '#eef1f4');
    const out = []; [0.65, 1.06, 1.47].forEach((y, i) => { if (i) b.glass.face(M, 0, y - 0.012, 0.24, 1.62, 0.014, [0, 0, 1, 1]); if (i) b.plain.box(M, 0, y - 0.012, 0, 1.62, 0.012, 0.48, '#dfe8ee'); b.glow.box(M, 0, y + 0.39, 0.2, 1.56, 0.01, 0.018, '#fff6e6', { flat: true }); b.shade.face(M, 0, y, -0.246, 1.62, 0.4, [0, 0, 1, 1]); out.push({ y, z: 0, w: 1.56, h: 0.29, rows: 1, light: 1.08, tag: [y + 0.004, 0.235], label: [y + 0.32, 0.24] }); }); b.glass.face(M, 0, 0.65, 0.262, 1.62, 1.25, [0, 0, 1, 1]); return out; } },
  stol: { w: 1.8, d: 0.9, build(b, M, s) {
    b.wood.box(M, 0, 0.62, 0.02, 1.76, 0.05, 0.84, s.wood); for (const x of [-0.8, 0.8]) for (const z of [-0.36, 0.4]) b.plain.box(M, x, 0, z, 0.045, 0.62, 0.045, '#22262b'); b.wood.box(M, 0, 0.67, -0.2, 1.7, 0.3, 0.36, s.wood); b.wood.box(M, 0, 0.12, 0.02, 1.62, 0.03, 0.74, s.wood); b.wood.box(M, 0, 1.36, -0.32, 1.7, 0.03, 0.26, s.wood); for (const x of [-0.84, 0.84]) b.plain.box(M, x, 0.97, -0.36, 0.03, 1.13, 0.03, '#22262b'); b.wood.box(M, 0, 1.88, -0.36, 1.72, 0.2, 0.04, s.wood); s.sign(M, 0, 1.885, -0.338, 1.68, 0.19);
    return [[0.152, 0.16, 0.36], [0.672, 0.24, 0.27], [0.972, -0.2, 0.33], [1.392, -0.3, 0.36]].map(([y, z, h], i) => ({ y, z, w: 1.62, h, rows: 1, tag: [y + (i ? 0.002 : -0.075), i === 0 ? 0.398 : i === 3 ? -0.182 : z + 0.17], label: i === 3 ? [1.79, -0.33] : null })); } },
  devor: { w: 1.96, d: 0.34, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.11, 1.94, 2.08, 0.05, s.wall2); for (let i = 0; i < 9; i++) b.plain.box(M, 0, 0.3 + i * 0.19, -0.083, 1.94, 0.008, 0.004, '#8d949b', { flat: true }); b.wood.box(M, 0, 0, 0, 1.94, 0.14, 0.24, s.wood); b.plain.box(M, 0, 1.88, -0.04, 1.94, 0.2, 0.12, s.band); s.sign(M, 0, 1.885, 0.022, 1.8, 0.19);
    return [0.27, 0.69, 1.11, 1.52].map((y) => { b.plain.box(M, 0, y + 0.315, -0.03, 1.86, 0.014, 0.014, s.metal); return { y, z: 0, w: 1.86, h: 0.3, rows: 1, tag: [y - 0.1, 0.125], label: [y + 0.256, 0.13] }; }); } },
  quti: { w: 1.96, d: 0.9, build(b, M, s) {
    b.plain.box(M, 0, 0, -0.05, 1.86, 0.4, 0.7, '#23262b'); const out = []; [[0.4, 0.2], [0.72, -0.2]].forEach(([y, z]) => { for (const x of [-0.63, 0, 0.63]) b.wood.box(M, x, y, z, 0.6, 0.14, 0.38, s.wood); out.push({ y: y + 0.13, z: z - 0.02, w: 1.78, h: 0.27, rows: 2, gap: 0.11, tag: [y + 0.012, z + 0.196] }); }); b.plain.box(M, 0, 0.72, -0.4, 0.03, 1.2, 0.03, s.metal); b.wood.box(M, 0, 1.88, -0.4, 1.5, 0.2, 0.04, s.wood); s.sign(M, 0, 1.885, -0.378, 1.44, 0.19); return out; } },
};

/* ---------- Zal ---------- */
export function createHall(host, opt) {
  const { zones, shopName, cashier, look, onPick, onMove, onReady, onFail, quality = 0 } = opt;
  seed = 7;
  const primary = look.primary || '#1f5ce6', night = !!look.dark;
  const deep = mix(primary, '#05080c', 0.66), S = { wood: look.wood || '#d2a877', wall: look.wall || (night ? '#2a2c33' : '#efece6'), wall2: night ? '#3a3d45' : '#f4f2ee', band: deep, ceiling: night ? '#0c0d11' : mix(primary, '#0d1013', 0.965), metal: '#b9bec4', led: night ? '#ffdfa6' : '#fff3da', floor: look.floor || (night ? '#4a453f' : '#d9cfbf') };

  let renderer; try { renderer = new WebGLRenderer({ antialias: quality < 3, powerPreference: 'high-performance', alpha: false, stencil: false }); } catch (_) { onFail?.('webgl'); return null; }
  const el = renderer.domElement; el.className = 'hl-canvas'; host.prepend(el); renderer.autoClear = false;
  const scene = new Scene(), fogTone = night ? '#15161b' : mix(S.wall, '#cfcac0', 0.5); scene.background = V(fogTone); scene.fog = new Fog(fogTone, 9, 34);
  const cam = new PerspectiveCamera(62, 1, 0.08, 60), world = new Group(); scene.add(world);

  /* Joylashuv: hamma tovar bitta zalda. Kategoriya — yonma-yon javonlar qatori, javon — bo'lim, polka — kichik bo'lim.
     Tartib: chap devor, orqa devor, o'ng devor, keyin o'rtadagi ikki yuzli qatorlar. Zal o'lchami javonlar soniga qarab tanlanadi. */
  const units = zones.flatMap((z, zone) => z.bays.map((b) => ({ ...b, type: FIX[b.fixture] ? b.fixture : 'javon', zone }))), items = [...new Map(units.flatMap((u) => u.shelves.flatMap((q) => q.items)).map((it) => [it.id, it])).values()];
  const STEP = 2.12, AISLE = 2.95, z0 = -3.3, crossings = (r) => Math.floor((r - 1) / 5), sizeOf = (k) => { const W = k ? 1.3 + (k + 1) * AISLE + k * 1.25 : 5.7, nb = Math.max(2, Math.floor((W - 1.4) / STEP)); let r = 1; const room = () => r + nb + r - 1 + k * 2 * Math.max(0, r - crossings(r)); while (room() < units.length) r++; const L = 2.9 + r * STEP + (k ? 2.5 : 1.3); return { k, W, nb, r, L, cost: Math.abs(Math.log(L / (W * 1.35))) }; };
  const plan = [0, 1, 2, 3, 4, 5].map(sizeOf).sort((a, b) => a.cost - b.cost)[0], { k: isles, W, nb, r: rows, L } = plan, H = 3.7, island = isles > 0, spots = [];
  for (let i = 0; i < rows; i++) spots.push({ x: -W / 2 + 0.34, z: z0 - i * STEP, r: Math.PI / 2, line: 'l' });
  for (let i = 0; i < nb; i++) spots.push({ x: (i - (nb - 1) / 2) * STEP, z: -L + 0.36, r: 0, line: 'b' });
  for (let i = rows - 1; i > 0; i--) spots.push({ x: W / 2 - 0.34, z: z0 - i * STEP, r: -Math.PI / 2, line: 'r' });
  for (let k = 0; k < isles; k++) { const x = -W / 2 + 0.65 + AISLE + 0.625 + k * (AISLE + 1.25), zs = []; for (let i = 0; i < rows; i++) if ((i + 1) % 6) zs.push(z0 - i * STEP); zs.forEach((z) => spots.push({ x: x - 0.31, z, r: -Math.PI / 2, line: `i${k}a` })); [...zs].reverse().forEach((z) => spots.push({ x: x + 0.31, z, r: Math.PI / 2, line: `i${k}b` })); }

  const B = { wood: new Batch(), plain: new Batch(), glow: new Batch(), shade: new Batch(), glass: new Batch(), sign: new Batch(), tag: new Batch(), goods: new Batch(), floor: new Batch(), over: new Batch(), wall: new Batch(), view: new Batch(), leaf: new Batch() };
  const solid = [], places = [], stops = [], runs = [];
  const at = (x, z, r) => { const c = Math.cos(r), s = Math.sin(r); return (q) => [x + q[0] * c + q[2] * s, q[1], z - q[0] * s + q[2] * c]; }, I = at(0, 0, 0);

  /* Hamma yozuv bitta suratda: 640×64 katakchalar */
  const words = new Set([cashier, shopName, ...zones.map((z) => z.name), ...units.flatMap((u) => [u.title, ...u.shelves.map((q) => q.label)])].filter(Boolean)), signH = clamp(2 ** Math.ceil(Math.log2(Math.ceil((words.size * 1.3 + 6) / 3) * 64)), 256, 4096), signRows = signH / 64, signC = canvas(2048, signH), sx = signC.getContext('2d'), signRow = new Map(), bright = mix(primary, '#05080c', 0.18);
  const signUV = (text, ratio = 9.5, kind = 'deep') => { const key = `${kind}${ratio | 0}${text}`; if (!signRow.has(key)) { const n = Math.min(signRow.size, signRows * 3 - 1), X = (n % 3) * 682, Y = ((n / 3) | 0) * 64; signRow.set(key, n); sx.save(); sx.beginPath(); sx.rect(X, Y, 640, 64); sx.clip(); sx.fillStyle = kind === 'light' ? '#f7f6f3' : kind === 'zone' ? bright : deep; sx.fillRect(X, Y, 640, 64); if (kind !== 'light') { const g = sx.createLinearGradient(0, Y, 0, Y + 64); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); sx.fillStyle = g; sx.fillRect(X, Y, 640, 64); }
    const k = 10 / ratio, max = 600 / k; let size = kind === 'light' ? 44 : 40; const font = () => { sx.font = `750 ${size}px ${look.font || 'system-ui, sans-serif'}`; }; font(); while (sx.measureText(text).width > max && size > 20) { size -= 2; font(); } let t = text; while (sx.measureText(t).width > max && t.length > 4) t = `${t.slice(0, -2).trimEnd()}…`; sx.translate(X + 320, Y + 34); sx.scale(k, 1); sx.fillStyle = kind === 'light' ? '#14171c' : '#fff'; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText(t, 0, 0); sx.restore(); } const n = signRow.get(key), X = (n % 3) * 682, Y = ((n / 3) | 0) * 64; return [(X + 1) / 2048, 1 - (Y + 63) / signH, (X + 639) / 2048, 1 - (Y + 1) / signH]; };

  units.forEach((u, i) => {
    const s = spots[i]; if (!s) return; const f = FIX[u.type], M = at(s.x, s.z, s.r);
    const shelves = f.build(B, M, { ...S, sign: (m, x, y, z, w, h) => B.sign.face(m, x, y, z, w, h, signUV(u.title, w / h)) });
    const side = Math.abs(Math.sin(s.r)) > 0.5, w = side ? f.d : f.w, d = side ? f.w : f.d; solid.push([s.x - w / 2, s.x + w / 2, s.z - d / 2, s.z + d / 2]);
    const front = [Math.sin(s.r), Math.cos(s.r)]; stops[i] = { x: s.x + front[0] * 1.75, z: s.z + front[1] * 1.75, yaw: s.r };
    const run = runs[runs.length - 1]; if (run && run.zone === u.zone && run.line === s.line && Math.hypot(run.b.x - s.x, run.b.z - s.z) < STEP * 1.2) run.b = s; else runs.push({ zone: u.zone, line: s.line, a: s, b: s, d: f.d });
    // Tepa polkadan boshlab teriladi. Polkada tovar ko'p bo'lsa har biri bittadan, kam bo'lsa yonma-yon va ortma-ort to'ldiriladi.
    [...shelves].reverse().forEach((q, k) => { const shelf = u.shelves[k]; if (!shelf) return; const m = shelf.items.length, sw = q.w / m;
      if (shelf.label && q.label) { const lw = Math.min(0.82, 0.16 + shelf.label.length * 0.034); B.sign.face(M, -q.w / 2 + lw / 2, q.label[0], q.label[1], lw, 0.062, signUV(shelf.label, lw / 0.062, 'light')); }
      shelf.items.forEach((it, j) => places.push({ it, M, yaw: s.r, few: m, slot: { ...q, x: -q.w / 2 + sw * (j + 0.5), w: sw } })); });
  });
  // Kategoriya nomi: javonlar tepasida katta lavha va yo'lakka chiqib turgan ikki yuzli belgi (uzoqdan ko'rinadi).
  for (const q of runs) { const name = zones[q.zone].name, len = Math.hypot(q.b.x - q.a.x, q.b.z - q.a.z) + 1.9, w = Math.min(len, 3), x = (q.a.x + q.b.x) / 2, z = (q.a.z + q.b.z) / 2, M = at(x, z, q.a.r); B.plain.box(M, 0, 2.3, 0.02, w, 0.3, 0.05, bright); B.sign.face(M, 0, 2.305, 0.047, w - 0.04, 0.29, signUV(name, (w - 0.04) / 0.29, 'zone')); for (const e of [-0.4, 0.4]) B.plain.box(M, e * w, 2.05, 0, 0.02, 0.26, 0.02, '#2a2d31');
    if (q.line !== 'b') { const zz = Math.max(q.a.z, q.b.z) + 0.98, fx = x + Math.sin(q.a.r) * 0.72; B.plain.box(I, fx, 2.42, zz, 1.16, 0.2, 0.035, bright); B.sign.face(at(fx, zz, 0), 0, 2.425, 0.019, 1.14, 0.19, signUV(name, 6, 'zone')); B.sign.face(at(fx, zz, Math.PI), 0, 2.425, 0.019, 1.14, 0.19, signUV(name, 6, 'zone')); } }

  /* Kassa */
  const kx = W / 2 - 1.0, kz = -1.55, K = at(kx, kz, 0);
  B.plain.box(K, 0, 0, 0, 0.86, 0.86, 1.9, deep); B.wood.box(K, -0.44, 0.06, 0, 0.02, 0.76, 1.82, S.wood); B.wood.box(K, 0, 0.06, 0.955, 0.8, 0.76, 0.02, S.wood); B.plain.box(K, 0, 0.86, 0, 0.94, 0.05, 1.98, '#e9eaec'); B.plain.box(K, -0.12, 0.912, -0.35, 0.46, 0.012, 1.0, '#1b1e22');
  B.plain.box(K, 0.2, 0.91, 0.55, 0.05, 0.22, 0.05, '#23272c'); B.plain.box(K, 0.2, 1.1, 0.55, 0.05, 0.3, 0.42, '#15181c'); B.glow.box(K, 0.172, 1.12, 0.55, 0.004, 0.26, 0.38, mix(primary, '#ffffff', 0.35), { flat: true }); B.plain.box(K, -0.28, 0.91, 0.62, 0.1, 0.07, 0.17, '#1d2126');
  for (const x of [-0.6, 0.6]) B.plain.box(K, x, 2.62, 0, 0.014, H - 2.62, 0.014, '#2a2d31'); B.plain.box(K, 0, 2.3, 0, 1.7, 0.34, 0.05, deep); B.sign.face(K, 0, 2.31, 0.028, 1.66, 0.32, signUV(cashier, 5.2)); { const back = at(kx, kz, Math.PI); B.sign.face(back, 0, 2.31, 0.028, 1.66, 0.32, signUV(cashier, 5.2)); }
  B.plain.box(K, -0.456, 0.34, 0, 0.014, 0.3, 1.3, bright); B.sign.face(at(kx - 0.466, kz, -Math.PI / 2), 0, 0.35, 0, 1.26, 0.28, signUV(cashier, 4.5, 'zone')); B.sign.face(at(kx + 0.168, kz, -Math.PI / 2), 0.55, 1.13, 0.0, 0.37, 0.24, signUV(shopName, 1.55, 'zone'));
  solid.push([kx - 0.48, kx + 0.48, kz - 1, kz + 1]);

  /* Xona */
  const X0 = -W / 2, X1 = W / 2, Z1 = 1.6, tone = (hex, k) => { const c = V(hex).multiplyScalar(k); return `#${c.getHexString()}`; };
  const floorUV = [X0 / 2.4, -Z1 / 2.4, X1 / 2.4, L / 2.4]; const white = V('#ffffff'); B.floor.quad([X0, 0, Z1], [X1, 0, Z1], [X1, 0, -L], [X0, 0, -L], floorUV, [white, white, white, white]);
  const wallTop = tone(S.wall, 1), wallLow = tone(S.wall, 0.66), dim = tone(S.wall, 0.8);
  B.wall.face(at(0, -L, 0), 0, 0, 0, W, H, [0, 0, W / 2, 1], wallTop, wallLow); B.wall.face(at(X0, (Z1 - L) / 2, Math.PI / 2), 0, 0, 0, L + Z1, H, [0, 0, (L + Z1) / 2, 1], wallTop, wallLow); B.wall.face(at(0, Z1, Math.PI), 0, 0, 0, W, H, [0, 0, W / 2, 1], dim, wallLow);
  { const M = at(X1, (Z1 - L) / 2, -Math.PI / 2); B.wall.face(M, 0, 0, 0, L + Z1, H, [0, 0, (L + Z1) / 2, 1], wallTop, wallLow);
    const wz = at(X1 - 0.02, -1.2, -Math.PI / 2); B.view.face(wz, 0, 0.35, 0, 4.4, 2.6, [0, 0, 1, 1]); for (let i = 0; i <= 4; i++) B.plain.box(wz, -2.2 + i * 1.1, 0.35, 0.03, 0.06, 2.6, 0.07, '#23272b'); for (const y of [0.31, 2.2, 2.92]) B.plain.box(wz, 0, y, 0.03, 4.46, 0.06, 0.07, '#23272b'); }
  for (let x = X0 + 0.1; x < X1; x += 0.19) B.wood.box(I, x, 2.35, -L + 0.03, 0.12, H - 2.35, 0.05, S.wood, { skip: 'kb' });
  B.plain.box(I, 0, 2.78, -L + 0.09, Math.min(4.6, W - 1), 0.62, 0.06, deep); B.sign.face(I, 0, 2.805, -L + 0.125, Math.min(4.55, W - 1.05), 0.57, signUV(shopName, Math.min(4.55, W - 1.05) / 0.57)); B.glow.box(I, 0, 2.76, -L + 0.1, Math.min(4.6, W - 1), 0.014, 0.05, S.led, { flat: true });
  const ceil = V(S.ceiling); B.plain.quad([X0, H, -L], [X1, H, -L], [X1, H, Z1], [X0, H, Z1], [0, 0, 1, 1], [ceil, ceil, ceil, ceil]); for (let z = 0.4; z > -L; z -= 2.4) B.plain.box(I, 0, H - 0.2, z, W, 0.2, 0.12, S.ceiling, { skip: 'tlr' }); B.plain.box(I, W / 2 - 0.5, H - 0.42, -L / 2, 0.3, 0.24, L, mix(S.ceiling, '#8a9298', 0.16), { skip: 't' });
  const lamps = []; for (const x of island ? Array.from({ length: isles + 1 }, (_, k) => -W / 2 + 0.65 + AISLE / 2 + k * (AISLE + 1.25)) : [-1.15, 1.15]) for (let z = -0.6; z > -L + 0.8; z -= 2.5) { lamps.push([x, z]); B.plain.box(I, x, 3.06, z, 0.09, 0.05, 1.75, '#2b2f34'); B.glow.box(I, x, 3.045, z, 0.07, 0.016, 1.7, night ? '#ffe2b0' : '#ffffff', { flat: true }); for (const d of [-0.7, 0.7]) B.plain.box(I, x, 3.1, z + d, 0.008, H - 3.1, 0.008, '#3a3e43'); }
  const plant = (x, z, s = 1) => { B.plain.box(I, x, 0, z, 0.32 * s, 0.36 * s, 0.32 * s, night ? '#5a5148' : '#e6e1d8'); for (const r of [0.3, 1.35, 2.4]) { B.leaf.face(at(x, z, r), 0, 0.3 * s, 0, 1.05 * s, 1.15 * s, [0, 0, 1, 1], '#ffffff', '#8c9188'); } solid.push([x - 0.2, x + 0.2, z - 0.2, z + 0.2]); };
  plant(X0 + 0.42, -1.35, 1.05); plant(X1 - 0.4, 0.9); if (!island) { plant(X0 + 0.42, -L + 0.45, 0.9); plant(X1 - 0.42, -L + 0.45, 0.9); }

  /* Poldagi yumshoq soyalar va chiroq dog'lari: bitta surat */
  const PX = Math.min(44, 1900 / Math.max(W, L + 1.6)), sc = canvas(Math.round(W * PX), Math.round((L + Z1) * PX)), o = sc.getContext('2d'), toX = (x) => (x - X0) * PX, toY = (z) => (z + L) * PX;
  for (const [x, z] of lamps) { const g = o.createRadialGradient(0, 0, 0, 0, 0, 2.1 * PX); g.addColorStop(0, `rgba(255,${night ? 226 : 250},${night ? 170 : 238},${night ? 0.2 : 0.26})`); g.addColorStop(1, 'rgba(255,250,238,0)'); o.save(); o.translate(toX(x), toY(z)); o.scale(0.72, 1.1); o.fillStyle = g; o.fillRect(-3 * PX, -3 * PX, 6 * PX, 6 * PX); o.restore(); }
  o.shadowOffsetX = 5000; const drop = (r, blur, a, grow) => { o.shadowColor = `rgba(20,14,8,${a})`; o.shadowBlur = blur; o.fillStyle = '#000'; o.fillRect(toX(r[0] - grow) - 5000, toY(r[2] - grow), (r[1] - r[0] + grow * 2) * PX, (r[3] - r[2] + grow * 2) * PX); };
  for (const r of solid) { drop(r, 34, 0.42, 0.1); drop(r, 9, 0.5, 0.01); } for (const r of [[X0 - 1, X0, -L, Z1], [X1, X1 + 1, -L, Z1], [X0, X1, -L - 1, -L]]) drop(r, 46, 0.55, 0.06);
  B.over.quad([X0, 0.004, Z1], [X1, 0.004, Z1], [X1, 0.004, -L], [X0, 0.004, -L], [0, 0, 1, 1], [white, white, white, white]);

  const shadeC = canvas(4, 64), hx = shadeC.getContext('2d'), sg = hx.createLinearGradient(0, 0, 0, 64); sg.addColorStop(0, 'rgba(255,236,200,.42)'); sg.addColorStop(0.3, 'rgba(255,236,200,.05)'); sg.addColorStop(0.55, 'rgba(25,14,4,.1)'); sg.addColorStop(1, 'rgba(25,14,4,.5)'); hx.fillStyle = sg; hx.fillRect(0, 0, 4, 64);
  const glassC = canvas(128, 256), gx = glassC.getContext('2d'); gx.fillStyle = 'rgba(210,232,240,.07)'; gx.fillRect(0, 0, 128, 256); gx.fillStyle = 'rgba(255,255,255,.13)'; gx.beginPath(); gx.moveTo(18, 256); gx.lineTo(86, 0); gx.lineTo(112, 0); gx.lineTo(44, 256); gx.fill(); gx.fillStyle = 'rgba(255,255,255,.07)'; gx.beginPath(); gx.moveTo(58, 256); gx.lineTo(126, 0); gx.lineTo(128, 0); gx.lineTo(128, 60); gx.lineTo(76, 256); gx.fill();

  // Tovar suratlari bir necha 2048 lik suratga yig'iladi. Katakcha o'lchami tovar soniga qarab: xotira telefonda ham yetadi.
  const total = items.length, GRID = total <= 64 || (!opt.small && total <= 320) ? 8 : total <= 288 ? 12 : 16, CELL = Math.floor(2048 / GRID), atlases = Array.from({ length: Math.min(4 + (GRID === 8 ? 1 : 0), Math.ceil(total / (GRID * GRID))) }, () => { const c = canvas(2048, 2048); return { c, x: c.getContext('2d'), t: null, m: null, mesh: null, mirror: null, dirty: false }; });
  const tagK = total <= 300 ? 1 : total <= 700 ? 1.5 : 2, tagRow = Math.floor(8 * tagK), tagH = clamp(2 ** Math.ceil(Math.log2(Math.ceil(total / tagRow) * 102 / tagK + 4)), 256, 4096), tagC = canvas(2048, tagH), tx = tagC.getContext('2d');
  const T = { wood: texture(woodCanvas('#ffffff'), true), floor: texture(floorCanvas('#ffffff', look.woodFloor), true), sign: texture(signC), tag: texture(tagC), over: texture(sc), shade: texture(shadeC), glass: texture(glassC), view: texture(viewCanvas(night)), leaf: texture(leafCanvas()) };
  const mat = (o2) => new MeshBasicMaterial({ vertexColors: true, ...o2 });
  const Mt = { wood: mat({ map: T.wood }), plain: mat({}), glow: mat({ fog: false }), wall: mat({ side: DoubleSide }), sign: mat({ map: T.sign }), view: mat({ map: T.view, fog: false }), shade: mat({ map: T.shade, transparent: true, depthWrite: false }), glass: mat({ map: T.glass, transparent: true, depthWrite: false }), tag: mat({ map: T.tag }), leaf: mat({ map: T.leaf, alphaTest: 0.5, side: DoubleSide }), floor: mat({ map: T.floor, color: S.floor, transparent: true, opacity: night ? 0.8 : 0.86 }), over: mat({ map: T.over, transparent: true, depthWrite: false }) };

  for (const a of atlases) { a.t = texture(a.c); a.m = mat({ map: a.t, alphaTest: 0.42, alphaToCoverage: quality < 3, side: DoubleSide }); }

  /* ---------- Tovarlarni terish ---------- */
  const cells = new Map();
  const mirror = new Group(); mirror.scale.y = -1; mirror.updateMatrix(); mirror.matrixAutoUpdate = false; scene.add(mirror);
  const tagCells = new Map(), tagOf = (it) => { if (!tagCells.has(it.id)) tagCells.set(it.id, drawTag(tagCells.size, it)); return tagCells.get(it.id); };
  function drawTag(i, it) { const cc = i % tagRow, rr = (i / tagRow) | 0, X = 0, Y = 0; tx.save(); tx.scale(1 / tagK, 1 / tagK); tx.translate(cc * 256, rr * 102); tx.fillStyle = it.off ? '#ffe14d' : '#ffffff'; tx.fillRect(X + 1, Y + 1, 254, 100); tx.textAlign = 'left'; tx.textBaseline = 'alphabetic'; tx.fillStyle = '#5b6068'; tx.font = '600 21px system-ui, sans-serif'; let n = it.name; while (tx.measureText(n).width > 228 && n.length > 4) n = `${n.slice(0, -2).trimEnd()}…`; tx.fillText(n, X + 14, Y + 32); tx.fillStyle = '#111418'; let size = 50; do { tx.font = `800 ${size}px system-ui, sans-serif`; size -= 3; } while (tx.measureText(it.price).width > 230 && size > 24); tx.fillText(it.price, X + 13, Y + 82); tx.restore(); return [(cc * 256 + 2) / tagK / 2048, 1 - (rr * 102 + 101) / tagK / tagH, (cc * 256 + 254) / tagK / 2048, 1 - (rr * 102 + 1) / tagK / tagH]; }
  { const tb = new Batch(); for (const p of places) { const tw = Math.min(0.29, p.slot.w * 0.94); tb.face(p.M, p.slot.x, p.slot.tag[0], p.slot.tag[1], tw, tw * 0.4, tagOf(p.it)); } world.add(tb.mesh(Mt.tag)); T.tag.needsUpdate = true; }
  const arc = total > 260 ? 5 : 8;
  // Ilgichdagi kiyim: tanlanganda (yoki ro'parasida turilganda) o'z ilgichida oldi bilan buriladi va sal oldinga chiqadi.
  let spun = null; const spins = new Set();
  function spin(p) { const h = p?.hung || null; if (spun === h) return; if (spun) spun.want = 0; spun = h; if (h) { h.want = 1; h.k ??= 0; h.yaw = p.yaw; spins.add(h); } wake(); }
  function spinStep(dt) {
    for (const h of [...spins]) {
      const g = atlases[h.a].mesh?.geometry.attributes.position; if (!g || h.to > g.count) { spins.delete(h); continue; } h.base ||= g.array.slice(h.from * 3, h.to * 3); h.k += (h.want - h.k) * Math.min(1, dt * 7); if (Math.abs(h.want - h.k) < 0.003) h.k = h.want;
      const e = ease(h.k), a = -h.turn * e, c = Math.cos(a), s = Math.sin(a), fx = Math.sin(h.yaw) * 0.17 * e, fz = Math.cos(h.yaw) * 0.17 * e, o = g.array;
      for (let i = 0, j = h.from * 3; i < h.base.length; i += 3, j += 3) { const x = h.base[i] - h.c[0], z = h.base[i + 2] - h.c[2]; o[j] = h.c[0] + x * c + z * s + fx; o[j + 1] = h.base[i + 1]; o[j + 2] = h.c[2] - x * s + z * c + fz; }
      g.addUpdateRange(h.from * 3, h.base.length); g.needsUpdate = true; if (h.k === h.want && !h.want) spins.delete(h);
    }
    return [...spins].some((h) => h.k !== h.want);
  }
  // Ro'parada turgan kiyim: ekran o'rtasiga eng yaqin, 1,9 metrdan yaqin bo'lgani.
  function facing() { let best = null, near2 = 0.2; for (const p of places) { if (!p.hung) continue; const q = centre(p), dx = q[0] - me.x, dz = q[2] - me.z, d = Math.hypot(dx, dz); if (d > 1.9) continue; let a = Math.atan2(-dx, -dz) - me.yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) + Math.abs(Math.atan2(q[1] - 1.58, d) - me.pitch) * 0.35; if (a < near2) { near2 = a; best = p; } } return best; }
  function placeGoods() { // faqat yangi surat kelgan qismlar qayta teriladi
    atlases.forEach((a, n) => {
      if (!a.dirty) return; a.dirty = false; const b = new Batch(), owner = [];
      for (const p of places) {
        const { it, slot, M, few } = p, cell = cells.get(it.id); if (cell?.a !== n) continue; let h = slot.h * (it.size || 1), w = h * cell.ratio, before = b.i.length / 3;
        if (slot.hang) {
          if (w > 0.66) { w = 0.66; h = w / cell.ratio; } const turn = Math.acos(clamp(slot.w * 1.12 / w, 0.5, 1)), c = Math.cos(turn), s2 = Math.sin(turn), wide = turn < 0.05 ? clamp(Math.floor(slot.w / (w * 0.72)), 1, 4) : 1, deep2 = few <= 2 ? 3 : few <= 4 ? 2 : 1;
          for (let row = deep2 - 1; row >= 0; row--) for (let k = 0; k < wide; k++) { const cx = slot.x + (k - (wide - 1) / 2) * slot.w / wide + row * 0.03, cz = slot.z - row * 0.1 + (k % 2) * 0.03, R2 = (q) => M([cx + q[0] * c + q[2] * s2, q[1], cz - q[0] * s2 + q[2] * c]); if (!row && !k && turn > 0.05) p.hung = { a: n, from: b.p.length / 3, turn, c: M([cx, 0, cz]) }; b.bulge(R2, 0, slot.y + slot.h - h, 0, w, h, cell.uv, 0, 1 - row * 0.3); }
        } else {
          const maxW = slot.w * 0.97; if (w > maxW) { w = maxW; h = w / cell.ratio; } const n2 = clamp(Math.floor(slot.w / (w * 1.06)), 1, 7), pitch = n2 > 1 ? Math.min(slot.w / n2, w * 1.22) : 0, depth = cell.photo ? 0 : Math.min(0.11, w * 0.34), back = few >= 5 ? 1 : slot.rows;
          for (let row = back - 1; row >= 0; row--) for (let k = 0; k < n2; k++) { const x = slot.x + (k - (n2 - 1) / 2) * pitch, z = slot.z - row * (slot.gap || Math.min(0.14, depth * 1.5 + 0.05)); if (cell.photo) b.bulge(M, x, slot.y, z + 0.03, w * 0.94, h * 0.94, cell.uv, 0, 0.96 - row * 0.3); else b.bulge(M, x, slot.y, z, w, h, cell.uv, depth, (slot.light || 1) * (1 - row * 0.36), arc); }
        }
        for (let t = before; t < b.i.length / 3; t++) owner[t] = p; if (p.hung?.a === n) p.hung.to = b.p.length / 3;
      }
      if (spun?.a === n) spun = null; for (const h of [...spins]) if (h.a === n) spins.delete(h);
      for (const g of [a.mesh, a.mirror]) if (g) { g.parent.remove(g); g.geometry.dispose(); } if (!b.i.length) return;
      a.t.needsUpdate = true; a.mesh = b.mesh(a.m); a.mesh.userData = { owner, a }; world.add(a.mesh); a.mirror = new Mesh(a.mesh.geometry, a.m); a.mirror.matrixAutoUpdate = false; mirror.add(a.mirror);
    });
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
    if (cartGoods) { cart.remove(cartGoods); cartGoods.children.forEach((m) => m.geometry.dispose()); cartGoods = null; } const seen = list.filter((c) => cells.has(c.id)).slice(-8); if (seen.length) { cartGoods = new Group(); const pos = [[-0.13, -0.56], [0.12, -0.52], [0, -0.4], [-0.17, -0.34], [0.18, -0.3], [-0.05, -0.24], [0.1, -0.16], [-0.16, -0.14]]; atlases.forEach((a, n) => { const b = new Batch(); seen.forEach((c, i) => { const cell = cells.get(c.id); if (cell.a !== n) return; const h = Math.min(0.23, 0.2 / cell.ratio), w = h * cell.ratio; b.bulge(at(pos[i][0], pos[i][1], (i % 3 - 1) * 0.22), 0, 0.012, 0, w, h, cell.uv, cell.photo ? 0 : w * 0.32, 1); }); if (b.i.length) cartGoods.add(b.mesh(a.m)); }); cart.add(cartGoods); } bump = 1; wake(); }

  /* ---------- Yurish ---------- */
  const PMIN = -0.62, PMAX = 0.34, me = { x: island ? -W / 2 + 0.65 + AISLE / 2 : -0.55, z: 0.75, yaw: 0, pitch: -0.13, peek: 0, peekTo: 0, steer: 0, steerTo: 0, vx: 0, vz: 0 }, // qarash faqat polkalar balandligida: shift ham, pol ham emas
    input = { x: 0, y: 0, turn: 0 }; let goal = null, look2 = null, bump = 0, sway = 0, alive = true, raf = 0, idle = 0, last = 0, tier = quality, slow = 0, frames = 0, sum = 0;
  const R = 0.46, free = (x, z) => x > X0 + R && x < X1 - R && z < Z1 - 0.5 && z > -L + R && !solid.some((s) => x > s[0] - R && x < s[1] + R && z > s[2] - R && z < s[3] + R);
  if (!free(me.x, me.z)) me.x = 0;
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
    const st = goal || look2 ? 0 : me.steerTo; me.steer += (st - me.steer) * Math.min(1, dt * 6); if (Math.abs(me.steer) < 0.003 && !st) me.steer = 0; me.yaw -= me.steer * dt * 1.6;
    const pk = me.peekTo - me.peek; me.peek += pk * Math.min(1, dt * 7);
    const v = Math.hypot(me.vx, me.vz); sway += v * dt * 5; bump = Math.max(0, bump - dt * 2.6); return v > 0.012 || busy || goal || look2 || input.turn || me.steer || st || bump > 0 || cartLow !== was || Math.abs(pk) > 0.002;
  }
  function draw() {
    cam.position.set(me.x, 1.58, me.z); cam.rotation.set(clamp(me.pitch + me.peek, PMIN, PMAX), me.yaw, 0, 'YXZ'); renderer.clear(); renderer.render(scene, cam);
    cart.position.set(Math.sin(sway) * 0.004, cartY - cartLow * 0.3 + Math.abs(Math.cos(sway)) * 0.004 - Math.sin(bump * Math.PI) * 0.016, cartZ); renderer.clearDepth(); renderer.render(cartScene, cartCam);
  }
  function setTier(t) { tier = clamp(t, 0, 4); mirror.visible = tier < 2; Mt.floor.transparent = tier < 2; Mt.floor.opacity = tier < 2 ? (night ? 0.8 : 0.86) : 1; Mt.floor.needsUpdate = true; resize(); }
  function frame(now) {
    raf = 0; if (!alive) return; const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now; const walking = step(dt); spin(picked && Math.hypot(me.x - picked.q[0], me.z - picked.q[2]) < 3.2 ? (picked.p.hung ? picked.p : null) : facing()); const moving = spinStep(dt) || walking; draw();
    // Sekin qurilma: sifat bosqichma-bosqich tushadi, yurish silliq qoladi.
    if (moving && raw < 400) { sum += raw; if (++frames >= 24) { const avg = sum / frames; frames = sum = 0; slow = avg > 24 ? slow + 1 : 0; if (slow >= 2 && tier < 4) { slow = 0; setTier(tier + 1); } } }
    idle = moving ? 0 : idle + 1; onMove?.(near()); if (idle < 6) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!alive) return; idle = 0; if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame); } }
  const near = () => ({ cashier: Math.hypot(me.x - kx, me.z - kz) < 2.3, tier, gap: picked ? Math.hypot(me.x - picked.q[0], me.z - picked.q[2]) : 0, walking: !!goal }); let picked = null; const centre = (p) => p.M([p.slot.x, p.slot.y + p.slot.h / 2, p.slot.z]);
  let cartY = -0.6, cartZ = -0.95, cartLow = 0;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const dpr = Math.min(devicePixelRatio || 1, [2, 1.6, 1.3, 1, 0.8][tier]); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); const tall = h > w; cam.aspect = cartCam.aspect = w / h; cam.fov = tall ? 76 : 58; cartCam.fov = tall ? 58 : 46; cartY = tall ? -0.86 : -0.73; cartZ = tall ? -0.98 : -0.98; cam.updateProjectionMatrix(); cartCam.updateProjectionMatrix(); draw(); wake();
  }

  /* ---------- Bosish: tovar yoki pol ---------- */
  const ray = new Raycaster(), v2 = new Vector2();
  function tap(px, py) {
    v2.set(px / host.clientWidth * 2 - 1, -py / host.clientHeight * 2 + 1); cam.updateMatrixWorld(); ray.setFromCamera(v2, cam);
    const hit = ray.intersectObjects(atlases.map((a) => a.mesh).filter(Boolean), false).find((h) => solidAt(h)); const o3 = ray.ray, t = o3.direction.y < -0.02 ? -o3.origin.y / o3.direction.y : Infinity;
    if (hit && hit.distance < 9) { const p = hit.object.userData.owner[hit.faceIndex]; if (p) { const close = hit.distance < 4.6; picked = { p, q: centre(p) }; if (!close) walkTo(p); else wake(); onPick?.(p.it.id, close); return; } }
    if (t < 16) { goal = { x: clamp(o3.origin.x + o3.direction.x * t, X0 + R, X1 - R), z: clamp(o3.origin.z + o3.direction.z * t, -L + R, Z1 - 0.6) }; wake(); }
  }
  // Suratning shaffof joyi bosilsa, orqasidagi tovar olinadi.
  const pixel = canvas(1, 1).getContext('2d', { willReadFrequently: true });
  function solidAt(h) { if (!h.uv) return true; pixel.clearRect(0, 0, 1, 1); pixel.drawImage(h.object.userData.a.c, h.uv.x * 2048, (1 - h.uv.y) * 2048, 1, 1, 0, 0, 1, 1); return pixel.getImageData(0, 0, 1, 1).data[3] > 60; }
  function walkTo(p) { const f = [Math.sin(p.yaw), Math.cos(p.yaw)], q = centre(p), d = 1.35, gx2 = q[0] + f[0] * d, gz = q[2] + f[1] * d; if (free(gx2, gz)) goal = { x: gx2, z: gz }; look2 = { yaw: p.yaw, pitch: clamp(Math.atan2(q[1] - 1.58, d) + 0.02, -0.75, 0.3) - 0.16 }; wake(); }
  function goDesk() { let x = kx - 1.75; for (let k = 0; k < 8 && !free(x, kz); k++) x += 0.1; Object.assign(me, { x, z: kz, yaw: -Math.PI / 2, pitch: -0.13, vx: 0, vz: 0 }); goal = look2 = null; wake(); }
  function goBay(i) { const s = stops[i]; if (!s) return; const far = cam.aspect < 0.8 ? 0.75 : cam.aspect < 1.2 ? 0.35 : 0; let x = s.x + Math.sin(s.yaw) * far, z = s.z + Math.cos(s.yaw) * far; for (let k = 0; k < 12 && !free(x, z); k++) { x -= Math.sin(s.yaw) * 0.15; z -= Math.cos(s.yaw) * 0.15; } Object.assign(me, { x, z, yaw: s.yaw, pitch: -0.13, vx: 0, vz: 0 }); goal = look2 = null; wake(); }
    const v3 = new Vector3(); function screenOf(id) { const p = picked?.p.it.id === id ? picked.p : places.find((q) => q.it.id === id); if (!p) return null; v3.set(...centre(p)).project(cam); return v3.z < 1 ? { x: (v3.x + 1) / 2 * host.clientWidth, y: (1 - v3.y) / 2 * host.clientHeight } : null; }

  /* ---------- Rasmlar ---------- */
  (async () => {
    // Avval kiraverishga yaqin tovarlar yuklanadi va zal ochiladi, qolgani yurib ketayotganda ketma-ket to'ladi.
    setTier(tier); const dist = new Map(); for (const p of places) { const q = centre(p), d = Math.hypot(q[0] - me.x, q[2] - me.z); if (d < (dist.get(p.it.id) ?? 1e9)) dist.set(p.it.id, d); }
    const queue = items.filter((it) => dist.has(it.id)).sort((a, b) => dist.get(a.id) - dist.get(b.id)).slice(0, atlases.length * GRID * GRID), first = Math.min(48, queue.length), started = performance.now(); let done = 0, fresh = 0, shown = false, next = 0;
    const put = (it, i, img) => { const cut = img && cutPhoto(img, CELL); if (!cut) return; const n = (i / (GRID * GRID)) | 0, a = atlases[n], j = i % (GRID * GRID), X = (j % GRID) * CELL, Y = ((j / GRID) | 0) * CELL, k = Math.min((CELL - 6) / cut.w, (CELL - 6) / cut.h), w = cut.w * k, h = cut.h * k; a.x.drawImage(cut.c, cut.L, cut.T, cut.w, cut.h, X + 3, Y + 3, w, h); a.dirty = true; cells.set(it.id, { a: n, ratio: cut.ratio, photo: cut.photo, uv: [(X + 3) / 2048, 1 - (Y + 3 + h) / 2048, (X + 3 + w) / 2048, 1 - (Y + 3) / 2048] }); };
    const show = () => { fresh = 0; placeGoods(); if (!shown) { shown = true; draw(); onReady?.({ units: units.length }); } wake(); };
    const worker = async () => { while (alive && next < queue.length) { const i = next++, img = await loadImage(queue[i].img); if (!alive) return; try { put(queue[i], i, img); } catch (_) { /* begona rasm: joyi bo'sh qoladi */ } done++; fresh++; if (!shown) opt.onProgress?.(Math.min(1, done / (first || 1))); if (shown ? fresh >= 44 : done >= first || (performance.now() - started > 4500 && done > first * 0.6)) show(); } };
    await Promise.all(Array.from({ length: 10 }, worker)); if (alive) { show(); opt.onFull?.(); }
  })();

  el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (alive) onFail?.('lost'); }); const ro = new ResizeObserver(resize); ro.observe(host);
  return {
    input, wake, tap, unpick() { picked = null; wake(); }, spun: () => (spun ? { turn: spun.turn, k: spun.k } : null), goBay, goDesk, fillCart, screenOf, turn(dx, dy) { me.yaw += dx * 0.0042; me.pitch = clamp(me.pitch + dy * 0.0044, PMIN, PMAX); look2 = null; wake(); }, peek(v) { me.peekTo = v; wake(); }, steer(v) { if (v === me.steerTo) return; me.steerTo = v; wake(); }, near, setTier, state: () => ({ ...me, tier, units: units.length, W, isles, atlases: atlases.length, cell: CELL, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, L }), place: (x, z, yaw, pitch = -0.05) => { Object.assign(me, { x, z, yaw, pitch }); wake(); },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); for (const s of [scene, cartScene]) s.traverse((m) => m.geometry?.dispose()); Object.values(Mt).forEach((m) => m.dispose()); for (const a of atlases) { a.m.dispose(); a.t.dispose(); } Object.values(T).forEach((t) => t.dispose()); renderer.dispose(); renderer.forceContextLoss(); el.remove(); },
  };
}
