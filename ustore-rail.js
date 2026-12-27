/* UStorE: kiyim ilgichi. Kiyimlar ilgichda yonlamasiga osilib turadi, yaqin kelingani oldi bilan buriladi.
   Yon ko'rinish uchun alohida rasm kerak emas: old rasmning o'zi qiya buriladi, orqasiga qalinlik qo'shiladi.
   Harakatda faqat transform o'zgaradi va hamma narsa to'xtaganda hech qanday hisob ishlamaydi. */
window.URail = (() => {
  'use strict';
  const doc = document, B = () => window.UBuyer, say = (uz, ru) => tr(uz, ru), esc = (v) => escapeHtml(v ?? '');
  const TURN = 72, MAX = 14, LEAST = 4;
  // Ilgichga osiladigan kiyimlar. Bosh kiyim, paypoq va poyabzal bu yerga kirmaydi.
  const TOPS = /futbolk|футболк|t-?shirt|mayka|майк(?!л)|\bpolo\b|(^|[^а-яё])поло([^а-яё]|$)|longsliv|лонгслив|ko'?yla[kg]|рубашк|bluzka|блузк|\bdress\b|плать|libos|xudi|\bhudi|hoodie|худи|svitsh?ot|свитшот|sviter|свитер|kofta|кофт|олимпийк|jemper|джемпер|pulover|пуловер|kurtka|куртк|дождевик|palto|пальто|plash|плащ|puxovik|пуховик|jilet|жилет|pidjak|пиджак|kostyum|костюм|bomber|бомбер|vetrovka|ветровк/i;
  const LEGS = /\bshim|брюк|jinsi|джинс|jeans|\bshort(i|ik|y|s)?\b|шорт|losina|лосин|leg+ins|леггинс|yubka|юбк/i;
  const NOT = /kir yuv|для стирки|порош|чехол|g'ilof|ilgich|вешал|pugovitsa|пуговиц|og'irlik|утяжел|qo'g'irchoq|кукл|o'yinchoq|игруш/i;
  const plain = (v) => String(v || '').toLowerCase().replace(/[‘’ʻʼ`]/g, "'");
  const kind = (p) => { const t = plain(`${p?.name || ''} ${p?.nameRu || ''}`); return NOT.test(t) ? '' : LEGS.test(t) ? 'legs' : TOPS.test(t) ? 'top' : ''; };
  const clothes = (list) => list.filter((p) => kind(p) && p.stock > 0 && B().info(p).img);
  // Kamida to'rtta kiyimi bor va tovarlarining sezilarli qismi kiyim bo'lgan do'kon.
  const fits = (list) => { let n = 0, all = 0; for (const p of list || []) { if (p.status === 'DELETED' || p.isVisible === false) continue; all++; if (kind(p) && (p.img || p.thumbImg || p.variants?.some?.((v) => v.colorImg))) n++; } return n >= LEAST && n >= all * 0.05; };

  /* ---------------- Rasm ---------------- */

  const shots = new Map();
  // Kiyim odamda bo'lsa bo'yin va qo'l terisi ko'rinadi. Bej kiyim esa butunlay teri rangida bo'ladi, uni chalkashtirmaymiz.
  function person(d, box, w) {
    let skin = 0, all = 0;
    for (let y = box.y; y < box.y + box.h; y += 3) for (let x = box.x; x < box.x + box.w; x += 3) { const i = (y * w + x) * 4; if (d[i + 3] < 200) continue; all++; const r = d[i], g = d[i + 1], b = d[i + 2]; if (r > 95 && r - b > 22 && r - b < 110 && r > g && g > b - 4 && r - g > 8 && r - g < 62) skin++; }
    return all && skin / all > 0.03 && skin / all < 0.42;
  }
  function trim(c) {
    const w = c.width, h = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data; let a = w, b = h, e = -1, f = -1, solid = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { solid++; if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; }
    if (e < 0) return null; const box = { x: a, y: b, w: e - a + 1, h: f - b + 1 };
    if (solid > w * h * 0.985 || box.h < box.w * 0.5 || person(d, box, w)) return null; return box;
  }
  const url = (c) => new Promise((ok) => c.toBlob((b) => ok(b ? URL.createObjectURL(b) : ''), 'image/webp', 0.9));
  async function make(src, H) {
    const bmp = await window.UPlain.load(src); let c = null;
    try {
      const k = Math.min(1, (H * 1.25) / Math.max(bmp.width, bmp.height)), t = Object.assign(doc.createElement('canvas'), { width: Math.max(8, Math.round(bmp.width * k)), height: Math.max(8, Math.round(bmp.height * k)) }), x = t.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, t.width, t.height); const p = [[0, 0], [t.width - 1, 0], [0, t.height - 1], [t.width - 1, t.height - 1]].map(([a, b]) => x.getImageData(a, b, 1, 1).data[3]);
      c = p.filter((a) => a < 40).length > 2 ? t : window.UPlain.cut(bmp, Math.max(t.width, t.height));
    } finally { bmp.close?.(); }
    const box = c && trim(c); if (!box) return null;
    const face = Object.assign(doc.createElement('canvas'), { width: box.w, height: box.h }), fx = face.getContext('2d'); fx.drawImage(c, -box.x, -box.y);
    // Orqa tomoni: shu kiyimning o'zi, to'qroq. Burilganda qalinlik bo'lib ko'rinadi.
    const back = Object.assign(doc.createElement('canvas'), { width: Math.max(8, box.w >> 1), height: Math.max(8, box.h >> 1) }), bx = back.getContext('2d'); bx.drawImage(face, 0, 0, back.width, back.height); bx.globalCompositeOperation = 'source-atop'; bx.fillStyle = 'rgba(12,14,22,.36)'; bx.fillRect(0, 0, back.width, back.height);
    const [a, b] = await Promise.all([url(face), url(back)]); return a && b ? { a, b, w: box.w, h: box.h } : null;
  }
  const shot = (src, H) => { const key = `${H > 640 ? 'L' : 'S'}${src}`; if (!shots.has(key)) shots.set(key, make(src, H).catch(() => null)); return shots.get(key); };

  /* ---------------- Joylashuv ---------------- */

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Bitta o'lchov hamma holatga yetadi: at = oldi bilan turgan kiyimning tartibi (kasr ham bo'ladi).
  function place(i, at, m) { const d = i - at, k = clamp(d, -1, 1); return { x: (i - (m.slide ? at : (m.n - 1) / 2)) * m.gap + k * m.open, turn: Math.abs(k) * TURN * (k < 0 ? 1 : -1), z: 200 - Math.round(Math.abs(d) * 4) }; }
  const css = (q, swing = 0, grow = 1) => `translate3d(${q.x.toFixed(1)}px,0,0) perspective(1200px) rotateZ(${swing.toFixed(2)}deg) rotateY(${q.turn.toFixed(2)}deg)${grow === 1 ? '' : ` scale(${grow.toFixed(3)})`}`;
  const hanger = (legs, w) => { const r = clamp(w * 0.33, 32, 72); return `<svg class="r-hook${legs ? ' is-legs' : ''}" viewBox="-90 -30 180 90" aria-hidden="true"><path d="M-7-13a8 8 0 1 1 11 8q-4 2-4 8v6"/>${legs ? `<path class="is-wood" d="M${-r} 0H${r}"/><path class="is-clip" d="M${-r + 9}-3v14M${r - 9}-3v14"/>` : `<path class="is-wood" d="M0 5Q${-r * 0.5} 11 ${-r} 32M0 5Q${r * 0.5} 11 ${r} 32"/>`}</svg>`; };
  const size = (m, w, h, legs) => { const k = Math.min(m.H * (legs ? 0.86 : 1) / h, m.W / w); return [Math.round(w * k), Math.round(h * k)]; };
  function pieceHtml(p, s, m, i, at) { const legs = kind(p) === 'legs', [w, h] = size(m, s.w, s.h, legs), box = `style="width:${w}px;height:${h}px;margin-left:${-w / 2}px"`; return `<div class="r-i" data-i="${i}" style="z-index:${place(i, at, m).z};transform:${css(place(i, at, m))}"><img class="r-b is-2" src="${esc(s.b)}" alt="" ${box}><img class="r-b" src="${esc(s.b)}" alt="" ${box}>${hanger(legs, w)}<img class="r-f" src="${esc(s.a)}" alt="" draggable="false" ${box}></div>`; }

  /* ---------------- Sahifa bo'lagi ---------------- */

  const measure = (W, n) => { const small = W < 700, H = small ? 262 : 350, open = small ? 88 : 128, gap = small ? 40 : clamp((W - 2 * open - 170) / Math.max(1, n - 1), 0, 92), slide = small || gap < 48; return { n, H, W: small ? 236 : 330, open, gap: slide ? Math.max(gap, 40) : gap, slide, small }; };
  const groups = (d) => { const all = clothes(d.pickList(1e4, d.featured, d.top, d.ready)), by = new Map(); for (const p of all) { const c = categories.find((x) => String(x.id) === String(p.categoryId)); if (c) by.set(c, (by.get(c) || 0) + 1); } return { all, cats: [...by].filter((x) => x[1] >= LEAST).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]) }; };
  const infoHtml = (p, n, i) => { const d = B().info(p); return `<div class="r-say"><h2 data-u="open" data-id="${esc(p.id)}">${esc(productName(p))}</h2>${B().priceHtml(d)}</div><button type="button" class="u-btn is-main" data-u="home" data-h="rail-pick">${d.kinds ? say('Tanlash', 'Выбрать') : say('Savatga', 'В корзину')}</button><small>${i + 1} / ${n}</small>`; };
  function html(d) {
    const g = groups(d); if (g.all.length < LEAST) return '';
    const list = g.all.slice(0, 9), m = measure(390, list.length), at = Math.min(3, list.length - 1), ico = B().ico;
    // Harakatsiz nusxa: admin namunasida ko'rinadi, sahifada esa rasmlar tayyor bo'lguncha turadi.
    return `<section class="r-rail" data-rail><div class="r-stage"><div class="r-bar"></div><div class="r-line">${list.map((p, i) => { const s = B().info(p).img; return pieceHtml(p, { a: s, b: s, w: 100, h: 100 }, m, i, at).replace(/<img class="r-b[^>]*>/g, ''); }).join('')}</div><button type="button" class="r-go is-l" data-u="home" data-h="rail-go" data-i="-1" aria-label="${say('Oldingi', 'Предыдущий')}">${ico('back')}</button><button type="button" class="r-go is-r" data-u="home" data-h="rail-go" data-i="1" aria-label="${say('Keyingi', 'Следующий')}">${ico('next')}</button></div><div class="r-info" aria-live="polite">${infoHtml(list[at], g.all.length, at)}</div></section>
      ${g.cats.length > 1 ? `<div class="u-chips r-cats"><button type="button" class="is-on" data-u="home" data-h="rail-cat" data-v="">${say('Hammasi', 'Все')}</button>${g.cats.map((c) => `<button type="button" data-u="home" data-h="rail-cat" data-v="${esc(c.id)}">${esc(categoryName(c))}</button>`).join('')}</div>` : ''}`;
  }

  /* ---------------- Jonli ilgich ---------------- */

  let live = null;
  const lite = () => window.UUI?.lite || matchMedia('(prefers-reduced-motion:reduce)').matches;
  function mount(root) {
    stop(); const box = root.querySelector('[data-rail]'); if (!box) return;
    const s = live = { box, stage: box.querySelector('.r-stage'), line: box.querySelector('.r-line'), info: box.querySelector('.r-info'), list: [], at: 0, to: 0, v: 0, raf: 0, last: 0, cat: '', lock: false, shown: -1, off: [], run: 0, grow: 1 };
    const on = (el, n, fn, o) => { el.addEventListener(n, fn, o); s.off.push(() => el.removeEventListener(n, fn, o)); };
    s.width = s.stage.clientWidth; const eye = new ResizeObserver(() => { const w = s.stage.clientWidth; if (!w || Math.abs(w - s.width) < 2) return; s.width = w; relay(); }); eye.observe(s.stage); s.off.push(() => eye.disconnect());
    let drag = null;
    const under = (e) => { const r = s.stage.getBoundingClientRect(), m = s.m, x = e.clientX - r.left - r.width / 2; if (m.slide) { let best = 0, dist = 1e9; s.list.forEach((_, i) => { const d = Math.abs(place(i, s.at, m).x - x); if (d < dist) { dist = d; best = i; } }); return best; } const T = (m.n - 1) * m.gap + 2 * m.open; return clamp(Math.round((x + T / 2) / T * (m.n - 1)), 0, m.n - 1); };
    on(s.stage, 'pointermove', (e) => { if (!s.list.length || e.target.closest('.r-go')) return; if (drag) { const d = e.clientX - drag.x; if (Math.abs(d) > 6) { if (!drag.on) { drag.on = true; s.stage.setPointerCapture?.(e.pointerId); if (s.lock) unlock(); } } if (drag.on) { drag.v = e.clientX - drag.px; drag.px = e.clientX; s.to = clamp(drag.at - d / (s.m.gap + 26), -0.35, s.list.length - 0.65); wake(); } return; } if (e.pointerType === 'mouse' && !s.lock && !s.m.slide) go(under(e)); });
    on(s.stage, 'pointerdown', (e) => { if (e.button || e.target.closest('.r-go')) return; drag = { x: e.clientX, px: e.clientX, at: s.to, v: 0, on: false }; });
    const up = (e) => { if (!drag) return; const g = drag; drag = null; if (g.on) return go(Math.round(s.to - clamp(g.v / 14, -2, 2))); if (e.type === 'pointercancel' || !s.list.length) return; const i = under(e); if (s.lock && i !== s.to) return unlock(); if (i === Math.round(s.to)) lock(); else go(i); };
    on(s.stage, 'pointerup', up); on(s.stage, 'pointercancel', up); on(s.stage, 'dragstart', (e) => e.preventDefault());
    on(doc, 'keydown', (e) => { if (!inView() || doc.querySelector('#u-product,#u-find,#u-sheet') || /INPUT|TEXTAREA|SELECT/.test(doc.activeElement?.tagName || '')) return; if (e.key === 'ArrowLeft') go(Math.round(s.to) - 1); else if (e.key === 'ArrowRight') go(Math.round(s.to) + 1); else if (e.key === 'Escape' && s.lock) unlock(); });
    void hang();
  }
  const inView = () => { const r = live?.box.getBoundingClientRect(); return !!r && r.bottom > 120 && r.top < innerHeight - 160; };
  // Rasmlar bittadan tayyorlanadi va har biri tayyor bo'lishi bilan ilgichga tushadi.
  async function hang() {
    const s = live, run = ++s.run, d = B().data(), pool = groups(d).all.filter((p) => !s.cat || String(p.categoryId) === s.cat), H = Math.round(measure(s.width, 9).H * Math.min(2, devicePixelRatio || 1)); s.pool = pool;
    s.box.classList.add('is-wait'); const list = []; let first = true;
    // Keyingi beshtasi oldindan yo'lga chiqadi: internetda navbat kutilmaydi, tartib esa buzilmaydi.
    const line = pool.slice(0, 40), src = (p) => { const i = B().info(p); return i.full || i.img; };
    for (const [k, p] of line.entries()) {
      for (const q of line.slice(k + 1, k + 6)) void shot(src(q), H);
      const q = await shot(src(p), H); if (s !== live || run !== s.run) return; if (!q) continue;
      if (first) { first = false; s.line.innerHTML = ''; s.list = []; s.at = s.to = 0; s.lock = false; s.box.classList.remove('is-wait', 'is-lock'); }
      list.push({ p, s: q }); s.list = list; s.m = measure(s.width, list.length); const n = list.length - 1, el = doc.createElement('div'); el.innerHTML = pieceHtml(p, q, s.m, n, s.at); list[n].el = el.firstChild; list[n].el.classList.add('is-new'); s.line.append(list[n].el);
      if (!s.touched) s.to = Math.min(3, Math.floor(n / 2)); s.shown = -1; paint(); wake(); if (list.length >= MAX) break;
      await new Promise((r) => setTimeout(r, 30));
    }
    // Yaroqli rasm kam: ilgich o'rniga oddiy tovarlar qoladi.
    if (list.length < Math.min(LEAST, s.cat ? 1 : LEAST)) { const b = s.box; b.nextElementSibling?.classList.contains('r-cats') && b.nextElementSibling.remove(); b.remove(); stop(); return; }
    s.done = true;
  }
  function relay() { const s = live; if (!s?.list.length) return; s.m = measure(s.width, s.list.length); s.list.forEach((x) => fit(x)); draw(); }
  function fit(x) { const [w, h] = size(live.m, x.s.w, x.s.h, kind(x.p) === 'legs'); x.el.querySelectorAll('img').forEach((i) => Object.assign(i.style, { width: `${w}px`, height: `${h}px`, marginLeft: `${-w / 2}px` })); }
  function draw() { const s = live, swing = clamp(-s.v * 1.1, -7, 7); s.list.forEach((x, i) => { const q = place(i, s.at, s.m), hide = Math.abs(q.x) > s.width / 2 + 150; if (x.hide !== hide) { x.hide = hide; x.el.style.visibility = hide ? 'hidden' : ''; } if (hide) return; const near = Math.max(0, 1 - Math.abs(i - s.at)); x.el.style.transform = css(q, swing, 1 + (s.grow - 1) * near); if (x.z !== q.z) x.el.style.zIndex = x.z = q.z; }); }
  function tick(t) {
    const s = live; if (!s) return; const dt = Math.min(0.034, (t - (s.last || t - 16)) / 1000); s.last = t; const grow = s.lock ? 1.1 : 1;
    // Prujina: kiyim yengil tebranib to'xtaydi.
    s.v += ((s.to - s.at) * 130 - s.v * 19) * dt; s.at += s.v * dt; s.grow += (grow - s.grow) * Math.min(1, dt * 12);
    const still = Math.abs(s.to - s.at) < 0.002 && Math.abs(s.v) < 0.02 && Math.abs(grow - s.grow) < 0.002; if (still) { s.at = s.to; s.v = 0; s.grow = grow; }
    draw(); s.raf = still ? 0 : requestAnimationFrame(tick); if (still) s.last = 0;
  }
  function wake() { const s = live; if (!s) return; if (lite()) { s.at = Math.round(s.to); s.v = 0; s.grow = s.lock ? 1.1 : 1; return draw(); } if (!s.raf) s.raf = requestAnimationFrame(tick); }
  function go(i) { const s = live; if (!s?.list.length) return; s.touched = true; i = clamp(i, 0, s.list.length - 1); if (s.to === i && s.shown === i) return; s.to = i; paint(); wake(); if (s.lock) void sharp(); }
  function paint() { const s = live, i = clamp(Math.round(s.to), 0, s.list.length - 1); if (s.shown === i) return; s.shown = i; const p = s.list[i].p; s.box.classList.toggle('is-first', i === 0); s.box.classList.toggle('is-last', i === s.list.length - 1); s.info.innerHTML = s.lock ? pickHtml(p) : infoHtml(p, s.list.length, i); }
  const pickHtml = (p) => { B().choose(p); return `<div class="r-pick" data-for="${esc(p.id)}"><header><h2 data-u="open" data-id="${esc(p.id)}">${esc(productName(p))}</h2><button type="button" class="u-round" data-u="home" data-h="rail-x" aria-label="${say('Yopish', 'Закрыть')}">${B().ico('x')}</button></header><div class="u-kinds">${B().kindsHtml(p)}</div><div class="u-bar">${B().buyBar(p)}</div></div>`; };
  const now = () => live?.list[clamp(Math.round(live.to), 0, live.list.length - 1)];
  function lock() { const s = live, x = now(); if (!x) return; s.touched = true; s.lock = true; s.shown = -1; s.box.classList.add('is-lock'); paint(); wake(); void sharp(); reveal(); }
  // Telefonda razmer va "Savatga" tugmasi pastki menyu ostida qolib ketmasin.
  function reveal() { const over = live.info.getBoundingClientRect().bottom + 12 - (innerHeight - (doc.getElementById('u-nav')?.offsetHeight || 0)); if (over > 0) scrollBy({ top: over, behavior: lite() ? 'auto' : 'smooth' }); }
  function unlock() { const s = live; if (!s?.lock) return; s.lock = false; s.shown = -1; s.box.classList.remove('is-lock'); paint(); wake(); }
  // Tanlangan rangning rasmi shu kiyimning o'zida almashadi.
  async function sync(p, src) { const s = live, x = s?.lock && now(); if (!x || String(x.p.id) !== String(p.id) || !src) return; await swap(x, src); }
  async function sharp() { const x = now(); if (x) await swap(x, B().shotOf(x.p)); }
  async function swap(x, src) { const s = live, run = s.run; x.want = src; const q = await shot(src, Math.round(s.m.H * Math.min(2, devicePixelRatio || 1))); if (!q || s !== live || run !== s.run || x.want !== src || x.s === q) return; x.s = q; fit(x); const [b2, b1, f] = x.el.querySelectorAll('img'); b2.src = b1.src = q.b; f.src = q.a; }
  function act(h, b) {
    const s = live; if (!s) return;
    if (h === 'rail-go') go(Math.round(s.to) + Number(b.dataset.i)); else if (h === 'rail-x') unlock();
    else if (h === 'rail-pick') { const x = now(); if (!x) return; lock(); if (!B().info(x.p).kinds) s.info.querySelector('.u-bar .is-main')?.click(); }
    else if (h === 'rail-cat') { b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b)); s.cat = b.dataset.v; s.touched = false; void hang(); }
  }
  function stop() { const s = live; if (!s) return; live = null; cancelAnimationFrame(s.raf); s.off.forEach((f) => f()); }
  return { kind, fits, clothes, person, place, measure, html, mount, stop, act, sync, get state() { return live && { n: live.list.length, at: live.at, to: live.to, lock: live.lock, moving: !!live.raf, done: !!live.done }; } };
})();
