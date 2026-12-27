/* UStorE: har ko'rinishning o'z headeri.
   a — tepa chiziq (pastga surilganda yashirinadi), b — asosiy qator (doim ko'rinadi), c — bo'limlar qatori (yashirinadi).
   x-m faqat telefonda, x-d faqat kompyuterda chiqadi. */
window.UHead = (() => {
  'use strict';
  const doc = document, B = () => window.UBuyer, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => escapeHtml(String(v ?? '')), ico = (n) => B().ico(n);

  /* ================= Qismlar ================= */

  const tab = (k) => `data-u="tab" data-tab="${k}"`;
  const brand = (cls = '', text = false) => `<button type="button" class="u-brand ${cls}" ${tab('home')} aria-label="${say('Bosh sahifa', 'Главная')}">${shopLogoUrl && !text ? `<img src="${esc(shopLogoUrl)}" alt="${esc(shopDisplayName())}">` : `<b>${esc(shopDisplayName())}</b>`}</button>`;
  const btn = (act, icon, label, cls = '', extra = '') => `<button type="button" class="t-i ${cls}" ${act} aria-label="${label}"><span>${ico(icon)}${extra}</span><b>${label}</b></button>`;
  const dot = '<i class="u-count" hidden></i>';
  const likes = (c = '') => btn('data-u="likes"', 'heart', say('Sevimli', 'Избранное'), c);
  const bag = (c = '') => btn(tab('cart'), 'bag', say('Savat', 'Корзина'), `t-bag ${c}`, dot);
  const orders = (c = '') => btn(tab('orders'), 'box', say('Buyurtma', 'Заказы'), c);
  const me = (c = '') => btn(tab('profile'), 'user', say('Profil', 'Профиль'), c);
  const mag = (c = '') => btn('data-u="find"', 'search', say('Qidirish', 'Поиск'), c);
  const menu = (c = '', word = say('Katalog', 'Каталог')) => btn('data-u="menu" aria-haspopup="dialog"', 'menu', word, `t-menu ${c}`);
  const find = (c = '', go = '') => `<button type="button" class="t-find ${c}" data-u="find">${ico('search')}<span>${say('Nima qidiryapsiz?', 'Что ищете?')}</span>${go ? `<em>${go === 'i' ? ico('search') : say('Qidirish', 'Найти')}</em>` : ''}</button>`;
  const lang = (c = '') => `<button type="button" class="t-lang ${c}" onclick="toggleUiLang()" aria-label="Til / Язык"><i class="${uiLang === 'ru' ? '' : 'is-on'}">O‘z</i><i class="${uiLang === 'ru' ? 'is-on' : ''}">Рус</i></button>`;
  const word = (act, text, c = '') => `<button type="button" class="t-w ${c}" ${act}>${text}</button>`;
  const words = (c = '') => { const d = B().data(), l = [word('data-u="new"', say('Yangi', 'Новинки'), c)]; if (d.sale.length) l.push(word('data-u="sale"', say('Chegirma', 'Скидки'), `is-sale ${c}`)); return l.join(''); };

  // Sozlanmagan narsa chiqmaydi: hammasi do'konning o'z ma'lumoti.
  const fact = (id) => window.UHomes.facts().find((f) => f.id === id);
  const tell = (id, icon, c = '') => { const f = fact(id); return f ? (f.href ? `<a class="t-f ${c}" href="${esc(f.href)}" ${/^http/.test(f.href) ? 'target="_blank" rel="noopener"' : ''}>${ico(icon)}<span>${esc(f.t)}</span></a>` : `<span class="t-f ${c}">${ico(icon)}<span>${esc(f.t)}</span></span>`) : ''; };
  const top = (d) => Math.max(0, ...d.sale.map((p) => B().info(p).off || 0));
  function news() {
    const d = B().data(), off = top(d), car = fact('car'), time = fact('time');
    return [car && /bepul|есплатн/i.test(car.t) ? say(`Yetkazish ${car.t}`, /^Бесплатно/.test(car.t) ? `Доставка: ${car.t.toLowerCase()}` : car.t) : '', off ? say(`Chegirma ${off}% gacha`, `Скидки до ${off}%`) : '', time ? say(`Har kuni ${time.t}`, `Ежедневно ${time.t}`) : '', d.all.length ? say(`${d.all.length} ta tovar`, `${d.all.length} товаров`) : ''].filter(Boolean);
  }
  const turns = (c = '') => { const n = news(); return n.length ? `<div class="t-say ${c}">${n.map((x, i) => `<span class="${i ? '' : 'is-on'}">${esc(x)}</span>`).join('')}</div>` : ''; };
  const tape = () => { const n = news(), one = n.map((x) => `<span>${esc(x)}</span>`).join(''); return n.length ? `<div class="t-tape" aria-label="${esc(n.join('. '))}"><div aria-hidden="true">${one.repeat(4)}</div><div aria-hidden="true">${one.repeat(4)}</div></div>` : ''; };

  // Bo'limlar qatori: asosiylari kam bo'lsa, ichidagilari ham qo'shiladi (nomi takrorlanmaydi).
  const shown = (id) => { const ids = new Set([String(id)]); let more = true; while (more) { more = false; for (const c of categories) if (c.parentId && ids.has(String(c.parentId)) && !ids.has(String(c.id))) { ids.add(String(c.id)); more = true; } } return products.filter((p) => p.isVisible !== false && ids.has(String(p.categoryId))); };
  const kids = (id) => categories.filter((c) => String(c.parentId || '') === String(id)).map((c) => ({ id: c.id, name: categoryName(c), n: shown(c.id).length })).filter((c) => c.n);
  function list(max = 10) {
    const d = B().data(), main = d.cats.map((c) => ({ id: c.id, name: c.name, img: c.img, n: c.count })), seen = new Set(main.map((c) => c.name)), rest = [];
    if (main.length < 7) for (const c of categories) if (c.parentId && !categories.some((x) => String(x.parentId || '') === String(c.id))) { const l = shown(c.id), name = categoryName(c); if (l.length && !seen.has(name)) { seen.add(name); rest.push({ id: c.id, name, n: l.length, img: l.map((p) => B().info(p).img).find(Boolean) }); } }
    return [...main, ...rest.sort((a, b) => b.n - a.n)].slice(0, max);
  }
  const row = ({ sale = true, pics = false, max = 10 } = {}) => { const d = B().data(), off = top(d); return `<nav class="t-row" aria-label="${say('Bo‘limlar', 'Разделы')}">${sale && off ? `<button type="button" class="is-sale" data-u="sale">${say(`−${off}% gacha`, `До −${off}%`)}</button>` : ''}${list(max).map((c) => `<button type="button" data-u="cat" data-id="${esc(c.id)}">${pics && c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : ''}${esc(c.name)}</button>`).join('')}</nav>`; };

  const today = () => { const d = new Date(), m = say(['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'])[d.getMonth()], w = say(['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'], ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'])[d.getDay()]; return say(`${d.getDate()}-${m}, ${w}`, `${d.getDate()} ${m}, ${w}`); };
  const hello = () => { const h = new Date().getHours(); return h < 5 ? say('Xayrli tun', 'Доброй ночи') : h < 12 ? say('Xayrli tong', 'Доброе утро') : h < 18 ? say('Xayrli kun', 'Добрый день') : say('Xayrli kech', 'Добрый вечер'); };

  /* ================= 10 ta header ================= */

  const LOOKS = {
    // To'liq do'kon: qora ma'lumot chizig'i, katta qidiruv, yozuvli belgilar, bo'limlar qatori
    hozirgi: () => ({ a: `<span class="x-d t-side">${tell('place', 'pin')}${tell('time', 'clock')}</span><span class="x-d t-side is-end">${word(tab('orders'), say('Buyurtma holati', 'Статус заказа'))}${tell('talk', 'phone')}${lang()}</span>${brand('x-m')}<span class="x-m t-side is-end">${likes()}${lang('is-one')}</span>`, b: `${brand('x-d')}${menu('is-fill', say('Bo‘limlar', 'Разделы'))}${find('is-wide', 'word')}${likes('x-d')}${bag('x-d')}${me('x-d')}`, c: row() }),
    // Uchta alohida shisha orolcha
    glass: () => ({ b: `<div class="t-isle">${brand()}</div><div class="t-isle x-d">${menu()}${words()}</div><div class="t-isle is-find x-d">${find()}</div><div class="t-isle">${mag('x-m')}${likes()}${orders('x-d')}${bag('x-d')}${me('x-d')}${lang('is-one')}</div>` }),
    // Faqat yozuv, logo o'rtada
    minimal: () => ({ b: `<div class="t-side">${menu('x-m')}${mag('x-m')}<span class="x-d t-side">${word('data-u="menu" aria-haspopup="dialog"', say('Katalog', 'Каталог'))}${words()}</span></div>${brand('is-mid')}<div class="t-side is-end"><span class="x-d t-side">${word('data-u="find"', say('Qidiruv', 'Поиск'))}${word('data-u="likes"', say('Sevimli', 'Избранное'))}${word(tab('orders'), say('Buyurtma', 'Заказы'))}${word(tab('profile'), say('Profil', 'Профиль'))}<button type="button" class="t-w t-bagw" ${tab('cart')}>${say('Savat', 'Корзина')}${dot}</button></span>${likes('x-m')}${lang('is-one')}</div>` }),
    // Butik: tilla xabar, logo o'rtada, keng harfli bo'limlar
    tungi: () => ({ a: turns(), b: `<div class="t-side x-d">${menu()}${mag()}${tell('talk', 'phone')}</div>${brand('is-mid')}<div class="t-side is-end"><span class="t-pill">${mag('x-m')}${likes()}${orders('x-d')}${bag('x-d')}${me('x-d')}${lang('is-one')}</span></div>`, c: row({ sale: false, max: 8 }) }),
    // Gazeta: sana, katta nom, ruknlar
    jurnal: () => ({ a: `<div class="t-date"><span>${today()}</span>${lang()}</div>${brand('is-huge', true)}`, b: `${menu('x-d')}${row({ sale: false, max: 9 })}<div class="t-side is-end">${mag()}${likes()}${orders('x-d')}${bag('x-d')}${me('x-d')}</div>` }),
    // Har tugma alohida rangli plitka
    bento: () => ({ b: `<div class="t-cell is-logo">${brand()}</div>${menu('t-cell is-p x-d')}<div class="t-cell is-find x-d">${find()}</div>${mag('t-cell is-1 x-m')}${likes('t-cell is-2')}${orders('t-cell is-1 x-d')}<button type="button" class="t-cell is-3 x-d t-money" ${tab('cart')} aria-label="${say('Savat', 'Корзина')}"><span>${ico('bag')}${dot}</span><b class="t-sum"></b></button>${me('t-cell is-4 x-d')}<div class="t-cell is-4">${lang('is-one')}</div>` }),
    // Bozor: yetkazish chizig'i, sariq tugmali qidiruv, bo'lim yorliqlari
    market: () => ({ a: `<span class="t-side">${tell('car', 'truck')}</span><span class="t-side is-end">${tell('talk', 'phone', 'x-d')}${word(tab('orders'), say('Buyurtmalarim', 'Мои заказы'), 'x-d')}${lang()}</span>`, b: `${brand()}${menu('is-line x-d')}${find('is-wide', 'i')}${likes()}${bag('x-d')}${me('x-d')}`, c: row() }),
    // Salomlashadi, rasmli pufakchalar
    yumshoq: () => ({ b: `<button type="button" class="t-hi" ${tab('home')}><small>${hello()}</small><b>${esc(shopDisplayName())}</b></button>${menu('x-d')}${find('x-d')}<div class="t-side is-end">${mag('x-m')}${likes()}${orders('x-d')}${bag('x-d')}${me('x-d')}${lang('is-one')}</div>`, c: row({ pics: true, max: 8 }) }),
    // Yuguruvchi yozuv va qalin chiziqli kataklar
    dadil: () => ({ a: tape(), b: `<div class="t-box is-logo">${brand()}</div>${menu('t-box x-d')}<div class="t-box is-find x-d">${find()}</div>${mag('t-box x-m')}${likes('t-box')}${orders('t-box x-d')}${bag('t-box x-d')}${me('t-box x-d')}<div class="t-box">${lang('is-one')}</div>` }),
    // Maysa bloki va kataklar
    kubik: () => ({ b: `${brand()}${menu('t-cube x-d')}${find('x-d')}${mag('t-cube x-m')}${likes('t-cube')}${orders('t-cube x-d')}${bag('t-cube x-d')}${me('t-cube x-d')}<div class="t-cube">${lang('is-one')}</div>` }),
    // Atlas hoshiya, o'rtada osilgan medalyon
    milliy: () => ({ a: '<i class="t-atlas"></i>', b: `<div class="t-side">${menu()}${mag()}<span class="x-d t-side">${words()}</span></div><div class="t-medal">${brand()}</div><div class="t-side is-end">${likes()}${orders('x-d')}${bag('x-d')}${me('x-d')}${lang('is-one')}</div>` }),
  };
  function html(ui) { const x = (LOOKS[ui] || LOOKS.hozirgi)(); return ['a', 'b', 'c'].filter((k) => x[k]).map((k) => `<div class="t-${k}"><div class="t-in">${x[k]}</div></div>`).join(''); }
  // Shu belgi o'zgarsagina header qayta chiziladi.
  const sign = () => { const d = B().data(); return [d.all.length, d.sale.length, top(d), d.cats.map((c) => c.id + c.name).join(), window.UHomes.facts().map((f) => f.t).join()].join('|'); };

  /* ================= Katalog oynasi ================= */

  function tree() {
    return `<div class="t-tree">${B().data().cats.map((c) => { const k = kids(c.id).flatMap((x) => { const l = kids(x.id); return l.length ? l.map((y) => ({ ...y, name: y.name, up: x.name })) : [x]; }), twice = new Set(k.map((x) => x.name).filter((n, i, a) => a.indexOf(n) !== i)), groups = k.some((x) => x.up) ? [...new Set(k.map((x) => x.up || ''))] : [''];
      return `<section><button type="button" class="t-tree-h" data-u="cat" data-id="${esc(c.id)}"><span class="u-shot">${c.img ? B().pic(c.img, 96) : ''}</span><b>${esc(c.name)}</b><small>${c.count}</small></button>${groups.map((g) => `${g ? `<h4>${esc(g)}</h4>` : ''}${k.filter((x) => (x.up || '') === g).map((x) => `<button type="button" data-u="cat" data-id="${esc(x.id)}">${esc(!g && twice.has(x.name) && x.up ? `${x.up}: ${x.name}` : x.name)}<small>${x.n}</small></button>`).join('')}`).join('')}</section>`; }).join('')}</div>`;
  }
  const openMenu = () => B().sheet(say('Katalog', 'Каталог'), tree(), 'is-menu');

  /* ================= Harakat ================= */

  let slim = false, wait = 0, timer = 0;
  function sum() {
    const all = Object.values(cart).reduce((n, x) => { const p = products.find((q) => String(q.id) === String(x.productId)); return p ? n + (productVariants(p).length ? variantPrice(p, x.size, x.color) : p.price) * (Number(x.qty) || 0) : n; }, 0) + Object.values(bundleCart).reduce((n, x) => n + x.bundlePrice * x.qty, 0);
    $$('.t-sum').forEach((el) => { el.textContent = all ? `${B().spaced(all)} ${say('so‘m', 'сум')}` : say('Savat', 'Корзина'); });
  }
  function fit() { wait = 0; if (!doc.body.classList.contains('u-on')) return; const y = scrollY, next = !!activePage || (slim ? y > 24 : y > 110); if (next !== slim) { slim = next; doc.body.classList.toggle('u-slim', slim); } }
  addEventListener('scroll', () => { if (!wait) wait = requestAnimationFrame(fit); }, { passive: true });
  function start() {
    clearInterval(timer); sum(); fit(); const row2 = $('#u-top .t-row .is-on'); if (row2) row2.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (!$('#u-top .t-say span + span')) return;
    timer = setInterval(() => { if (doc.hidden || slim) return; const l = $$('#u-top .t-say span'), i = l.findIndex((x) => x.classList.contains('is-on')); if (!l.length) return; l[i]?.classList.remove('is-on'); l[(i + 1) % l.length].classList.add('is-on'); }, 3800);
  }
  return { html, sign, openMenu, start, sum, fit, looks: Object.keys(LOOKS) };
})();
