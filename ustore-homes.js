/* UStorE: 10 ta bosh sahifa. Har biri istalgan mos ko'rinishda (ustore-ui.js) chiziladi. */
window.UHomes = (() => {
  'use strict';
  const B = () => window.UBuyer, doc = document, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const say = (uz, ru) => tr(uz, ru), esc = (v) => escapeHtml(v ?? '');
  let timers = [], watchers = [];
  const every = (ms, fn) => timers.push(setInterval(() => { if (!doc.hidden && !$('#u-product') && !$('#u-find')) fn(); }, ms));
  function stop() { timers.forEach(clearInterval); watchers.forEach((w) => w.disconnect()); timers = []; watchers = []; }

  const cta = (p, wide = true) => `<div class="u-buy${wide ? ' is-wide' : ''}" data-buy="${esc(p.id)}">${B().buyHtml(p, wide)}</div>`;
  const catName = (p) => { const c = categories.find((x) => x.id === p.categoryId); return c ? categoryName(c) : ''; };
  const open = (p) => `data-u="open" data-id="${esc(p.id)}"`;
  const catsRow = (d, n = 10) => (d.cats.length > 1 ? `<section class="u-sec">${B().head(say('Kataloglar', 'Каталоги'), 'data-u="all"')}<div class="u-cat-row">${d.cats.slice(0, n).map(B().catTile).join('')}</div></section>` : '');
  const saleRail = (d) => (d.sale.length > 2 ? `<section class="u-sec is-sale">${B().head(say('Chegirmada', 'Скидки'), 'data-u="sale"')}${B().rail(d.sale.slice(0, 10))}</section>` : '');
  const bannerHtml = (b, eager) => `<button type="button" class="u-banner" data-u="banner" data-id="${esc(b.id)}"><img src="${esc(b.imageUrl)}" alt="${esc(b.title || '')}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer">${b.mode === 'TEMPLATE' && (b.title || b.subtitle) ? `<span>${b.title ? `<b>${esc(b.title)}</b>` : ''}${b.subtitle ? `<small>${esc(b.subtitle)}</small>` : ''}</span>` : ''}</button>`;
  // Banner qo'yilmagan do'konda bosh joyni eng yaxshi tovar egallaydi.
  const heroHtml = (p, i = 0) => { const d = B().info(p); return `<article class="u-hero"><button type="button" class="u-shot" ${open(p)}>${B().pic(d.full, 520, i === 0)}</button><div class="u-hero-text"><small>${esc(catName(p))}</small><h2 ${open(p)}>${esc(productName(p))}</h2>${B().priceHtml(d)}${cta(p)}</div>${d.off ? `<em class="u-burst">−${d.off}%</em>` : ''}</article>`; };
  const slides = (items) => `<section class="u-slides" data-n="${items.length}"><div class="u-track">${items.join('')}</div>${items.length > 1 ? `<div class="u-pips">${items.map((_, i) => `<button type="button" class="${i ? '' : 'is-on'}" data-u="home" data-h="slide" data-i="${i}" aria-label="${i + 1}"></button>`).join('')}</div>` : ''}</section>`;

  /* ---------- 1. Klassik ---------- */
  function klassik(d) {
    const rows = d.deals.slice(0, 8);
    const stories = rows.length >= 3 ? `<div class="u-stories">${rows.map((c) => `<button type="button" data-u="deal" data-kind="${esc(c.kind)}" data-id="${esc(c.id)}"><span class="u-shot">${c.coverImageUrl ? B().pic(c.coverImageUrl, 72) : `<b>${c.kind === 'BUNDLE' ? B().ico('gift') : c.discountType === 'PERCENT' ? `−${Number(c.discountValue)}%` : '%'}</b>`}</span><small>${esc(c.name || '')}</small></button>`).join('')}</div>` : '';
    const top = d.banners.length ? d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0)) : d.best(4).map(heroHtml);
    const best = d.best(12);
    return `${stories}${slides(top)}${catsRow(d)}<section class="u-sec">${B().head(d.featured.length ? say('Tavsiya qilamiz', 'Рекомендуем') : say('Ommabop', 'Популярное'), 'data-u="all"')}${B().grid(best)}</section>${saleRail(d)}<section class="u-sec">${B().head(say('Yangi kelganlar', 'Новинки'), 'data-u="new"')}${B().rail(d.fresh.slice(0, 10))}</section>`;
  }
  /* ---------- 2. Vitrina ---------- */
  function vitrina(d) {
    const list = d.best(6);
    return `<section class="h-stage" data-at="0">${list.map((p, i) => { const x = B().info(p); return `<article class="${i ? '' : 'is-on'}" data-i="${i}"><span class="h-glow" aria-hidden="true"></span><button type="button" class="u-shot" ${open(p)}>${B().pic(x.full, 620, i === 0)}</button><div class="h-stage-text"><small>${esc(catName(p))}</small><h2 ${open(p)}>${esc(productName(p))}</h2>${B().priceHtml(x)}${cta(p)}</div>${x.off ? `<em class="u-burst">−${x.off}%</em>` : ''}</article>`; }).join('')}
      <div class="h-thumbs">${list.map((p, i) => `<button type="button" class="${i ? '' : 'is-on'}" data-u="home" data-h="stage" data-i="${i}" aria-label="${esc(productName(p))}">${B().pic(B().info(p).img, 72)}</button>`).join('')}</div></section>${catsRow(d)}<section class="u-sec">${B().head(say('Yana ko‘ring', 'Смотрите ещё'), 'data-u="all"')}${B().grid(d.pickList(12, d.top.filter((p) => !list.includes(p)), d.fresh.filter((p) => !list.includes(p))))}</section>${saleRail(d)}`;
  }
  /* ---------- 3. Bittalab ---------- */
  function bittalab(d) {
    const list = d.best(20);
    return `<section class="h-one"><div class="h-one-track">${list.map((p, i) => { const x = B().info(p); return `<article data-i="${i}"><button type="button" class="u-shot" ${open(p)}>${B().pic(x.full, 720, i < 2)}</button><div class="h-one-side">${B().likeHtml(p)}<button type="button" class="u-round" data-u="share" data-id="${esc(p.id)}" aria-label="${say('Ulashish', 'Поделиться')}">${B().ico('share')}</button></div><div class="h-one-text"><small>${esc(catName(p))}</small><h2 ${open(p)}>${esc(productName(p))}</h2><div>${B().priceHtml(x)}${cta(p)}</div></div>${x.off ? `<em class="u-burst">−${x.off}%</em>` : ''}</article>`; }).join('')}<article class="is-last"><b>${say('Hammasini ko‘rasizmi?', 'Посмотреть всё?')}</b><button type="button" class="u-btn is-main" data-u="all">${say('Katalogga', 'В каталог')}</button></article></div><span class="h-one-count"><b>1</b>/${list.length}</span></section>`;
  }
  /* ---------- 4. Top 5 ---------- */
  function top(d) {
    const five = d.pickList(5, d.top.filter((p) => p.soldCount), d.featured, d.top, d.fresh), next = d.pickList(12, d.fresh.filter((p) => !five.includes(p)), d.top.filter((p) => !five.includes(p)));
    const real = five.some((p) => p.soldCount);
    return `<section class="h-top"><header><h1>${say('Top', 'Топ')} <b>5</b></h1><p>${real ? say('Eng ko‘p olinganlar', 'Чаще всего покупают') : say('Biz tanlaganlar', 'Наш выбор')}</p></header><ol>${five.map((p, i) => { const x = B().info(p); return `<li class="is-${i + 1}"><span class="h-top-n">${i + 1}</span><button type="button" class="u-shot" ${open(p)}>${B().pic(i ? x.img : x.full, i ? 200 : 520, i < 2)}</button><div><h2 ${open(p)}>${esc(productName(p))}</h2>${B().priceHtml(x)}</div>${cta(p, i === 0)}</li>`; }).join('')}</ol></section>${catsRow(d)}<section class="u-sec">${B().head(say('Yangi kelganlar', 'Новинки'), 'data-u="new"')}${B().grid(next)}</section>${saleRail(d)}`;
  }
  /* ---------- 5. Muqova ---------- */
  function muqova(d) {
    const three = d.best(3), b = d.banners[0], shop = shopDisplayName(), about = String(shopContact?.about || '').trim();
    const spots = three.map((p, i) => `<button type="button" class="h-spot is-${i + 1}" ${open(p)}><i>${B().ico('plus')}</i><span><b>${esc(productName(p))}</b>${B().spaced(B().info(p).price)} ${say('so‘m', 'сум')}</span></button>`).join('');
    const cover = `<section class="h-cover${b ? ' has-photo' : ''}">${b ? `<img class="h-cover-photo" src="${esc(b.imageUrl)}" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">` : `<div class="h-cover-goods">${three.map((p, i) => `<span class="u-shot is-${i + 1}">${B().pic(B().info(p).full, 460, true)}</span>`).join('')}</div>`}<div class="h-cover-text"><small>${say(['Yanvar','Fevral','Mart','Aprel','May','Iyun','Iyul','Avgust','Sentabr','Oktabr','Noyabr','Dekabr'][new Date().getMonth()], ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'][new Date().getMonth()])} ${new Date().getFullYear()}</small><h1>${esc(b?.title || shop)}</h1>${b?.subtitle || about ? `<p>${esc((b?.subtitle || about).slice(0, 110))}</p>` : ''}<button type="button" class="u-btn is-main" data-u="all">${say('Ko‘rish', 'Смотреть')}</button></div>${spots}</section>`;
    const lead = d.pickList(7, d.featured, d.fresh, d.top).filter((p) => !three.includes(p));
    const story = lead[0] ? `<section class="h-story"><button type="button" class="u-shot" ${open(lead[0])}>${B().pic(B().info(lead[0]).full, 520)}</button><div><small>${esc(catName(lead[0]))}</small><h2 ${open(lead[0])}>${esc(productName(lead[0]))}</h2>${productDesc(lead[0]) ? `<p>${esc(productDesc(lead[0]).slice(0, 170))}${productDesc(lead[0]).length > 170 ? '…' : ''}</p>` : ''}${B().priceHtml(B().info(lead[0]))}${cta(lead[0])}</div></section>` : '';
    return `${cover}<section class="u-sec">${B().head(say('Tanlanganlar', 'Избранное'), 'data-u="all"')}${B().grid(lead.slice(1, 7))}</section>${story}${catsRow(d)}${saleRail(d)}<section class="u-sec">${B().head(say('Yangi kelganlar', 'Новинки'), 'data-u="new"')}${B().rail(d.fresh.slice(0, 10))}</section>`;
  }
  /* ---------- 6. Bloklar ---------- */
  function bloklar(d) {
    const list = d.best(9), c = d.cats, tiles = [];
    const goods = (p, cls) => { const x = B().info(p); return `<article class="h-tile is-goods ${cls}"><button type="button" class="u-shot" ${open(p)}>${B().pic(cls.includes('is-xl') ? x.full : x.img, cls.includes('is-xl') ? 520 : 260, cls.includes('is-xl'))}</button><div ${open(p)}><b>${esc(productName(p))}</b>${B().priceHtml(x)}</div>${cta(p, false)}${x.off ? `<em class="u-tag is-off">−${x.off}%</em>` : ''}</article>`; };
    const cat = (x, cls) => `<button type="button" class="h-tile is-cat ${cls}" data-u="cat" data-id="${esc(x.id)}"><b>${esc(x.name)}</b><small>${x.count} ${say('ta', 'шт')}</small><span class="u-shot">${B().pic(x.img, 200)}</span></button>`;
    const word = (cls, act, big, sub) => `<button type="button" class="h-tile is-word ${cls}" ${act}><b>${big}</b><small>${sub}</small>${B().ico('next')}</button>`;
    if (d.banners[0]) tiles.push(`<div class="h-tile is-xl is-banner">${bannerHtml(d.banners[0], true)}</div>`); else if (list[0]) tiles.push(goods(list[0], 'is-xl'));
    if (c[0]) tiles.push(cat(c[0], 't1'));
    tiles.push(d.sale.length ? word('t2', 'data-u="sale"', `−${B().info(d.sale[0]).off}%`, say('gacha chegirma', 'макс. скидка')) : word('t2', 'data-u="new"', say('Yangi', 'Новое'), say('kelganlar', 'поступления')));
    if (list[1]) tiles.push(goods(list[1], 'is-tall')); if (c[1]) tiles.push(cat(c[1], 't3')); if (c[2]) tiles.push(cat(c[2], 't4'));
    if (list[2]) tiles.push(goods(list[2], 'is-wide')); if (c[3]) tiles.push(cat(c[3], 't1'));
    tiles.push(word('t5', 'data-u="all"', String(d.all.length), say('ta tovar', 'товаров')));
    if (list[3]) tiles.push(goods(list[3], '')); if (list[4]) tiles.push(goods(list[4], ''));
    return `<section class="h-mosaic">${tiles.join('')}</section>${saleRail(d)}<section class="u-sec">${B().head(say('Ommabop', 'Популярное'), 'data-u="all"')}${B().grid(d.pickList(12, d.top, d.fresh).filter((p) => !list.slice(0, 5).includes(p)))}</section>`;
  }
  /* ---------- 7. Tezkor ---------- */
  function tezkor(d) {
    const first = d.best(24);
    return `<section class="h-fast"><button type="button" class="h-fast-find" data-u="find">${B().ico('search')}<span>${say('Nima kerak?', 'Что нужно?')}</span></button><div class="u-cat-row">${d.cats.slice(0, 14).map(B().catTile).join('')}</div></section>${d.banners.length ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : ''}<div class="h-tabs" role="tablist">${[['best', say('Ommabop', 'Популярное')], ['sale', say('Chegirma', 'Скидки')], ['fresh', say('Yangi', 'Новое')]].filter(([k]) => k !== 'sale' || d.sale.length).map(([k, l], i) => `<button type="button" role="tab" aria-selected="${!i}" class="${i ? '' : 'is-on'}" data-u="home" data-h="tab" data-v="${k}">${l}</button>`).join('')}</div><div class="h-dense">${B().grid(first, { eager: true })}</div><button type="button" class="u-btn is-wide" data-u="all">${say(`Hammasi: ${d.all.length}`, `Все: ${d.all.length}`)}</button>`;
  }
  /* ---------- 8. Yordamchi ---------- */
  const ask = { step: 0, cat: null, sub: null, range: null };
  function ranges(list) { const s = list.map((p) => B().info(p).price).filter(Boolean).sort((a, b) => a - b); if (s.length < 4) return []; const nice = (v) => { const k = 10 ** Math.max(3, String(Math.round(v)).length - 2); return Math.round(v / k) * k; }; const a = nice(s[Math.floor(s.length / 3)]), b = nice(s[Math.floor(s.length * 2 / 3)]); return a === b ? [] : [[0, a, say(`${B().spaced(a)} gacha`, `до ${B().spaced(a)}`)], [a, b, `${B().spaced(a)} – ${B().spaced(b)}`], [b, Infinity, say(`${B().spaced(b)} dan`, `от ${B().spaced(b)}`)], [0, Infinity, say('Farqi yo‘q', 'Не важно')]]; }
  const asked = () => { const ids = ask.sub || ask.cat ? B().subtree(ask.sub || ask.cat) : null; return B().data().ready.filter((p) => !ids || ids.has(String(p.categoryId))); };
  function askHtml(d) {
    const bubble = (t) => `<div class="h-say"><span class="h-face" aria-hidden="true"><i></i><i></i></span><p>${t}</p></div>`, mine = (t, s) => `<button type="button" class="h-mine" data-u="home" data-h="ask-back" data-v="${s}">${esc(t)}</button>`;
    const pick = (list) => `<div class="h-picks">${list.map(([v, l, img]) => `<button type="button" data-u="home" data-h="ask" data-v="${esc(v)}">${img !== undefined ? `<span class="u-shot">${B().pic(img, 64)}</span>` : ''}<b>${esc(l)}</b></button>`).join('')}</div>`;
    const name = (id) => categoryName(categories.find((c) => String(c.id) === String(id)));
    let out = bubble(say('Salom! Nima kerak, topib beraman.', 'Здравствуйте! Что подобрать?'));
    if (!ask.cat) return out + pick(d.cats.slice(0, 8).map((c) => [c.id, c.name, c.img]));
    out += mine(name(ask.cat), 'cat'); const subs = B().cats(ask.cat).slice();
    if (subs.length > 1 && ask.sub === null) return out + bubble(say('Qaysi turi?', 'Какой вид?')) + pick([...subs.slice(0, 8).map((c) => [c.id, c.name, c.img]), ['', say('Farqi yo‘q', 'Не важно')]]);
    if (ask.sub) out += mine(name(ask.sub), 'sub');
    const list = asked(), r = ranges(list);
    if (r.length && ask.range === null) return out + bubble(say('Qancha atrofida bo‘lsin?', 'На какую сумму?')) + pick(r.map((x, i) => [i, x[2]]));
    if (r.length) out += mine(r[ask.range][2], 'range');
    const [lo, hi] = r.length ? r[ask.range] : [0, Infinity], hit = list.filter((p) => { const v = B().info(p).price; return v >= lo && v <= hi; }).sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.soldCount || 0) - (a.soldCount || 0) || (B().info(b).img ? 1 : 0) - (B().info(a).img ? 1 : 0));
    return `${out}${bubble(hit.length ? say(`Mana, eng mosi ${Math.min(3, hit.length)} ta:`, `Вот лучшие варианты: ${Math.min(3, hit.length)}`) : say('Bu narxda yo‘q ekan. Boshqasini tanlang.', 'За эту цену нет. Выберите другую.'))}${hit.length ? `<div class="h-found">${hit.slice(0, 3).map((p, i) => B().card(p, { n: i + 1 })).join('')}</div>` : ''}<div class="u-two"><button type="button" class="u-btn" data-u="home" data-h="ask-back" data-v="cat">${say('Qaytadan', 'Заново')}</button>${hit.length > 3 ? `<button type="button" class="u-btn is-main" data-u="cat" data-id="${esc(ask.sub || ask.cat)}">${say(`Hammasi: ${hit.length}`, `Все: ${hit.length}`)}</button>` : ''}</div>`;
  }
  function yordamchi(d) { return `<section class="h-ask">${askHtml(d)}</section><section class="u-sec">${B().head(say('Ommabop', 'Популярное'), 'data-u="all"')}${B().grid(d.best(8))}</section>${saleRail(d)}`; }
  /* ---------- 9. Kutish ---------- */
  const cells = (iso) => { const s = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000)), two = (n) => String(n).padStart(2, '0'); return [[Math.floor(s / 86400), say('kun', 'дн')], [two(Math.floor(s % 86400 / 3600)), say('soat', 'ч')], [two(Math.floor(s % 3600 / 60)), say('daq', 'мин')], [two(s % 60), say('son', 'сек')]]; };
  function kutish(d) {
    // Soat faqat haqiqiy tugash vaqti bor aksiyaga qo'yiladi.
    const deal = d.deals.filter((c) => c.endsAt).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))[0], hot = d.sale.length ? d.sale : d.fresh, words = hot.slice(0, 8).map((p) => `<span>${esc(productName(p))} <b>${B().info(p).off ? `−${B().info(p).off}%` : say('yangi', 'новинка')}</b></span>`).join('');
    const lead = hot[0];
    return `<section class="h-wait${deal ? ' has-clock' : ''}"><div class="h-wait-text"><small>${deal ? esc(deal.discountLabel || say('Aksiya', 'Акция')) : say('Yangi keldi', 'Новое поступление')}</small><h1>${esc(deal ? deal.name || say('Aksiya', 'Акция') : lead ? productName(lead) : shopDisplayName())}</h1>${deal ? `<div class="h-clock" data-end="${esc(deal.endsAt)}">${cells(deal.endsAt).map(([n, l]) => `<span><b>${n}</b><small>${l}</small></span>`).join('')}</div><button type="button" class="u-btn is-main" data-u="deal" data-kind="${esc(deal.kind)}" data-id="${esc(deal.id)}">${say('Ko‘rish', 'Смотреть')}</button>` : lead ? `${B().priceHtml(B().info(lead))}${cta(lead)}` : ''}</div>${lead ? `<button type="button" class="u-shot" ${open(lead)}>${B().pic(B().info(lead).full, 520, true)}</button>` : ''}</section>${words ? `<div class="h-tape" aria-hidden="true"><div>${words}${words}</div></div>` : ''}<section class="u-sec">${B().head(d.sale.length ? say('Chegirmada', 'Скидки') : say('Yangi kelganlar', 'Новинки'), d.sale.length ? 'data-u="sale"' : 'data-u="new"')}${B().grid(hot.slice(deal ? 0 : 1, 9))}</section>${catsRow(d)}<section class="u-sec">${B().head(say('Ommabop', 'Популярное'), 'data-u="all"')}${B().rail(d.top.slice(0, 10))}</section>`;
  }
  /* ---------- 10. Rasta ---------- */
  function rasta(d) {
    const shelf = (x) => { const list = x.items.filter((p) => p.stock > 0).sort((a, b) => (B().info(b).img ? 1 : 0) - (B().info(a).img ? 1 : 0) || (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0)).slice(0, 12); return list.length ? `<section class="h-shelf">${B().head(esc(x.name), `data-u="cat" data-id="${esc(x.id)}"`, String(x.count))}<div class="h-board">${list.map((p) => { const i = B().info(p); return `<article data-id="${esc(p.id)}"><button type="button" class="u-shot" ${open(p)} aria-label="${esc(productName(p))}">${B().pic(i.img, 180)}</button><div class="h-ticket" ${open(p)}>${B().priceHtml(i)}<b>${esc(productName(p))}</b></div>${cta(p, false)}${i.off ? `<em class="u-tag is-off">−${i.off}%</em>` : ''}</article>`; }).join('')}</div></section>` : ''; };
    const first = d.sale.length > 2 ? shelf({ name: say('Chegirmada', 'Скидки'), id: '', count: d.sale.length, items: d.sale }).replace('data-u="cat" data-id=""', 'data-u="sale"') : '';
    return `${d.banners.length ? slides(d.banners.slice(0, 5).map((b, i) => bannerHtml(b, i === 0))) : ''}<div class="h-signs">${d.cats.slice(0, 12).map((x) => `<button type="button" data-u="cat" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>${first}${d.cats.slice(0, 12).map(shelf).join('')}`;
  }

  const make = { klassik, vitrina, bittalab, top, muqova, bloklar, tezkor, yordamchi, kutish, rasta };
  const html = (id, d) => (make[id] || klassik)(d);

  /* ---------- Harakat ---------- */
  function slideTo(box, i) { const track = $('.u-track', box), n = track.children.length; i = (i + n) % n; track.scrollTo({ left: track.children[i].offsetLeft - track.offsetLeft, behavior: 'smooth' }); }
  function stageTo(stage, i) { const all = $$('article', stage); i = (i + all.length) % all.length; stage.dataset.at = i; all.forEach((a, n) => { a.classList.toggle('is-on', n === i); a.classList.toggle('is-past', n < i); }); const thumbs = $$('.h-thumbs button', stage); thumbs.forEach((b, n) => b.classList.toggle('is-on', n === i)); const t = thumbs[i], row = t?.parentElement; if (row) row.scrollTo({ left: t.offsetLeft - row.clientWidth / 2 + t.clientWidth / 2, behavior: 'smooth' }); }
  function mount(id, root) {
    for (const box of $$('.u-slides', root)) {
      const track = $('.u-track', box), pips = $$('.u-pips button', box); let at = 0, held = 0;
      track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== at) { at = i; pips.forEach((b, n) => b.classList.toggle('is-on', n === i)); } }, { passive: true });
      track.addEventListener('pointerdown', () => { held = Date.now(); }, { passive: true });
      if (pips.length > 1 && !UUI.lite) every(5200, () => { if (Date.now() - held < 9000 || box.getBoundingClientRect().bottom < 60) return; slideTo(box, at + 1); });
    }
    const stage = $('.h-stage', root);
    if (stage) { let x = null, held = 0; stage.addEventListener('pointerdown', (e) => { x = e.clientX; held = Date.now(); }, { passive: true }); stage.addEventListener('pointerup', (e) => { if (x !== null && Math.abs(e.clientX - x) > 42) { stageTo(stage, Number(stage.dataset.at) + (e.clientX < x ? 1 : -1)); stage.dataset.swiped = '1'; setTimeout(() => delete stage.dataset.swiped, 60); } x = null; }); stage.addEventListener('click', (e) => { if (stage.dataset.swiped) { e.stopPropagation(); e.preventDefault(); } }, true); if (!UUI.lite) every(5600, () => { if (Date.now() - held < 9000 || stage.getBoundingClientRect().bottom < 80) return; stageTo(stage, Number(stage.dataset.at) + 1); }); }
    const one = $('.h-one', root);
    if (one) { const n = $('.h-one-count b', one), total = $$('article[data-i]', one).length; const w = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) n.textContent = Math.min(total, Number(e.target.dataset.i || total - 1) + 1); }, { root: $('.h-one-track', one), threshold: 0.6 }); $$('article', one).forEach((a) => w.observe(a)); watchers.push(w); }
    const clock = $('.h-clock', root); if (clock) every(1000, () => { const c = cells(clock.dataset.end); $$('b', clock).forEach((b, i) => { if (b.textContent !== String(c[i][0])) b.textContent = c[i][0]; }); if (c.every((x) => !Number(x[0]))) render(); });
    const tape = $('.h-tape', root); if (tape) { const w = new IntersectionObserver((e) => tape.classList.toggle('is-still', !e[0].isIntersecting)); w.observe(tape); watchers.push(w); }
  }
  function act(b) {
    const h = b.dataset.h, i = Number(b.dataset.i);
    if (h === 'slide') slideTo(b.closest('.u-slides'), i); else if (h === 'stage') stageTo(b.closest('.h-stage'), i);
    else if (h === 'tab') { const d = B().data(); $$('.h-tabs button').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); }); $('.h-dense').innerHTML = B().grid(b.dataset.v === 'sale' ? d.sale.slice(0, 24) : b.dataset.v === 'fresh' ? d.fresh.slice(0, 24) : d.best(24)); }
    else if (h === 'ask' || h === 'ask-back') {
      const v = b.dataset.v; if (h === 'ask-back') { if (v === 'cat') Object.assign(ask, { cat: null, sub: null, range: null }); else if (v === 'sub') Object.assign(ask, { sub: null, range: null }); else ask.range = null; }
      else if (!ask.cat) ask.cat = v; else if (ask.sub === null && B().cats(ask.cat).length > 1) ask.sub = v; else ask.range = Number(v);
      const box = $('.h-ask'); box.innerHTML = askHtml(B().data()); B().syncBuys(box); if (ask.cat) box.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
  return { html, mount, stop, act };
})();
