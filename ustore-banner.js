/* UStorE admin: banner yasash.
   1) O'zim yasayman: tayyor fon + yozuv + tovar. Fon va tovar bitta rasmga yig'iladi, yozuv esa ustida jonli turadi (ikki tilda).
   2) Tayyor rasm: telefon va kompyuter uchun aniq o'lchamga o'zi moslanadi, cho'zilmaydi va kesilib qolmaydi. */
window.UBanner = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => tr(uz, ru), esc = (v) => escapeHtml(v ?? ''), icon = (n) => `<i data-lucide="${n}"></i>`;
  const W = 1600, H = 860, WH = 600, MAX = 3, BASE = './assets/fon/';
  const $ = (s, r = box) => r?.querySelector(s), $$ = (s, r = box) => [...(r?.querySelectorAll(s) || [])];
  const GROUPS = () => [['', say('Hammasi', 'Все')], ['studiya', say('Studiya', 'Студия')], ['bayram', say('Bayram', 'Праздник')], ['chegirma', say('Chegirma', 'Скидки')], ['tabiat', say('Tabiat', 'Природа')], ['sport', say('Sport', 'Спорт')], ['tun', say('Tungi', 'Ночь')], ['milliy', say('Milliy', 'Узоры')], ['uy', say('Uy', 'Дом')], ['mavsum', say('Kuz', 'Осень')]];
  const bgOf = (id) => window.UFon.find((x) => x.id === id) || window.UFon[0];
  const product = (id) => products.find((p) => String(p.id) === String(id));
  let box = null, d = null, tab = 'fon', wide = false, group = '', saving = false, dirty = false, tick = 0;

  /* ================= Rasmlar bilan ishlash ================= */

  const canvasOf = (w, h) => Object.assign(doc.createElement('canvas'), { width: w, height: h });
  const bitmaps = new Map();
  async function bitmap(src) {
    if (bitmaps.has(src)) return bitmaps.get(src);
    const job = (async () => { const blob = typeof src === 'string' ? await fetch(src, src.startsWith(BASE) ? {} : { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('photo_unavailable'); return r.blob(); }) : src; try { return await createImageBitmap(blob); } catch (_) { const i = new Image(); i.src = URL.createObjectURL(blob); await i.decode(); return i; } })();
    bitmaps.set(src, job); job.catch(() => bitmaps.delete(src)); return job;
  }
  // Fonsiz rasmning bo'sh chetlari tashlanadi. Foni bor rasm burchagidan bilinadi.
  const shapes = new Map();
  async function shape(src) {
    if (shapes.has(src)) return shapes.get(src);
    const im = await bitmap(src), w = im.width, h = im.height, k = Math.min(1, 220 / Math.max(w, h)), c = canvasOf(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, c.width, c.height); const a = x.getImageData(0, 0, c.width, c.height).data, at = (X, Y) => a[(Y * c.width + X) * 4 + 3];
    const corners = [at(0, 0), at(c.width - 1, 0), at(0, c.height - 1), at(c.width - 1, c.height - 1)].filter((v) => v < 24).length;
    let l = c.width, t = c.height, r = 0, b = 0; for (let Y = 0; Y < c.height; Y++) for (let X = 0; X < c.width; X++) if (at(X, Y) > 60) { l = Math.min(l, X); r = Math.max(r, X + 1); t = Math.min(t, Y); b = Math.max(b, Y + 1); }
    const clean = corners >= 2 && r > l && b > t, out = { im, clean, x: clean ? l / k : 0, y: clean ? t / k : 0, w: clean ? (r - l) / k : w, h: clean ? (b - t) / k : h };
    shapes.set(src, out); return out;
  }
  const srcOf = (item) => item.file || item.img;
  // Soya: canvas filter eski iPhone'da yo'q, shuning uchun soya kadrdan tashqaridagi nusxadan tushadi.
  function shadow(x, draw, blur, color, alpha) { x.save(); x.globalAlpha = alpha; x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetX = 6000; x.translate(-6000, 0); draw(); x.restore(); }
  const SPOTS = { 1: [[0, 0, 640, 505]], 2: [[-158, 0, 340, 440], [172, 0, 340, 440]], 3: [[0, -20, 330, 450], [-224, 14, 250, 330], [236, 14, 250, 330]] };

  async function paintMade(c, only = null) {
    const x = c.getContext('2d'), bg = bgOf(d.bg), k = c.width / W, back = await bitmap(`${BASE}${only ? 's/' : ''}${bg.id}.webp`);
    x.setTransform(k, 0, 0, k, 0, 0); const flip = d.side === 'r'; x.save(); if (flip) { x.translate(W, 0); x.scale(-1, 1); } x.imageSmoothingQuality = 'high'; x.drawImage(back, 0, 0, W, H); x.restore();
    const list = d.items.slice(0, MAX), ready = [];
    for (const it of list) { try { ready.push(await shape(srcOf(it))); } catch (error) { console.error(error); const now = product(it.id), i = now && window.UBuyer.info(now), other = i && (i.full || i.img); if (other && other !== it.img) { it.img = other; void quick([it]); } ready.push(null); } }
    const place = SPOTS[list.length] || [], cx = flip ? W - bg.x : bg.x;
    ready.forEach((s, i) => {
      if (!s) return; const [dx, dy, mw, mh] = place[i], pad = s.clean ? 0 : 26, f = Math.min((mw - pad * 2) / s.w, (mh - pad * 2) / s.h), w = s.w * f, h = s.h * f, X = cx + dx - w / 2, Y = bg.y + dy - h - pad;
      const body = () => x.drawImage(s.im, s.x, s.y, s.w, s.h, X, Y, w, h);
      if (s.clean) {
        const dark = bg.dark ? 'rgba(0,0,10,1)' : 'rgba(24,18,38,1)';
        shadow(x, () => { x.transform(1, 0, flip ? 0.55 : -0.55, 0.2, (flip ? -0.55 : 0.55) * (bg.y + dy), (bg.y + dy) * 0.8); body(); }, 26 * k, dark, 0.3);
        shadow(x, () => { x.beginPath(); x.ellipse(cx + dx, bg.y + dy - 2, w * 0.43, Math.max(8, w * 0.035), 0, 0, Math.PI * 2); x.fill(); }, 16 * k, dark, 0.55);
        body();
      } else {
        const card = () => { x.beginPath(); const r = 30, a = X - pad, b = Y - pad, ww = w + pad * 2, hh = h + pad * 2; x.moveTo(a + r, b); x.arcTo(a + ww, b, a + ww, b + hh, r); x.arcTo(a + ww, b + hh, a, b + hh, r); x.arcTo(a, b + hh, a, b, r); x.arcTo(a, b, a + ww, b, r); x.closePath(); x.fill(); };
        shadow(x, card, 34 * k, 'rgba(20,16,40,1)', 0.35); x.fillStyle = '#fff'; card(); body();
      }
    });
    return ready;
  }

  // Tayyor rasm: "to'ldirish" yoki "to'liq sig'dirish" (atrofi rasmning o'z rangi bilan yumshoq to'ladi)
  const newView = (im, w, h) => { const loss = 1 - Math.min(im.width / im.height, w / h) / Math.max(im.width / im.height, w / h); return { mode: loss > 0.05 ? 'fit' : 'fill', zoom: 1, x: 0.5, y: 0.5 }; };
  function paintPic(c, im, v) {
    const x = c.getContext('2d'), w = c.width, h = c.height; x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = 'high'; const cover = Math.max(w / im.width, h / im.height);
    if (v.mode === 'fill') { const s = cover * v.zoom, iw = im.width * s, ih = im.height * s; x.drawImage(im, (w - iw) * v.x, (h - ih) * v.y, iw, ih); return; }
    let t = canvasOf(24, 14); t.getContext('2d').drawImage(im, (24 - im.width * cover * 24 / w) / 2, (14 - im.height * cover * 14 / h) / 2, im.width * cover * 24 / w, im.height * cover * 14 / h);
    for (const [a, b] of [[60, 34], [160, 90], [420, 240]]) { const n = canvasOf(a, b), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(t, 0, 0, a, b); t = n; }
    x.drawImage(t, -w * 0.04, -h * 0.04, w * 1.08, h * 1.08); const s = Math.min(w / im.width, h / im.height), iw = im.width * s, ih = im.height * s; x.drawImage(im, (w - iw) / 2, (h - ih) / 2, iw, ih);
  }

  /* ================= Ko'rinish ================= */

  const blank = () => ({ id: null, kind: '', bg: 'studiya1', side: 'l', title: '', subtitle: '', titleRu: '', subtitleRu: '', btn: '', btnRu: '', badge: '', items: [], targetType: 'NONE', targetProductId: '', targetCategoryId: '', targetUrl: '', targetBundleId: '', targetPromotionId: '', startsAt: '', endsAt: '', isActive: true, touched: false, pic: null, views: null, imageUrl: '', imageWideUrl: '' });
  function from(b) {
    const g = b.design; return { ...blank(), ...Object.fromEntries(['id', 'targetType', 'imageUrl', 'imageWideUrl'].map((k) => [k, b[k] || ''])), kind: g ? 'made' : 'pic', bg: g?.bg || 'studiya1', side: g?.side === 'r' ? 'r' : 'l', title: b.title || '', subtitle: b.subtitle || '', btn: b.ctaText || '', titleRu: g?.titleRu || '', subtitleRu: g?.subtitleRu || '', btnRu: g?.btnRu || '', badge: g?.badge || '', items: (g?.items || []).map((x) => ({ id: x.id, img: x.img })),
      targetProductId: b.targetProductId || '', targetCategoryId: b.targetCategoryId || '', targetUrl: b.targetUrl || '', targetBundleId: b.targetBundleId || '', targetPromotionId: b.targetPromotionId || '', startsAt: b.startsAt?.slice(0, 10) || '', endsAt: b.endsAt?.slice(0, 10) || '', isActive: b.isActive !== false, touched: true };
  }
  const design = () => ({ v: 1, bg: d.bg, side: d.side, titleRu: d.titleRu.trim() || null, subtitleRu: d.subtitleRu.trim() || null, btnRu: d.btnRu.trim() || null, badge: d.badge, ink: bgOf(d.bg).ink, shade: bgOf(d.bg).shade, items: d.items.map((x) => ({ id: x.id, img: x.url || x.img })) });
  const TABS = () => (d.kind === 'made' ? [['fon', say('Fon', 'Фон')], ['yozuv', say('Yozuv', 'Текст')], ['tovar', say('Tovar', 'Товар')], ['havola', say('Bosilsa', 'Переход')]] : [['rasm', say('Rasm', 'Фото')], ['havola', say('Bosilsa', 'Переход')]]);

  function frame() {
    if (!d.kind) return `<div class="bn-ways"><button type="button" data-bn="kind" data-v="made"><img src="${BASE}s/yangiyil4.webp" alt=""><b>${say('O‘zim yasayman', 'Сделаю сам')}</b><small>${say('Fon, yozuv va tovar tanlaysiz', 'Фон, текст и товар')}</small></button><button type="button" data-bn="kind" data-v="pic"><span class="bn-up">${icon('image-up')}</span><b>${say('Tayyor rasm bor', 'Есть готовая картинка')}</b><small>${say('Yuklaysiz, o‘zi moslanadi', 'Загрузите, подгоним сами')}</small></button></div>`;
    return `<div class="bn-look"><div class="bn-stage" ${UUI.scope(window.UBuyer.style(), window.UBuyer.ownColors())}></div><div class="bn-dev" role="group"><button type="button" data-bn="dev" data-v="" aria-pressed="${!wide}">${icon('smartphone')}${say('Telefon', 'Телефон')}</button><button type="button" data-bn="dev" data-v="1" aria-pressed="${wide}">${icon('monitor')}${say('Kompyuter', 'Компьютер')}</button></div></div>
      <div class="bn-side"><div class="bn-tabs" role="tablist">${TABS().map(([k, l]) => `<button type="button" role="tab" data-bn="tab" data-v="${k}" aria-selected="${k === tab}">${l}${k === 'tovar' && d.items.length ? `<i>${d.items.length}</i>` : ''}</button>`).join('')}</div><div class="bn-body"></div></div>`;
  }
  const field = (k, label, max, hint = '') => `<label class="gd-field"><span>${label}</span><input type="text" data-f="${k}" maxlength="${max}" value="${esc(d[k])}" placeholder="${hint}"></label>`;
  const chips = (key, list, now) => `<div class="bn-chips">${list.map(([v, l]) => `<button type="button" data-bn="${key}" data-v="${v}" aria-pressed="${v === now}">${l}</button>`).join('')}</div>`;

  const BODY = {
    fon: () => `<div class="bn-groups">${chips('group', GROUPS().filter(([g]) => !g || window.UFon.some((x) => x.group === g)), group)}</div><div class="bn-fons">${window.UFon.filter((x) => !group || x.group === group).map((x) => `<button type="button" data-bn="bg" data-v="${x.id}" aria-pressed="${x.id === d.bg}" aria-label="${x.id}"><img src="${BASE}s/${x.id}.webp" alt="" loading="lazy" decoding="async" width="320" height="172"></button>`).join('')}</div>`,
    yozuv: () => `${field('title', say('Katta yozuv', 'Заголовок'), 60, say('Yangi mavsum', 'Новый сезон'))}${field('subtitle', say('Kichik yozuv', 'Подпись'), 90, say('Kurtka va shapkalar', 'Куртки и шапки'))}${field('btn', say('Tugma', 'Кнопка'), 24, say('Ko‘rish', 'Смотреть'))}
      <div class="gd-field"><span>${say('Yozuv joyi', 'Место текста')}</span>${chips('side', [['l', say('Chapda', 'Слева')], ['r', say('O‘ngda', 'Справа')]], d.side)}</div>
      <details class="bn-more"${d.titleRu || d.subtitleRu || d.btnRu ? ' open' : ''}><summary>${say('Ruscha yozuvi', 'Текст на русском')}${icon('chevron-down')}</summary>${field('titleRu', say('Katta yozuv', 'Заголовок'), 60)}${field('subtitleRu', say('Kichik yozuv', 'Подпись'), 90)}${field('btnRu', say('Tugma', 'Кнопка'), 24)}</details>`,
    tovar: () => { const raw = d.items.filter((x) => x.raw && !x.keep), p = product(d.items[0]?.id); return `<div class="bn-items">${d.items.map((x, i) => `<div class="bn-item${x.raw ? ' is-raw' : ''}"><span><img src="${esc(x.preview || x.img)}" alt="" referrerpolicy="no-referrer"></span><b>${esc(productName(product(x.id)) || say('Tovar', 'Товар'))}</b><button type="button" data-bn="drop" data-v="${i}" aria-label="${say('Olib tashlash', 'Убрать')}">${icon('x')}</button></div>`).join('')}${d.items.length < MAX ? `<button type="button" class="bn-add" data-bn="add">${icon('plus')}<b>${say('Tovar qo‘shish', 'Добавить товар')}</b></button>` : ''}</div>
      ${raw.length ? `<div class="bn-tip">${icon('scissors')}<p><b>${say('Avval fonini kesib oling', 'Сначала уберите фон')}</b><small>${say('Kesilgan tovar bannerda chiroyli turadi', 'Без фона товар смотрится красивее')}</small></p><div><button type="button" class="gd-quiet" data-bn="keep">${say('Shunday qolsin', 'Оставить так')}</button><button type="button" class="gd-save" data-bn="cut">${say('Kesish', 'Убрать фон')}</button></div></div>` : d.items.some((x) => x.raw) ? `<button type="button" class="gd-quiet" data-bn="cut">${icon('scissors')}${say('Fonini kesish', 'Убрать фон')}</button>` : ''}
      ${p ? `<div class="gd-field"><span>${say('Belgi', 'Значок')}</span>${chips('badge', [['', say('Yo‘q', 'Нет')], ['price', say('Narxi', 'Цена')], ...(window.UBuyer.info(p).off || d.badge === 'off' ? [['off', say('Chegirmasi', 'Скидка')]] : [])], d.badge)}</div>` : ''}`; },
    rasm: () => `<div class="bn-size"><b>1600 × 860</b><span>${say('piksel, eng aniq o‘lcham', 'пикселей, точный размер')}</span></div><p class="bn-soft">${say('Boshqa o‘lcham ham bo‘ladi: rasm cho‘zilmaydi, hech joyi kesilib qolmaydi.', 'Подойдёт и другой размер: картинка не растянется и не обрежется.')}</p>
      <label class="gd-save bn-file">${icon('image-up')}${d.pic || d.imageUrl ? say('Boshqa rasm', 'Другая картинка') : say('Rasm tanlash', 'Выбрать картинку')}<input type="file" accept="image/*" data-bn-file></label>
      <label class="gd-field"><input type="url" id="banner-image-url" inputmode="url" placeholder="${say('yoki rasm havolasi: https://', 'или ссылка на картинку: https://')}"></label>
      ${d.pic ? `<div class="gd-field"><span>${wide ? say('Kompyuterda', 'На компьютере') : say('Telefonda', 'На телефоне')}</span>${chips('mode', [['fit', say('To‘liq ko‘rinsin', 'Показать целиком')], ['fill', say('To‘ldirsin', 'Заполнить')]], view().mode)}</div>${view().mode === 'fill' ? `<label class="bn-zoom">${icon('zoom-in')}<input type="range" min="1" max="3" step="0.02" value="${view().zoom}" data-bn-zoom aria-label="${say('Kattalashtirish', 'Масштаб')}"></label><p class="bn-soft">${say('Rasmni barmoq bilan suring', 'Двигайте картинку пальцем')}</p>` : ''}` : ''}`,
    havola: () => { const T = [['NONE', say('Hech narsa', 'Ничего')], ['PRODUCT', say('Tovar', 'Товар')], ['CATEGORY', say('Katalog', 'Каталог')], ['BUNDLE', say('To‘plam', 'Набор')], ['PROMOTION', say('Promo-kod', 'Промокод')], ['URL', say('Havola', 'Ссылка')]], t = d.targetType, open2 = (k, name) => `<button type="button" class="gd-select" data-bn="pick" data-v="${k}"><span>${esc(name || say('Tanlang', 'Выберите'))}</span>${icon('chevron-right')}</button>`;
      const pick = t === 'PRODUCT' ? open2('PRODUCT', d.targetProductId && productName(product(d.targetProductId))) : t === 'CATEGORY' ? open2('CATEGORY', d.targetCategoryId && categoryName(categories.find((c) => String(c.id) === String(d.targetCategoryId)))) : t === 'URL' ? `<label class="gd-field"><input type="url" data-f="targetUrl" value="${esc(d.targetUrl)}" placeholder="https://"></label>`
        : t === 'BUNDLE' || t === 'PROMOTION' ? ((l, k) => (l.length ? `<select class="gd-select" data-f="${k}"><option value="">${say('Tanlang', 'Выберите')}</option>${l.map((x) => `<option value="${esc(x.id)}"${String(x.id) === String(d[k]) ? ' selected' : ''}>${esc(x.name || x.code)}</option>`).join('')}</select>` : `<p class="bn-soft">${say('Hali yo‘q', 'Пока нет')}</p>`))(t === 'BUNDLE' ? bundleList : promoList, t === 'BUNDLE' ? 'targetBundleId' : 'targetPromotionId') : '';
      return `<div class="gd-field"><span>${say('Bosilganda ochiladi', 'При нажатии откроется')}</span>${chips('target', T, t)}</div>${pick}<div class="bn-dates"><label class="gd-field"><span>${say('Boshlanishi', 'Начало')}</span><input type="date" data-f="startsAt" value="${esc(d.startsAt)}"></label><label class="gd-field"><span>${say('Tugashi', 'Конец')}</span><input type="date" data-f="endsAt" value="${esc(d.endsAt)}"></label></div>
      <button type="button" class="bn-switch" role="switch" aria-checked="${d.isActive}" data-bn="active"><b>${say('Do‘konda ko‘rinsin', 'Показывать в магазине')}</b><i></i></button>`; },
  };
  const view = () => d.views[wide ? 'wide' : 'phone'];

  function draw() {
    if (!box) return;
    const old = doc.activeElement; $('.bn-main').innerHTML = frame(); $('.bn-main').className = `bn-main${d.kind ? '' : ' is-start'}`; $('header h3').textContent = d.id ? say('Banner', 'Баннер') : say('Yangi banner', 'Новый баннер'); $('footer').hidden = !d.kind; void old;
    if (d.kind) { body(); stage(); } safeCreateIcons();
  }
  function body() { const b = $('.bn-body'); if (!b) return; const top = b.scrollTop, same = b.dataset.tab === tab; b.innerHTML = BODY[tab](); b.dataset.tab = tab; b.scrollTop = same ? top : 0; $$('.bn-tabs button').forEach((x) => x.setAttribute('aria-selected', x.dataset.v === tab)); const n = $('.bn-tabs [data-v="tovar"]'); if (n) n.innerHTML = `${say('Tovar', 'Товар')}${d.items.length ? `<i>${d.items.length}</i>` : ''}`; safeCreateIcons(); }

  // Namuna do'kondagi bannerning o'zi: o'sha kod, o'sha shrift. Faqat rasm o'rnida canvas turadi.
  function stage() {
    const host = $('.bn-stage'); if (!host) return; const c = canvasOf(d.kind === 'pic' && wide ? 1000 : 1000, d.kind === 'pic' && wide ? 375 : 538), now = ++tick;
    const fake = d.kind === 'made' ? { id: 'x', mode: 'TEMPLATE', imageUrl: '', title: d.title, subtitle: d.subtitle, ctaText: d.btn, design: { ...design(), ...Object.fromEntries(['titleRu', 'subtitleRu', 'btnRu'].map((k) => [k, d[k]])) } } : { id: 'x', mode: 'IMAGE', imageUrl: d.pic ? '' : (wide && d.imageWideUrl) || d.imageUrl, imageWideUrl: 'x' };
    if (d.kind === 'pic' && !d.pic && !d.imageUrl) { host.innerHTML = `<div class="u-banner bn-empty${wide ? ' is-wide' : ''}">${icon('image')}<b>1600 × 860</b></div>`; safeCreateIcons(); return; }
    const keep = $('canvas', host); const tmp = doc.createElement('div'); tmp.innerHTML = window.UHomes.banner(fake, true); const el = tmp.firstElementChild; el.classList.toggle('bn-wide', wide); el.removeAttribute('data-u'); el.tabIndex = -1;
    if (d.kind === 'made' || d.pic) { const pic = $('picture', el); if (keep) pic.replaceWith(keep); else pic.replaceWith(c); } else { $('picture', el).innerHTML = `<img src="${esc(fake.imageUrl)}" alt="">`; }
    host.replaceChildren(el);
    if (d.kind === 'made') paintMade(c).then((ready) => { if (now !== tick || !box) return; $('canvas', host)?.replaceWith(c); let news = false; d.items.forEach((x, i) => { const raw = !!ready[i] && !ready[i].clean; if (x.raw !== raw) { x.raw = raw; news = true; } x.bad = !ready[i]; }); if (news && tab === 'tovar') body(); }).catch((error) => { console.error(error); });
    else if (d.pic) { paintPic(c, d.pic, view()); $('canvas', host)?.replaceWith(c); }
  }
  let later = 0; const soon = () => { cancelAnimationFrame(later); later = requestAnimationFrame(stage); };

  /* ================= Tovar va katalog tanlash ================= */

  function pick(kind, many, done) {
    const over = doc.createElement('div'); over.className = 'bn-over'; const chosen = new Map(), room = MAX - d.items.length;
    over.innerHTML = `<section role="dialog" aria-label="${kind === 'CATEGORY' ? say('Katalog', 'Каталог') : say('Tovar', 'Товар')}"><div class="gd-top"><label class="gd-search">${icon('search')}<input type="search" placeholder="${kind === 'CATEGORY' ? say('Katalog', 'Каталог') : say('Tovar', 'Товар')}"></label><button type="button" class="gd-more" data-x aria-label="${say('Yopish', 'Закрыть')}">${icon('x')}</button></div><div class="bn-list"></div>${many ? `<button type="button" class="gd-save" data-ok></button>` : ''}</section>`;
    const paint = () => { const q = $('input', over).value.trim(), low = q.toLowerCase(); const list = kind === 'CATEGORY' ? categories.filter((c) => !q || categoryName(c).toLowerCase().includes(low)) : (q ? searchProducts(q) : products).filter((p) => p.isVisible !== false && window.UBuyer.info(p).img && !d.items.some((x) => many && String(x.id) === String(p.id)));
      $('.bn-list', over).innerHTML = list.slice(0, 80).map((x) => (kind === 'CATEGORY' ? `<button type="button" data-id="${esc(x.id)}"><b>${esc(categoryName(x))}</b></button>` : `<button type="button" data-id="${esc(x.id)}" aria-pressed="${chosen.has(String(x.id))}"><img src="${esc(window.UBuyer.info(x).img)}" alt="" loading="lazy" referrerpolicy="no-referrer"><b>${esc(productName(x))}</b>${icon('check')}</button>`)).join('') || `<p class="bn-soft">${say('Topilmadi', 'Не найдено')}</p>`; const ok = $('[data-ok]', over); if (ok) { ok.disabled = !chosen.size; ok.textContent = chosen.size ? say(`Qo‘shish · ${chosen.size}`, `Добавить · ${chosen.size}`) : say(`${room} tagacha tanlang`, `Выберите до ${room}`); } safeCreateIcons(); };
    over.addEventListener('click', (e) => { if (e.target === over || e.target.closest('[data-x]')) return over.remove(); if (e.target.closest('[data-ok]')) { over.remove(); return done([...chosen.values()]); } const b = e.target.closest('[data-id]'); if (!b) return; const x = (kind === 'CATEGORY' ? categories : products).find((y) => String(y.id) === b.dataset.id); if (!many) { over.remove(); return done([x]); } const k = String(x.id); if (chosen.has(k)) chosen.delete(k); else if (chosen.size < room) chosen.set(k, x); b.setAttribute('aria-pressed', chosen.has(k)); const ok = $('[data-ok]', over); ok.disabled = !chosen.size; ok.textContent = chosen.size ? say(`Qo‘shish · ${chosen.size}`, `Добавить · ${chosen.size}`) : say(`${room} tagacha tanlang`, `Выберите до ${room}`); });
    $('input', over).addEventListener('input', paint); box.append(over); paint();
  }
  // Egasi o'zi tanlamaguncha: bitta tovar bo'lsa o'sha tovar, bir katalogdan bo'lsa o'sha katalog ochiladi.
  function guess() { if (d.touched) return; const l = d.items.map((x) => product(x.id)).filter(Boolean), cat = l[0]?.categoryId; d.targetType = l.length === 1 ? 'PRODUCT' : l.length && cat && l.every((p) => p.categoryId === cat) ? 'CATEGORY' : 'NONE'; d.targetProductId = l.length === 1 ? l[0].id : ''; d.targetCategoryId = d.targetType === 'CATEGORY' ? cat : ''; }
  // Oq fonli rasm so'ramasdan darrov kesiladi. Murakkab fonli rasmga esa kesish tavsiya qilinadi.
  async function quick(list) { let any = false; for (const x of list) { const f = await window.UPlain?.file(x.img, 1000).catch(() => null); if (f && box && d.items.includes(x)) { Object.assign(x, { file: f, preview: URL.createObjectURL(f), raw: false }); any = true; } } if (any && box) { if (tab === 'tovar') body(); stage(); } }
  function cut() {
    const list = d.items.map((x, i) => ({ id: i, url: x.img, raw: x.raw })).filter((x) => x.raw); if (!list.length || !window.UCutout) return;
    window.UCutout.bulk(list, (out) => { if (!box) return; for (const { id, file } of out) { const x = d.items[id]; if (!x) continue; if (x.preview) URL.revokeObjectURL(x.preview); Object.assign(x, { file, preview: URL.createObjectURL(file), raw: false, url: '' }); } dirty = true; body(); stage(); });
  }

  /* ================= Saqlash ================= */

  const toFile = (c, name, q = 0.82) => new Promise((ok, no) => c.toBlob((b) => { if (!b) return no(new Error('encode_failed')); if (b.type === 'image/webp') return ok(new File([b], `${name}.webp`, { type: b.type })); c.toBlob((j) => (j ? ok(new File([j], `${name}.jpg`, { type: 'image/jpeg' })) : no(new Error('encode_failed'))), 'image/jpeg', 0.86); }, 'image/webp', q));
  async function small(file) { const s = await shape(file), k = Math.min(1, 900 / Math.max(s.w, s.h)), c = canvasOf(Math.round(s.w * k), Math.round(s.h * k)); c.getContext('2d').drawImage(s.im, s.x, s.y, s.w, s.h, 0, 0, c.width, c.height); const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86)); return new File([b], b.type === 'image/webp' ? 'cut.webp' : 'cut.png', { type: b.type }); }
  const send = (file) => uploadImageSnapshot({ file }, null, true);
  function problem() {
    if (d.kind === 'pic' && !d.pic && !d.imageUrl) return [say('Rasm tanlang', 'Выберите картинку'), 'rasm']; if (d.kind === 'made' && !d.title.trim() && !d.items.length) return [say('Yozuv yoki tovar qo‘shing', 'Добавьте текст или товар'), 'yozuv'];
    const need = { PRODUCT: 'targetProductId', CATEGORY: 'targetCategoryId', BUNDLE: 'targetBundleId', PROMOTION: 'targetPromotionId', URL: 'targetUrl' }[d.targetType]; if (need && !String(d[need]).trim()) return [say('Nima ochilishini tanlang', 'Выберите, что откроется'), 'havola'];
    if (d.targetType === 'URL') { try { if (!/^https?:$/.test(new URL(d.targetUrl.trim()).protocol)) throw 0; } catch (_) { return [say('Havola https:// bilan boshlansin', 'Ссылка должна начинаться с https://'), 'havola']; } }
    return d.startsAt && d.endsAt && d.endsAt < d.startsAt ? [say('Tugash sanasi oldinroq turibdi', 'Дата конца раньше начала'), 'havola'] : null;
  }
  async function save() {
    if (saving) return; const bad = problem(); if (bad) { tab = bad[1]; body(); return showActionToast(bad[0], 'error', 2200); }
    saving = true; const btn = $('[data-bn="save"]'); btn.disabled = true; btn.textContent = say('Saqlanmoqda…', 'Сохраняем…');
    try {
      const put = { mode: d.kind === 'made' ? 'TEMPLATE' : 'IMAGE', title: d.title.trim() || null, subtitle: d.subtitle.trim() || null, ctaText: d.btn.trim() || null, targetType: d.targetType, targetProductId: d.targetProductId || null, targetCategoryId: d.targetCategoryId || null, targetUrl: d.targetUrl.trim() || null, targetBundleId: d.targetBundleId || null, targetPromotionId: d.targetPromotionId || null, startsAt: d.startsAt || null, endsAt: d.endsAt || null, isActive: d.isActive };
      if (d.kind === 'made') {
        const c = canvasOf(W, H); await paintMade(c); put.imageUrl = await send(await toFile(c, 'banner'));
        for (const x of d.items) if (x.file && !x.url) x.url = await send(await small(x.file));
        put.design = design(); put.imageWideUrl = null;
      } else if (d.pic) {
        const a = canvasOf(W, H), b = canvasOf(W, WH); paintPic(a, d.pic, d.views.phone); paintPic(b, d.pic, d.views.wide); put.design = null; put.imageUrl = await send(await toFile(a, 'banner')); put.imageWideUrl = await send(await toFile(b, 'banner-keng'));
      } else { put.imageUrl = d.imageUrl; put.imageWideUrl = d.imageWideUrl || null; put.design = null; }
      if (d.id) await callApi('banner_update', { id: d.id, ...put }); else { await loadBannerListLazy(true); const last = Math.max(-1, ...bannerList.map((b) => Number(b.sortOrder) || 0)); await callApi('banner_create', { ...put, sortOrder: last + 1 }); }
      dirty = false; close(); showActionToast(say('Banner tayyor', 'Баннер готов'), 'success', 1800); await loadBannerListLazy(true); window.UDesk?.reload?.();
    } catch (error) {
      console.error(error); showActionToast(/limit/.test(error?.message) ? say('10 ta banner bor. Bittasini o‘chiring', 'Уже 10 баннеров. Удалите один') : say('Saqlanmadi. Qayta bosing', 'Не сохранено. Нажмите ещё раз'), 'error', 2600);
      if (btn.isConnected) { btn.disabled = false; btn.textContent = say('Saqlash', 'Сохранить'); }
    } finally { saving = false; }
  }

  /* ================= Oyna ================= */

  function close() { if (!box) return; box.remove(); box = null; d?.items.forEach((x) => x.preview && URL.revokeObjectURL(x.preview)); d = null; bitmaps.clear(); shapes.clear(); doc.documentElement.classList.remove('gd-lock'); }
  async function leave() { if (dirty && !(await fcConfirm(say('Chiqasizmi?', 'Выйти?'), say('Banner saqlanmaydi.', 'Баннер не сохранится.')))) return; close(); }
  async function takeFile(file) {
    if (!file) return; try { d.pic = await bitmap(file); d.views = { phone: newView(d.pic, W, H), wide: newView(d.pic, W, WH) }; dirty = true; body(); stage(); } catch (error) { console.error(error); showActionToast(say('Bu rasm ochilmadi', 'Картинка не открылась'), 'error', 2200); }
  }
  // Havola: rasm ochilsa moslab olamiz, begona sayt ruxsat bermasa havolaning o'zi qoladi.
  async function takeLink(url) {
    if (!url) return; if (!validateExternalImageUrl(url)) return showActionToast(say('Havola https:// bilan boshlansin', 'Ссылка должна начинаться с https://'), 'error', 2200);
    try { const reply = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (!reply.ok) throw new Error('photo_unavailable'); await takeFile(await reply.blob()); } catch (_) { d.pic = null; d.imageUrl = url; d.imageWideUrl = ''; dirty = true; body(); stage(); }
  }
  function click(e) {
    const b = e.target.closest('[data-bn]'); if (!b || saving) return; const k = b.dataset.bn, v = b.dataset.v; if (!['tab', 'dev', 'group', 'close', 'save'].includes(k)) dirty = true;
    if (k === 'close') return void leave(); if (k === 'save') return void save();
    if (k === 'kind') { d.kind = v; dirty = false; tab = v === 'made' ? 'fon' : 'rasm'; return draw(); }
    if (k === 'tab') { tab = v; return body(); }
    if (k === 'dev') { wide = !!v; $$('.bn-dev button').forEach((x) => x.setAttribute('aria-pressed', x === b)); if (tab === 'rasm') body(); return stage(); }
    if (k === 'group') { group = v; return body(); }
    if (k === 'bg') { d.bg = v; $$('[data-bn="bg"]').forEach((x) => x.setAttribute('aria-pressed', x === b)); return stage(); }
    if (k === 'side' || k === 'badge') { d[k] = v; body(); return stage(); }
    if (k === 'mode') { view().mode = v; body(); return stage(); }
    if (k === 'target') { d.targetType = v; d.touched = true; return body(); }
    if (k === 'pick') return pick(v, false, ([x]) => { d.touched = true; d[v === 'PRODUCT' ? 'targetProductId' : 'targetCategoryId'] = x.id; body(); });
    if (k === 'add') return pick('PRODUCT', true, (l) => { const fresh = l.map((p) => { const i = window.UBuyer.info(p); return { id: p.id, img: i.full || i.img }; }); d.items.push(...fresh); guess(); body(); stage(); void quick(fresh); });
    if (k === 'drop') { d.items.splice(Number(v), 1); if (!d.items.length) d.badge = ''; guess(); body(); return stage(); }
    if (k === 'keep') { d.items.forEach((x) => { x.keep = true; }); return body(); }
    if (k === 'cut') return cut();
    if (k === 'active') { d.isActive = !d.isActive; b.setAttribute('aria-checked', d.isActive); }
  }
  function input(e) {
    const t = e.target; if (t.dataset.f) { d[t.dataset.f] = t.value; dirty = true; if (/^target/.test(t.dataset.f)) d.touched = true; else if (!/At$/.test(t.dataset.f)) soon(); }
    else if (t.matches('[data-bn-zoom]')) { view().zoom = Number(t.value); dirty = true; soon(); }
  }
  function drag(e) {
    if (d?.kind !== 'pic' || !d.pic || view().mode !== 'fill' || !e.target.closest('.bn-stage')) return; e.preventDefault(); const host = $('.bn-stage'), r = host.getBoundingClientRect(), v = view(), x0 = e.clientX, y0 = e.clientY, a = v.x, b = v.y, w = 1000, h = wide ? 375 : 538, s = Math.max(w / d.pic.width, h / d.pic.height) * v.zoom, fx = d.pic.width * s - w, fy = d.pic.height * s - h;
    const move = (m) => { const k = w / r.width; v.x = fx > 1 ? Math.min(1, Math.max(0, a - (m.clientX - x0) * k / fx)) : 0.5; v.y = fy > 1 ? Math.min(1, Math.max(0, b - (m.clientY - y0) * k / fy)) : 0.5; dirty = true; soon(); }, up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function open(id) {
    if (!(isUserAnAdmin && isAdminMode && hasPermission('marketing.manage'))) return; const old = id && bannerList.find((b) => String(b.id) === String(id));
    if (!old && bannerList.length >= 10) return showActionToast(say('10 ta banner bor. Bittasini o‘chiring', 'Уже 10 баннеров. Удалите один'), 'error', 2600);
    close(); d = old ? from(old) : blank(); tab = d.kind === 'pic' ? 'rasm' : old ? 'yozuv' : 'fon'; wide = false; group = ''; dirty = false; saving = false;
    box = doc.createElement('div'); box.id = 'bn'; box.className = 'gd'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<header><button type="button" class="gd-more" data-bn="close" aria-label="${say('Yopish', 'Закрыть')}">${icon('x')}</button><h3></h3></header><div class="bn-main"></div><footer><button type="button" class="gd-save" data-bn="save">${say('Saqlash', 'Сохранить')}</button></footer>`;
    box.addEventListener('click', click); box.addEventListener('input', input); box.addEventListener('pointerdown', drag); box.addEventListener('change', (e) => { if (e.target.matches('[data-bn-file]')) { const f = e.target.files?.[0]; e.target.value = ''; void takeFile(f); } else if (e.target.id === 'banner-image-url') void takeLink(e.target.value.trim()); }); box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const o = $('.bn-over'); if (o) o.remove(); else void leave(); } });
    doc.body.append(box); doc.documentElement.classList.add('gd-lock'); draw(); $('[data-bn="close"]').focus({ preventScroll: true });
    if (!bannerListLoaded) loadBannerListLazy(); Promise.all([loadBundleListLazy(), loadPromoListLazy()]).then(() => { if (box && tab === 'havola' && d.kind) body(); }).catch(() => {});
  }
  return { open, close, isOpen: () => !!box, state: () => d };
})();
