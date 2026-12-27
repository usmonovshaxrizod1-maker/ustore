/* UStorE 3D zal: ekran qismi. Dvigatel (ustore-hall-3d.min.js) faqat mijoz zalga kirganda yuklanadi;
   narx, savat va buyurtma ilovaning o'z funksiyalarida qoladi. Zal ochilmasa mijoz oddiy sahifada qolaveradi. */
window.UHall = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => escapeHtml(String(v ?? '')), B = () => window.UBuyer;
  const MAX = 1024; // bitta zalga sig'adigan tovar
  let until = null, sale = { offer: false, tried: false }, root = null, engine = null, zones = [], picked = null, leave = 0, paying = 0, watch = 0, hidden = false, loadingJs = null, keys = new Set(), tierNow = 0, preview = false; // preview: egasi o'z zalini ko'ryapti, savat yo'q

  const P = { x: 'M6 6l12 12M18 6 6 18', bag: 'M6 8h12l1 12H5L6 8Zm3 0V6.5a3 3 0 0 1 6 0V8', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', card: 'M3 6.5h18v11H3zM3 10h18M7 14.5h4', cube: 'M12 3 4 7.2v9.6L12 21l8-4.2V7.2L12 3Zm0 9 8-4.8M12 12v9M12 12 4 7.2', go: 'M9 5l7 7-7 7' };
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

  // Har jihozda nechta polka va polkaga ko'pi bilan nechta har xil tovar.
  const RACK = { javon: [4, 5], sovutgich: [3, 5], ilgich: [2, 6], poyabzal: [4, 4], vitrina: [3, 4], stol: [4, 3], devor: [4, 5], quti: [2, 4] };
  // Zal rejasi: kategoriya (javonlar qatori) -> bo'lim (javon) -> kichik bo'lim (polka).
  function plan() {
    const byId = new Map(categories.map((c) => [String(c.id), c])), chain = (id) => { const out = []; let c = byId.get(String(id)), n = 0; while (c && n++ < 6) { out.unshift(categoryName(c)); c = byId.get(String(c.parentId)); } return out.length ? out : [say('Boshqa', 'Другое')]; };
    const tops = new Map(); for (const p of sellable().slice(0, MAX)) { const path = chain(p.categoryId), top = path[0], key = path.join('\u0001'); if (!tops.has(top)) tops.set(top, new Map()); const t = tops.get(top); if (!t.has(key)) t.set(key, { sub: path[1] || top, leaf: path[path.length - 1], list: [] }); t.get(key).list.push(p); }
    const size = (t) => [...t.values()].reduce((n, g) => n + g.list.length, 0), raw = [...tops].map(([name, t]) => ({ name, groups: [...t.values()], n: size(t) })).sort((a, b) => b.n - a.n);
    // Juda kichik kategoriyalar bitta javonni bo'lishib oladi: bir xil tovar takrorlanib ketmaydi.
    const zonesIn = []; let mix = null; for (const z of raw) { if (z.n >= 6 || raw.length < 2) { zonesIn.push(z); continue; } z.groups.forEach((g) => { g.sub = z.name; }); if (mix && mix.k < 3 && mix.n < 14) { mix.name += ` · ${z.name}`; mix.groups.push(...z.groups); mix.n += z.n; mix.k++; } else zonesIn.push(mix = { ...z, k: 1 }); }
    return zonesIn.map(({ name, groups }) => ({ name, bays: baysOf(name, groups) }));
  }
  function baysOf(zone, groups) {
    for (const g of groups) { const votes = {}; g.list.forEach((p) => { const f = fixtureOf(p); if (f) votes[f] = (votes[f] || 0) + 1; }); g.fixture = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] || 'javon'; }
    const sum = (k, v) => groups.filter((g) => g[k] === v).reduce((n, g) => n + g.list.length, 0), kinds = () => [...new Set(groups.map((g) => g.fixture))].sort((a, b) => sum('fixture', b) - sum('fixture', a));
    // Uch-to'rtta tovar uchun alohida jihoz qo'yilmaydi: qo'shni jihozga o'tadi.
    const main = kinds()[0]; for (const f of kinds()) if (f !== main && sum('fixture', f) < 4) { const to = f !== 'javon' && kinds().includes('javon') ? 'javon' : f === 'ilgich' && kinds().includes('devor') ? 'devor' : main; groups.forEach((g) => { if (g.fixture === f) g.fixture = to; }); }
    const bays = []; for (const fixture of kinds()) {
      const [levels, per] = RACK[fixture], mine = groups.filter((g) => g.fixture === fixture).sort((a, b) => sum('sub', b.sub) - sum('sub', a.sub) || a.sub.localeCompare(b.sub) || b.list.length - a.list.length); let cur = null;
      const used = (b) => b.parts.reduce((n, x) => n + Math.ceil(x.items.length / per), 0);
      for (const g of mine) for (let i = 0; i < g.list.length;) { if (cur && (used(cur) >= levels || (cur.parts[cur.parts.length - 1].g.sub !== g.sub && used(cur) >= levels / 2 && g.list.length > per))) cur = null; if (!cur) bays.push(cur = { fixture, levels, parts: [] }); const items = g.list.slice(i, i + (levels - used(cur)) * per); i += items.length; cur.parts.push({ g, items }); }
      // Oxirida ikki-uchta tovar qolsa, yangi javon qo'yilmaydi: oldingisi zichroq teriladi.
      const same = bays.filter((b) => b.fixture === fixture), tail = same[same.length - 1], prev = same[same.length - 2], count = (b) => b.parts.reduce((n, x) => n + x.items.length, 0);
      if (prev && count(tail) + count(prev) <= levels * (per + 1)) { for (const x of tail.parts) { const last = prev.parts[prev.parts.length - 1]; if (last.g === x.g) last.items.push(...x.items); else prev.parts.push(x); } bays.splice(bays.indexOf(tail), 1); }
      for (const b of bays) while (b.parts.length > b.levels) { let at = 0; b.parts.forEach((x, i) => { if (i < b.parts.length - 1 && x.items.length + b.parts[i + 1].items.length < b.parts[at].items.length + b.parts[at + 1].items.length) at = i; }); const [x, y] = b.parts.splice(at, 2); b.parts.splice(at, 0, { g: { sub: x.g.sub === y.g.sub ? x.g.sub : `${x.g.sub} · ${y.g.sub}`, leaf: x.g.leaf === y.g.leaf ? x.g.leaf : `${x.g.leaf} · ${y.g.leaf}` }, items: [...x.items, ...y.items] }); }
    }
    return bays.map(({ fixture, levels, parts }) => {
      // Bo'sh polka qolmaydi: ortgan polkalar tovari ko'proq bo'limga beriladi.
      const share = parts.map((x) => Math.ceil(x.items.length / RACK[fixture][1])); while (share.reduce((a, b) => a + b, 0) < levels) { let best = 0; parts.forEach((x, i) => { if (x.items.length / share[i] > parts[best].items.length / share[best]) best = i; }); share[best]++; }
      const subs = [...new Set(parts.map((x) => x.g.sub))], title = subs.length === 1 ? subs[0] : subs.length === 2 && subs.join(' · ').length < 30 ? subs.join(' · ') : zone;
      return { fixture, title, shelves: parts.flatMap(({ g, items }, i) => Array.from({ length: share[i] }, (_, k) => { const a = Math.floor(k * items.length / share[i]), b = Math.max(a + 1, Math.floor((k + 1) * items.length / share[i])), label = g.leaf !== title ? g.leaf : ''; return { label: k ? '' : label, items: items.slice(a, b) }; })) };
    });
  }
  const item = (p) => { const d = B().info(p); return { id: p.id, name: productName(p), price: `${d.from ? `${say('dan', 'от')} ` : ''}${spaced(d.price)}`, off: d.off, img: d.full && !/^data:/.test(d.full) ? d.img || d.full : d.full }; };
  function look() {
    const s = B().style(), c = UUI.colors(s), dark = UUI.lum(c.pageBg) < 0.2;
    const tone = { milliy: { wood: '#b98452', floor: '#d8c3a0' }, minimal: { wood: '#e0cdb2', floor: '#dddad4' }, tungi: { wood: '#6e4e34', floor: '#55483d' }, jurnal: { wood: '#c9a783', floor: '#d6d0c6' }, yumshoq: { wood: '#e3c6a4', floor: '#e2d6cb' }, dadil: { wood: '#caa06c', floor: '#c9c6c0' }, bento: { wood: '#dcb98c', floor: '#dcd6cc' }, kubik: { wood: '#a9794a', floor: '#b9b8ae' } }[s.ui] || {};
    return { primary: c.primary, dark, ...tone, font: getComputedStyle(doc.body).fontFamily };
  }

  function lines() { return window.UCart.rows(); }
  const packs = () => (typeof bundleCart === 'undefined' ? [] : Object.entries(bundleCart).map(([id, b]) => ({ id, qty: b.qty, price: b.bundlePrice, name: b.name, img: b.coverImageUrl || '', pack: true })));
  const totals = () => [...lines(), ...packs()].reduce((s, r) => ({ n: s.n + r.qty, sum: s.sum + r.qty * r.price }), { n: 0, sum: 0 });
  function paintCart() { if (!root) return; const t = totals(), b = root.querySelector('.hl-bag'); b.innerHTML = `${svg('bag')}<span>${t.n ? `<b>${spaced(t.sum)}</b><small>${say('so‘m', 'сум')} · ${t.n} ${say('ta', 'шт.')}</small>` : `<b>${say('Savat', 'Корзина')}</b>`}</span><em>${say('To‘lash', 'Оплатить')}</em>${svg('go')}`; engine?.fillCart((preview ? [] : lines()).map((r) => ({ id: r.p.id }))); }

  function sheet(id) {
    const p = products.find((x) => x.id === id); if (!p || !root) return; if (picked !== id) leave = 0; picked = id; const d = B().info(p), many = productVariants(p).length > 0, line = lines().find((r) => r.p.id === id), box = root.querySelector('.hl-card');
    box.innerHTML = `<button type="button" class="hl-card-x" data-hl="unpick" aria-label="${say('Yopish', 'Закрыть')}">${svg('x')}</button><button type="button" class="hl-card-main" data-hl="more">${d.img ? `<img src="${esc(d.img)}" alt="">` : ''}<span><b>${esc(productName(p))}</b><strong>${d.from ? `${say('dan', 'от')} ` : ''}${spaced(d.price)} <small>${say('so‘m', 'сум')}</small>${d.old ? ` <s>${spaced(d.old)}</s>` : ''}</strong></span></button>
      ${preview ? '' : `<div class="hl-card-do">${line && !many ? `<div class="hl-step"><button type="button" data-hl="less" aria-label="−1">${svg('minus')}</button><b>${line.qty}</b><button type="button" data-hl="add" aria-label="+1">${svg('plus')}</button></div>` : `<button type="button" class="hl-add" data-hl="${many ? 'more' : 'add'}">${many ? say('Rang va o‘lcham', 'Цвет и размер') : say('Savatga', 'В корзину')}</button>`}<button type="button" class="hl-more" data-hl="more">${say('Batafsil', 'Подробнее')}</button></div>`}`;
    box.hidden = false; root.classList.add('has-card');
  }
  function unpick() { picked = null; engine?.unpick?.(); if (root?.classList.contains('has-info')) { root.classList.remove('has-info'); B().closeProduct(true); } root?.classList.remove('has-card'); const b = root?.querySelector('.hl-card'); if (b) b.hidden = true; }
  // Tovar bosildi: yaqin turgan bo'lsa darrov savatga tushadi. Rangi yoki o'lchami bor tovarda avval tanlanadi.
  function pick(id, close) { const p = products.find((x) => x.id === id); if (!p) return; if (close && !preview && !productVariants(p).length && totals().n >= 0) add(id); else sheet(id); }
  function add(id) {
    const before = totals().n, from = engine?.screenOf(id), p = products.find((x) => x.id === id); addToCart(id); if (totals().n === before) return sheet(id); navigator.vibrate?.(12);
    const src = B().info(p).img; if (from && src && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const f = doc.createElement('img'); f.src = src; f.className = 'hl-fly'; f.alt = ''; root.append(f); f.animate([{ transform: `translate(${from.x - 45}px,${from.y - 45}px) scale(1)`, opacity: 1 }, { transform: `translate(${root.clientWidth / 2 - 45}px,${root.clientHeight * 0.8 - 45}px) scale(.5)`, opacity: 0.9 }], { duration: 480, easing: 'cubic-bezier(.5,-.1,.6,1)' }).onfinish = () => { f.remove(); paintCart(); }; } else paintCart();
    sheet(id);
  }

  /* Batafsil: tovar kartasi zalning ustida, o'ng tomonda (telefonda pastdan) ochiladi. Mijoz zalda qoladi. */
  function details(id) { if (!products.some((x) => x.id === id)) return; unbasket(); if (picked !== id) leave = 0; picked = id; root.classList.remove('has-card'); root.querySelector('.hl-card').hidden = true; root.classList.add('has-info'); engine?.steer(0); B().openProduct(id, { aside: true }); }
  // Panel ichidagi bosishlar: savat zalning savatini ochadi, o'xshash tovar shu panelning o'zida almashadi.
  function onPanel(e) {
    const b = root && e.target.closest?.('#u-product.is-aside [data-u]'); if (!b) return; const a = b.dataset.u, go = { 'p-x': unpick, tab: basket, open: () => details(b.dataset.id) }[a];
    if (go) { e.preventDefault(); e.stopPropagation(); go(); } else setTimeout(paintCart, 0);
  }

  /* Savat va to'lov zalning ustida ochiladi: mijoz zaldan chiqib ketmaydi. */
  function basket() {
    if (preview) return; const l = lines(), t = totals(), box = root.querySelector('.hl-cart'); unpick(); if (!t.n) return showActionToast(say('Savat hali bo‘sh', 'Корзина пока пуста'), 'success', 1500);
    box.innerHTML = `<header><b>${say('Savat', 'Корзина')}</b><button type="button" class="hl-card-x" data-hl="cart-x" aria-label="${say('Yopish', 'Закрыть')}">${svg('x')}</button></header><div class="hl-lines">${[...packs(), ...l].map((r) => `<div><img src="${esc(r.pack ? r.img : r.img || B().info(r.p).img)}" alt=""><span><b>${esc(r.pack ? r.name : productName(r.p))}</b><small>${[r.pack && say('To‘plam', 'Набор'), r.color && localizedVariantColor(r.color), r.size && localizedVariantSize(r.size)].filter(Boolean).map((v) => `${esc(v)} · `).join('')}${spaced(r.price * r.qty)} ${say('so‘m', 'сум')}</small></span><div class="hl-step"><button type="button" data-hl="qty" ${r.pack ? `data-pack="${esc(r.id)}"` : `data-key="${esc(r.key)}"`} data-d="-1" aria-label="−1">${svg('minus')}</button><b>${r.qty}</b><button type="button" data-hl="qty" ${r.pack ? `data-pack="${esc(r.id)}"` : `data-key="${esc(r.key)}"`} data-d="1" aria-label="+1">${svg('plus')}</button></div></div>`).join('')}</div><button type="button" class="hl-add" data-hl="pay">${say('To‘lash', 'Оплатить')} · ${spaced(t.sum)} ${say('so‘m', 'сум')}</button>`;
    box.hidden = false; root.classList.add('has-cart');
  }
  function unbasket() { const b = root?.querySelector('.hl-cart'); if (b) b.hidden = true; root?.classList.remove('has-cart'); }
  function pay() {
    if (paying || preview || !totals().n) return; if (ordersPaused) return showActionToast(say('Do‘kon hozir buyurtma qabul qilmayapti', 'Магазин временно не принимает заказы'), 'error', 2600);
    const short = lines().find((r) => r.qty > r.left); if (short) { basket(); return showActionToast(`${productName(short.p)}: ${short.left > 0 ? say(`faqat ${short.left} ta bor`, `осталось ${short.left}`) : say('tugagan', 'нет в наличии')}`, 'error', 2800); } unpick(); unbasket(); hidden = true; engine?.steer(0); root.classList.add('is-paying'); doc.documentElement.classList.remove('hl-side'); void openCheckoutForm(); let quiet = 0;
    // To'lov oynasi yopilsa zal o'sha joydan davom etadi, buyurtma berilsa buyurtma sahifasi ochiladi.
    paying = setInterval(() => { if (!root) return stopPay(); if (activePopupModal || selectedOrderModal || doc.querySelector('#modal-container>*')) { quiet = 0; return; } if (++quiet < 4) return; stopPay(); if (!totals().n || currentTab !== 'home' || activePage) return close('go'); hidden = false; root.classList.remove('is-paying'); sideways(); paintCart(); engine?.wake(); }, 200);
  }
  function stopPay() { clearInterval(paying); paying = 0; }

  const css = () => new Promise((ok) => { if (doc.getElementById('hl-css')) return ok(); const l = doc.createElement('link'); l.id = 'hl-css'; l.rel = 'stylesheet'; l.href = './ustore-hall.css?v=2'; l.onload = l.onerror = () => ok(); doc.head.append(l); });
  const script = (src) => new Promise((ok, no) => { const s = doc.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); loadingJs = null; no(new Error('load')); }; doc.head.append(s); });
  const js = () => (loadingJs ||= Promise.all([window.UHallEngine || script('./ustore-hall-3d.min.js?v=3'), window.ULex || script('./ustore-lex.js?v=1')]));

  async function open(opt = {}) {
    preview = opt.preview === true; if (root || !(preview ? enough() : available())) return; await css(); root = doc.createElement('div'); root.id = 'ustore-hall'; root.classList.toggle('is-preview', preview); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', say('3D zal', '3D зал'));
    root.innerHTML = `<div class="hl-stage"></div><header><button type="button" class="hl-round" data-hl="close" aria-label="${say('Zaldan chiqish', 'Выйти из зала')}">${svg('x')}</button><label class="hl-where"><select aria-label="${say('Bo‘lim', 'Отдел')}"></select></label></header>
      <div class="hl-pad" aria-hidden="true"><i></i></div><p class="hl-tip" hidden></p><button type="button" class="hl-bag" data-hl="cart"></button><section class="hl-card" hidden></section><section class="hl-cart" role="dialog" aria-label="${say('Savat', 'Корзина')}" hidden></section>
      <div class="hl-load"><div><b>${esc(shopDisplayName())}</b><span><i></i></span><small>${say('Zal ochilmoqda', 'Зал открывается')}</small></div></div>`;
    const c = UUI.colors(B().style()); root.style.setProperty('--h-p', c.button); root.style.setProperty('--h-on', c.buttonText);
    doc.body.append(root); doc.documentElement.classList.add('hl-open'); try { history.pushState({ ...history.state, hall: 1 }, ''); } catch (_) { /* ruxsat yo'q */ } tgBack()?.show?.(); tgBack()?.onClick?.(onBack); bind(); sideways(); if (side) hint(true); paintCart();
    try { await js(); if (!root) return; zones = plan(); let n = 0; root.querySelector('select').innerHTML = `<option value="" selected disabled hidden>${say('Bo‘limlar', 'Отделы')}</option>${zones.map((z) => { const seen = new Set(), own = z.bays.map((b) => [n++, b.title]).filter(([, t]) => !seen.has(t) && seen.add(t)); return `<optgroup label="${esc(z.name)}">${own.map(([i, t]) => `<option value="${i}">${esc(t)}</option>`).join('')}</optgroup>`; }).join('')}${preview ? '' : `<optgroup label="${say('Kassa', 'Касса')}"><option value="desk">${say('Kassaga borish', 'Идти на кассу')}</option></optgroup>`}`; enter(); } catch (_) { fail(); }
  }
  function enter() {
    engine?.destroy(); engine = null; unpick(); root.classList.add('is-loading'); const bar = root.querySelector('.hl-load i'), made = new Map(), of = (p) => { if (!made.has(p.id)) made.set(p.id, item(p)); return made.get(p.id); }; bar.style.transform = 'scaleX(.05)';
    engine = window.UHallEngine.createHall(root.querySelector('.hl-stage'), { zones: zones.map((z) => ({ name: z.name, bays: z.bays.map((b) => ({ ...b, shelves: b.shelves.map((q) => ({ label: q.label, items: q.items.map(of) })) })) })), shopName: shopDisplayName(), cashier: say('KASSA', 'КАССА'), look: look(), quality: Math.max(tierNow, UUI.lite ? 2 : 0), small: matchMedia('(pointer:coarse)').matches,
      onPick: pick, onProgress: (v) => { bar.style.transform = `scaleX(${Math.max(0.05, v)})`; }, onFail: fail,
      onReady: () => { if (!root) return; root.classList.remove('is-loading'); paintCart(); ready(); }, onFull: paintCart,
      onMove: ({ cashier, tier, gap, walking }) => { tierNow = tier; root?.classList.toggle('at-desk', cashier && totals().n > 0);
        // Tovardan uzoqlashsa ma'lumoti o'zi yopiladi.
        if (picked && !walking) { leave = leave ? Math.min(leave, gap) : gap; if (gap > leave + 0.8) unpick(); } } });
  }
  function tip() { let seen = false; try { seen = localStorage.getItem('ustore:hall-tip') === '1'; localStorage.setItem('ustore:hall-tip', '1'); } catch (_) { /* yopiq rejim */ } if (seen || !root) return; const t = root.querySelector('.hl-tip'); t.textContent = matchMedia('(pointer:coarse)').matches ? say('Doirani suring: yurasiz. Ekranni suring: qaraysiz. Tovarni bossangiz savatga tushadi.', 'Двигайте круг, чтобы идти. Ведите по экрану, чтобы смотреть. Нажмите на товар, и он в корзине.') : say('Yurish: W A S D yoki strelkalar. Burilish: sichqonchani chap yoki o‘ng tomonga olib boring. Tovarni bossangiz savatga tushadi.', 'Идти: W A S D или стрелки. Поворот: ведите мышь влево или вправо. Нажмите на товар, и он в корзине.'); t.hidden = false; setTimeout(() => t.remove(), 5200); }
  // Telefonning "orqaga" tugmasi zaldan chiqaradi, do'kondan emas.
  const tgBack = () => (window.Telegram?.WebApp?.initData ? window.Telegram.WebApp.BackButton : null);
  const onBack = (e) => { if (!root || hidden) return; if (!root.classList.contains('has-info')) return close(true); unpick(); if (e?.type === 'popstate') try { history.pushState({ ...history.state, hall: 1 }, ''); } catch (_) { /* ruxsat yo'q */ } };
  function fail() { close(); showActionToast(say('Bu telefonda zal ochilmadi. Oddiy ko‘rinish ishlayveradi.', 'На этом устройстве зал не открылся. Обычный вид работает.'), 'error', 3500); }
  function close(back) { if (!root) return; if (back !== true && back !== 'go' && history.state?.hall) history.back(); removeEventListener('popstate', onBack); tgBack()?.offClick?.(onBack); tgBack()?.hide?.(); unpick(); stopPay(); hint(false); side = false; removeEventListener('resize', sideways); doc.documentElement.classList.remove('hl-side'); doc.removeEventListener('click', onPanel, true); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); keys.clear(); engine?.destroy(); engine = null; root?.remove(); root = null; hidden = false; picked = null; doc.documentElement.classList.remove('hl-open'); }

  function onKey(e) {
    if (!root || hidden || /SELECT|INPUT|TEXTAREA/.test(doc.activeElement?.tagName || '') && e.key !== 'Escape') return; const k = e.key.toLowerCase(); if (k === 'escape' && e.type === 'keydown') return root.classList.contains('has-cart') ? unbasket() : picked ? unpick() : close();
    if (!/^(arrow|[wasdцфыв]$)/.test(k)) return; e.preventDefault(); if (e.type === 'keydown') keys.add(k); else keys.delete(k); const on = (...a) => a.some((x) => keys.has(x)); if (!engine) return;
    engine.input.y = (on('w', 'ц', 'arrowup') ? 1 : 0) - (on('s', 'ы', 'arrowdown') ? 1 : 0); engine.input.x = (on('d', 'в') ? 1 : 0) - (on('a', 'ф') ? 1 : 0); engine.input.turn = (on('arrowleft') ? 1 : 0) - (on('arrowright') ? 1 : 0); engine.wake();
  }
  /* Telefon: zal yotiq ochiladi. Ekran o'zi burilmasa (aylantirish qulfi yoki iPhone) zalning o'zi 90° buriladi, burilsa oddiy yotiq holatda turadi. */
  let side = false, turned = null;
  function sideways() {
    if (!root) return; if (!paying) { side = matchMedia('(pointer:coarse)').matches && innerHeight > innerWidth && innerWidth < 600; root.classList.toggle('is-side', side); }
    doc.documentElement.classList.toggle('hl-side', side && !paying); if (!side) hint(false); if (!side) menu(false);
  }
  const at = (e) => (side ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
  function hint(show) {
    if (!show) { turned?.remove(); turned = null; return; }
    turned = doc.createElement('div'); turned.id = 'hl-turn'; turned.since = performance.now(); turned.innerHTML = `<div><svg viewBox="0 0 120 120" aria-hidden="true"><rect x="40" y="18" width="40" height="78" rx="8"/><path d="M55 27h10"/></svg><b>${say('Telefonni yonboshlating', 'Поверните телефон')}</b><small>${say('Zal yotiq holatda ochiladi', 'Зал откроется горизонтально')}</small></div>`; doc.body.append(turned);
  }
  const ready = () => { const h = turned; if (h) setTimeout(() => { if (turned === h) hint(false); tip(); }, Math.max(0, 2000 - (performance.now() - h.since))); else tip(); };
  // Burilgan zalda telefonning o'z ro'yxati tik chiqadi, shuning uchun bo'limlar zalning o'z ro'yxatida ko'rsatiladi.
  function menu(show) {
    root?.querySelector('.hl-menu')?.remove(); if (!show) return; const m = doc.createElement('div'); m.className = 'hl-menu';
    m.innerHTML = [...root.querySelectorAll('.hl-where optgroup')].map((g) => `<b>${esc(g.label)}</b>${[...g.children].map((o) => `<button type="button" data-hl="to" data-v="${esc(o.value)}">${esc(o.textContent)}</button>`).join('')}`).join(''); unpick(); unbasket(); root.append(m);
  }
  function goTo(v) { menu(false); unpick(); if (v === 'desk') engine?.goDesk(); else engine?.goBay(Number(v)); }
  function bind() {
    const stage = root.querySelector('.hl-stage'), pad = root.querySelector('.hl-pad'), knob = pad.firstElementChild; let drag = null, stick = null, still = null;
    stage.addEventListener('pointerdown', (e) => { if (drag) return; const p = at(e); menu(false); drag = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now() }; try { stage.setPointerCapture(e.pointerId); } catch (_) { /* eski brauzer */ } });
    stage.addEventListener('pointermove', (e) => { if (drag?.id !== e.pointerId) return; const p = at(e); engine?.turn(p.x - drag.x, p.y - drag.y); drag.x = p.x; drag.y = p.y; });
    // Sichqoncha tepaga borsa yuqori polkaga, pastga borsa pastki polkaga qaraladi (bosish shart emas).
    stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !engine) return; const y = e.clientY / innerHeight * 2 - 1, v = Math.max(0, Math.abs(y) - 0.22) / 0.78; engine.peek(y < 0 ? v * 0.36 : -v * 0.42);
      // Chapga yoki o'ngga borsa o'sha tomonga buriladi: chetga yaqinlashgan sari tezroq. Tovar bosilgach sichqoncha qayta surilguncha joyida turadi.
      if (drag) { still = null; return engine.steer(0); } if (still && Math.hypot(e.clientX - still.x, e.clientY - still.y) < 30) return; still = null; const x = e.clientX / innerWidth * 2 - 1, k = (Math.max(0, Math.abs(x) - 0.3) / 0.7) ** 1.5; engine.steer(Math.sign(x) * k); });
    stage.addEventListener('pointerenter', (e) => { still = { x: e.clientX, y: e.clientY }; }); // oyna yopilganda sichqoncha chetda tursa, zal o'zidan o'zi aylanmaydi
    stage.addEventListener('pointerleave', () => { engine?.peek(0); engine?.steer(0); });
    const up = (e) => { if (drag?.id !== e.pointerId) return; const p = at(e); if (e.type === 'pointerup' && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 9 && performance.now() - drag.t < 450) { unpick(); unbasket(); still = { x: e.clientX, y: e.clientY }; engine?.steer(0); engine?.tap(p.x, p.y); } drag = null; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('wheel', (e) => { e.preventDefault(); if (!engine) return; engine.input.y = e.deltaY < 0 ? 1 : -1; engine.wake(); clearTimeout(stage.t); stage.t = setTimeout(() => { if (engine) engine.input.y = 0; }, 170); }, { passive: false });
    const move = (e) => { if (stick !== e.pointerId || !engine) return; const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; if (side) [x, y] = [y, -x]; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } knob.style.transform = `translate(${x * R * 0.62}px,${y * R * 0.62}px)`; const soft = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88; // yonga surish — burilish: bitta barmoq bilan ham yuriladi
      engine.input.y = -soft(y); engine.input.turn = -soft(x) * 0.95; engine.wake(); };
    pad.addEventListener('pointerdown', (e) => { stick = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (_) { /* eski brauzer */ } root.querySelector('.hl-tip')?.remove(); move(e); }); pad.addEventListener('pointermove', move);
    const off = (e) => { if (stick !== e.pointerId) return; stick = null; knob.style.transform = ''; if (engine) { engine.input.x = engine.input.y = engine.input.turn = 0; } }; pad.addEventListener('pointerup', off); pad.addEventListener('pointercancel', off);
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-hl]'); if (!b) return; const a = b.dataset.hl; if (a === 'close') close(); else if (a === 'unpick') unpick(); else if (a === 'to') goTo(b.dataset.v); else if (a === 'add') add(picked); else if (a === 'less') { const r = lines().find((x) => x.p.id === picked); if (r) { changeCartQty(r.key, -1); paintCart(); sheet(picked); } } else if (a === 'more' && !preview) { details(picked); } else if (a === 'cart') { if (root.classList.contains('at-desk')) pay(); else if (root.classList.contains('has-cart')) unbasket(); else basket(); } else if (a === 'cart-x') unbasket(); else if (a === 'pay') pay(); else if (a === 'qty') { if (b.dataset.pack) changeBundleCartQty(b.dataset.pack, Number(b.dataset.d)); else changeCartQty(b.dataset.key, Number(b.dataset.d)); paintCart(); if (totals().n) basket(); else unbasket(); } });
    root.querySelector('select').addEventListener('change', (e) => { const v = e.target.value; e.target.value = ''; e.target.blur(); goTo(v); });
    root.querySelector('.hl-where').addEventListener('pointerdown', (e) => { if (!side) return; e.preventDefault(); menu(!root.querySelector('.hl-menu')); }); root.querySelector('select').addEventListener('mousedown', (e) => { if (side) e.preventDefault(); }); addEventListener('resize', sideways);
    doc.addEventListener('click', onPanel, true); addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('popstate', onBack);
  }
  // Zal eshigi: bosh sahifada pastda qalqib turadigan kichik tugma. Pastga surilganda yig'iladi, × bosilsa yo'qolmaydi, kichik dumaloq belgi bo'lib qoladi.
  let gate = null, lastY = 0;
  const small = () => { try { return sessionStorage.getItem('ustore:hall-small') === '1'; } catch (_) { return false; } };
  const onScroll = () => { const y = scrollY; if (gate && Math.abs(y - lastY) > 12) { gate.classList.toggle('is-min', y > lastY && y > 120); lastY = y; } };
  function float(show) {
    if (!show || !available()) { if (gate) { gate.remove(); gate = null; removeEventListener('scroll', onScroll); } return; }
    if (gate?.isConnected && gate.lang === uiLang) return; gate?.remove(); removeEventListener('scroll', onScroll);
    gate = doc.createElement('div'); gate.className = `hl-float${small() ? ' is-small' : ''}`; gate.lang = uiLang; lastY = scrollY;
    gate.innerHTML = `<button type="button" class="hl-float-go" data-hall-open aria-label="${say('3D zalga kirish', 'Войти в 3D зал')}"><span class="hl-gate-pic" aria-hidden="true"><i></i><i></i><i></i></span><b>3D<span>&nbsp;${say('zal', 'зал')}</span></b></button><button type="button" class="hl-float-x" aria-label="${say('Kichraytirish', 'Свернуть')}">×</button>`;
    gate.querySelector('.hl-float-x').addEventListener('click', () => { try { sessionStorage.setItem('ustore:hall-small', '1'); } catch (_) { /* yopiq rejim */ } gate?.classList.add('is-small'); });
    doc.body.append(gate); addEventListener('scroll', onScroll, { passive: true });
  }
  doc.addEventListener('click', (e) => { if (e.target.closest?.('[data-hall-open]')) open(); });
  return { setAccess, sale: () => sale, isPaid, enough, available, open, close, float, plan, isOpen: () => !!root, engine: () => engine, until: () => until };
})();
