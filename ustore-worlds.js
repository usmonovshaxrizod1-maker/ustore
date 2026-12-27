/* UStorE: noodatiy bosh sahifalar. Suring (bitta ekran, bitta tovar), Davomi (ko'rganlaringiz va to'rttalik bloklar),
   Devor (har tomonga suriladigan tovarlar), Avtomat (savdo avtomati), Shaharcha (har katalog alohida uycha).
   Umumiy bo'laklar ustore-homes.js'dan olinadi; to'xtab turganda hech biri hisob qilmaydi. */
window.UWorlds = (() => {
  'use strict';
  const doc = document, B = () => window.UBuyer, H = () => window.UHomes.kit, say = (uz, ru) => tr(uz, ru), esc = (v) => escapeHtml(v ?? '');
  const $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lite = () => UUI.lite;
  const ico = (n) => B().ico(n), act = (h, more = '') => `data-u="home" data-h="w-${h}" ${more}`, open = (p) => `data-u="open" data-id="${esc(p.id)}"`, info = (p) => B().info(p);
  const buy = (p, wide = true) => `<div class="u-buy${wide ? ' is-wide' : ''}" data-buy="${esc(p.id)}">${B().buyHtml(p, wide)}</div>`;
  const chips = (d, h, at, all = say('Hammasi', 'Все')) => (d.cats.length > 1 ? `<div class="u-chips w-chips"><button type="button" class="${at ? '' : 'is-on'}" ${act(h, 'data-v=""')}>${all}</button>${d.cats.filter((c) => c.items.some((p) => p.stock > 0 && info(p).img)).slice(0, 12).map((c) => `<button type="button" class="${at === String(c.id) ? 'is-on' : ''}" ${act(h, `data-v="${esc(c.id)}"`)}>${esc(c.name)}</button>`).join('')}</div>` : '');
  const pool = (d, cat) => { const all = d.pickList(1e4, d.featured, d.top, d.fresh, d.ready).filter((p) => info(p).img), c = cat && d.cats.find((x) => String(x.id) === cat); if (!c) return all; const ids = new Set(c.items.map((p) => p.id)); return all.filter((p) => ids.has(p.id)); };
  // Aralash tartib: bir xil katalog tovarlari yonma-yon turib qolmaydi.
  const mixed = (d, cat) => { const l = pool(d, cat); if (cat) return l; const by = new Map(); for (const p of l) { const k = p.categoryId || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(p); } const rows = [...by.values()], out = []; for (let i = 0; out.length < l.length; i++) for (const r of rows) if (r[i]) out.push(r[i]); return out; };
  let off = [], state = {};
  const on = (el, n, fn, o) => { el.addEventListener(n, fn, o); off.push(() => el.removeEventListener(n, fn, o)); };
  const spin = (raf) => off.push(() => cancelAnimationFrame(raf.id));

  /* ---------------- Suring ---------------- */

  const swipe = { cat: '', list: [], shown: 0 }, PART = 8;
  const swipeCard = (p, i, n) => { const x = info(p); return `<article class="w-sw tn${i % 4 + 1}" data-id="${esc(p.id)}"><button type="button" class="u-shot" ${open(p)} aria-label="${esc(productName(p))}">${H().pic(x.full, 640, i < 2)}</button>${x.off ? `<em class="u-burst">−${x.off}%</em>` : ''}<div class="w-sw-side">${B().likeHtml(p)}<button type="button" class="u-like" data-u="share" data-id="${esc(p.id)}" aria-label="${say('Ulashish', 'Поделиться')}">${ico('share')}</button></div><div class="w-sw-t"><small>${i + 1} / ${n}</small><h2 ${open(p)}>${esc(productName(p))}</h2><div>${B().priceHtml(x)}${buy(p)}</div></div></article>`; };
  const swipePart = () => { const l = swipe.list, from = swipe.shown; swipe.shown = Math.min(l.length, from + PART); return l.slice(from, swipe.shown).map((p, i) => swipeCard(p, from + i, l.length)).join(''); };
  function suring(d) { swipe.list = mixed(d, swipe.cat); swipe.shown = 0; return `<section class="w-swipe">${chips(d, 'swipe', swipe.cat)}<div class="w-sw-box" tabindex="0" aria-label="${say('Tovarlar', 'Товары')}">${swipePart()}</div></section>${H().cats(d, 'ring')}${H().feed('suring', d)}`; }
  function runSwipe(root) {
    const box = $('.w-sw-box', root); if (!box) return; let last = 0;
    const grow = () => { if (swipe.shown < swipe.list.length && box.scrollTop + box.clientHeight * 2.5 > box.scrollHeight) { box.insertAdjacentHTML('beforeend', swipePart()); window.UPlain?.dress(box); B().syncBuys(box); } };
    on(box, 'scroll', grow, { passive: true });
    // Ikki marta bosilsa yoqqanlarga tushadi (oddiy bosish tovarni ochadi).
    on(box, 'keydown', (e) => { const s = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (s) { e.preventDefault(); box.scrollBy({ top: s * box.clientHeight, behavior: lite() ? 'auto' : 'smooth' }); } });
    // Kompyuterda g'ildirak bittadan suradi: oxirida sahifaning o'zi davom etadi.
    on(box, 'wheel', (e) => { if (matchMedia('(pointer:coarse)').matches || Math.abs(e.deltaY) < 8) return; const down = e.deltaY > 0, end = down ? box.scrollTop + box.clientHeight >= box.scrollHeight - 4 : box.scrollTop < 4; if (end) return; e.preventDefault(); if (e.timeStamp - last < 420) return; last = e.timeStamp; box.scrollBy({ top: (down ? 1 : -1) * box.clientHeight, behavior: lite() ? 'auto' : 'smooth' }); }, { passive: false });
  }

  /* ---------------- Davomi ---------------- */

  const seenKey = () => scopedKey('seen');
  const seen = () => { try { return JSON.parse(localStorage.getItem(seenKey()) || '[]'); } catch (_) { return []; } };
  function saw(id) { try { localStorage.setItem(seenKey(), JSON.stringify([String(id), ...seen().filter((x) => x !== String(id))].slice(0, 20))); } catch (_) { /* yopiq rejim */ } }
  function davomi(d) {
    const by = new Map(d.all.map((p) => [String(p.id), p])), take = (ids) => [...new Set(ids.map(String))].map((id) => by.get(id)).filter(Boolean);
    const looked = take([...(typeof recentViewProductIds === 'undefined' ? [] : recentViewProductIds), ...seen()]).slice(0, 12), again = take((typeof orders === 'undefined' ? [] : orders || []).flatMap((o) => (o.items || []).map((x) => x.productId)).filter(Boolean)).filter((p) => p.stock > 0).slice(0, 12), basket = take(Object.entries(cart).map(([k, x]) => cartEntryProductId(k, x)));
    const quad = (title, list, link, note = '') => `<section class="w-quad h-box"><h2>${esc(title)}</h2><div>${list.slice(0, 4).map((p) => { const x = info(p); return `<button type="button" ${open(p)}>${H().shot(x.img, 170)}<small>${esc(productName(p))}</small></button>`; }).join('')}</div><button type="button" class="w-quad-go" ${link}>${note || say('Hammasi', 'Все')}${ico('next')}</button></section>`;
    const quads = []; if (basket.length) quads.push(quad(say('Savatda kutyapti', 'Ждёт в корзине'), basket, 'data-u="tab" data-tab="cart"', say('Savatga o‘tish', 'В корзину')));
    if (d.sale.length > 3) quads.push(quad(say(`−${info(d.sale[0]).off}% gacha`, `До −${info(d.sale[0]).off}%`), d.sale, 'data-u="sale"'));
    if (d.fresh.length > 3) quads.push(quad(say('Yangi kelgan', 'Новинки'), d.fresh, 'data-u="new"'));
    const used = new Set(); for (const c of d.cats.flatMap((x) => { const k = B().cats(x.id); return k.length > 1 ? k : [x]; })) { const l = c.items.filter((p) => p.stock > 0 && info(p).img && !used.has(p.id)); if (l.length > 3) { l.slice(0, 4).forEach((p) => used.add(p.id)); quads.push(quad(c.name, l, `data-u="cat" data-id="${esc(c.id)}"`, `${c.count} ${say('ta', 'шт')}`)); } }
    const row = (title, list) => (list.length ? `<section class="u-sec w-go-on"><div class="u-h"><h2>${title}</h2></div><div class="u-rail">${list.map((p) => `<div class="w-seen h-box" data-id="${esc(p.id)}"><button type="button" ${open(p)}>${H().shot(info(p).img, 120)}<span><b>${esc(productName(p))}</b>${B().priceHtml(info(p))}</span></button>${buy(p, false)}</div>`).join('')}</div></section>` : '');
    return `${H().slides(H().tops(d))}${row(say('Ko‘rganlaringiz', 'Вы смотрели'), looked)}${row(say('Yana olasizmi?', 'Купить снова'), again)}<div class="w-quads">${quads.slice(0, 12).join('')}</div>${H().feed('davomi', d)}`;
  }

  /* ---------------- Devor ---------------- */

  const wall = { cat: '', x: 0, y: 0 };
  function devor(d) { wall.list = mixed(d, wall.cat).slice(0, 240); return `<section class="w-wall-s">${chips(d, 'wall', wall.cat)}<div class="w-wall" role="group" aria-label="${say('Tovarlar devori: har tomonga suring', 'Стена товаров: тяните в любую сторону')}"><div class="w-plane">${wall.list.slice(0, 12).map((p, i) => `<div class="w-tile" style="transform:translate3d(${(i % 3) * 148 - 40}px,${Math.floor(i / 3) * 178 - 30 + (i % 3 % 2 ? -89 : 0)}px,0)"><span class="u-shot">${H().pic(info(p).img, 200, true)}</span><b>${B().spaced(info(p).price)}</b></div>`).join('')}</div><button type="button" class="w-down" ${act('down')} aria-label="${say('Pastga', 'Вниз')}">${ico('back')}</button></div></section>${H().cats(d, 'ring')}${H().feed('devor', d)}`; }
  function runWall(root) {
    const box = $('.w-wall', root), plane = $('.w-plane', root); if (!box || !wall.list?.length) return;
    let W = 0, HH = 0, tw = 0, th = 0, cols = 0, rows = 0, tiles = [], raf = { id: 0 }, vx = 0, vy = 0, drag = null, auto = !lite(), last = 0, freed = -1e3; const n = wall.list.length; spin(raf);
    const mod = (a, b) => ((a % b) + b) % b, at = (c, r) => mod(c * 7 + r * (Math.max(1, Math.floor(n / 5)) + 1) + (c % 2 ? 3 : 0), n);
    function lay() { W = box.clientWidth; HH = box.clientHeight; if (!W) return; tw = W < 700 ? 148 : 208; th = W < 700 ? 178 : 246; cols = Math.ceil(W / tw) + 2; rows = Math.ceil(HH / th) + 2; plane.textContent = ''; tiles = []; for (let i = 0; i < cols * rows; i++) { const el = doc.createElement('button'); el.type = 'button'; el.className = 'w-tile'; el.dataset.u = 'open'; el.tabIndex = -1; el.style.width = `${tw - 12}px`; el.style.height = `${th - 12}px`; plane.append(el); tiles.push({ el, key: '' }); } draw(); }
    // Faqat ko'rinadigan kataklar bor: chetdan chiqqani narigi chetga o'tib, yangi tovarni oladi.
    function draw() {
      const c0 = Math.floor(-wall.x / tw) - 1, r0 = Math.floor(-wall.y / th) - 1;
      for (let i = 0; i < tiles.length; i++) { const t = tiles[i], c = c0 + mod(i % cols - c0, cols), r = r0 + mod(Math.floor(i / cols) - r0, rows), key = `${c}:${r}`; if (t.key !== key) { t.key = key; const p = wall.list[at(c, r)], x = info(p); if (t.id !== p.id) { t.id = p.id; t.el.dataset.id = p.id; t.el.setAttribute('aria-label', productName(p)); t.el.innerHTML = `<span class="u-shot">${H().pic(x.img, 200, true)}</span>${x.off ? `<em>−${x.off}%</em>` : ''}<b>${B().spaced(x.price)}</b>`; window.UPlain?.dress(t.el); } } t.el.style.transform = `translate3d(${(c * tw + wall.x).toFixed(1)}px,${(r * th + wall.y + (mod(c, 2) ? -th / 2 : 0)).toFixed(1)}px,0)`; }
    }
    function tick(now) { const dt = Math.min(2.5, (now - (last || now - 16)) / 16); last = now; if (!drag) { if (auto) { vx += (-0.32 - vx) * 0.04; vy += (-0.2 - vy) * 0.04; } else { vx *= 0.94 ** dt; vy *= 0.94 ** dt; } wall.x += vx * dt; wall.y += vy * dt; } draw(); raf.id = drag || auto || Math.hypot(vx, vy) > 0.06 ? requestAnimationFrame(tick) : 0; if (!raf.id) last = 0; }
    const wake = () => { if (!raf.id) raf.id = requestAnimationFrame(tick); };
    // Birinchi tegishgacha devor sekin suriladi: har tomonga yurishi shundan bilinadi. Ekrandan chiqsa to'xtaydi.
    const eye = new IntersectionObserver((e) => { if (e[0].isIntersecting) { if (auto) wake(); } else { cancelAnimationFrame(raf.id); raf.id = 0; last = 0; } }); eye.observe(box); off.push(() => eye.disconnect());
    const size = new ResizeObserver(() => { if (box.clientWidth !== W || box.clientHeight !== HH) lay(); }); size.observe(box); off.push(() => size.disconnect());
    on(box, 'pointerdown', (e) => { if (e.button || e.target.closest('.w-down')) return; auto = false; drag = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: e.timeStamp, id: e.pointerId, on: false }; vx = vy = 0; });
    on(box, 'pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.px, dy = e.clientY - drag.py, dt = Math.max(1, e.timeStamp - drag.t); if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.on = true; box.setPointerCapture?.(e.pointerId); box.classList.add('is-drag'); } wall.x += dx; wall.y += dy; vx = vx * 0.5 + dx / dt * 8; vy = vy * 0.5 + dy / dt * 8; Object.assign(drag, { px: e.clientX, py: e.clientY, t: e.timeStamp }); wake(); });
    const up = (e) => { if (!drag) return; const moved = drag.on; if (e.timeStamp - drag.t > 90) vx = vy = 0; drag = null; box.classList.remove('is-drag'); if (moved) freed = e.timeStamp; wake(); };
    // Surishdan keyingi bosish tovarni ochib yubormaydi.
    on(box, 'click', (e) => { if (e.timeStamp - freed < 80 && !e.target.closest('.w-down')) { e.preventDefault(); e.stopPropagation(); } }, true);
    on(box, 'pointerup', up); on(box, 'pointercancel', up); on(box, 'dragstart', (e) => e.preventDefault());
    on(box, 'wheel', (e) => { if (!e.shiftKey && Math.abs(e.deltaX) < Math.abs(e.deltaY)) return; e.preventDefault(); auto = false; wall.x -= e.deltaX || e.deltaY; draw(); }, { passive: false });
    lay(); if (auto) wake();
  }

  /* ---------------- Avtomat ---------------- */

  const box2 = { cat: '', page: 0, pick: null };
  const SLOTS = 12, code = (i) => String(i + 1).padStart(2, '0');
  const slotHtml = (p, i) => { const x = info(p); return `<button type="button" class="w-slot${box2.pick === p.id ? ' is-on' : ''}" ${act('slot', `data-v="${esc(p.id)}" data-i="${i}"`)} aria-label="${esc(productName(p))}">${H().shot(x.img, 150)}<i class="w-coil"></i><b>${code(i)}</b>${x.off ? `<em>−${x.off}%</em>` : ''}</button>`; };
  const screenHtml = (p, i) => (p ? `<small>${code(i)}</small><b ${open(p)}>${esc(productName(p))}</b>${B().priceHtml(info(p))}` : `<b>${say('Tovarni tanlang', 'Выберите товар')}</b><small>${say('Bosing, tushib keladi', 'Нажмите, и он выпадет')}</small>`);
  function machine(d) {
    const l = mixed(d, box2.cat), pages = Math.max(1, Math.ceil(l.length / SLOTS)); box2.page = clamp(box2.page, 0, pages - 1); const list = l.slice(box2.page * SLOTS, (box2.page + 1) * SLOTS), at = list.findIndex((p) => p.id === box2.pick), p = list[at];
    return `<div class="w-glass"><div class="w-slots">${list.map(slotHtml).join('')}</div><i class="w-shine"></i></div><div class="w-panel"><div class="w-screen" aria-live="polite">${screenHtml(p, at)}</div><div class="w-keys"><button type="button" class="u-round" ${act('page', 'data-i="-1"')} ${box2.page ? '' : 'disabled'} aria-label="${say('Oldingi javon', 'Предыдущая полка')}">${ico('back')}</button><span>${box2.page + 1} / ${pages}</span><button type="button" class="u-round" ${act('page', 'data-i="1"')} ${box2.page < pages - 1 ? '' : 'disabled'} aria-label="${say('Keyingi javon', 'Следующая полка')}">${ico('next')}</button><button type="button" class="u-btn is-main" ${act('drop')} ${p ? '' : 'disabled'}>${ico('bag')}${say('Olish', 'Взять')}</button></div><button type="button" class="w-tray" data-u="tab" data-tab="cart" aria-label="${say('Savat', 'Корзина')}"><i></i></button></div>`;
  }
  function avtomat(d) { return `<section class="w-auto"><header class="h-ink"><b>${esc(shopDisplayName())}</b><i></i><i></i><i></i></header>${machine(d)}</section>${chips(d, 'auto', box2.cat)}${H().slides(H().tops(d))}${H().feed('avtomat', d)}`; }
  function redraw() { const el = $('.w-auto'); if (!el) return; const head = el.querySelector('header').outerHTML; el.innerHTML = head + machine(B().data()); window.UPlain?.dress(el); }
  function drop() {
    const p = products.find((x) => x.id === box2.pick), slot = $('.w-slot.is-on'); if (!p || !slot || state.falling) return; if (info(p).kinds) return B().pick(p);
    const n = Number(cart[cartKey(p.id, null, null)]?.qty) || 0; if (!B().setQty(p, null, null, n + 1)) return;
    const img = $('img', slot), tray = $('.w-tray i'), done = () => { state.falling = false; if (tray?.isConnected) { tray.innerHTML = H().shot(info(p).img, 90); $('.w-tray').classList.add('is-in'); } };
    if (lite() || !img || !tray) return done(); state.falling = true; slot.classList.add('is-turn');
    const a = img.getBoundingClientRect(), b = tray.getBoundingClientRect(), fly = img.cloneNode(); fly.className = 'w-fly'; Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` }); doc.body.append(fly);
    const dy = b.top + b.height / 2 - a.top - a.height / 2, dx = b.left + b.width / 2 - a.left - a.width / 2;
    fly.animate([{ transform: 'none' }, { transform: 'translate3d(0,8px,0) scale(1.08)', offset: 0.28, easing: 'cubic-bezier(.5,0,1,.6)' }, { transform: `translate3d(${dx * 0.7}px,${dy}px,0) rotate(24deg) scale(.7)`, offset: 0.8 }, { transform: `translate3d(${dx}px,${dy - 14}px,0) rotate(8deg) scale(.62)`, offset: 0.9 }, { transform: `translate3d(${dx}px,${dy}px,0) rotate(0) scale(.6)` }], { duration: 950 }).finished.catch(() => {}).then(() => { fly.remove(); slot.classList.remove('is-turn'); done(); });
  }

  /* ---------------- Shaharcha ---------------- */

  // Uycha: izometrik quti (old, yon, tom). Hamma uy bitta chizmadan, faqat rangi, qavati va tomi boshqa.
  const TINTS = ['p', 'a', 'm1', 'm2', 'm3', 'm4'];
  function house(c, i, blocky) {
    const h = [92, 116, 78, 104, 88, 122][i % 6], y = 176 - h, roof = blocky ? 0 : i % 3, t = TINTS[i % 6], win = (x, yy, s) => `<path class="w-win" d="M${x} ${yy}l${20 * s} ${10 * s}v${20 * s}l${-20 * s} ${-10 * s}z"/>`;
    const pts = (l) => l.map((q) => q.join(' ')).join('L'), T = [[100, y - 42], [172, y - 6], [100, y + 30], [28, y - 6]];
    const top = roof === 1 ? `<path class="w-r1" d="M${pts([[28, y - 6], [64, y - 58], [136, y - 22], [100, y + 30]])}Z"/><path class="w-r2" d="M${pts([[136, y - 22], [172, y - 6], [100, y + 30]])}Z"/><path class="w-r3" d="M${pts([[64, y - 58], [100, y - 42], [172, y - 6], [136, y - 22]])}Z"/>` : roof === 2 ? `<path class="w-r1" d="M${pts([[28, y - 6], [100, y - 74], [100, y + 30]])}Z"/><path class="w-r2" d="M${pts([[100, y - 74], [172, y - 6], [100, y + 30]])}Z"/>` : `<path class="w-top" d="M${pts(T)}Z"/><path class="w-r1" d="M28 ${y - 6}l72 36v-9L28 ${y - 15}z"/><path class="w-r2" d="M172 ${y - 6}l-72 36v-9l72-36z"/>`;
    return `<button type="button" class="w-house is-${t}" data-u="cat" data-id="${esc(c.id)}"><svg viewBox="0 0 200 224" aria-hidden="true"><ellipse class="w-shade" cx="104" cy="196" rx="92" ry="25"/><path class="w-l" d="M28 ${y - 6}l72 36v${h}l-72-36z"/><path class="w-d" d="M172 ${y - 6}l-72 36v${h}l72-36z"/>${blocky ? `<path class="w-px" d="M28 ${y + 18}l72 36M28 ${y + 42}l72 36M28 ${y + 66}l72 36M172 ${y + 18}l-72 36M172 ${y + 42}l-72 36M172 ${y + 66}l-72 36M52 ${y + 6}v${h}M76 ${y + 18}v${h}M124 ${y + 18}v${h}M148 ${y + 6}v${h}"/>` : ''}${top}${win(112, y + 58, 0.1)}<path class="w-door" d="M112 ${y + h + 18}v-44l26-13v44z"/><path class="w-win" d="M148 ${y + 30}v22l14-7v-22z"/><path class="w-awn" d="M36 ${y + 26}l58 29v13l-58-29z"/></svg><span class="w-sign"><b>${esc(c.name)}</b><small>${c.count}</small></span><span class="w-show">${H().pic(c.img, 90, i < 4)}</span></button>`;
  }
  const tree = (x, y, s = 1) => `<svg class="w-tree" style="left:${x}%;top:${y}px;--s:${s}" viewBox="0 0 40 60" aria-hidden="true"><path class="w-trunk" d="M17 36h6v20h-6z"/><path class="w-leaf" d="M20 2l15 20h-7l10 16H2l10-16H5z"/></svg>`;
  function shaharcha(d) {
    const top = d.cats.flatMap((c) => { const k = B().cats(c.id); return d.cats.length < 5 && k.length > 1 ? k : [c]; }).filter((c) => c.img).slice(0, 12), hour = new Date().getHours(), night = hour >= 20 || hour < 6, blocky = UUI.get(B().style().ui).id === 'kubik';
    if (top.length < 2) return `${H().slides(H().tops(d))}${H().feed('shaharcha', d)}`;
    return `<section class="w-town${night ? ' is-night' : ''}${blocky ? ' is-block' : ''}"><div class="w-sky"><i class="w-sun"></i><i class="w-cloud"></i><i class="w-cloud is-2"></i><h1>${esc(shopDisplayName())}</h1><p>${say('Kerakli uychani bosing', 'Нажмите на нужный домик')}</p></div><div class="w-land">${top.map((c, i) => house(c, i, blocky)).join('')}<i class="w-road"><img src="./assets/art/truck.webp" alt="" width="64" height="64" loading="lazy"></i></div></section>${H().slides(H().tops(d))}${H().saleRail(d)}${H().feed('shaharcha', d)}`;
  }

  /* ---------------- Ulash ---------------- */

  const make = { suring, davomi, devor, avtomat, shaharcha };
  function mount(id, root) { stop(); state = {}; if (id === 'suring') runSwipe(root); else if (id === 'devor') runWall(root); }
  function stop() { off.forEach((f) => f()); off = []; $$('.w-fly').forEach((x) => x.remove()); }
  function again(id) { const root = $('.u-home'), foot = root && $(':scope>.u-foot', root); if (!root) return; const y = scrollY; root.innerHTML = make[id](B().data()); if (foot) root.append(foot); window.UHomes.stop(); window.UHomes.mount(id, root); B().syncBuys(root); scrollTo(0, y); const at = $('.w-chips .is-on', root); at?.parentElement.scrollTo({ left: at.offsetLeft - 60 }); }
  function act2(h, b) {
    const v = b.dataset.v, i = Number(b.dataset.i);
    if (h === 'swipe') { swipe.cat = v; again('suring'); } else if (h === 'wall') { wall.cat = v; wall.x = wall.y = 0; again('devor'); }
    else if (h === 'auto') { Object.assign(box2, { cat: v, page: 0, pick: null }); b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b)); redraw(); }
    else if (h === 'down') scrollTo({ top: b.closest('section').getBoundingClientRect().bottom + scrollY - 120, behavior: lite() ? 'auto' : 'smooth' });
    else if (h === 'page') { box2.page += i; box2.pick = null; redraw(); }
    else if (h === 'slot') { const p = products.find((x) => String(x.id) === v); if (box2.pick === p?.id) return drop(); box2.pick = p?.id ?? null; $$('.w-slot').forEach((x) => x.classList.toggle('is-on', x === b)); $('.w-screen').innerHTML = screenHtml(p, i); $('[data-h="w-drop"]').disabled = false; }
    else if (h === 'drop') drop();
  }
  return { make, mount, stop, act: act2, saw, ids: Object.keys(make) };
})();
