/* UStorE 3D zal: ekran qismi. Dvigatel (ustore-hall-3d.min.js) faqat mijoz zalga kirganda yuklanadi;
   narx, savat va buyurtma ilovaning o'z funksiyalarida qoladi. Zal ochilmasa mijoz oddiy sahifada qolaveradi. */
window.UHall = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => escapeHtml(String(v ?? '')), B = () => window.UBuyer;
  const MAX = 60;
  let until = null, sale = { offer: false, tried: false }, root = null, engine = null, halls = [], at = 0, picked = null, watch = 0, hidden = false, loadingJs = null, keys = new Set(), tierNow = 0, preview = false; // preview: egasi o'z zalini ko'ryapti, savat yo'q

  const P = { x: 'M6 6l12 12M18 6 6 18', bag: 'M6 8h12l1 12H5L6 8Zm3 0V6.5a3 3 0 0 1 6 0V8', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', cube: 'M12 3 4 7.2v9.6L12 21l8-4.2V7.2L12 3Zm0 9 8-4.8M12 12v9M12 12 4 7.2', go: 'M9 5l7 7-7 7' };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const setAccess = (v, d) => { until = v || null; if (d) sale = { offer: d.hallOffer === true, tried: d.hallTried === true }; };
  const isPaid = () => !!until && Date.parse(until) > Date.now();
  const sellable = () => products.filter((p) => productVisibleInCurrentMode(p) && p.stock > 0 && B().info(p).img);
  // Juda kam tovarda zal bo'm-bo'sh ko'rinadi: 6 tadan boshlab taklif qilinadi.
  const enough = () => sellable().length >= 6;
  const available = () => isPaid() && !!window.WebGLRenderingContext && enough();

  /* Tovar turi -> jihoz: kiyim ilgichda, sovuq narsa sovutgichda, taqinchoq vitrinada turadi. */
  const BY_KIND = { socks: 'devor', cap: 'devor', shaker: 'javon', dumbbell: 'stol', scale: 'stol', drinks: 'sovutgich', dairy: 'sovutgich', perfume: 'vitrina', makeup: 'vitrina', smartphone: 'vitrina', watch: 'vitrina', earbuds: 'vitrina', case: 'devor', glass: 'devor', charger: 'devor', textile: 'stol', decor: 'stol', cleaner: 'javon' };
  const BY_TRADE = { wear: 'ilgich', shoes: 'poyabzal', gear: 'devor', jewel: 'vitrina', tech: 'stol', furniture: 'stol', flower: 'quti' };
  const fixtureOf = (p) => { const k = window.ULex?.kindOf(p.name); return k ? BY_KIND[k.id] || BY_TRADE[k.trade] || 'javon' : null; };
  const spaced = (v) => B().spaced(v);

  function plan() {
    const byCat = new Map(), catName = (id) => { const c = categories.find((x) => String(x.id) === String(id)); return c ? c : null; };
    const topOf = (c) => { let x = c, n = 0; while (x?.parentId && n++ < 6) x = catName(x.parentId) || x; return x; };
    for (const p of sellable()) { const c = catName(p.categoryId), key = c ? String(c.id) : '-'; if (!byCat.has(key)) byCat.set(key, { c, list: [] }); byCat.get(key).list.push(p); }
    // Uchtadan kam tovarli kataloglar ota katalogiga qo'shiladi, aks holda zal yarim bo'sh javonlarga to'ladi.
    const groups = new Map(); for (const { c, list } of byCat.values()) { const host = list.length < 3 && c ? topOf(c) : c, key = host ? String(host.id) : '-'; if (!groups.has(key)) groups.set(key, { name: host ? categoryName(host) : say('Boshqa', 'Другое'), top: c ? categoryName(topOf(c)) : 'я', list: [] }); groups.get(key).list.push(...list); }
    const out = []; let cur = null;
    for (const g of [...groups.values()].sort((a, b) => a.top.localeCompare(b.top) || b.list.length - a.list.length)) {
      const votes = {}; g.list.forEach((p) => { const f = fixtureOf(p); if (f) votes[f] = (votes[f] || 0) + 1; }); const fixture = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] || 'javon';
      for (let i = 0; i < g.list.length;) { if (!cur || cur.items.length >= MAX || cur.names.size >= 13) out.push(cur = { items: [], names: new Set() }); const part = g.list.slice(i, i + MAX - cur.items.length); i += part.length; cur.names.add(g.name); part.forEach((p) => cur.items.push({ p, fixture, section: g.name })); }
    }
    return out;
  }
  const item = ({ p, fixture, section }) => { const d = B().info(p); return { id: p.id, fixture, section, name: productName(p), price: `${d.from ? `${say('dan', 'от')} ` : ''}${spaced(d.price)}`, off: d.off, img: d.full && !/^data:/.test(d.full) ? d.img || d.full : d.full }; };
  function look() {
    const s = B().style(), c = UUI.colors(s), dark = UUI.lum(c.pageBg) < 0.2;
    const tone = { milliy: { wood: '#b98452', floor: '#d8c3a0' }, minimal: { wood: '#e0cdb2', floor: '#dddad4' }, tungi: { wood: '#6e4e34', floor: '#55483d' }, jurnal: { wood: '#c9a783', floor: '#d6d0c6' }, yumshoq: { wood: '#e3c6a4', floor: '#e2d6cb' }, dadil: { wood: '#caa06c', floor: '#c9c6c0' }, bento: { wood: '#dcb98c', floor: '#dcd6cc' } }[s.ui] || {};
    return { primary: c.primary, dark, ...tone, font: getComputedStyle(doc.body).fontFamily };
  }

  function lines() { return window.UCart.rows(); }
  const totals = () => lines().reduce((s, r) => ({ n: s.n + r.qty, sum: s.sum + r.qty * r.price }), { n: 0, sum: 0 });
  function paintCart() { if (!root) return; const t = totals(), b = root.querySelector('.hl-bag'); b.innerHTML = `${svg('bag')}<span>${t.n ? `<b>${spaced(t.sum)}</b><small>${say('so‘m', 'сум')} · ${t.n} ${say('ta', 'шт.')}</small>` : `<b>${say('Savat', 'Корзина')}</b>`}</span>${svg('go')}`; engine?.fillCart((preview ? [] : lines()).map((r) => ({ id: r.p.id }))); }

  function sheet(id) {
    const p = products.find((x) => x.id === id); if (!p || !root) return; picked = id; const d = B().info(p), many = productVariants(p).length > 0, line = lines().find((r) => r.p.id === id), box = root.querySelector('.hl-card');
    box.innerHTML = `<button type="button" class="hl-card-x" data-hl="unpick" aria-label="${say('Yopish', 'Закрыть')}">${svg('x')}</button><button type="button" class="hl-card-main" data-hl="more">${d.img ? `<img src="${esc(d.img)}" alt="">` : ''}<span><b>${esc(productName(p))}</b><strong>${d.from ? `${say('dan', 'от')} ` : ''}${spaced(d.price)} <small>${say('so‘m', 'сум')}</small>${d.old ? ` <s>${spaced(d.old)}</s>` : ''}</strong></span></button>
      ${preview ? '' : `<div class="hl-card-do">${line && !many ? `<div class="hl-step"><button type="button" data-hl="less" aria-label="−1">${svg('minus')}</button><b>${line.qty}</b><button type="button" data-hl="add" aria-label="+1">${svg('plus')}</button></div>` : `<button type="button" class="hl-add" data-hl="${many ? 'more' : 'add'}">${many ? say('Rang va o‘lcham', 'Цвет и размер') : say('Savatga', 'В корзину')}</button>`}<button type="button" class="hl-more" data-hl="more">${say('Batafsil', 'Подробнее')}</button></div>`}`;
    box.hidden = false; root.classList.add('has-card');
  }
  function unpick() { picked = null; root?.classList.remove('has-card'); const b = root?.querySelector('.hl-card'); if (b) b.hidden = true; }
  function add(id) {
    const before = totals().n, from = engine?.screenOf(id), p = products.find((x) => x.id === id); addToCart(id); if (totals().n === before) return; navigator.vibrate?.(12);
    const src = B().info(p).img; if (from && src && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const f = doc.createElement('img'); f.src = src; f.className = 'hl-fly'; f.alt = ''; root.append(f); f.animate([{ transform: `translate(${from.x - 45}px,${from.y - 45}px) scale(1)`, opacity: 1 }, { transform: `translate(${root.clientWidth / 2 - 45}px,${root.clientHeight * 0.8 - 45}px) scale(.5)`, opacity: 0.9 }], { duration: 480, easing: 'cubic-bezier(.5,-.1,.6,1)' }).onfinish = () => { f.remove(); paintCart(); }; } else paintCart();
    sheet(id);
  }

  /* Boshqa sahifa (tovar, savat) ustiga ochilganda zal to'xtab turadi, yopilsa o'sha joydan davom etadi. */
  function away(run) { hidden = true; root.hidden = true; clearInterval(watch); run(); watch = setInterval(() => { if (selectedProductModal || doc.getElementById('u-product')) return; if (currentTab !== 'home' || activePage) return close('go'); clearInterval(watch); hidden = false; root.hidden = false; paintCart(); if (picked) sheet(picked); engine?.wake(); }, 250); }

  const css = () => new Promise((ok) => { if (doc.getElementById('hl-css')) return ok(); const l = doc.createElement('link'); l.id = 'hl-css'; l.rel = 'stylesheet'; l.href = './ustore-hall.css?v=1'; l.onload = l.onerror = () => ok(); doc.head.append(l); });
  const script = (src) => new Promise((ok, no) => { const s = doc.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); loadingJs = null; no(new Error('load')); }; doc.head.append(s); });
  const js = () => (loadingJs ||= Promise.all([window.UHallEngine || script('./ustore-hall-3d.min.js?v=1'), window.ULex || script('./ustore-lex.js?v=1')]));

  async function open(opt = {}) {
    preview = opt.preview === true; if (root || !(preview ? enough() : available())) return; await css(); at = 0; root = doc.createElement('div'); root.id = 'ustore-hall'; root.classList.toggle('is-preview', preview); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', say('3D zal', '3D зал'));
    const names = () => halls.map((h, i) => [...h.names].map((n) => `<option value="${i}|${esc(n)}">${esc(n)}</option>`).join('')).join('');
    root.innerHTML = `<div class="hl-stage"></div><header><button type="button" class="hl-round" data-hl="close" aria-label="${say('Zaldan chiqish', 'Выйти из зала')}">${svg('x')}</button><label class="hl-where"><select aria-label="${say('Bo‘lim', 'Отдел')}"></select></label></header>
      <div class="hl-pad" aria-hidden="true"><i></i></div><p class="hl-tip" hidden></p><button type="button" class="hl-bag" data-hl="cart"></button><section class="hl-card" hidden></section>
      <div class="hl-load"><div><b>${esc(shopDisplayName())}</b><span><i></i></span><small>${say('Zal ochilmoqda', 'Зал открывается')}</small></div></div>`;
    const c = UUI.colors(B().style()); root.style.setProperty('--h-p', c.button); root.style.setProperty('--h-on', c.buttonText);
    doc.body.append(root); doc.documentElement.classList.add('hl-open'); try { history.pushState({ ...history.state, hall: 1 }, ''); } catch (_) { /* ruxsat yo'q */ } tgBack()?.show?.(); tgBack()?.onClick?.(onBack); bind(); paintCart();
    try { await js(); if (!root) return; halls = plan(); root.querySelector('select').innerHTML = `<option value="" selected disabled hidden>${say('Bo‘limlar', 'Отделы')}</option>${names()}`; enter(0); } catch (_) { fail(); }
  }
  function enter(index, section) {
    engine?.destroy(); engine = null; at = index; unpick(); root.classList.add('is-loading'); const bar = root.querySelector('.hl-load i'); bar.style.transform = 'scaleX(.05)';
    engine = window.UHallEngine.createHall(root.querySelector('.hl-stage'), { items: halls[index].items.map(item), shopName: shopDisplayName(), cashier: say('KASSA', 'КАССА'), look: look(), quality: Math.max(tierNow, UUI.lite ? 2 : 0),
      onPick: sheet, onProgress: (v) => { bar.style.transform = `scaleX(${Math.max(0.05, v)})`; }, onFail: fail,
      onReady: () => { if (!root) return; root.classList.remove('is-loading'); if (section) engine.goSection(section); paintCart(); tip(); },
      onMove: ({ cashier, tier }) => { tierNow = tier; root?.classList.toggle('at-desk', cashier && totals().n > 0); } });
  }
  function tip() { let seen = false; try { seen = localStorage.getItem('ustore:hall-tip') === '1'; localStorage.setItem('ustore:hall-tip', '1'); } catch (_) { /* yopiq rejim */ } if (seen || !root) return; const t = root.querySelector('.hl-tip'); t.textContent = matchMedia('(pointer:coarse)').matches ? say('Doirani suring: yurasiz. Ekranni suring: qaraysiz.', 'Двигайте круг, чтобы идти. Ведите по экрану, чтобы смотреть.') : say('Yurish: W A S D yoki strelkalar. Qarash: sichqonchani suring.', 'Идти: W A S D или стрелки. Смотреть: тяните мышью.'); t.hidden = false; setTimeout(() => t.remove(), 5200); }
  // Telefonning "orqaga" tugmasi zaldan chiqaradi, do'kondan emas.
  const tgBack = () => (window.Telegram?.WebApp?.initData ? window.Telegram.WebApp.BackButton : null);
  const onBack = () => { if (root && !hidden) close(true); };
  function fail() { close(); showActionToast(say('Bu telefonda zal ochilmadi. Oddiy ko‘rinish ishlayveradi.', 'На этом устройстве зал не открылся. Обычный вид работает.'), 'error', 3500); }
  function close(back) { if (!root) return; if (back !== true && back !== 'go' && history.state?.hall) history.back(); removeEventListener('popstate', onBack); tgBack()?.offClick?.(onBack); tgBack()?.hide?.(); clearInterval(watch); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); keys.clear(); engine?.destroy(); engine = null; root?.remove(); root = null; hidden = false; picked = null; doc.documentElement.classList.remove('hl-open'); }

  function onKey(e) {
    if (!root || hidden || /SELECT|INPUT/.test(doc.activeElement?.tagName || '') && e.key !== 'Escape') return; const k = e.key.toLowerCase(); if (k === 'escape' && e.type === 'keydown') return picked ? unpick() : close();
    if (!/^(arrow|[wasdцфыв]$)/.test(k)) return; e.preventDefault(); if (e.type === 'keydown') keys.add(k); else keys.delete(k); const on = (...a) => a.some((x) => keys.has(x)); if (!engine) return;
    engine.input.y = (on('w', 'ц', 'arrowup') ? 1 : 0) - (on('s', 'ы', 'arrowdown') ? 1 : 0); engine.input.x = (on('d', 'в') ? 1 : 0) - (on('a', 'ф') ? 1 : 0); engine.input.turn = (on('arrowleft') ? 1 : 0) - (on('arrowright') ? 1 : 0); engine.wake();
  }
  function bind() {
    const stage = root.querySelector('.hl-stage'), pad = root.querySelector('.hl-pad'), knob = pad.firstElementChild; let drag = null, stick = null;
    stage.addEventListener('pointerdown', (e) => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; try { stage.setPointerCapture(e.pointerId); } catch (_) { /* eski brauzer */ } });
    stage.addEventListener('pointermove', (e) => { if (drag?.id !== e.pointerId) return; engine?.turn(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; });
    const up = (e) => { if (drag?.id !== e.pointerId) return; if (e.type === 'pointerup' && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 9 && performance.now() - drag.t < 450) { unpick(); engine?.tap(e.clientX, e.clientY); } drag = null; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('wheel', (e) => { e.preventDefault(); if (!engine) return; engine.input.y = e.deltaY < 0 ? 1 : -1; engine.wake(); clearTimeout(stage.t); stage.t = setTimeout(() => { if (engine) engine.input.y = 0; }, 170); }, { passive: false });
    const move = (e) => { if (stick !== e.pointerId || !engine) return; const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } knob.style.transform = `translate(${x * R * 0.62}px,${y * R * 0.62}px)`; const soft = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88; // yonga surish — burilish: bitta barmoq bilan ham yuriladi
      engine.input.y = -soft(y); engine.input.turn = -soft(x) * 0.95; engine.wake(); };
    pad.addEventListener('pointerdown', (e) => { stick = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (_) { /* eski brauzer */ } root.querySelector('.hl-tip')?.remove(); move(e); }); pad.addEventListener('pointermove', move);
    const off = (e) => { if (stick !== e.pointerId) return; stick = null; knob.style.transform = ''; if (engine) { engine.input.x = engine.input.y = engine.input.turn = 0; } }; pad.addEventListener('pointerup', off); pad.addEventListener('pointercancel', off);
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-hl]'); if (!b) return; const a = b.dataset.hl; if (a === 'close') close(); else if (a === 'unpick') unpick(); else if (a === 'add') add(picked); else if (a === 'less') { const r = lines().find((x) => x.p.id === picked); if (r) { changeCartQty(r.key, -1); paintCart(); sheet(picked); } } else if (a === 'more' && !preview) { const id = picked; away(() => openProductDetailModal(id)); } else if (a === 'cart') { close('go'); switchTab('cart'); } });
    root.querySelector('select').addEventListener('change', (e) => { const [i, ...n] = e.target.value.split('|'), name = n.join('|'); e.target.value = ''; e.target.blur(); unpick(); if (+i === at) engine?.goSection(name); else enter(+i, name); });
    addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('popstate', onBack);
  }
  // Zal eshigi: bosh sahifada pastda qalqib turadigan kichik tugma. Pastga surilganda yig'iladi, × bosilsa shu tashrifda chiqmaydi.
  let gate = null, lastY = 0;
  const shut = () => { try { return sessionStorage.getItem('ustore:hall-off') === '1'; } catch (_) { return false; } };
  const onScroll = () => { const y = scrollY; if (gate && Math.abs(y - lastY) > 12) { gate.classList.toggle('is-min', y > lastY && y > 120); lastY = y; } };
  function float(show) {
    if (!show || !available() || shut()) { if (gate) { gate.remove(); gate = null; removeEventListener('scroll', onScroll); } return; }
    if (gate?.isConnected && gate.lang === uiLang) return; gate?.remove(); removeEventListener('scroll', onScroll);
    gate = doc.createElement('div'); gate.className = 'hl-float'; gate.lang = uiLang; lastY = scrollY;
    gate.innerHTML = `<button type="button" class="hl-float-go" data-hall-open aria-label="${say('3D zalga kirish', 'Войти в 3D зал')}"><span class="hl-gate-pic" aria-hidden="true"><i></i><i></i><i></i></span><b>${say('3D zal', '3D зал')}</b></button><button type="button" class="hl-float-x" aria-label="${say('Yopish', 'Закрыть')}">×</button>`;
    gate.querySelector('.hl-float-x').addEventListener('click', () => { try { sessionStorage.setItem('ustore:hall-off', '1'); } catch (_) { /* yopiq rejim */ } float(false); });
    doc.body.append(gate); addEventListener('scroll', onScroll, { passive: true });
  }
  doc.addEventListener('click', (e) => { if (e.target.closest?.('[data-hall-open]')) open(); });
  return { setAccess, sale: () => sale, isPaid, enough, available, open, close, float, plan, isOpen: () => !!root, engine: () => engine, until: () => until };
})();
