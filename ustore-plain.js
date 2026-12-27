/* Bir tekis (oq yoki och) fonli tovar rasmidan fonni qurilmaning o'zida kesadi: tez, bepul, internetsiz.
   Fon bir tekis bo'lmasa yoki tovar fon bilan qo'shilib ketsa null qaytadi, hech narsa buzilmaydi. */
window.UPlain = (() => {
  'use strict';
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  // Chetdan boshlab fon rangiga o'xshash joylar to'ladi. Tovar ichidagi oq joylarga tegmaydi.
  function flood(d, w, h, bg, tol) {
    const out = new Uint8Array(w * h), stack = [], t2 = tol * tol * 3, ok = (p) => { const i = p * 4, r = d[i] - bg[0], g = d[i + 1] - bg[1], b = d[i + 2] - bg[2]; return r * r + g * g + b * b <= t2; }, put = (p) => { if (!out[p] && ok(p)) { out[p] = 1; stack.push(p); } };
    for (let x = 0; x < w; x++) { put(x); put((h - 1) * w + x); } for (let y = 0; y < h; y++) { put(y * w); put(y * w + w - 1); }
    while (stack.length) { const p = stack.pop(), x = p % w; if (x) put(p - 1); if (x < w - 1) put(p + 1); if (p >= w) put(p - w); if (p < w * (h - 1)) put(p + w); }
    return out;
  }
  function cut(image, max = 900) {
    const k = Math.min(1, max / Math.max(image.width, image.height)), w = Math.max(8, Math.round(image.width * k)), h = Math.max(8, Math.round(image.height * k)), c = canvasOf(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, w, h); const img = x.getImageData(0, 0, w, h), d = img.data, edge = [];
    for (let i = 0; i < w; i += 2) edge.push(i, (h - 1) * w + i); for (let i = 0; i < h; i += 2) edge.push(i * w, i * w + w - 1);
    if (edge.filter((p) => d[p * 4 + 3] < 200).length > edge.length * 0.3) return null;
    const mid = [0, 1, 2].map((n) => edge.map((p) => d[p * 4 + n]).sort((a, b) => a - b)[edge.length >> 1]); if (Math.min(...mid) < 205) return null;
    const same = edge.filter((p) => Math.abs(d[p * 4] - mid[0]) + Math.abs(d[p * 4 + 1] - mid[1]) + Math.abs(d[p * 4 + 2] - mid[2]) < 26).length / edge.length; if (same < 0.72) return null;
    const a = flood(d, w, h, mid, 5), b = flood(d, w, h, mid, 15); let na = 0, nb = 0; for (let p = 0; p < a.length; p++) { na += 1 - a[p]; nb += 1 - b[p]; }
    // Ozgina farq bilan tovarning katta qismi yo'qolsa, demak tovar ham oq: xavf qilmaymiz.
    if (nb < w * h * 0.03 || nb > w * h * 0.93 || (na - nb) / na > 0.12) return null;
    const near = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const p = y * w + X; if (b[p]) continue; for (let dy = -2; dy <= 2 && !near[p]; dy++) for (let dx = -2; dx <= 2; dx++) { const Y = y + dy, Z = X + dx; if (Y >= 0 && Z >= 0 && Y < h && Z < w && b[Y * w + Z]) { near[p] = 1; break; } } }
    for (let p = 0; p < b.length; p++) { const i = p * 4; if (b[p]) { d[i + 3] = 0; continue; } if (!near[p]) continue; const far = Math.max(mid[0] - d[i], mid[1] - d[i + 1], mid[2] - d[i + 2], 0), al = Math.min(1, Math.max(0.12, far / 95)); for (let n = 0; n < 3; n++) d[i + n] = Math.max(0, Math.min(255, (d[i + n] - (1 - al) * mid[n]) / al)); d[i + 3] = Math.round(al * 255); }
    x.putImageData(img, 0, 0); return c;
  }
  const load = async (src) => { const blob = typeof src === 'string' ? await fetch(src).then((r) => { if (!r.ok) throw new Error('photo_unavailable'); return r.blob(); }) : src; return createImageBitmap(blob); };
  async function file(src, max = 1400) { const c = cut(await load(src), max); if (!c) return null; const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.9)); return new File([b], b.type === 'image/webp' ? 'cutout.webp' : 'cutout.png', { type: b.type }); }
  /* Vitrina: ko'ringan rasm fonsiz nusxasiga almashadi. Ish bo'sh paytda bittadan bajariladi, natija shu ochilishda qayta ishlatiladi. */
  const done = new Map(), queue = []; let busy = false, eye = null;
  const rest = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 700 }) : setTimeout(fn, 60));
  function put(img, url) { if (img.isConnected && img.dataset.cutFrom && url) { img.src = url; img.classList.add('is-cut'); } delete img.dataset.cutFrom; }
  async function work() {
    if (busy) return; busy = true;
    while (queue.length) { const img = queue.shift(), src = img.dataset.cutFrom; if (!src || !img.isConnected) continue;
      if (!done.has(src)) { let url = ''; try { const bmp = await load(src); await new Promise(rest); const c = cut(bmp, Math.min(620, Math.round((img.clientWidth || 260) * Math.min(2, devicePixelRatio || 1)))), b = c && await new Promise((r) => c.toBlob(r, 'image/webp', 0.9)); bmp.close?.(); if (b) url = URL.createObjectURL(b); } catch (_) { /* rasm o'z holida qoladi */ } done.set(src, url); }
      put(img, done.get(src)); }
    busy = false;
  }
  const got = (src) => done.get(src);
  function dress(root) {
    if (!('IntersectionObserver' in window)) return; eye ||= new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { eye.unobserve(e.target); queue.push(e.target); } if (queue.length) void work(); }, { rootMargin: '160px' });
    root.querySelectorAll('img[data-cut-from]').forEach((i) => eye.observe(i));
  }
  return { cut, file, load, got, dress };
})();
