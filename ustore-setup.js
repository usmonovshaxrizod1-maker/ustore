/* UStorE admin: do'konni qadamba-qadam ochish. Sakkiz qadam, har biri o'zi saqlanadi;
   yarmida chiqilsa shu joydan davom etadi. Hamma saqlash oddiy sozlamalar bilan bir xil yo'ldan o'tadi. */
window.USetup = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => escapeHtml(String(v ?? '')), icon = (n) => `<i data-lucide="${n}"></i>`;
  const STEPS = () => [
    ['ui', say('Ko‘rinish', 'Вид')], ['palette', say('Rang', 'Цвет')], ['home', say('Bosh sahifa', 'Главная')], ['info', say('Do‘kon', 'Магазин')],
    ['cats', say('Kataloglar', 'Каталоги')], ['goods', say('Tovarlar', 'Товары')], ['ways', say('Yetkazish va to‘lov', 'Доставка и оплата')], ['open', say('Ochish', 'Открытие')],
  ];
  const TITLE = {
    ui: ['Do‘koningiz qanday ko‘rinsin?', 'Как будет выглядеть магазин?'], palette: ['Rangini tanlang', 'Выберите цвет'], home: ['Bosh sahifa qanday bo‘lsin?', 'Какой будет главная?'],
    info: ['Do‘kon haqida', 'О магазине'], cats: ['Nima sotasiz?', 'Что вы продаёте?'], goods: ['Tovar qo‘shing', 'Добавьте товары'], ways: ['Qanday yetkazasiz va pul olasiz?', 'Доставка и оплата'], open: ['Hammasi tayyormi?', 'Всё готово?'],
  };
  const TRADES = [
    ['wear', 'shirt', 'Kiyim', 'Одежда'], ['shoes', 'footprints', 'Poyabzal', 'Обувь'], ['food', 'apple', 'Oziq-ovqat', 'Продукты'], ['flower', 'flower-2', 'Gullar', 'Цветы'], ['beauty', 'sparkles', 'Go‘zallik', 'Красота'],
    ['phone', 'smartphone', 'Telefon', 'Телефоны'], ['tech', 'tv', 'Texnika', 'Техника'], ['sport', 'dumbbell', 'Sport ozuqasi', 'Спортпит'], ['gear', 'trophy', 'Sport anjomi', 'Спорттовары'], ['furniture', 'sofa', 'Mebel', 'Мебель'],
    ['home', 'lamp', 'Uy buyumlari', 'Для дома'], ['kids', 'baby', 'Bolalar', 'Детское'], ['book', 'book-open', 'Kitob, kanselyariya', 'Книги, канцелярия'], ['auto', 'car', 'Avto', 'Авто'], ['jewel', 'gem', 'Zargarlik', 'Украшения'],
  ];
  const HOURS = ['09:00-18:00', '10:00-20:00', '10:00-22:00', '24/7'];
  let at = null, trades = new Set(), off = new Set(), ways = null, timers = {}, busy = false, done = null, note = '';

  const can = () => isAdminMode && isUserAnAdmin && hasPermission('shop.settings.manage');
  const isOn = () => !!(typeof shopSetup !== 'undefined' && shopSetup && !shopSetup.open && can());
  const phoneOk = () => isValidPhone(shopContact?.phone);
  const goodsReady = () => products.filter((p) => p.status !== 'DELETED' && p.isVisible !== false && Number(p.price) > 0);
  const conf = () => fulfillmentConfig || {};
  const hasRegions = (m) => !!m?.enabled && Object.values(m.regions || {}).some((r) => r.enabled);
  // Yangi do'konda sozlama hali yo'q bo'ladi, ilova standartini ko'rsatadi: egasi shu qadamdan o'tmaguncha u hisobga olinmaydi.
  let waysSaved = false;
  const waysSet = () => waysSaved || (shopSetup?.step || 0) > 6 || !!shopSetup?.open;
  const hasDelivery = () => { if (!waysSet()) return false; const d = conf().delivery || {}; return hasRegions(d.free) || hasRegions(d.fixed) || hasRegions(d.taxi) || !!(d.post?.enabled && d.post.providers.some(hasRegions)); };
  const hasPayment = () => waysSet() && (conf().payments?.methods || []).some(hasRegions);
  // Ochish uchun shart bo'lgan beshta narsa; qolgani keyin ham bo'laveradi.
  const checks = () => [
    ['info', say('Do‘kon nomi', 'Название'), !!shopContact?.name?.trim(), shopContact?.name], ['info', say('Telefon', 'Телефон'), phoneOk(), shopContact?.phone],
    ['goods', say('Kamida bitta tovar', 'Хотя бы один товар'), goodsReady().length > 0, goodsReady().length ? `${goodsReady().length} ${say('ta', 'шт.')}` : ''],
    ['ways', say('Yetkazish usuli', 'Способ доставки'), hasDelivery(), hasDelivery() ? wayNames().delivery : ''], ['ways', say('To‘lov usuli', 'Способ оплаты'), hasPayment(), hasPayment() ? wayNames().pay : ''],
  ];
  const isDone = (k) => (k === 'info' ? checks().slice(0, 2).every((c) => c[2]) : k === 'cats' ? categories.length > 0 : k === 'goods' ? goodsReady().length > 0 : k === 'ways' ? hasDelivery() && hasPayment() : k === 'open' ? !!shopSetup?.open : (shopSetup?.step || 0) > STEPS().findIndex(([id]) => id === k));
  function wayNames() {
    const d = conf().delivery || {}, out = [];
    if (hasRegions(d.free) || hasRegions(d.fixed)) out.push(say('Kuryer', 'Курьер'));
    if (hasRegions(d.taxi)) out.push(say('Taksi', 'Такси'));
    if (d.post?.enabled && d.post.providers.some(hasRegions)) out.push(say('Pochta', 'Почта'));
    const names = { CASH: say('Naqd', 'Наличные'), CARD: say('Karta', 'Карта'), QR: 'QR', CLICK: 'Click', PAYME: 'Payme', UZUM: 'Uzum' };
    return { delivery: out.join(', '), pay: (conf().payments?.methods || []).filter(hasRegions).map((m) => names[m.id]).join(', ') };
  }

  /* ---------- Saqlash ---------- */

  function later(key, work, wait = 700) {
    clearTimeout(timers[key]?.t); status(say('Saqlanmoqda…', 'Сохраняем…'));
    const run = async () => { delete timers[key]; try { await work(); if (!Object.keys(timers).length) status(say('Saqlandi', 'Сохранено')); } catch (e) { console.error(e); status(say('Saqlanmadi. Internetni tekshiring', 'Не сохранено. Проверьте интернет'), true); throw e; } };
    timers[key] = { t: setTimeout(() => void run().catch(() => {}), wait), run };
  }
  async function flush() { for (const x of Object.values(timers)) { clearTimeout(x.t); await x.run(); } }
  function status(text, bad = false) { note = text; const el = doc.querySelector('.st-note'); if (el) { el.textContent = text; el.classList.toggle('is-bad', bad); } }
  const saveStyle = (style) => later('style', () => window.UAdmin.saveDraft({ style, themeId: 'custom', colors: UUI.colors(style), homeView: { layout: style.home === 'klassik' ? 'classic' : 'vitrina', feed: false, nav: 'classic' } }), 400);
  function saveInfo(key, value) {
    shopContact = { ...shopContact, [key]: value || null };
    later('info', async () => {
      const send = { ...shopContact }; if (send.phone && !isValidPhone(send.phone)) delete send.phone; else if (send.phone) send.phone = send.phone.replace(/\s+/g, '');
      delete send.startMessage; delete send.startImageUrl; delete send.addressRu;
      await callApi('set_shop_contact', send); updateHeaderChrome();
    });
  }

  /* ---------- Yetkazish va to'lov: sodda ko'rinish <-> to'liq sozlama ---------- */

  function readWays() {
    const c = commerce.normalizeConfig(conf(), TOP_LEVEL_REGION_IDS), d = c.delivery, on = (m) => Object.keys(m?.regions || {}).filter((r) => m.regions[r].enabled), card = c.payments.methods.find((m) => m.id === 'CARD');
    const free = d.free.enabled ? on(d.free) : [], fixed = d.fixed.enabled ? on(d.fixed) : [], regions = [...new Set([...fixed, ...free, ...(d.taxi.enabled ? on(d.taxi) : [])])];
    return {
      regions: regions.length ? regions : ['tashkent_city'], courier: free.length + fixed.length > 0, fee: fixed.length ? d.fixed.regions[fixed[0]].fee || 0 : 0, freeFrom: d.free.enabled && d.free.minimumEnabled ? d.free.minimumSubtotal : 0,
      taxi: hasRegions(d.taxi), post: d.post.enabled && d.post.providers.some(hasRegions), cash: hasRegions(c.payments.methods.find((m) => m.id === 'CASH')), card: hasRegions(card), number: card.cardNumber || '', holder: card.cardHolder || '',
    };
  }
  function writeWays(w) {
    const c = commerce.normalizeConfig(cloneData(conf()), TOP_LEVEL_REGION_IDS), d = c.delivery, area = (list, extra = {}) => Object.fromEntries(list.map((r) => [r, { enabled: true, ...extra }]));
    const paid = w.courier && w.fee > 0, method = (id) => c.payments.methods.find((m) => m.id === id);
    d.fixed.enabled = paid; if (paid) d.fixed.regions = area(w.regions, { fee: w.fee });
    d.free.enabled = w.courier && (!paid || w.freeFrom > 0); d.free.minimumEnabled = d.free.enabled && paid; d.free.minimumSubtotal = w.freeFrom || 0; if (d.free.enabled) d.free.regions = area(w.regions);
    d.taxi.enabled = w.taxi; if (w.taxi) d.taxi.regions = area(w.regions);
    d.post.enabled = w.post; if (w.post && !d.post.providers.some(hasRegions)) Object.assign(d.post.providers.find((p) => p.id === 'BTS'), { enabled: true, regions: area(TOP_LEVEL_REGION_IDS, { payer: 'CUSTOMER' }) });
    Object.assign(method('CASH'), { enabled: w.cash, regions: w.cash ? area(w.courier || w.taxi ? w.regions : TOP_LEVEL_REGION_IDS) : {} });
    const cardOk = w.card && cardProblem(w) === '';
    Object.assign(method('CARD'), { enabled: cardOk, regions: cardOk ? area(TOP_LEVEL_REGION_IDS) : {}, ...(cardOk ? { cardNumber: w.number, cardHolder: w.holder.trim(), receiptRequired: true } : {}) });
    c.checkout = { enabled: true, phone: c.checkout.phone || shopContact?.phone || '', telegram: c.checkout.telegram || shopContact?.telegram || '', instagram: c.checkout.instagram || shopContact?.instagram || '' };
    return c;
  }
  const cardProblem = (w) => (!/^\d{16}$/.test(w.number.replace(/\s/g, '')) ? say('Karta raqami 16 ta raqam', 'Номер карты: 16 цифр') : !w.holder.trim() ? say('Karta egasini yozing', 'Укажите владельца карты') : '');
  function saveWays() {
    later('ways', async () => {
      const checked = commerce.validateConfig(writeWays(ways), TOP_LEVEL_REGION_IDS); if (checked.issues.length) return;
      const r = await callApi('set_fulfillment_config', { config: checked.config });
      fulfillmentConfig = commerce.normalizeConfig(r.fulfillmentConfig, TOP_LEVEL_REGION_IDS); fulfillmentDraft = null; waysSaved = true; bar();
    });
  }

  /* ---------- Sahifalar ---------- */

  const field = (key, label, attrs = '', value = shopContact?.[key]) => `<label class="gd-field"><span>${label}</span><input data-st-info="${key}" value="${esc(value || '')}" ${attrs}></label>`;
  const flip = (key, ic, title, sub, body = '') => `<section class="st-way${ways[key] ? ' is-on' : ''}"><label><span class="st-ic">${icon(ic)}</span><span><b>${title}</b><small>${sub}</small></span><input type="checkbox" role="switch" data-st-way="${key}"${ways[key] ? ' checked' : ''}></label>${ways[key] && body ? `<div class="st-way-body">${body}</div>` : ''}</section>`;
  const sum = (v) => window.UGoods.spaced(v);
  const shortRegion = (r) => (r.id === 'tashkent_city' ? say('Toshkent shahri', 'г. Ташкент') : r.id === 'tashkent_region' ? say(r.nameUz, r.nameRu) : say(r.nameUz, r.nameRu).replace(/\s*(viloyati|область|Respublikasi)$/i, '').replace(/^Республика\s+/, ''));
  const PAGE = {
    info: () => `<div class="st-form">
      <button type="button" class="st-logo" data-st="logo">${shopLogoSquareUrl ? `<img src="${esc(shopLogoSquareUrl)}" alt="">` : icon('image-plus')}<span><b>${shopLogoSquareUrl ? say('Logoni almashtirish', 'Заменить логотип') : say('Logo qo‘shish', 'Добавить логотип')}</b><small>${say('Bo‘lmasa nomi yoziladi', 'Нет логотипа — будет название')}</small></span></button><input type="file" accept="image/*" hidden data-st-logo>
      ${field('name', say('Do‘kon nomi', 'Название магазина'), 'maxlength="100" autocomplete="organization"')}
      ${field('phone', say('Telefon', 'Телефон'), 'type="tel" inputmode="tel" placeholder="+998 90 123 45 67" autocomplete="tel"', shopContact?.phone || '+998 ')}
      <details class="st-more"${shopContact?.address || shopContact?.telegram || shopContact?.instagram || shopContact?.workHours ? ' open' : ''}><summary>${say('Manzil va ijtimoiy tarmoqlar', 'Адрес и соцсети')}${icon('chevron-down')}</summary>
        ${field('address', say('Manzil', 'Адрес'), 'maxlength="500"')}
        <div class="gd-field"><span>${say('Ish vaqti', 'Время работы')}</span><div class="gd-chips">${HOURS.map((h) => `<button type="button" data-st-hours="${h}" class="${shopContact?.workHours === h ? 'is-on' : ''}">${h.replace('-', '–')}</button>`).join('')}</div></div>
        ${field('telegram', 'Telegram', 'placeholder="@dokon" autocapitalize="off"')}${field('instagram', 'Instagram', 'placeholder="@dokon" autocapitalize="off"')}</details></div>`,
    cats: () => {
      const list = suggested();
      return `<div class="st-trades">${TRADES.map(([id, ic, uz, ru]) => `<button type="button" data-st-trade="${id}" aria-pressed="${trades.has(id)}" class="${trades.has(id) ? 'is-on' : ''}">${icon(ic)}<span>${say(uz, ru)}</span></button>`).join('')}</div>
      ${list.length ? `<h3>${say('Shu kataloglar ochiladi', 'Будут созданы каталоги')}</h3><p class="st-hint">${say('Keraksizini bosib olib tashlang', 'Лишние уберите нажатием')}</p>${list.map(([top, titles]) => `<div class="st-cats"><b>${esc(top)}</b><div>${titles.map((t) => { const k = `${top}>${t}`; return `<button type="button" data-st-cat="${esc(k)}" aria-pressed="${!off.has(k)}" class="${off.has(k) ? '' : 'is-on'}">${icon(off.has(k) ? 'plus' : 'check')}${esc(t)}</button>`; }).join('')}</div></div>`).join('')}` : ''}
      ${categories.length ? `<h3>${say('Ochilgan kataloglar', 'Созданные каталоги')} <small>${categories.length}</small></h3><div class="st-cats"><div>${categories.filter((c) => !c.parentId).map((c) => `<span>${esc(categoryName(c))}</span>`).join('')}</div></div>` : ''}
      <form class="st-own" data-st-own><input maxlength="80" placeholder="${say('O‘z katalogingiz nomi', 'Своё название каталога')}" aria-label="${say('Yangi katalog', 'Новый каталог')}"><button type="submit">${icon('plus')}${say('Qo‘shish', 'Добавить')}</button></form>`;
    },
    goods: () => {
      const list = products.filter((p) => p.status !== 'DELETED');
      return `<div class="st-adds"><button type="button" data-st="one"><span class="st-ic">${icon('package-plus')}</span><b>${say('Bittalab', 'По одному')}</b><small>${say('Rasm, nom, narx', 'Фото, название, цена')}</small></button>
        <button type="button" data-st="many"><span class="st-ic">${icon('messages-square')}</span><b>${say('Ko‘pini birdan', 'Сразу много')}</b><small>${say('Telegram kanal yoki matndan', 'Из Telegram-канала или текста')}</small></button>
        ${hasPermission('products.import_export') ? `<button type="button" data-st="excel"><span class="st-ic">${icon('file-spreadsheet')}</span><b>Excel</b><small>${say('Tayyor jadvaldan', 'Из готовой таблицы')}</small></button>` : ''}</div>
      ${list.length ? `<h3>${say('Qo‘shilganlar', 'Добавлено')} <small>${list.length}</small></h3><div class="st-goods">${list.slice(0, 24).map((p) => `<button type="button" data-st-edit="${esc(p.id)}">${p.thumbImg || p.img ? `<img src="${esc(p.thumbImg || p.img)}" alt="" loading="lazy">` : `<span class="gd-nopic">${icon('package')}</span>`}<b>${esc(productName(p))}</b><small${Number(p.price) > 0 ? '' : ' class="is-bad"'}>${Number(p.price) > 0 ? `${sum(p.price)} ${say('so‘m', 'сум')}` : say('Narxi yo‘q', 'Нет цены')}</small></button>`).join('')}</div>${list.length > 24 ? `<p class="st-hint">+${list.length - 24}</p>` : ''}` : ''}`;
    },
    ways: () => {
      ways ||= readWays(); const pick = `<div class="st-regions">${[...TOP_LEVEL_REGIONS].sort((a, b) => (b.id === 'tashkent_city') - (a.id === 'tashkent_city')).map((r) => `<button type="button" data-st-region="${r.id}" aria-pressed="${ways.regions.includes(r.id)}" class="${ways.regions.includes(r.id) ? 'is-on' : ''}">${esc(shortRegion(r))}</button>`).join('')}<button type="button" class="is-all" data-st-region="*">${ways.regions.length === TOP_LEVEL_REGION_IDS.length ? say('Faqat Toshkent', 'Только Ташкент') : say('Hammasi', 'Все')}</button></div>`;
      const money = (key, label, hint) => `<label class="gd-field"><span>${label}</span><input inputmode="numeric" data-st-money="${key}" value="${ways[key] ? sum(ways[key]) : ''}" placeholder="${hint}"></label>`;
      return `<h3>${say('Yetkazish', 'Доставка')}</h3>
        ${flip('courier', 'bike', say('O‘zim yoki kuryer', 'Сам или курьер'), say('Eshikkacha olib borasiz', 'До двери клиента'), `<div class="st-two">${money('fee', say('Narxi', 'Цена'), say('0 = bepul', '0 = бесплатно'))}${ways.fee > 0 ? money('freeFrom', say('Shu summadan bepul', 'Бесплатно от'), say('Shart emas', 'Не обязательно')) : ''}</div><span class="st-sub">${say('Qayerlarga', 'Куда')}</span>${pick}`)}
        ${flip('taxi', 'car-taxi-front', say('Taksi', 'Такси'), say('Mijoz haydovchiga to‘laydi', 'Клиент платит водителю'), ways.courier ? '' : `<span class="st-sub">${say('Qayerlarga', 'Куда')}</span>${pick}`)}
        ${flip('post', 'package-check', say('BTS pochta', 'Почта BTS'), say('Butun O‘zbekistonga, mijoz to‘laydi', 'По всему Узбекистану, платит клиент'))}
        <h3>${say('To‘lov', 'Оплата')}</h3>
        ${flip('cash', 'banknote', say('Naqd', 'Наличные'), say('Tovarni olganda', 'При получении'))}
        ${flip('card', 'credit-card', say('Kartaga o‘tkazish', 'Перевод на карту'), say('Mijoz chek rasmini yuboradi', 'Клиент отправит фото чека'), `<div class="st-two"><label class="gd-field"><span>${say('Karta raqami', 'Номер карты')}</span><input data-st-card="number" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="8600 0000 0000 0000" value="${esc(ways.number)}"></label><label class="gd-field"><span>${say('Egasi', 'Владелец')}</span><input data-st-card="holder" autocomplete="off" maxlength="60" value="${esc(ways.holder)}"></label></div><p class="st-bad" data-st-cardbad></p>`)}
        <p class="st-hint">${say('Click, Payme va boshqa pochtalarni keyin «Do‘kon» bo‘limida ulaysiz', 'Click, Payme и другие службы подключите позже в разделе «Магазин»')}</p>`;
    },
    open: () => {
      const list = checks(), left = list.filter((c) => !c[2]).length;
      return `<div class="st-final"><div class="st-check">${list.map(([to, name, ok, value]) => `<button type="button" data-st-go="${to}" class="${ok ? 'is-ok' : ''}">${icon(ok ? 'circle-check' : 'circle')}<b>${name}</b><small>${ok ? esc(value || '') : say('To‘ldirish', 'Заполнить')}</small>${icon('chevron-right')}</button>`).join('')}
        <button type="button" class="gd-quiet" data-st="peek">${icon('eye')}${say('Mijoz ko‘zi bilan ko‘rish', 'Посмотреть глазами клиента')}</button></div>
        <div class="st-show" id="st-show"></div></div>${left ? '' : `<p class="st-hint">${say('Ochilgandan keyin ham hammasini o‘zgartirsa bo‘ladi', 'После открытия всё можно изменить')}</p>`}`;
    },
  };
  // Tanlangan soha bo'yicha lug'atdagi kataloglar; borlari qayta taklif qilinmaydi.
  function suggested() {
    const have = new Set(categories.map((c) => ULex.clean(c.name))), out = new Map();
    for (const k of ULex.kinds) { if (!trades.has(k.trade) || have.has(ULex.clean(k.title))) continue; if (!out.has(k.top)) out.set(k.top, []); if (!out.get(k.top).includes(k.title)) out.get(k.top).push(k.title); }
    return [...out];
  }
  const wanted = () => suggested().flatMap(([top, titles]) => titles.filter((t) => !off.has(`${top}>${t}`)).map((t) => (top === t ? [t] : [top, t])));

  /* ---------- Chizish ---------- */

  const key = () => STEPS()[at][0];
  function nextLabel() {
    const k = key();
    if (k === 'open') return busy ? say('Ochilmoqda…', 'Открываем…') : say('Do‘konni ochish', 'Открыть магазин');
    if (k === 'cats' && wanted().length) return say('Davom etish', 'Продолжить');
    if (k === 'ways' && !waysSet() && (ways?.courier || ways?.taxi || ways?.post) && (ways.cash || ways.card)) return say('Keyingi', 'Далее');
    return ['cats', 'goods', 'ways', 'info'].includes(k) && !isDone(k) ? say('Keyinroq', 'Позже') : say('Keyingi', 'Далее');
  }
  function bar() {
    const next = doc.querySelector('[data-st=next]'); if (!next) return;
    const k = key(), blocked = k === 'open' && checks().some((c) => !c[2]);
    next.innerHTML = `${esc(nextLabel())}${k === 'open' ? '' : icon('arrow-right')}`; next.disabled = busy || blocked;
    next.classList.toggle('is-soft', ['cats', 'goods', 'ways', 'info'].includes(k) && !isDone(k) && !(k === 'cats' && wanted().length) && !(k === 'ways' && nextLabel() === say('Keyingi', 'Далее')));
    doc.querySelectorAll('.st-steps button').forEach((b, i) => { b.classList.toggle('is-done', isDone(b.dataset.stGo)); b.classList.toggle('is-on', i === at); });
    safeCreateIcons();
  }
  function render(container) {
    if (done) return finish(container);
    if (!isOn()) { closePage(); return; }
    if (at === null) at = Math.min(7, Math.max(0, shopSetup.step || 0));
    const steps = STEPS(), k = steps[at][0];
    if (container.querySelector(`.st[data-step="${k}-${uiLang}"]`)) { if (k === 'cats' || k === 'goods') body(); bar(); return; }
    container.innerHTML = `<div class="st gd" data-step="${k}-${uiLang}"><header class="st-top"><div><small>${at + 1} / ${steps.length}</small><b>${steps[at][1]}</b><span class="st-note" role="status">${esc(note)}</span></div><button type="button" data-st="later">${say('Chiqish', 'Выйти')}</button></header>
      <nav class="st-steps" aria-label="${say('Qadamlar', 'Шаги')}">${steps.map(([id, name]) => `<button type="button" data-st-go="${id}" aria-label="${esc(name)}"><i></i><span>${name}</span></button>`).join('')}</nav>
      <main class="${['ui', 'palette', 'home'].includes(k) ? 'is-look' : ''}"><h2>${say(...TITLE[k])}</h2><div id="st-body"></div></main>
      <footer><button type="button" class="st-back" data-st="back"${at ? '' : ' hidden'}>${icon('arrow-left')}<span>${say('Orqaga', 'Назад')}</span></button><button type="button" class="gd-save" data-st="next"></button></footer></div>`;
    body(); bar(); container.scrollTo?.(0, 0); scrollTo(0, 0);
  }
  // Namuna do'konda dizayn yasab kelgan bo'lsa (ustore-try.js cookie'si), yangi do'kon shundan boshlanadi. Bir marta ishlatiladi.
  function tryLook(live) {
    let v = ''; try { v = localStorage.getItem('ustore_look') || ''; } catch (_) { /* yopiq xotira */ } v ||= (doc.cookie.match(/(?:^|; )ustore_look=([^;]*)/) || [])[1]; if (!v || live.home || live.palette || live.tint) return null;
    const [ui, home, palette, tint, tintA, tintB] = v.split('.'), hex6 = (c) => (/^[0-9a-f]{6}$/i.test(c || '') ? `#${c.toLowerCase()}` : ''), u = UUI.list.find((x) => x.id === ui), wide = /(^|\.)ustr\.uz$/.test(location.hostname) ? '; domain=.ustr.uz' : ''; doc.cookie = `ustore_look=; path=/; max-age=0${wide}`; if (!u) return null;
    return { ui, home: u.homes.includes(home) ? home : u.homes[0], palette: u.palettes.some((p) => p.id === palette) ? palette : 'p1', tint: hex6(tint), tintA: hex6(tintA), tintB: hex6(tintB) };
  }
  function body() {
    const el = doc.getElementById('st-body'), k = key(); if (!el) return;
    const live = window.UAdmin.designState().style || {}, tried = tryLook(live), style = { ...live, ...tried, home: tried?.home || live.home || window.UBuyer.style().home }; if (tried) saveStyle(style);
    if (['ui', 'palette', 'home'].includes(k)) { ULook.picker(el, { style, start: k, onChange: saveStyle }); return; }
    el.innerHTML = PAGE[k](); safeCreateIcons();
    if (k === 'open') { const show = doc.getElementById('st-show'); if (show) ULook.show(show, style); }
  }
  async function go(to) {
    if (busy) return;
    const steps = STEPS(), i = typeof to === 'number' ? to : steps.findIndex(([id]) => id === to); if (i < 0 || i > 7) return;
    try { await flush(); } catch (_) { return showActionToast(say('Saqlanmadi. Internetni tekshiring', 'Не сохранено. Проверьте интернет'), 'error', 2200); }
    at = i; note = ''; shopSetup.step = Math.max(shopSetup.step || 0, i);
    void callApi('save_setup', { step: shopSetup.step }).catch((e) => console.error(e));
    render(doc.getElementById('page-container'));
  }
  async function next() {
    const k = key();
    if (k === 'open') return openShop();
    if (k === 'cats' && wanted().length) {
      busy = true; bar();
      try { await callApi('bulk_create_categories', { paths: wanted() }); trades.clear(); off.clear(); await loadCatalog(); }
      catch (e) { console.error(e); return showActionToast(say('Kataloglar ochilmadi', 'Каталоги не созданы'), 'error', 2200); }
      finally { busy = false; bar(); }
    }
    if (k === 'ways' && ways?.card && cardProblem(ways)) { const p = doc.querySelector('[data-st-cardbad]'); if (p) { p.textContent = cardProblem(ways); p.scrollIntoView({ block: 'center' }); return; } }
    if (k === 'ways' && !waysSet()) saveWays();
    return go(at + 1);
  }
  async function openShop() {
    if (busy) return; busy = true; bar();
    try {
      await flush();
      if (window.UAdmin.hasDraft()) await window.UAdmin.publish(true);
      const r = await callApi('open_shop', {});
      shopSetup = r.setup || { open: true }; shopOpen = true; done = { url: r.url || '', bot: r.botUsername || '' };
      busy = false; render(doc.getElementById('page-container'));
    } catch (e) {
      console.error(e); busy = false; bar();
      showActionToast(String(e?.message) === 'setup_incomplete' ? say('Hali to‘ldirilmagan joy bor', 'Есть незаполненные пункты') : say('Ochilmadi. Qayta urinib ko‘ring', 'Не открылось. Попробуйте ещё раз'), 'error', 2400);
    }
  }
  function finish(container) {
    const link = done.url || (done.bot ? `https://t.me/${done.bot}` : '');
    container.innerHTML = `<div class="st st-done gd"><img src="./assets/art/store.webp" alt="" width="150" height="150"><h2>${say('Do‘kon ochildi!', 'Магазин открыт!')}</h2>${link ? `<p>${esc(link.replace('https://', ''))}</p><div><button type="button" class="gd-save" data-st="copy">${icon('copy')}${say('Havolani nusxalash', 'Скопировать ссылку')}</button><a class="gd-quiet" href="https://t.me/share/url?url=${encodeURIComponent(link)}" target="_blank" rel="noopener">${icon('send')}${say('Telegramda ulashish', 'Поделиться в Telegram')}</a></div>` : ''}<button type="button" class="gd-quiet" data-st="finish">${say('Boshqaruvga o‘tish', 'Перейти в панель')}</button></div>`;
    safeCreateIcons(); done.link = link;
  }
  // Boshqaruv ekranidagi eslatma: yopiq do'kon qayerda to'xtagani.
  function cardHtml() {
    if (!isOn()) return '';
    const list = checks(), ok = list.filter((c) => c[2]).length;
    return `<button type="button" class="st-card" data-st-resume><span class="st-ic">${icon('store')}</span><span><b>${say('Do‘kon hali yopiq', 'Магазин ещё закрыт')}</b><small>${ok < list.length ? `${say('Tayyor', 'Готово')}: ${ok} / ${list.length}` : say('Hammasi tayyor, ochish qoldi', 'Всё готово, осталось открыть')}</small></span><em>${say('Davom etish', 'Продолжить')}</em></button>`;
  }
  // Yangi do'konning egasi kirishi bilan usta o'zi ochiladi, "Keyinroq" bosilsa shu kirishda qayta chiqmaydi.
  let asked = false;
  function auto() { if (asked || !isOn() || activePage) return false; asked = true; openPage('SETUP'); return true; }

  /* ---------- Hodisalar ---------- */

  doc.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-st-resume]')) { at = null; return openPage('SETUP'); }
    const root = e.target.closest?.('.st'); if (!root) return;
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.stGo) return void go(d.stGo);
    if (d.stTrade) { trades.has(d.stTrade) ? trades.delete(d.stTrade) : trades.add(d.stTrade); body(); return bar(); }
    if (d.stCat) { off.has(d.stCat) ? off.delete(d.stCat) : off.add(d.stCat); body(); return bar(); }
    if (d.stHours) { const v = shopContact?.workHours === d.stHours ? null : d.stHours; saveInfo('workHours', v); b.parentNode.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x.dataset.stHours === v)); return; }
    if (d.stRegion === '*') { ways.regions = ways.regions.length === TOP_LEVEL_REGION_IDS.length ? ['tashkent_city'] : [...TOP_LEVEL_REGION_IDS]; body(); return saveWays(); }
    if (d.stRegion) { const has = ways.regions.includes(d.stRegion); if (has && ways.regions.length === 1) return; ways.regions = has ? ways.regions.filter((r) => r !== d.stRegion) : [...ways.regions, d.stRegion]; b.classList.toggle('is-on', !has); b.setAttribute('aria-pressed', !has); return saveWays(); }
    if (d.stEdit) return window.UGoods.openEditor(d.stEdit);
    if (d.st === 'back') void go(at - 1);
    else if (d.st === 'next') void next();
    else if (d.st === 'later') void flush().catch(() => {}).then(() => closePage());
    else if (d.st === 'logo') root.querySelector('[data-st-logo]').click();
    else if (d.st === 'one') window.UGoods.openEditor(null);
    else if (d.st === 'many') window.UGoods.openPaste();
    else if (d.st === 'excel') void openExcelImportModal();
    else if (d.st === 'peek') void flush().catch(() => {}).then(() => window.UAdmin.peek());
    else if (d.st === 'copy') navigator.clipboard?.writeText(done.link).then(() => showActionToast(say('Nusxalandi', 'Скопировано'), 'success', 1200)).catch(() => {});
    else if (d.st === 'finish') { done = null; closePage(); switchTab('home'); }
  });
  doc.addEventListener('submit', (e) => {
    if (!e.target.matches?.('[data-st-own]')) return; e.preventDefault();
    const input = e.target.querySelector('input'), name = input.value.trim(); if (!name) return;
    void (async () => { try { await callApi('bulk_create_categories', { paths: [[name]] }); await loadCatalog(); body(); bar(); doc.querySelector('[data-st-own] input')?.focus(); } catch (x) { console.error(x); showActionToast(say('Qo‘shilmadi', 'Не добавлено'), 'error', 1800); } })();
  });
  doc.addEventListener('input', (e) => {
    const t = e.target, d = t.dataset || {}; if (!t.closest?.('.st')) return;
    if (d.stInfo) { saveInfo(d.stInfo, d.stInfo === 'phone' ? t.value.replace(/[^\d+]/g, '') : ['telegram', 'instagram'].includes(d.stInfo) ? cleanSocialNick(t.value) : t.value.trim()); bar(); }
    else if (d.stMoney) { const v = Number(t.value.replace(/\D/g, '')) || 0, shown = (ways.fee > 0) !== (v > 0); ways[d.stMoney] = v; t.value = v ? sum(v) : t.value.replace(/\D/g, '').slice(0, 1); saveWays(); if (d.stMoney === 'fee' && shown) { body(); const again = doc.querySelector('[data-st-money=fee]'); again.focus(); again.setSelectionRange(again.value.length, again.value.length); } }
    else if (d.stCard) { if (d.stCard === 'number') t.value = t.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1 '); ways[d.stCard] = t.value; const p = doc.querySelector('[data-st-cardbad]'); if (p) p.textContent = ''; if (!cardProblem(ways)) saveWays(); }
  });
  doc.addEventListener('change', (e) => {
    const t = e.target; if (!t.closest?.('.st')) return;
    if (t.dataset.stWay) { ways[t.dataset.stWay] = t.checked; const y = scrollY; body(); scrollTo(0, y); doc.querySelector(`[data-st-way="${t.dataset.stWay}"]`)?.focus({ preventScroll: true }); if (t.dataset.stWay !== 'card' || !t.checked || !cardProblem(ways)) saveWays(); }
    else if ('stLogo' in t.dataset && t.files?.[0]) void window.UAdmin.setLogo(t.files[0]).then(() => { body(); bar(); });
  });
  return { render, auto, isOn, cardHtml, get step() { return at === null ? null : key(); } };
})();
