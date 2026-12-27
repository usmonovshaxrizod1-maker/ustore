/* UStorE: 21 ta bosh sahifa (beshtasi ustore-worlds.js'da). Har biri istalgan mos ko'rinishda (ustore-ui.js) chiziladi.
   Umumiy qismlar tepada: avtomatik banner, kun tovari, soat, almashinuvchi blok, uzluksiz tovarlar. */
window.UHomes = (() => {
  'use strict';
  const B = () => window.UBuyer, doc = document, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const say = (uz, ru) => tr(uz, ru), esc = (v) => escapeHtml(v ?? '');
  let timers = [], watchers = [], offs = [];
  const every = (ms, fn) => timers.push(setInterval(() => { if (!doc.hidden && !$('#u-product') && !$('#u-find') && !doc.documentElement.classList.contains('hl-open')) fn(); }, ms));
  const on = (el, name, fn, opt) => { el.addEventListener(name, fn, opt); offs.push(() => el.removeEventListener(name, fn, opt)); };
  function stop() { window.URail?.stop(); window.UWorlds?.stop(); timers.forEach(clearInterval); watchers.forEach((w) => w.disconnect()); offs.forEach((f) => f()); timers = []; watchers = []; offs = []; }

  /* ================= Umumiy bo'laklar ================= */

  const info = (p) => B().info(p), pic = (src, size, eager) => { const c = src && window.UPlain ? window.UPlain.got(src) : ''; return c ? B().pic(c, size, eager).replace('<img ', '<img class="is-cut" ') : c === undefined ? B().pic(src, size, eager).replace('<img ', `<img data-cut-from="${esc(src)}" `) : B().pic(src, size, eager); }, ico = (n) => B().ico(n);
  const cta = (p, wide = true) => `<div class="u-buy${wide ? ' is-wide' : ''}" data-buy="${esc(p.id)}">${B().buyHtml(p, wide)}</div>`;
  const catName = (p) => { const c = categories.find((x) => x.id === p.categoryId); return c ? categoryName(c) : ''; };
  const open = (p) => `data-u="open" data-id="${esc(p.id)}"`;
  const goCat = (c) => `data-u="cat" data-id="${esc(c.id)}"`;
  const act = (h, more = '') => `data-u="home" data-h="${h}" ${more}`;
  const sec = (title, body, link = '', cls = '') => `<section class="u-sec ${cls}">${B().head(title, link)}${body}</section>`;
  const rail = (list) => B().rail(list);
  const shot = (src, size = 160, eager = false) => `<span class="u-shot">${pic(src, size, eager)}</span>`;
  const burst = (x) => (x.off ? `<em class="u-burst">−${x.off}%</em>` : '');
  const shots = (list, n = 3, size = 160) => list.filter((p) => info(p).img).slice(0, n).map((p) => shot(info(p).img, size)).join('');
  const maxOff = (d) => (d.sale[0] ? info(d.sale[0]).off : 0);
  const saleRail = (d) => (d.sale.length > 2 ? sec(say('Chegirmada', 'Скидки'), rail(d.sale.slice(0, 10)), 'data-u="sale"', 'is-sale') : '');
  const freshRail = (d) => (d.fresh.length > 3 ? sec(say('Yangi kelganlar', 'Новинки'), rail(d.fresh.slice(0, 10)), 'data-u="new"') : '');

  // Kataloglar: har sahifada o'z shakli bor. Soni nechta bo'lsa ham qator to'ladi, ko'pi yonga suriladi.
  const SHAPE = {
    arch: (c) => `<button type="button" class="c-arch" ${goCat(c)}>${shot(c.img)}<b>${esc(c.name)}</b></button>`,
    stack: (c) => `<button type="button" class="c-stack h-box" ${goCat(c)}><span class="c-heads">${shots(c.items, 3, 64) || shot(c.img, 64)}</span><b>${esc(c.name)}</b><small>${c.count}</small></button>`,
    coupon: (c, i) => `<button type="button" class="c-coupon tn${i % 4 + 1}" ${goCat(c)}><b>${esc(c.name)}</b><small>${c.count} ${say('ta', 'шт')}</small>${shot(c.img, 96)}</button>`,
    pill: (c) => `<button type="button" class="c-pill h-box" ${goCat(c)}>${shot(c.img, 72)}<b>${esc(c.name)}</b></button>`,
    corner: (c) => `<button type="button" class="c-corner h-box" ${goCat(c)}><b>${esc(c.name)}</b>${shot(c.img, 120)}</button>`,
    words: (c) => `<button type="button" class="c-word" ${goCat(c)}><b>${esc(c.name)}</b><small>${c.count}</small>${shot(c.img, 96)}</button>`,
    count: (c) => `<button type="button" class="c-count h-box" ${goCat(c)}>${shot(c.img, 72)}<span><b>${esc(c.name)}</b><small>${c.count} ${say('ta', 'шт')}</small></span></button>`,
    strip: (c) => `<button type="button" class="c-strip h-box" ${goCat(c)}><b>${esc(c.name)}</b>${shot(c.img, 110)}</button>`,
    tab: (c, i) => `<button type="button" class="c-tab" ${goCat(c)}><i class="tn${i % 4 + 1}">${shot(c.img, 64)}</i><b>${esc(c.name)}</b></button>`,
    ring: (c) => `<button type="button" class="c-ring" ${goCat(c)}><i>${shot(c.img, 120)}</i><b>${esc(c.name)}</b></button>`,
  };
  const cats = (d, shape, { n = 12, first = '', last = '' } = {}) => (d.cats.length > 1 || first || last ? `<div class="c-row is-${shape}">${first}${d.cats.slice(0, n).map(SHAPE[shape]).join('')}${last}</div>` : '');

  // Egasi banner qo'ymagan bo'lsa, banner do'konning o'z tovarlaridan yig'iladi.
// Yasalgan banner: rasm ustida jonli yozuv (ikki tilda), narx va chegirma tovarning o'zidan. Tayyor rasm: telefon va kompyuterga o'z o'lchami bor.
  function bannerHtml(b, eager) {
    const g = b.design, ru = uiLang === 'ru', title = (ru && g?.titleRu) || b.title, sub = (ru && g?.subtitleRu) || b.subtitle, go = (ru && g?.btnRu) || b.ctaText, len = String(title || '').length, p = g?.badge && products.find((x) => String(x.id) === String(g.items?.[0]?.id)), i = p && p.isVisible !== false && info(p), mark = !i ? '' : g.badge === 'off' ? (i.off ? `<em>−${i.off}%</em>` : '') : `<em>${B().spaced(i.price)} <small>${say('so‘m', 'сум')}</small></em>`;
    const pic = `<picture>${b.imageWideUrl && !b.tile ? `<source media="(min-width:1024px)" srcset="${esc(b.imageWideUrl)}">` : ''}<img src="${esc(b.imageUrl)}" alt="${esc(title || '')}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer"${g || b.imageWideUrl ? '' : ' onload="this.naturalWidth/this.naturalHeight>2.25&&this.closest(\'.u-banner\').classList.add(\'is-long\')"'}></picture>`;
    const text = g ? (title || sub || go || mark ? `<span class="u-b-text${g.ink === '#ffffff' ? ' is-light' : ''}${g.shade ? ' has-shade' : ''}" style="--ink:${esc(g.ink || '#10203f')};--fs:${len <= 14 ? 7 : len <= 26 ? 5.8 : 4.7}">${mark}${title ? `<b>${esc(title)}</b>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}${go ? `<i>${esc(go)}</i>` : ''}</span>` : '') : b.mode === 'TEMPLATE' && (title || sub) ? `<span class="u-b-old">${title ? `<b>${esc(title)}</b>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span>` : '';
    return `<button type="button" class="u-banner${g ? ` is-made at-${g.side === 'r' ? 'r' : 'l'}` : ''}" data-u="banner" data-id="${esc(b.id)}">${g || b.imageWideUrl ? '' : `<i class="u-b-back" style="background-image:url('${esc(String(b.imageUrl || '').replace(/'/g, '%27'))}')"></i>`}${pic}${text}</button>`;
  }
  function promos(d) {
    const out = [], sold = d.top.filter((p) => p.soldCount);
    if (d.sale.length > 2) out.push({ big: `−${maxOff(d)}%`, sub: say('gacha chegirma', 'скидки до'), go: 'data-u="sale"', list: d.sale });
    if (d.fresh.length > 2) out.push({ big: say('Yangi', 'Новое'), sub: say('Hozir keldi', 'Только пришло'), go: 'data-u="new"', list: d.fresh });
    for (const c of d.cats) { const l = c.items.filter((p) => p.stock > 0 && info(p).img); if (l.length > 2) out.push({ big: c.name, sub: `${c.count} ${say('ta tovar', 'товаров')}`, go: goCat(c), list: l }); }
    if (sold.length > 2) out.splice(2, 0, { big: say('Ko‘p olinadi', 'Берут чаще'), sub: say('Mijozlar tanlovi', 'Выбор покупателей'), go: 'data-u="all"', list: sold });
    return out;
  }
  const promoHtml = (x, i = 0, eager = false) => `<button type="button" class="h-promo tn${i % 4 + 1}" ${x.go}><span class="h-promo-t"><b>${esc(x.big)}</b><small>${esc(x.sub)}</small><i>${say('Ko‘rish', 'Смотреть')}${ico('next')}</i></span><span class="h-fan">${x.list.slice(0, 3).map((p) => shot(info(p).img, 220, eager)).join('')}</span></button>`;
  const tops = (d, n = 5) => (d.banners.length ? d.banners.slice(0, n).map((b, i) => bannerHtml(b, i === 0)) : promos(d).slice(0, n).map((x, i) => promoHtml(x, i, i === 0)));
  const slides = (items, cls = '') => (items.length ? `<section class="u-slides ${cls}" data-n="${items.length}"><div class="u-track">${items.join('')}</div>${items.length > 1 ? `<button type="button" class="u-arrow is-l" ${act('step', 'data-i="-1"')} aria-label="${say('Oldingi', 'Назад')}">${ico('next')}</button><button type="button" class="u-arrow is-r" ${act('step', 'data-i="1"')} aria-label="${say('Keyingi', 'Вперёд')}">${ico('next')}</button><div class="u-pips">${items.map((_, i) => `<button type="button" class="${i ? '' : 'is-on'}" ${act('slide', `data-i="${i}"`)} aria-label="${i + 1}"></button>`).join('')}</div>` : ''}</section>` : '');

  /* Soat faqat haqiqiy tugash vaqtiga qo'yiladi. */
  const cells = (iso) => { const s = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000)), two = (n) => String(n).padStart(2, '0'); return [[Math.floor(s / 86400), say('kun', 'дн')], [two(Math.floor(s % 86400 / 3600)), say('soat', 'ч')], [two(Math.floor(s % 3600 / 60)), say('daq', 'мин')], [two(s % 60), say('son', 'сек')]]; };
  const clock = (iso, cls = '') => `<div class="h-clock ${cls}" data-end="${esc(iso)}">${cells(iso).map(([n, l]) => `<span><b>${n}</b><small>${l}</small></span>`).join('')}</div>`;
  const dated = (d) => d.deals.filter((c) => c.endsAt).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))[0];
  const dealBtn = (c) => `data-u="deal" data-kind="${esc(c.kind)}" data-id="${esc(c.id)}"`;

  // Kun tovari: har kuni yarim tunda o'zi almashadi, soat shu almashishni sanaydi.
  const midnight = () => { const t = new Date(); t.setHours(24, 0, 0, 0); return t.toISOString(); };
  function dayPick(d, k = 0) { const list = (d.sale.length > 2 ? d.sale : d.top.slice(0, 40)).slice().sort((a, b) => String(a.id).localeCompare(String(b.id))), t = new Date(), n = Math.floor((t.getTime() - t.getTimezoneOffset() * 60000) / 864e5); return list.length ? list[(n * 7 + k) % list.length] : null; }
  function dayCard(d, cls = '') {
    const p = dayPick(d); if (!p) return ''; const x = info(p);
    return `<article class="h-day h-box ${cls}"><header><b>${say('Kun tovari', 'Товар дня')}</b>${clock(midnight(), 'is-small')}</header><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 320, true)}</button><div class="h-day-t" ${open(p)}><b>${esc(productName(p))}</b>${B().priceHtml(x)}</div>${cta(p)}${burst(x)}</article>`;
  }

  // Almashinib turadigan blok: ichidagi article'lardan bittasi yoqilgan bo'ladi.
  function turn(box, i) {
    const all = $$(':scope article', box), n = all.length; if (!n) return; i = (i % n + n) % n; box.dataset.at = i;
    all.forEach((a, k) => { let pos = k - i; if (pos > n / 2) pos -= n; if (pos < -n / 2) pos += n; a.dataset.pos = Math.max(-3, Math.min(3, pos)); a.classList.toggle('is-on', !pos); a.inert = !!pos && !box.classList.contains('is-side'); });
    $$('[data-h="turn"]', box).forEach((b) => { if (b.dataset.i !== undefined && !b.closest('article')) b.classList.toggle('is-on', Number(b.dataset.i) === i); });
  }
  const posOf = (k, n) => { let p = k; if (p > n / 2) p -= n; return p; };
  const spinAttrs = (k, n) => `class="${k ? '' : 'is-on'}" data-pos="${posOf(k, n)}" data-i="${k}"`;

  // Do'kon haqidagi haqiqiy ma'lumotlar: sozlanmagan narsa chiqmaydi.
  function facts() {
    const c = shopContact || {}, f = typeof fulfillmentConfig === 'undefined' ? null : fulfillmentConfig?.delivery, out = [], open2 = (k) => !!f?.[k]?.enabled && (f[k].general?.enabled || Object.values(f[k].regions || {}).some((r) => r?.enabled));
    const free = open2('free'), any = free || open2('fixed') || open2('taxi') || (f?.post?.enabled && (f.post.providers || []).some((p) => p.enabled)), min = free && f.free.minimumEnabled ? Number(f.free.minimumSubtotal) || 0 : 0;
    if (any) out.push({ id: 'car', art: 'truck', uz: say('Yetkazish', 'Доставка'), t: free ? (min ? say(`${B().spaced(min)} so‘mdan bepul`, `Бесплатно от ${B().spaced(min)} сум`) : f.free.general?.enabled ? say('Bepul', 'Бесплатно') : say('Ayrim hududlarga bepul', 'В часть регионов бесплатно')) : say('Narxi buyurtmada ko‘rinadi', 'Цена видна при заказе') });
    const address = uiLang === 'ru' ? c.addressRu || c.address : c.address;
    if (address) out.push({ id: 'place', art: 'store', uz: say('Manzil', 'Адрес'), t: address });
    if (c.workHours) out.push({ id: 'time', art: 'check', uz: say('Ish vaqti', 'Время работы'), t: c.workHours });
    const phone = String(c.phone || '').replace(/[^\d+]/g, ''), tg = commerce.guestSocialUrl(c.telegram, 'telegram');
    if (phone.length > 4 || tg) out.push({ id: 'talk', art: 'chat', uz: say('Aloqa', 'Связь'), t: c.phone || 'Telegram', href: phone.length > 4 ? `tel:${phone}` : tg });
    return out;
  }
  const art = (n) => `<img src="./assets/art/${n}.webp" alt="" width="64" height="64" loading="lazy" decoding="async">`;

  /* ================= Uzluksiz tovarlar ================= */

  const STEP = 12, feedAt = { id: '', shown: STEP, list: [], breaks: [] };
  const breakHtml = (i) => { const x = feedAt.breaks[i]; return x ? `<div class="h-break">${promoHtml(x, i + 1)}</div>` : ''; };
  const feedPart = (from, to) => { let out = ''; for (let i = from; i < to && i < feedAt.list.length; i++) { out += B().card(feedAt.list[i]); if ((i + 1) % STEP === 0 && i + 1 < feedAt.list.length) out += breakHtml((i + 1) / STEP - 1); } return out; };
  function feed(id, d, used = [], { title = say('Hamma tovarlar', 'Все товары'), list = null } = {}) {
    const seen = new Set(used.map((p) => p.id)), all = list || d.pickList(1e5, d.featured, d.top, d.ready, d.all);
    if (feedAt.id !== id || scrollY < 500) feedAt.shown = STEP;
    Object.assign(feedAt, { id, list: all.filter((p) => !seen.has(p.id)), breaks: [...promos(d), ...d.cats.flatMap((c) => B().cats(c.id).slice()).map((c) => [c, c.items.filter((p) => p.stock > 0 && info(p).img)]).filter((x) => x[1].length > 2).map(([c, l]) => ({ big: c.name, sub: `${c.count} ${say('ta tovar', 'товаров')}`, go: goCat(c), list: l }))] });
    const names = d.cats.slice(0, 14).map((c) => `<button type="button" ${goCat(c)}>${esc(c.name)}</button>`).join('');
    return `${feedAt.list.length ? `<section class="u-sec h-feed">${title ? B().head(title, '') : ''}<div class="u-grid">${feedPart(0, feedAt.shown)}</div><div class="h-more" ${feedAt.shown < feedAt.list.length ? '' : 'hidden'}><i></i><i></i><i></i></div></section>` : ''}
      <section class="h-finish">${names ? `<div class="h-finish-c">${names}</div>` : ''}<button type="button" class="u-btn" ${act('up')}>${ico('up')}${say('Tepaga', 'Наверх')}</button></section>`;
  }
  function growFeed(root) {
    const more = $('.h-more', root), grid = $('.h-feed .u-grid', root); if (!more || !grid || more.hidden) return;
    const eye = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return; const from = feedAt.shown; feedAt.shown += STEP;
      const box = doc.createElement('template'); box.innerHTML = feedPart(from, feedAt.shown); const fresh = [...box.content.children]; grid.append(box.content);
      fresh.forEach((el) => { const n = Number(totalCartQtyForProduct(el.dataset.id)) || 0; if (n) B().syncBuys(el); });
      if (feedAt.shown >= feedAt.list.length) { more.hidden = true; eye.disconnect(); } else { eye.unobserve(more); eye.observe(more); }
    }, { rootMargin: '900px' });
    eye.observe(more); watchers.push(eye);
  }

  /* ================= Yangilangan sahifalar ================= */

  /* 1. Klassik: katta sahna, narx yorlig'i rasm ustida. */
  const heroHtml = (p, i) => { const x = info(p); return `<article class="h-hero tn${i % 4 + 1}"><span class="h-hero-w" aria-hidden="true">${esc(catName(p) || shopDisplayName())}</span><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 560, i === 0)}</button><span class="h-ticket2" ${open(p)}>${B().priceHtml(x)}${x.off ? `<em>−${x.off}%</em>` : ''}</span><div class="h-hero-t"><small>${esc(catName(p))}</small><h2 ${open(p)}>${esc(productName(p))}</h2>${cta(p)}</div></article>`; };
  function klassik(d) {
    const rows = d.deals.slice(0, 8), best = d.best(12), four = d.best(5);
    const stories = rows.length >= 3 ? `<div class="u-stories">${rows.map((c) => `<button type="button" ${dealBtn(c)}><span class="u-shot">${c.coverImageUrl ? pic(c.coverImageUrl, 72) : `<b>${c.kind === 'BUNDLE' ? ico('gift') : c.discountType === 'PERCENT' ? `−${Number(c.discountValue)}%` : '%'}</b>`}</span><small>${esc(c.name || '')}</small></button>`).join('')}</div>` : '';
    const top = d.banners.length ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : slides(four.map(heroHtml), 'is-hero').replace('</section>', `<div class="h-next">${four.map((p, i) => `<button type="button" class="${i ? '' : 'is-on'}" ${act('slide', `data-i="${i}"`)} aria-label="${esc(productName(p))}">${shot(info(p).img, 72)}</button>`).join('')}</div></section>`);
    return `${stories}${top}<section class="u-sec">${B().head(say('Kataloglar', 'Каталоги'), 'data-u="all"')}${cats(d, 'arch')}</section>${sec(d.featured.length ? say('Tavsiya qilamiz', 'Рекомендуем') : say('Ommabop', 'Популярное'), B().grid(best), 'data-u="all"')}${saleRail(d)}${freshRail(d)}${feed('klassik', d, best)}`;
  }

  /* 2. Top 5: shohsupa karuseli. */
  function top(d) {
    const five = d.pickList(5, d.top.filter((p) => p.soldCount), d.featured, d.top, d.fresh), real = five.some((p) => p.soldCount), n = five.length;
    const podium = `<section class="h-podium is-side" data-spin="4800" data-at="0"><header><h1>${say('Top', 'Топ')} <b>${n}</b></h1><p>${real ? say('Eng ko‘p olinganlar', 'Чаще всего покупают') : say('Biz tanlaganlar', 'Наш выбор')}</p></header><div class="h-podium-s">${five.map((p, i) => { const x = info(p); return `<article ${spinAttrs(i, n)}><span class="h-podium-n" aria-hidden="true">${i + 1}</span><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 480, i === 0)}</button><div class="h-podium-t"><h2 ${open(p)}>${esc(productName(p))}</h2>${B().priceHtml(x)}${cta(p)}</div>${burst(x)}</article>`; }).join('')}</div><div class="h-nums">${five.map((p, i) => `<button type="button" class="${i ? '' : 'is-on'}" ${act('turn', `data-i="${i}"`)} aria-label="${esc(productName(p))}">${i + 1}</button>`).join('')}</div></section>`;
    return `${podium}<section class="u-sec">${B().head(say('Kataloglar', 'Каталоги'), 'data-u="all"')}${cats(d, 'stack')}</section>${freshRail(d)}${saleRail(d)}${feed('top', d, five)}`;
  }

  /* 3. Bloklar: katta blok ichida tovarlar almashib turadi. */
  function bloklar(d) {
    const list = d.best(10), c = d.cats, tiles = [], live = list.slice(0, 4), rest = list.slice(4), sum = facts()[0];
    const goods = (p, cls) => { const x = info(p); return `<article class="h-tile is-goods ${cls}"><button type="button" class="u-shot" ${open(p)}>${pic(x.img, 260)}</button><div ${open(p)}><b>${esc(productName(p))}</b>${B().priceHtml(x)}</div>${cta(p, false)}${x.off ? `<em class="u-tag is-off">−${x.off}%</em>` : ''}</article>`; };
    const cat = (x, cls) => `<button type="button" class="h-tile is-cat ${cls}" ${goCat(x)}><b>${esc(x.name)}</b><small>${x.count} ${say('ta', 'шт')}</small>${shot(x.img, 200)}</button>`;
    const word = (cls, a, big, sub) => `<button type="button" class="h-tile is-word ${cls}" ${a}><b>${big}</b><small>${sub}</small>${ico('next')}</button>`;
    tiles.push(d.banners.length ? `<div class="h-tile is-xl is-banner">${slides(d.banners.slice(0, 5).map((b, i) => bannerHtml({ ...b, tile: true }, i === 0)))}</div>` : `<div class="h-tile is-xl h-live" data-spin="4200" data-at="0">${live.map((p, i) => { const x = info(p); return `<article ${spinAttrs(i, live.length)}><i class="h-live-bg tn${i + 1}"></i><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 520, i === 0)}</button><div class="h-live-t"><small>${esc(catName(p))}</small><h2 ${open(p)}>${esc(productName(p))}</h2>${B().priceHtml(x)}${cta(p)}</div>${burst(x)}</article>`; }).join('')}<div class="h-bars">${live.map((_, i) => `<button type="button" class="${i ? '' : 'is-on'}" ${act('turn', `data-i="${i}"`)} aria-label="${i + 1}"></button>`).join('')}</div></div>`);
    // Kataklar soni oldindan hisoblangan: telefonda ham, kompyuterda ham oxirgi qator to'la chiqadi.
    const tab = (k) => `data-u="tab" data-tab="${k}"`, tone = ['t1', 't3', 't4', 't5'], small = rest.length < 4;
    const ones = [...c.slice(0, 8).map((x) => (cls) => cat(x, cls)), ...(sum ? [(cls) => `<div class="h-tile is-word is-fact ${cls}">${art(sum.art)}<small>${esc(sum.uz)}</small><strong>${esc(sum.t)}</strong></div>`] : []), (cls) => word(cls, 'data-u="all"', String(d.all.length), say('ta tovar', 'товаров')), (cls) => word(cls, 'data-u="likes"', say('Yoqqanlar', 'Избранное'), say('saqlab qo‘yganingiz', 'сохранённое')), (cls) => word(cls, tab('orders'), say('Buyurtma', 'Заказы'), say('holatini ko‘ring', 'смотрите статус')), (cls) => word(cls, 'data-u="find"', say('Qidirish', 'Поиск'), say('nomini yozing', 'введите название')), (cls) => word(cls, tab('cart'), say('Savat', 'Корзина'), say('tanlaganlaringiz', 'выбранное')), (cls) => word(cls, tab('profile'), say('Profil', 'Профиль'), say('sizning hisobingiz', 'ваш аккаунт')), (cls) => word(cls, 'data-u="new"', say('Yangi', 'Новое'), say('kelganlar', 'поступления')), (cls) => word(cls, tab('categories'), say('Katalog', 'Каталог'), say('hammasi shu yerda', 'всё здесь'))];
    // Katta katakdan keyin kataloglar, oxirgi qatorga do'kon ma'lumoti va kerakli tugmalar.
    let made = 0; const one = (i) => ones.splice(Math.min(i, ones.length - 1), 1)[0](tone[made++ % 4]), hot = d.sale.length ? word('t2', 'data-u="sale"', `−${maxOff(d)}%`, say('gacha chegirma', 'макс. скидка')) : word('t2', 'data-u="new"', say('Yangi', 'Новое'), say('kelganlar', 'поступления'));
    if (small) { tiles.push(one(0), hot); for (let i = 0; i < (d.banners.length ? 2 : 6); i++) tiles.push(one(0)); }
    else { tiles.push(one(0), hot, goods(rest[0], 'is-tall'), one(0), one(0), goods(rest[1], 'is-wide'), one(0), goods(rest[2], ''), goods(rest[3], '')); const next = Math.max(0, Math.min(8, c.length) - 4); for (let i = 0; i < 4; i++) tiles.push(one(next > 0 && i < 2 ? 0 : next > 2 ? next - 2 : 0)); }
    return `<section class="h-mosaic">${tiles.join('')}</section>${saleRail(d)}${freshRail(d)}${feed('bloklar', d, d.banners.length ? rest.slice(0, small ? 0 : 4) : list.slice(0, small ? 4 : 8))}`;
  }

  /* 4. Tezkor: katalogni bosish shu joyning o'zida ro'yxatni almashtiradi. */
  let quick = 'best';
  const quickList = (d) => (quick === 'sale' ? d.sale : quick === 'fresh' ? d.fresh : quick === 'best' ? null : (() => { const c = d.cats.find((x) => String(x.id) === quick); return c ? d.pickList(1e5, c.items.filter((p) => p.isFeatured && p.stock > 0), c.items.filter((p) => p.stock > 0 && info(p).img), c.items.filter((p) => p.stock > 0), c.items) : null; })());
  function tezkor(d) {
    if (quick !== 'best' && !quickList(d)?.length) quick = 'best';
    const own = [['best', say('Ommabop', 'Популярное'), info(d.best(1)[0] || {}).img, d.all.length], ...(d.sale.length ? [['sale', say('Chegirma', 'Скидки'), info(d.sale[0]).img, d.sale.length]] : []), ['fresh', say('Yangi', 'Новое'), d.fresh[0] ? info(d.fresh[0]).img : '', d.fresh.length], ...d.cats.slice(0, 16).map((c) => [String(c.id), c.name, c.img, c.count])];
    return `<section class="h-fast"><button type="button" class="h-fast-find" data-u="find">${ico('search')}<span>${say('Nima kerak?', 'Что нужно?')}</span></button>${d.banners.length ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : ''}<div class="c-row is-quick" role="tablist">${own.map(([id, name, img, n], i) => `<button type="button" role="tab" aria-selected="${id === quick}" class="c-quick h-box tn${i % 4 + 1}${id === quick ? ' is-on' : ''}" ${act('quick', `data-v="${esc(id)}"`)}><b>${esc(name)}</b><small>${n}</small>${shot(img, 120, i < 4)}</button>`).join('')}</div></section><div class="h-dense">${feed(`tezkor-${quick}`, d, [], { title: '', list: quickList(d) })}</div>`;
  }

  /* 5. Yordamchi: savolga javob beriladi yoki erkin yoziladi, mos tovarlar yonida darrov o'zgaradi. Matnlari va tayyor so'rovlari adminda. */
  let cfg = {}; const ask = { path: [], range: null, text: '', tip: null }, two = (uz, ru) => String((uiLang === 'ru' ? ru || uz : uz || ru) || '').trim();
  const clearAsk = () => Object.assign(ask, { path: [], range: null, text: '', tip: null });
  function ranges(list) {
    const s = list.map((p) => info(p).price).filter(Boolean).sort((a, b) => a - b); if (s.length < 4) return [];
    const nice = (v) => { const k = 10 ** Math.max(3, String(Math.round(v)).length - 2); return Math.round(v / k) * k; }, a = nice(s[Math.floor(s.length / 3)]), b = nice(s[Math.floor(s.length * 2 / 3)]); if (a === b) return [];
    return [[0, a, say(`${B().spaced(a)} gacha`, `до ${B().spaced(a)}`)], [a, b, `${B().spaced(a)} – ${B().spaced(b)}`], [b, 0, say(`${B().spaced(b)} dan`, `от ${B().spaced(b)}`)], [0, 0, say('Farqi yo‘q', 'Не важно')]];
  }
  const between = (list, lo, hi) => list.filter((p) => { const v = info(p).price; return v >= (lo || 0) && (!hi || v <= hi); });
  const best3 = (list, low) => list.slice().sort((a, b) => (low ? info(a).price - info(b).price : 0) || (info(b).img ? 1 : 0) - (info(a).img ? 1 : 0) || (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.soldCount || 0) - (a.soldCount || 0));
  /* "qora krossovka 400 ming gacha": narxi ajratiladi, qolgan so'zlar tovar va katalog nomidan qidiriladi. */
  function wish(q) {
    let t = ` ${String(q).toLowerCase().replace(/[‘’ʻʼ'`]/g, '')} `, lo = 0, hi = 0, low = false;
    const N = '(\\d+(?: \\d{3})*(?:[.,]\\d+)?)', U = '(?:\\s*(ming|минг|тыс[а-я]*|k|к|mln|млн|million|миллион[а-я]*)(?![a-zа-я]))?', S = '(?:\\s*(?:som|сум|сўм))?';
    const val = (n, u, near) => { const v = Number(n.replace(/ /g, '').replace(',', '.')); return /^(mln|млн|mil|мил)/.test(u || '') ? v * 1e6 : u ? v * 1e3 : v >= 1000 ? v : near ? v * 1000 : 0; };
    const take = (re, fn) => { const m = t.match(new RegExp(re)); if (!m) return false; const ok = fn(m); if (ok) t = t.replace(m[0], ' '); return ok; };
    take(`${N}${U}${S}\\s*(?:-|–|dan|дан|до)\\s*${N}${U}${S}\\s*(gacha|гача)?`, (m) => { const u = m[2] || m[4], b = val(m[3], u, m[5]), a = val(m[1], u, m[5]); if (!a || !b || b <= a) return false; lo = a; hi = b; return true; })
      || take(`${N}${U}${S}\\s*(?:gacha|гача)`, (m) => (hi = val(m[1], m[2], true)) > 0) || take(`(?:до|дешевле|не дороже)\\s*${N}${U}${S}`, (m) => (hi = val(m[1], m[2], true)) > 0)
      || take(`${N}${U}${S}\\s*(?:dan|дан)(?![a-zа-я])`, (m) => (lo = val(m[1], m[2], true)) > 0) || take(`(?:от|дороже)\\s*${N}${U}${S}`, (m) => (lo = val(m[1], m[2], true)) > 0)
      || take(`${N}\\s*(ming|минг|тыс[а-я]*|mln|млн|som|сум)(?![a-zа-я])`, (m) => { const v = val(m[1], /som|сум/.test(m[2]) ? '' : m[2], false); if (!v) return false; lo = Math.round(v * 0.7); hi = Math.round(v * 1.25); return true; });
    t = t.replace(/\s(arzon\S*|дешев\S*|недорог\S*)/g, () => { low = true; return ' '; });
    const skip = /^(menga|menda|kerak|kere|uchun|bor|bormi|bormikan|qidiryapman|xohlayman|olmoqchiman|bolsin|yaxshi|zor|narxi|narx|som|va|ham|bir|biror|мне|нужен|нужна|нужно|нужны|хочу|для|есть|ли|и|на|в|с|сум|цена|хороший|хорошая|хорошие|купить)$/, words = t.split(/[^a-zа-яёўқғҳ0-9%]+/i).filter((w) => w.length > 1 && !skip.test(w)), hits = new Map();
    const of = (w) => { const out = new Set(B().find(w, 9999)); for (const c of categories) if (`${c.name || ''} ${c.nameRu || ''}`.toLowerCase().replace(/[‘’ʻʼ'`]/g, '').includes(w)) { const ids = B().subtree(c.id); B().data().ready.forEach((p) => { if (ids.has(String(p.categoryId))) out.add(p); }); } return out; };
    for (const w of words) { let l = of(w); const root = w.replace(/(larni|larga|lari|lar|ning|ni|ga|dan|da|cha|lik)$/, ''); if (!l.size && root.length > 2 && root !== w) l = of(root); l.forEach((p) => hits.set(p, (hits.get(p) || 0) + 1)); }
    const top = Math.max(0, ...hits.values()), ready = new Set(B().data().ready), list = words.length ? [...hits].filter((x) => x[1] === top && ready.has(x[0])).map((x) => x[0]) : lo || hi || low ? [...ready] : [];
    return { list: between(list, lo, hi), lo, hi, low };
  }
  const autoTips = (d) => [d.sale.length > 2 && { k: 'sale', t: say('Chegirmadagilar', 'Со скидкой') }, d.fresh.length > 2 && { k: 'fresh', t: say('Yangi kelganlar', 'Новинки') }, d.top.filter((p) => p.soldCount).length > 2 && { k: 'top', t: say('Eng ko‘p olinadi', 'Берут чаще') }].filter(Boolean);
  const tips = (d) => { const own = (cfg.tips || []).map((x) => ({ t: two(x.t, x.r), c: x.c || '', max: Number(x.max) || 0 })).filter((x) => x.t && (!x.c || categories.some((c) => String(c.id) === String(x.c)))); return own.length ? own : autoTips(d); };
  // Hozirgi javoblarga mos tovarlar.
  function matched(d) {
    if (ask.text) return wish(ask.text);
    if (ask.tip) { const x = ask.tip, ids = x.c ? B().subtree(x.c) : null; return { list: x.k ? (x.k === 'top' ? d.top.filter((p) => p.soldCount) : d[x.k]).filter((p) => p.stock > 0) : between(d.ready.filter((p) => !ids || ids.has(String(p.categoryId))), 0, x.max), lo: 0, hi: x.max || 0 }; }
    const at = ask.path.filter(Boolean).pop(), ids = at ? B().subtree(at) : null, list = d.ready.filter((p) => !ids || ids.has(String(p.categoryId))), r = ask.range === null ? null : ranges(list)[ask.range];
    return { list: r ? between(list, r[0], r[1]) : list, lo: r?.[0] || 0, hi: r?.[1] || 0, base: list };
  }
  function askHtml(d) {
    const real = ask.path.filter(Boolean), last = real[real.length - 1], m = matched(d), n = Number(cfg.n) === 6 ? 6 : 3, name = (id) => categoryName(categories.find((c) => String(c.id) === String(id)));
    const only = new Set((cfg.cats || []).map(String)), tops = only.size ? d.cats.filter((c) => only.has(String(c.id))) : d.cats, closedSub = ask.path[ask.path.length - 1] === '';
    const chip = (t, v) => `<button type="button" class="y-chip" ${act('ask-back', `data-v="${v}"`)} aria-label="${esc(t)}: ${say('olib tashlash', 'убрать')}">${esc(t)}${ico('x')}</button>`, r = ask.range === null || !m.base ? null : ranges(m.base)[ask.range];
    const chips = ask.text ? chip(ask.text, 'all') + (m.hi || m.lo ? `<span class="y-chip is-info">${m.hi ? `${m.lo ? `${B().spaced(m.lo)} – ` : ''}${B().spaced(m.hi)} ${m.lo ? say('so‘m', 'сум') : say('so‘mgacha', 'сум макс.')}` : `${B().spaced(m.lo)} ${say('so‘mdan', 'сум и выше')}`}</span>` : '') : ask.tip ? chip(ask.tip.t, 'all') : real.map((id, i) => chip(name(id), i)).join('') + (r ? chip(r[2], 'range') : '');
    const subs = last && !closedSub ? B().cats(last).slice() : [], price = m.base ? ranges(m.base) : [], opt = (v, t, img, num) => `<button type="button" class="y-opt${img === undefined ? ' is-text' : ''}" ${act('ask', `data-v="${esc(v)}"`)}>${img !== undefined ? shot(img, 120) : ''}<span><b>${esc(t)}</b>${num ? `<small>${num} ${say('ta', 'шт.')}</small>` : ''}</span>${ico('next')}</button>`;
    let no = 0, title = '', opts = '';
    if (!ask.text && !ask.tip) {
      if (!ask.path.length) { no = 1; title = two(cfg.q, cfg.qr) || say('Nima kerak?', 'Что вам нужно?'); opts = tops.slice(0, 8).map((c) => opt(c.id, c.name, c.img || '', c.count)).join(''); }
      else if (subs.length > 1) { no = 2; title = say(`${name(last)}: qaysi turi?`, `${name(last)}: какой вид?`); opts = subs.slice(0, 8).map((c) => opt(c.id, c.name, c.img || '', c.count)).join('') + opt('', say('Farqi yo‘q', 'Не важно')); }
      else if (ask.range === null && price.length) { no = 3; title = say('Qancha pulga bo‘lsin?', 'На какую сумму?'); opts = price.map((x, i) => opt(i, x[2], undefined, between(m.base, x[0], x[1]).length)).join(''); }
    }
    const list = best3(m.list, m.low), done = !no, all = list.length, began = !!chips, q = tips(d);
    return `<div class="y-ask h-box"><header class="y-top"><span class="h-face" aria-hidden="true"><i></i><i></i><u></u></span><div><h1>${esc(two(cfg.t, cfg.tr) || say('Mosini topib beraman', 'Подберу подходящее'))}</h1><p>${esc(two(cfg.s, cfg.sr) || say('Tugmani bosing yoki yozing, tovarlar chiqadi.', 'Нажмите кнопку или напишите, появятся товары.'))}</p></div></header>
      <form class="y-say" data-ask-form><input type="search" name="y" value="${esc(ask.text)}" maxlength="90" enterkeyhint="search" autocomplete="off" placeholder="${esc(say('Krossovka 400 ming gacha', 'Кроссовки до 400 тысяч'))}" aria-label="${say('Nima kerakligini yozing', 'Напишите, что нужно')}"><button type="submit" class="u-btn is-main">${say('Topish', 'Найти')}</button></form>
      ${chips ? `<div class="y-chips">${chips}<button type="button" class="y-again" ${act('ask-back', 'data-v="all"')}>${say('Boshidan', 'Сначала')}</button></div>` : ''}
      ${no ? `<div class="y-q"><h2><i>${no}/3</i>${esc(title)}</h2><div class="y-opts${no === 3 ? ' is-price' : ''}">${opts}</div></div>` : ''}
      ${!began && q.length ? `<div class="y-tips"><small>${say('Ko‘p so‘raladi', 'Часто спрашивают')}</small><div>${q.map((x, i) => `<button type="button" ${act('ask-tip', `data-i="${i}"`)}>${esc(x.t)}</button>`).join('')}</div></div>` : ''}</div>
      <div class="y-res" aria-live="polite"><header><h2>${all ? (began ? (done ? say('Mana, sizga mosi', 'Вот что подходит') : say('Hozircha mosi', 'Пока подходит')) : say('Ko‘p olinadi', 'Берут чаще')) : say('Bunday tovar topilmadi', 'Такого товара нет')}</h2>${all && began ? `<b>${all} ${say('ta', 'шт.')}</b>` : ''}</header>
      ${all ? `<div class="y-cards is-${n}">${list.slice(0, n === 3 ? 4 : n).map((p) => B().card(p)).join('')}</div>${all > n && began ? `<button type="button" class="u-btn is-wide" ${act('ask-all')}>${say(`Hammasini ko‘rish: ${all}`, `Показать все: ${all}`)}${ico('next')}</button>` : ''}` : `<p>${say('Boshqacha yozib ko‘ring yoki narxini oshiring.', 'Напишите иначе или увеличьте сумму.')}</p><button type="button" class="u-btn is-main" ${act('ask-back', 'data-v="all"')}>${say('Boshidan boshlash', 'Начать сначала')}</button>`}</div>`;
  }
  function yordamchi(d) { const best = d.best(12); return `<section class="h-ask">${askHtml(d)}</section>${saleRail(d)}${sec(say('Ommabop', 'Популярное'), B().grid(best), 'data-u="all"')}${feed('yordamchi', d, best)}`; }
  function reask(focus) { const box = $('.h-ask'); if (!box) return; box.innerHTML = askHtml(B().data()); window.UPlain?.dress(box); B().syncBuys(box); const el = $(focus || '.y-ask', box); if (el && (el.getBoundingClientRect().top < 70 || el.getBoundingClientRect().top > innerHeight * 0.6)) scrollTo({ top: scrollY + el.getBoundingClientRect().top - 84, behavior: UUI.lite ? 'auto' : 'smooth' }); }

  /* 6. Aksiya: egasining bannerlari, ustida haqiqiy aksiya soati. */
  function kutish(d) {
    const deal = dated(d), hot = d.sale.length ? d.sale : d.fresh, lead = hot[0], words = hot.slice(0, 8).map((p) => `<span>${esc(productName(p))} <b>${info(p).off ? `−${info(p).off}%` : say('yangi', 'новинка')}</b></span>`).join('');
    const over = deal ? `<div class="h-over h-ink"><div><small>${esc(deal.discountLabel || say('Aksiya', 'Акция'))}</small><b>${esc(deal.name || say('Aksiya', 'Акция'))}</b></div>${clock(deal.endsAt)}<button type="button" class="u-btn is-main" ${dealBtn(deal)}>${say('Ko‘rish', 'Смотреть')}</button></div>` : '';
    const auto = `<section class="h-wait${deal ? ' has-clock' : ''}"><div class="h-wait-text"><small>${deal ? esc(deal.discountLabel || say('Aksiya', 'Акция')) : lead && info(lead).off ? say('Eng katta chegirma', 'Самая большая скидка') : say('Yangi keldi', 'Новое поступление')}</small><h1>${esc(deal ? deal.name || say('Aksiya', 'Акция') : lead ? productName(lead) : shopDisplayName())}</h1>${deal ? `${clock(deal.endsAt)}<button type="button" class="u-btn is-main" ${dealBtn(deal)}>${say('Ko‘rish', 'Смотреть')}</button>` : lead ? `${B().priceHtml(info(lead))}${cta(lead)}` : ''}</div>${lead ? `<button type="button" class="u-shot" ${open(lead)}>${pic(info(lead).full, 520, true)}</button>` : ''}</section>`;
    const some = hot.slice(d.banners.length || deal ? 0 : 1, 13), grid = some.slice(0, some.length > 6 ? some.length - some.length % 6 : some.length).slice(0, 12);
    return `${d.banners.length ? `${slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0)), over ? 'has-over' : '')}${over}` : auto}${words ? `<div class="h-tape" aria-hidden="true"><div>${words}${words}</div></div>` : ''}${sec(d.sale.length ? say('Chegirmada', 'Скидки') : say('Yangi kelganlar', 'Новинки'), B().grid(grid), d.sale.length ? 'data-u="sale"' : 'data-u="new"')}<section class="u-sec">${B().head(say('Kataloglar', 'Каталоги'), 'data-u="all"')}${cats(d, 'coupon')}</section>${feed('kutish', d, grid)}`;
  }

  /* 7. Rasta */
  function rasta(d) {
    const shelf = (x) => { const list = x.items.filter((p) => p.stock > 0).sort((a, b) => (B().info(b).img ? 1 : 0) - (B().info(a).img ? 1 : 0) || (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0)).slice(0, 12); return list.length ? `<section class="h-shelf">${B().head(esc(x.name), `data-u="cat" data-id="${esc(x.id)}"`, String(x.count))}<div class="h-board">${list.map((p) => { const i = B().info(p); return `<article data-id="${esc(p.id)}"><button type="button" class="u-shot" ${open(p)} aria-label="${esc(productName(p))}">${B().pic(i.img, 180)}</button><div class="h-ticket" ${open(p)}>${B().priceHtml(i)}<b>${esc(productName(p))}</b></div>${cta(p, false)}${i.off ? `<em class="u-tag is-off">−${i.off}%</em>` : ''}</article>`; }).join('')}</div></section>` : ''; };
    const first = d.sale.length > 2 ? shelf({ name: say('Chegirmada', 'Скидки'), id: '', count: d.sale.length, items: d.sale }).replace('data-u="cat" data-id=""', 'data-u="sale"') : '';
    return `${d.banners.length ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : ''}<div class="h-signs">${d.cats.slice(0, 12).map((x) => `<button type="button" data-u="cat" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>${first}${d.cats.slice(0, 12).map(shelf).join('')}${feed('rasta', d)}`;
  }

  /* ================= Yangi sahifalar ================= */

  /* 8. Oqim: keng banner, mavzular, pastga tushgani sari tovar ko'payadi. */
  function oqim(d) {
    const cheap = d.pic.map((p) => info(p).price).sort((a, b) => a - b), k = cheap[Math.floor(cheap.length / 4)] || 0, step = 10 ** Math.max(3, String(Math.round(k)).length - 1), edge = Math.max(step, Math.round(k / step) * step);
    const links = [d.sale.length ? ['data-u="sale"', '%', say(`−${maxOff(d)}% gacha`, `до −${maxOff(d)}%`)] : null, ['data-u="new"', '✦', say('Yangi kelgan', 'Новинки')], cheap.length > 11 ? [act('cheap', `data-v="${edge}"`), '↓', say(`${B().spaced(edge)} so‘mgacha`, `до ${B().spaced(edge)} сум`)] : null, ...d.deals.slice(0, 3).map((c) => [dealBtn(c), '★', c.name || say('Aksiya', 'Акция')])].filter(Boolean);
    return `<div class="h-links">${links.map(([a, i, t]) => `<button type="button" ${a}><i>${i}</i>${esc(t)}</button>`).join('')}</div>${slides(tops(d))}${cats(d, 'pill', { n: 10 })}${feed('oqim', d, [], { title: say('Ommabop', 'Популярное') })}`;
  }

  /* 9. Yorliqlar: banner yonidan keyingisi mo'ralaydi, tovarlar yorliq bilan almashadi. */
  let shelf = '';
  const shelfOf = (d) => d.cats.find((c) => String(c.id) === shelf) || d.cats[0];
  const shelfList = (c) => c.items.filter((p) => p.stock > 0).sort((a, b) => (info(b).img ? 1 : 0) - (info(a).img ? 1 : 0) || (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 12);
  function sets(d) {
    const by = d.pic.slice().sort((a, b) => info(a).price - info(b).price), few = d.pic.filter((p) => p.stock <= 3);
    return [...d.deals.filter((c) => c.kind === 'BUNDLE').slice(0, 2).map((c) => [dealBtn(c), c.name || say('To‘plam', 'Набор'), c.discountLabel || '', c.coverImageUrl ? [c.coverImageUrl] : []]),
      [act('cheap', 'data-v="0"'), say('Eng arzonlari', 'Самые доступные'), by[0] ? say(`${B().spaced(info(by[0]).price)} so‘mdan`, `от ${B().spaced(info(by[0]).price)} сум`) : '', by.slice(0, 4).map((p) => info(p).img)],
      d.sale.length > 2 ? ['data-u="sale"', say('Chegirmada', 'Скидки'), say(`${d.sale.length} ta tovar`, `${d.sale.length} товаров`), d.sale.slice(0, 4).map((p) => info(p).img)] : null,
      few.length > 3 ? [act('few'), say('Oxirgi donalar', 'Последние штуки'), say(`${few.length} ta tovar`, `${few.length} товаров`), few.slice(0, 4).map((p) => info(p).img)] : null,
      d.fresh.length > 3 ? ['data-u="new"', say('Yangi kelgan', 'Новинки'), say('Hozir keldi', 'Только пришло'), d.fresh.slice(0, 4).map((p) => info(p).img)] : null].filter((x) => x && x[3].length).slice(0, 4);
  }
  const setsHtml = (d) => { const l = sets(d); return l.length > 1 ? sec(say('To‘plamlar', 'Подборки'), `<div class="h-sets">${l.map(([a, t, s, im], i) => `<button type="button" class="h-set tn${i % 4 + 1}" ${a}><span class="h-set-p is-${im.length}">${im.map((x) => shot(x, 120)).join('')}</span><b>${esc(t)}</b><small>${esc(s)}</small></button>`).join('')}</div>`) : ''; };
  function yorliq(d) {
    const at = shelfOf(d), first = d.sale.length ? `<button type="button" class="c-corner h-ink" data-u="sale"><b>${say('Chegirmalar', 'Скидки')}</b><em>−${maxOff(d)}%</em></button>` : '';
    const tabs = at ? `<section class="u-sec h-tabbed">${B().head(say('Mashhur', 'Популярное'), 'data-u="all"')}<div class="h-chips" role="tablist">${d.cats.slice(0, 14).map((c) => `<button type="button" role="tab" aria-selected="${c === at}" class="${c === at ? 'is-on' : ''}" ${act('shelf', `data-v="${esc(c.id)}"`)}>${esc(c.name)}</button>`).join('')}</div><div class="h-tabbed-r">${rail(shelfList(at))}</div></section>` : '';
    return `${slides(tops(d), 'is-peek')}${cats(d, 'corner', { first })}${tabs}${freshRail(d)}${setsHtml(d)}${feed('yorliq', d)}`;
  }

  /* 10. Sahna: ikki so'z orasida katalog va tovar almashadi. */
  function sahna(d) {
    const list = d.cats.map((c) => [c, c.items.find((p) => p.stock > 0 && p.isFeatured && info(p).img) || c.items.find((p) => p.stock > 0 && info(p).img)]).filter((x) => x[1]).slice(0, 7), f = facts(), n = list.length;
    const stage = `<section class="h-show h-ink" data-spin="2900" data-at="0"><span class="h-rays" aria-hidden="true"></span><b class="h-show-w is-l">${say('Sizga', 'Вам')}</b><div class="h-show-b">${list.map(([c, p], i) => `<article ${spinAttrs(i, n)}><button type="button" class="u-shot" ${open(p)}>${pic(info(p).full, 480, i === 0)}</button><button type="button" class="h-show-c" ${goCat(c)}>${esc(c.name)}</button></article>`).join('')}<span class="h-show-n">${say(`${d.all.length} ta tovar`, `Товаров: ${d.all.length}`)}</span></div><b class="h-show-w is-r">${say('yoqadi', 'понравится')}</b><button type="button" class="u-btn is-main" data-u="all">${say('Tanlash', 'Выбрать')}</button></section>`;
    const why = f.length > 1 ? `<section class="h-why">${f.map((x) => (x.href ? `<a class="h-box" href="${esc(x.href)}" ${/^http/.test(x.href) ? 'target="_blank" rel="noopener"' : ''}>` : '<div class="h-box">') + `${art(x.art)}<small>${esc(x.uz)}</small><b>${esc(x.t)}</b>` + (x.href ? '</a>' : '</div>')).join('')}</section>` : '';
    const steps = sec(say('Qanday olinadi', 'Как купить'), `<ol class="h-how">${[['search', say('Tanlang', 'Выберите'), say('Kerakli tovarni toping', 'Найдите нужное')], ['bag', say('Savatga soling', 'В корзину'), say('Manzil va telefon yozing', 'Укажите адрес и телефон')], ['box', say('Qabul qiling', 'Получите'), say('Holatini «Buyurtma»da ko‘ring', 'Статус виден в «Заказах»')]].map(([i, t, s], k) => `<li class="tn${k + 1}"><i>${k + 1}</i>${ico(i)}<b>${t}</b><small>${s}</small></li>`).join('')}</ol>`);
    const car = f.find((x) => x.id === 'car'), place = f.find((x) => x.id === 'place'), time = f.find((x) => x.id === 'time');
    const qa = [[say('Ro‘yxatdan o‘tmasdan olsa bo‘ladimi?', 'Можно без регистрации?'), fulfillmentConfig?.checkout?.enabled ? say('Ha. Savatga soling va telefon raqamingizni qoldiring.', 'Да. Добавьте в корзину и оставьте телефон.') : ''], [say('Yetkazib berasizmi?', 'Есть доставка?'), car ? `${say('Ha.', 'Да.')} ${car.t}.` : ''], [say('Tovar tugagan bo‘lsa-chi?', 'А если товара нет?'), say('Qo‘ng‘iroqchani bosing: kelishi bilan xabar beramiz.', 'Нажмите на колокольчик: сообщим, когда появится.')], [say('Do‘kon qayerda?', 'Где магазин?'), place ? place.t : ''], [say('Qachon ishlaysiz?', 'Когда работаете?'), time ? time.t : '']].filter((x) => x[1]);
    const best = d.best(12);
    return `${stage}${why}${sec(say('Ommabop', 'Популярное'), B().grid(best), 'data-u="all"')}<section class="u-sec">${cats(d, 'words')}</section>${steps}${saleRail(d)}${sec(say('Savollar', 'Вопросы'), `<div class="h-qa">${qa.map(([q, a]) => `<details class="h-box"><summary>${esc(q)}${ico('plus')}</summary><p>${esc(a)}</p></details>`).join('')}</div>`)}${feed('sahna', d, best)}`;
  }

  /* 11. Bo'limlar: banner yonida taklif, har katalogga alohida qator. */
  function bolim(d) {
    const best = d.best(12), offers = (d.sale.length > 2 ? d.sale : d.fresh).slice(0, 4), n = offers.length;
    const offer = n ? `<aside class="h-offer h-box" data-spin="5200" data-at="0"><header><b>${d.sale.length > 2 ? say('Bugungi taklif', 'Предложение') : say('Yangi keldi', 'Новинка')}</b></header><div class="h-offer-s">${offers.map((p, i) => { const x = info(p); return `<article ${spinAttrs(i, n)}><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 300, i === 0)}</button><b ${open(p)}>${esc(productName(p))}</b>${B().priceHtml(x)}${cta(p)}${burst(x)}</article>`; }).join('')}</div><div class="h-bars">${offers.map((_, i) => `<button type="button" class="${i ? '' : 'is-on'}" ${act('turn', `data-i="${i}"`)} aria-label="${i + 1}"></button>`).join('')}</div></aside>` : '';
    const last = d.sale.length ? `<button type="button" class="c-count is-hot" data-u="sale"><i>%</i><span><b>${say('Super narx', 'Супер цена')}</b><small>−${maxOff(d)}% ${say('gacha', 'макс.')}</small></span></button>` : '';
    const rails = d.cats.map((c) => [c, shelfList(c)]).filter((x) => x[1].length > 2).slice(0, 10).map(([c, l]) => sec(esc(c.name), rail(l), goCat(c), 'is-lazy')).join('');
    return `<div class="h-split${offer ? '' : ' is-one'}">${slides(tops(d))}${offer}</div>${cats(d, 'count', { n: 10, last })}${sec(say('Ommabop', 'Популярное'), B().grid(best), 'data-u="all"')}${rails}${feed('bolim', d, best)}`;
  }

  /* 12. Maqsad: xizmatlar, maqsad kartalari va pulga qarab tanlash. */
  const purse = { v: 0 };
  function purseEdges(d) { const s = d.pic.map((p) => info(p).price).filter(Boolean).sort((a, b) => a - b); if (s.length < 6) return null; const k = 10 ** Math.max(3, String(Math.round(s[Math.floor(s.length / 2)])).length - 2), lo = Math.ceil(s[Math.min(2, s.length - 1)] / k) * k, most = s[s.length - 1], wide = s[Math.floor(s.length * 0.95)], hi = Math.ceil((most < wide * 2 ? most : wide) / k) * k; return hi > lo ? { lo, hi, k } : null; }
  const purseList = (d) => { const l = d.pic.filter((p) => info(p).price <= purse.v).sort((a, b) => info(b).price - info(a).price); return { n: l.length, list: d.pickList(8, l.filter((p) => p.isFeatured || p.soldCount || info(p).off).slice(0, 4), l) }; };
  function purseHtml(d) {
    const e = purseEdges(d); if (!e) return ''; if (!purse.v || purse.v < e.lo || purse.v > e.hi) purse.v = Math.round((e.lo + (e.hi - e.lo) * 0.35) / e.k) * e.k; const r = purseList(d);
    return `<section class="u-sec h-purse"><div class="h-purse-b h-box"><div><h2>${say('Qancha pulingiz bor?', 'Какой у вас бюджет?')}</h2><p><b class="h-purse-v">${B().spaced(purse.v)}</b> ${say('so‘mgacha', 'сум')} · <span class="h-purse-n">${r.n}</span> ${say('ta tovar', 'товаров')}</p></div><input type="range" name="h-purse" min="${e.lo}" max="${e.hi}" step="${e.k}" value="${purse.v}" style="--f:${((purse.v - e.lo) / (e.hi - e.lo) * 100).toFixed(1)}%" aria-label="${say('Pul miqdori', 'Бюджет')}"></div><div class="h-purse-r">${rail(r.list)}</div></section>`;
  }
  function maqsad(d) {
    const f = facts(), deal = dated(d), by = d.pic.slice().sort((a, b) => info(a).price - info(b).price), sold = d.top.filter((p) => p.soldCount), best = d.best(12), side = d.sale.slice(0, 4), n = side.length;
    const round = [...f.map((x) => [act('fact', `data-v="${x.id}"`), art(x.art), x.uz]), ['data-u="new"', art('gift'), say('Yangi', 'Новинки')], ...(d.deals.length ? [[dealBtn(d.deals[0]), art('crown'), say('Aksiya', 'Акция')]] : []), ['data-u="likes"', art('heart'), say('Yoqqanlar', 'Избранное')]].slice(0, 6);
    const hot = n ? `<aside class="h-hot tn2" data-spin="5000" data-at="0">${side.map((p, i) => { const x = info(p); return `<article ${spinAttrs(i, n)}><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 320, i === 0)}</button><div><small>${say('Qaynoq chegirma', 'Горячая скидка')} · −${x.off}%</small><b ${open(p)}>${esc(productName(p))}</b>${B().priceHtml(x)}${cta(p)}</div></article>`; }).join('')}<div class="h-bars">${side.map((_, i) => `<button type="button" class="${i ? '' : 'is-on'}" ${act('turn', `data-i="${i}"`)} aria-label="${i + 1}"></button>`).join('')}</div></aside>` : '';
    const aims = [[act('cheap', 'data-v="0"'), say('Arzon bo‘lsin', 'Подешевле'), by[0]], ['data-u="all"', sold.length > 2 ? say('Ko‘pchilik olgan', 'Берут чаще') : say('Tavsiya etilgan', 'Рекомендуем'), sold[0] || best[0]], ['data-u="new"', say('Yangisi kerak', 'Что-то новое'), d.fresh[0]], [act('dear'), say('Eng zo‘ri', 'Самое лучшее'), by[by.length - 1]]].filter((x) => x[2]);
    const sale = d.sale.length > 2 ? `<section class="u-sec"><div class="h-saleb"><header class="h-ink"><b>${esc(deal?.name || say('Chegirmalar', 'Скидки'))}</b>${deal ? clock(deal.endsAt, 'is-small') : `<em>−${maxOff(d)}% ${say('gacha', 'макс.')}</em>`}</header>${rail(d.sale.slice(0, 12))}</div></section>` : '';
    return `<div class="h-round">${round.map(([a, i, t]) => `<button type="button" ${a}><i class="h-box">${i}</i><b>${esc(t)}</b></button>`).join('')}</div><div class="h-chips">${d.cats.slice(0, 12).map((c) => `<button type="button" ${goCat(c)}>${esc(c.name)}</button>`).join('')}</div><div class="h-split${hot ? '' : ' is-one'}">${slides(tops(d))}${hot}</div>${sale}${sec(say('Maqsadingiz nima?', 'Что вам нужно?'), `<div class="h-aims">${aims.map(([a, t, p], i) => `<button type="button" class="tn${i + 1}" ${a}><b>${esc(t)}</b><i>${ico('next')}</i>${shot(info(p).img, 200)}</button>`).join('')}</div>`)}${sec(say('Ommabop', 'Популярное'), B().grid(best), 'data-u="all"')}${purseHtml(d)}${feed('maqsad', d, best)}`;
  }

  /* 13. Kun tovari: baland afishalar va har kuni yangilanadigan tovar. */
  function kun(d) {
    const list = promos(d).slice(0, 7), day = dayPick(d), hits = d.pickList(12, d.top.filter((p) => p.soldCount), d.featured, d.top).filter((p) => p !== day);
    const posters = `<div class="h-posters">${list.map((x, i) => `<button type="button" class="tn${i % 4 + 1}" ${x.go}><b>${esc(x.big)}</b><small>${esc(x.sub)}</small><span class="h-pile">${x.list.slice(0, 2).map((p) => shot(info(p).img, 220, i < 2)).join('')}</span></button>`).join('')}</div>`;
    const words = [...new Set([...d.cats.map((c) => c.name), ...d.top.slice(0, 30).map((p) => productName(p).split(/\s+/).slice(0, 2).join(' '))])].filter((w) => w.length > 3 && w.length < 24).slice(0, 14);
    const rails = d.cats.map((c) => [c, shelfList(c)]).filter((x) => x[1].length > 3).slice(0, 4).map(([c, l]) => sec(esc(c.name), rail(l), goCat(c), 'is-lazy')).join('');
    const deals = d.deals.length ? sec(say('Aksiyalar', 'Акции'), `<div class="h-deals">${d.deals.slice(0, 6).map((c, i) => `<button type="button" class="tn${i % 4 + 1}" ${dealBtn(c)}>${c.coverImageUrl ? shot(c.coverImageUrl, 200) : ''}<b>${esc(c.name || say('Aksiya', 'Акция'))}</b><small>${esc(c.discountLabel || '')}</small></button>`).join('')}</div>`) : '';
    return `${d.banners.length ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : ''}<div class="h-duo">${posters}${dayCard(d)}</div>${cats(d, 'strip')}${sec(say('Ommabop', 'Популярное'), rail(hits), 'data-u="all"')}${sec(say('Ko‘p qidiriladi', 'Часто ищут'), `<div class="h-hash">${words.map((w) => `<button type="button" ${act('find', `data-v="${esc(w)}"`)}>${ico('search')}${esc(w)}</button>`).join('')}</div>`)}${rails}${deals}${feed('kun', d)}`;
  }

  /* 14. Juftlik: birga olinadigan tovarlar, jami narx shu yerda hisoblanadi. */
  const pair = { n: 0, off: new Set() };
  function pairOf(d) {
    const plain = d.best(60).filter((p) => p.stock > 0 && info(p).img && !productVariants(p).length); if (plain.length < 3) return [];
    const mains = plain.slice(0, 24).sort((a, b) => info(b).price - info(a).price).slice(0, 8), main = mains[(pair.n % mains.length + mains.length) % mains.length], out = [main], seen = new Set([String(main.categoryId)]);
    const rest = plain.filter((p) => p !== main).sort((a, b) => (info(a).price < info(main).price ? 0 : 1) - (info(b).price < info(main).price ? 0 : 1));
    for (const p of [...rest.slice(pair.n % 3), ...rest]) if (out.length < 3 && !seen.has(String(p.categoryId))) { seen.add(String(p.categoryId)); out.push(p); }
    for (const p of rest) if (out.length < 3 && !out.includes(p)) out.push(p);
    return out;
  }
  function pairHtml(d) {
    const l = pairOf(d); if (l.length < 3) return ''; const on2 = l.filter((p) => !pair.off.has(String(p.id))), sum = on2.reduce((n, p) => n + info(p).price, 0), old = on2.reduce((n, p) => n + (info(p).old || info(p).price), 0);
    return `<header><h2>${say('Birga oling', 'Берите вместе')}</h2><button type="button" class="h-pair-n" ${act('pair-next')}>${ico('next')}${say('Boshqasi', 'Другой набор')}</button></header><div class="h-pair-l">${l.map((p, i) => { const x = info(p), is = !pair.off.has(String(p.id)); return `${i ? '<i class="h-plus" aria-hidden="true">+</i>' : ''}<article class="${is ? 'is-in' : ''}"><button type="button" class="u-shot" ${open(p)}>${pic(x.full, i ? 220 : 420, true)}</button><b ${open(p)}>${esc(productName(p))}</b>${B().priceHtml(x)}<button type="button" class="h-tick" ${act('pair', `data-v="${esc(p.id)}"`)} aria-pressed="${is}" aria-label="${say('Tanlash', 'Выбрать')}">${ico('check')}</button></article>`; }).join('')}</div><footer><span class="u-price"><b>${B().cash(sum)}</b>${old > sum ? `<s>${B().spaced(old)}</s>` : ''}</span><button type="button" class="u-btn is-main" ${act('pair-add')} ${on2.length ? '' : 'disabled'}>${ico('bag')}${say(`${on2.length} tasini savatga`, `В корзину: ${on2.length}`)}</button></footer>`;
  }
  function juft(d) {
    const p = pairHtml(d), few = d.pic.filter((x) => x.stock <= 3).slice(0, 12), hits = d.pickList(12, d.top.filter((x) => x.soldCount), d.featured, d.top), bundles = d.deals.filter((c) => c.kind === 'BUNDLE').slice(0, 6);
    const left = few.length > 2 ? sec(say('Tugayapti', 'Заканчивается'), `<div class="u-rail h-few">${few.map((x) => `<div class="h-few-i"><span>${say(`Oxirgi ${x.stock} ta`, `Осталось ${x.stock}`)}</span>${B().card(x)}</div>`).join('')}</div>`) : '';
    const bun = bundles.length ? sec(say('Tayyor to‘plamlar', 'Готовые наборы'), `<div class="h-deals">${bundles.map((c, i) => `<button type="button" class="tn${i % 4 + 1}" ${dealBtn(c)}>${c.coverImageUrl ? shot(c.coverImageUrl, 200) : ''}<b>${esc(c.name || '')}</b><small>${esc(c.discountLabel || '')}</small></button>`).join('')}</div>`) : '';
    return `${d.banners.length || !p ? slides(tops(d)) : ''}${p ? `<section class="h-pair h-box">${p}</section>` : ''}${cats(d, 'tab', { n: 12 })}${d.sale.length > 2 ? `<section class="h-glow2 h-ink"><header><h2>${say('Aksiya va chegirmalar', 'Акции и скидки')}</h2><button type="button" data-u="sale">${say('Hammasi', 'Все')}${ico('next')}</button></header>${rail(d.sale.slice(0, 12))}</section>` : ''}${bun}${sec(say('Eng ko‘p olinadi', 'Берут чаще'), rail(hits), 'data-u="all"')}${left}${feed('juft', d, [], { title: say('Tavsiya etamiz', 'Рекомендуем') })}`;
  }

  /* 15. Ramka: dumaloq kataloglar, rangli ramka ichida bitta keng va uchta oddiy tovar. */
  const frame = (title, list, link, i = 0) => (list.length > 3 ? `<section class="h-frame"><header class="h-ink"><h2>${title}</h2><button type="button" ${link}>${say('Hammasi', 'Все')}${ico('next')}</button></header><div class="h-frame-b is-${i % 2 ? 'r' : 'l'}">${list.slice(0, 4).map((p, k) => { const x = info(p); return k ? B().card(p) : `<article class="h-lead h-box"><button type="button" class="u-shot" ${open(p)}>${pic(x.full, 360)}</button><div><b ${open(p)}>${esc(productName(p))}</b>${B().priceHtml(x)}${cta(p)}</div>${burst(x)}</article>`; }).join('')}</div></section>` : '');
  function ramka(d) {
    const day = dayCard(d), best = d.best(12), big = d.cats.map((c) => [c, shelfList(c).filter((p) => info(p).img)]).filter((x) => x[1].length > 3).sort((a, b) => b[1].length - a[1].length).slice(0, 3), used = [...best, ...big.flatMap((x) => x[1].slice(0, 4))];
    return `<div class="h-split${day ? '' : ' is-one'}">${slides(tops(d))}${day}</div>${cats(d, 'ring')}${d.sale.length > 3 ? frame(say(`Hamyonbop: −${maxOff(d)}% gacha`, `Выгодно: до −${maxOff(d)}%`), d.sale, 'data-u="sale"') : ''}${sec(say('Ommabop', 'Популярное'), B().grid(best), 'data-u="all"')}${big.map(([c, l], i) => frame(esc(c.name), l, goCat(c), i + 1)).join('')}${feed('ramka', d, used)}`;
  }

  /* 16. Ilgich (faqat kiyim do'koni): kiyimlar ilgichda, tagida katalog va qolgan tovarlar. */
  function ilgich(d) { const r = window.URail?.html(d) || ''; return `${r || slides(tops(d))}${d.banners.length && r ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : ''}${cats(d, 'ring')}${feed('ilgich', d)}`; }

  const make = { ilgich, klassik, top, bloklar, tezkor, yordamchi, kutish, rasta, oqim, yorliq, sahna, bolim, maqsad, kun, juft, ramka };
  const html = (id, d, st) => { cfg = st?.helper || {}; return (make[id] || window.UWorlds?.make[id] || klassik)(d); };

  /* ================= Harakat ================= */

  const seen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 80 && r.top < innerHeight - 40; };
  function slideTo(box, i, now) { const track = $('.u-track', box), n = track.children.length, el = track.children[(i % n + n) % n]; track.scrollTo({ left: el.offsetLeft - track.offsetLeft - (track.clientWidth - el.offsetWidth) / 2, behavior: now ? 'auto' : 'smooth' }); }
  function runSlides(box) {
    const track = $('.u-track', box), marks = [$$('.u-pips button', box), $$('.h-next button', box)]; let held = 0, wait = 0; box.dataset.at = 0;
    const read = () => { wait = 0; const mid = track.scrollLeft + track.clientWidth / 2; let at = 0, best = 1e9; [...track.children].forEach((el, i) => { const gap = Math.abs(el.offsetLeft - track.offsetLeft + el.offsetWidth / 2 - mid); if (gap < best) { best = gap; at = i; } }); if (at !== Number(box.dataset.at)) { box.dataset.at = at; marks.forEach((m) => m.forEach((b, n) => b.classList.toggle('is-on', n === at))); } };
    track.addEventListener('scroll', () => { if (!wait) wait = requestAnimationFrame(read); }, { passive: true }); box.addEventListener('pointerdown', () => { held = Date.now(); }, { passive: true });
    if (track.children.length > 1 && !UUI.lite) every(5200, () => { if (Date.now() - held > 9000 && seen(box)) slideTo(box, Number(box.dataset.at) + 1); });
  }
  function runSpin(box) {
    const n = $$('article', box).length; if (n < 2) return; let x = null, held = 0; turn(box, 0);
    box.addEventListener('pointerdown', (e) => { x = e.clientX; held = Date.now(); }, { passive: true });
    box.addEventListener('pointerup', (e) => { if (x !== null && Math.abs(e.clientX - x) > 40) { turn(box, Number(box.dataset.at) + (e.clientX < x ? 1 : -1)); box.dataset.swiped = '1'; setTimeout(() => delete box.dataset.swiped, 60); } x = null; });
    box.addEventListener('click', (e) => { const a = e.target.closest('article'); if (box.dataset.swiped) { e.stopPropagation(); e.preventDefault(); } else if (a && a.dataset.pos !== '0') { e.stopPropagation(); e.preventDefault(); turn(box, Number(a.dataset.i)); } }, true);
    if (!UUI.lite) every(Number(box.dataset.spin) || 5000, () => { if (Date.now() - held > 8000 && seen(box) && !box.matches(':hover')) turn(box, Number(box.dataset.at) + 1); });
  }
  // Yordamchining ko'zi barmoq yoki sichqonchaga qaraydi.
  function runEyes(root) {
    let wait = 0, x = 0, y = 0;
    const look = () => { wait = 0; const f = $('.h-face', root); if (!f || !seen(f)) return; const r = f.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, k = Math.max(90, Math.hypot(dx, dy)); f.style.setProperty('--ex', `${(dx / k * 9).toFixed(1)}px`); f.style.setProperty('--ey', `${(dy / k * 7).toFixed(1)}px`); };
    const move = (e) => { x = e.clientX; y = e.clientY; if (!wait) wait = requestAnimationFrame(look); };
    on(doc, 'pointermove', move, { passive: true }); on(doc, 'pointerdown', move, { passive: true });
  }
  function mount(id, root) {
    window.UPlain?.dress(root); if (id === 'ilgich') window.URail?.mount(root); window.UWorlds?.mount(id, root);
    $$('.u-slides', root).forEach(runSlides); $$('[data-spin]', root).forEach(runSpin); growFeed(root);
    if ($('.h-face', root) && !UUI.lite) runEyes(root);
    if ($('.h-ask', root)) root.addEventListener('submit', (e) => { const f = e.target.closest('[data-ask-form]'); if (!f) return; e.preventDefault(); const q = f.elements.y.value.trim(); clearAsk(); ask.text = q; f.elements.y.blur(); reask(q ? '.y-res' : '.y-ask'); });
    const clocks = $$('.h-clock', root); if (clocks.length) every(1000, () => { let end = false; for (const el of clocks) { const c = cells(el.dataset.end); $$('b', el).forEach((b, i) => { if (b.textContent !== String(c[i][0])) b.textContent = c[i][0]; }); if (c.every((v) => !Number(v[0]))) end = true; } if (end) { root.dataset.sig = ''; render(); } });
    const tape = $('.h-tape', root); if (tape) { const w = new IntersectionObserver((e) => tape.classList.toggle('is-still', !e[0].isIntersecting)); w.observe(tape); watchers.push(w); }
    const range = $('input[name="h-purse"]', root); if (range) { let t; range.addEventListener('input', () => { purse.v = Number(range.value); range.style.setProperty('--f', `${((range.value - range.min) / (range.max - range.min) * 100).toFixed(1)}%`); $('.h-purse-v', root).textContent = B().spaced(purse.v); clearTimeout(t); t = setTimeout(() => { const r = purseList(B().data()); $('.h-purse-n', root).textContent = r.n; const box = $('.h-purse-r', root); box.innerHTML = rail(r.list); B().syncBuys(box); }, 110); }); }
  }
  const tabOn = (b) => { const row = b.parentElement; [...row.children].forEach((x) => { x.classList.toggle('is-on', x === b); if (x.getAttribute('role') === 'tab') x.setAttribute('aria-selected', x === b); }); row.scrollTo({ left: b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); };
  const i2 = (v) => Math.max(0, Number(v) || 0);
  function repair() { const box = $('.h-pair'); if (box) { box.innerHTML = pairHtml(B().data()); window.UPlain?.dress(box); } }
  function act2(b) {
    const h = b.dataset.h, i = Number(b.dataset.i), v = b.dataset.v;
    if (h.startsWith('rail-')) window.URail?.act(h, b); else if (h.startsWith('w-')) window.UWorlds?.act(h.slice(2), b); else if (h === 'slide') slideTo(b.closest('.u-slides'), i); else if (h === 'step') { const box = b.closest('.u-slides'); slideTo(box, Number(box.dataset.at || 0) + i); }
    else if (h === 'turn') turn(b.closest('[data-spin]'), i);
    else if (h === 'up') { if (scrollY > 2400) scrollTo(0, 1200); scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (h === 'cheap') B().go({ id: null, sort: 'low', max: Number(v) || 0 }); else if (h === 'dear') B().go({ id: null, sort: 'high' });
    else if (h === 'find') B().openFind(v);
    else if (h === 'few') { const d = B().data(); B().sheet(say('Oxirgi donalar', 'Последние штуки'), `<div class="u-lines">${d.pic.filter((p) => p.stock <= 3).slice(0, 30).map(B().line).join('')}</div>`); }
    else if (h === 'fact') { const x = facts().find((f) => f.id === v); if (x) B().sheet(x.uz, `<div class="h-fact">${art(x.art)}<b>${esc(x.t)}</b>${x.href ? `<a class="u-btn is-main" href="${esc(x.href)}" ${/^http/.test(x.href) ? 'target="_blank" rel="noopener"' : ''}>${x.href.startsWith('tel') ? say('Qo‘ng‘iroq', 'Позвонить') : 'Telegram'}</a>` : ''}</div>`); }
    else if (h === 'quick') { quick = v; tabOn(b); const d = B().data(), box = $('.h-dense'); feedAt.id = ''; box.innerHTML = feed(`tezkor-${quick}`, d, [], { title: '', list: quickList(d) }); watchers.forEach((w) => w.disconnect()); watchers = []; growFeed(box); B().syncBuys(box); }
    else if (h === 'shelf') { shelf = v; tabOn(b); const box = $('.h-tabbed-r'); box.innerHTML = rail(shelfList(shelfOf(B().data()))); B().syncBuys(box); }
    else if (h === 'pair-next') { pair.n++; pair.off.clear(); repair(); }
    else if (h === 'pair') { if (pair.off.has(v)) pair.off.delete(v); else pair.off.add(v); repair(); }
    else if (h === 'pair-add') { let n = 0; for (const p of pairOf(B().data())) if (!pair.off.has(String(p.id)) && B().setQty(p, null, null, (Number(cart[cartKey(p.id, null, null)]?.qty) || 0) + 1)) n++; if (n) B().note(say(`${n} ta tovar savatda`, `Добавлено: ${n}`), `<button type="button" data-u="tab" data-tab="cart">${say('Savat', 'Корзина')}</button>`); }
    else if (h === 'ask') { if (!ask.path.length || (ask.path[ask.path.length - 1] !== '' && B().cats(ask.path[ask.path.length - 1]).length > 1)) ask.path.push(v); else ask.range = Number(v); const m = matched(B().data()); reask(ask.range !== null || (ask.path.length && !ranges(m.base || []).length && (v === '' || B().cats(v).length < 2)) ? '.y-res' : '.y-ask'); }
    else if (h === 'ask-back') { if (v === 'all') clearAsk(); else if (v === 'range') ask.range = null; else { ask.path = ask.path.slice(0, i2(v)); ask.range = null; } reask(); }
    else if (h === 'ask-tip') { clearAsk(); ask.tip = tips(B().data())[i] || null; reask('.y-res'); }
    else if (h === 'ask-all') { const m = matched(B().data()), at = ask.path.filter(Boolean).pop() || ask.tip?.c || null; if (ask.text || ask.tip?.k) B().sheet(ask.text || ask.tip.t, `<div class="u-lines">${best3(m.list, m.low).slice(0, 60).map(B().line).join('')}</div>`); else B().go({ id: at, min: m.lo || 0, max: m.hi || 0 }); }
  }
  return { html, mount, stop, facts, banner: bannerHtml, act: act2, kit: { pic, shot, cats, slides, tops, feed, saleRail } };
})();
