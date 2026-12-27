/* UStorE: mijozning savati, buyurtmalari va profili (hamma ko'rinish uchun bitta).
   Hisob-kitob, chegirma va buyurtma yuborish ustore-shop-app.js'dagi mavjud funksiyalarda. */
window.UCart = (() => {
  'use strict';
  const B = window.UBuyer, doc = document, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const { say, esc, ico, pic, cash, spaced, info, head, rail, guest, note, sheet, closeSheet } = B;
  Object.assign(B.icons, {
    truck: 'M3 6h11v10H3zM14 9.5h4l3 3.2V16h-7M7.5 19.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8M17.2 19.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8', ticket: 'M3 8.5V6h18v2.5a3.5 3.5 0 0 0 0 7V18H3v-2.5a3.5 3.5 0 0 0 0-7M14 6v12', chat: 'M4 5h16v11H9.5L5 20v-4H4z', pen: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19z', card: 'M3 6h18v12H3zM3 10h18', pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', key: 'M8 15.5a4 4 0 1 1 3.4-6.1H21v3h-2.5v2.6h-3v-2.6h-3.6A4 4 0 0 1 8 15.500', shield: 'M12 3l8 3v5.5c0 5-3.4 8.300-8 9.500-4.600-1.200-8-4.500-8-9.500V6z', out: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12M12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600', camera: 'M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4zM12 16.200a3.400 3.400 0 1 0 0-6.800 3.400 3.400 0 0 0 0 6.800', star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.900-5.200 2.900 1-5.900L3.500 9.700l5.900-.8z',
  });
  const kindOf = (x) => [x.color && localizedVariantColor(x.color), x.size && localizedVariantSize(x.size)].filter(Boolean).map(esc).join(', ');

  /* Sahifani qaytadan chizmasdan faqat o'zgargan bo'laklarni almashtirish: rasm miltillamaydi. */
  function paint(container, sig, html) {
    const old = container.firstElementChild;
    if (old?.dataset.sig !== sig) { container.innerHTML = html; container.firstElementChild.dataset.sig = sig; return true; }
    const tpl = doc.createElement('template'); tpl.innerHTML = html;
    for (const next of $$('[data-p]', tpl.content)) { const now = $(`[data-p="${CSS.escape(next.dataset.p)}"]`, old); if (now && now.outerHTML !== next.outerHTML) now.replaceWith(next); }
    return false;
  }

  /* ================= Savat ================= */

  let lastGone = null, promoOpen = false;
  function rows() {
    return Object.entries(cart).map(([key, x]) => {
      const id = cartEntryProductId(key, x), p = products.find((y) => y.id === id); if (!productVisibleInCurrentMode(p)) return null;
      const size = x.size || null, color = x.color || null, img = variantDisplayImage(p, size, color);
      return { p, key, size, color, qty: Number(x.qty) || 0, price: variantPrice(p, size, color), left: productVariants(p).length ? variantQty(p, size, color) : p.stock, img: img && img !== FALLBACK_IMG ? (img === p.img && p.thumbImg ? p.thumbImg : img) : '' };
    }).filter(Boolean);
  }
  const stepper = (what, key, n, max) => `<div class="u-step" role="group" data-p="s:${esc(what + key)}"><button type="button" data-ub="${what}" data-key="${esc(key)}" data-d="-1" aria-label="${n > 1 ? '−1' : say('Olib tashlash', 'Удалить')}">${ico(n > 1 ? 'minus' : 'trash')}</button><b>${n}</b><button type="button" data-ub="${what}" data-key="${esc(key)}" data-d="1" ${n >= max ? 'disabled' : ''} aria-label="+1">${ico('plus')}</button></div>`;
  const lineHtml = (r) => `<article class="ub-line"><button type="button" class="u-shot" data-u="open" data-id="${esc(r.p.id)}" aria-label="${esc(productName(r.p))}">${pic(r.img, 92)}</button><div><button type="button" class="ub-name" data-u="open" data-id="${esc(r.p.id)}">${esc(productName(r.p))}</button>${r.size || r.color ? `<small>${kindOf(r)}</small>` : ''}<div class="ub-line-end"><span class="u-price" data-p="m:${esc(r.key)}"><b>${cash(r.price * r.qty)}</b>${r.qty > r.left ? `<em class="ub-low">${r.left > 0 ? say(`Faqat ${r.left} ta bor`, `Осталось ${r.left}`) : say('Tugagan', 'Нет в наличии')}</em>` : ''}</span>${stepper('qty', r.key, r.qty, r.left)}</div></div></article>`;
  const packHtml = (b) => `<article class="ub-line"><span class="u-shot">${b.coverImageUrl ? pic(b.coverImageUrl, 92) : `<span class="u-none">${ico('gift')}</span>`}</span><div><b class="ub-name">${esc(b.name)}</b><small>${say('To‘plam', 'Набор')}</small><div class="ub-line-end"><span class="u-price" data-p="bm:${esc(b.id)}"><b>${cash(b.bundlePrice * b.qty)}</b></span>${stepper('pack', b.id, b.qty, 10)}</div></div></article>`;

  function totals(list, packs) {
    const goods = list.reduce((n, r) => n + r.price * r.qty, 0) + packs.reduce((n, b) => n + b.bundlePrice * b.qty, 0), s = cartDiscountState || {}, val = (v) => Math.max(0, Number(v) || 0);
    const promo = val(s.promoDiscount), tier = val(s.tierDiscount), vip = val(s.vipDiscount), off = val(s.totalDiscount) || promo + tier + vip;
    return { goods, promo, tier, vip, off, pay: Math.max(0, goods - off), gift: s.gift || null, vipInfo: s.vipInfo || null, tierInfo: s.tier || null, promoInfo: s.promo || null };
  }
  // Bitta chiziqda eng yaqin foyda: bepul yetkazish yoki keyingi chegirma.
  function nearHtml(t) {
    const free = fulfillmentConfig?.delivery?.free, min = free?.enabled !== false && free?.minimumEnabled ? Number(free.minimumSubtotal) || 0 : 0;
    const tiers = marketingCampaigns.filter((c) => c.kind === 'TIER').sort((a, b) => a.thresholdAmount - b.thresholdAmount), at = t.tierInfo ? tiers.findIndex((x) => x.id === t.tierInfo.id) : -1, next = tiers[at + 1];
    const bar = (icon, text, pct, done) => `<div class="ub-near${done ? ' is-done' : ''}">${ico(icon)}<div><span>${text}</span><i style="--w:${Math.max(4, Math.min(100, pct)).toFixed(1)}%"></i></div></div>`;
    return `<div class="ub-nears" data-p="near">${min ? bar('truck', t.pay > min ? say('Yetkazib berish bepul', 'Доставка бесплатно') : say(`Yana <b>${spaced(min - t.pay)}</b> so‘m, yetkazish bepul`, `Ещё <b>${spaced(min - t.pay)}</b> сум до бесплатной доставки`), t.pay / min * 100, t.pay > min) : ''}${next ? bar('gift', say(`Yana <b>${spaced(Math.max(0, next.thresholdAmount - t.goods))}</b> so‘m, chegirma ${discountPctLabel(next)}`, `Ещё <b>${spaced(Math.max(0, next.thresholdAmount - t.goods))}</b> сум, скидка ${discountPctLabel(next)}`), t.goods / next.thresholdAmount * 100, false) : ''}</div>`;
  }
  function sumHtml(t) {
    const row = (l, v, cls = '') => `<div class="${cls}"><dt>${l}</dt><dd>${v}</dd></div>`, minus = (v) => `−${cash(v)}`, tag = (x) => (x ? ` ${esc(discountPctLabel(x))}` : '');
    return `<dl class="ub-sum" data-p="sum">${t.off || t.vipInfo ? row(say('Tovarlar', 'Товары'), cash(t.goods)) : ''}${t.promo ? row(`${say('Promo-kod', 'Промокод')}${tag(t.promoInfo)}`, minus(t.promo), 'is-off') : ''}${t.tier ? row(`${say('Chegirma', 'Скидка')}${tag(t.tierInfo)}`, minus(t.tier), 'is-off') : ''}${t.vipInfo ? row(`<label><input type="checkbox" data-ub-vip ${useVipDiscount ? 'checked' : ''}>${say('Shaxsiy chegirma', 'Личная скидка')}${tag(t.vipInfo)}</label>`, t.vip ? minus(t.vip) : '', 'is-off') : ''}${t.off && !(t.promo || t.tier || t.vip) ? row(say('Chegirma', 'Скидка'), minus(t.off), 'is-off') : ''}${row(say('Jami', 'Итого'), cash(t.pay), 'is-total')}</dl>`;
  }
  // Savatdagi tovarlarga mos, arzonroq qo'shimchalar.
  function extras(list) {
    const have = new Set(list.map((r) => r.p.id)), near = new Set(list.map((r) => r.p.categoryId)), max = Math.max(0, ...list.map((r) => r.price));
    return B.data().pic.filter((p) => !have.has(p.id)).map((p) => [(near.has(p.categoryId) ? 4 : 0) + (p.isFeatured ? 2 : 0) + (info(p).price <= max ? 1 : 0) + Math.min(2, (p.soldCount || 0) / 20), p]).sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]);
  }
  function cartPage(container) {
    const list = rows(), packs = Object.entries(bundleCart).map(([id, b]) => ({ id, ...b })), count = list.reduce((n, r) => n + r.qty, 0) + packs.reduce((n, b) => n + b.qty, 0);
    if (!count) {
      const top = B.data().best(8);
      container.innerHTML = `<div class="u-page ub-cart" data-sig="empty"><div class="u-empty ub-bare">${ico('bag')}<h1>${say('Savat bo‘sh', 'Корзина пуста')}</h1><button type="button" class="u-btn is-main" data-u="all">${say('Katalogga o‘tish', 'Перейти в каталог')}</button></div>${top.length ? `<section class="u-sec">${head(say('Mashhur tovarlar', 'Популярное'))}${rail(top)}</section>` : ''}</div>`;
      return;
    }
    const t = totals(list, packs), over = list.some((r) => r.qty > r.left), more = extras(list), sig = ['cart', uiLang, B.style().ui, list.map((r) => r.key).join(), packs.map((b) => b.id).join(), promoOpen || !!appliedPromoState].join('|');
    paint(container, sig, `<div class="u-page ub-cart"><div class="u-c-head"><h1>${say('Savat', 'Корзина')}</h1><small data-p="n">${count}</small><button type="button" class="u-round ub-clear" data-ub="clear" aria-label="${say('Savatni tozalash', 'Очистить корзину')}">${ico('trash')}</button></div>
      <div class="ub-two"><div class="ub-main">${nearHtml(t)}<div class="ub-lines">${packs.map(packHtml).join('')}${list.map(lineHtml).join('')}<div data-p="gift">${t.gift ? `<div class="ub-gift">${ico('gift')}<b>${esc(uiLang === 'ru' && t.gift.nameRu ? t.gift.nameRu : t.gift.name)}${t.gift.qty > 1 ? ` × ${t.gift.qty}` : ''}</b><span>${say('Sovg‘a', 'Подарок')}</span></div>` : ''}</div></div>
      ${more.length ? `<section class="u-sec ub-more">${head(say('Yana kerak bo‘lar', 'Может пригодиться'))}${rail(more)}</section>` : ''}</div>
      <aside class="ub-side">${promoInputVisible() ? (promoOpen || appliedPromoState ? `<div class="ub-promo" id="cart-promo-wrap" data-p="promo">${renderPromoWrapHtml()}</div>` : `<button type="button" class="ub-promo-open" data-ub="promo">${ico('ticket')}${say('Promo-kod bor', 'Есть промокод')}</button>`) : ''}
      ${sumHtml(t)}<div class="ub-go" data-p="go">${ordersPaused ? `<p class="ub-paused">${say('Do‘kon hozir buyurtma qabul qilmayapti', 'Магазин временно не принимает заказы')}${ordersPausedNote ? `. ${esc(ordersPausedNote)}` : ''}</p>` : ''}<button type="button" class="u-btn is-main" data-ub="go" ${over || ordersPaused ? 'disabled' : ''}><span>${say('Buyurtma berish', 'Оформить заказ')}</span><b>${cash(t.pay)}</b></button></div></aside></div></div>`);
    safeCreateIcons(); loadCartDiscountPreview(); ensureMarketingCampaignsLoaded(() => { if (currentTab === 'cart') render(); });
  }
  function changeQty(key, d) {
    const x = cart[key]; if (!x) return; const r = rows().find((y) => y.key === key), n = (Number(x.qty) || 0) + d;
    if (n <= 0) { lastGone = [key, { ...x }]; delete cart[key]; note(say('Olib tashlandi', 'Удалено'), `<button type="button" data-ub="undo">${say('Qaytarish', 'Вернуть')}</button>`); } else if (r && n > r.left) return note(say(`Omborda ${r.left} ta bor`, `На складе ${r.left} шт.`)); else x.qty = n;
    store();
  }
  function store() { localStorage.setItem(scopedKey('cart'), JSON.stringify(cart)); updateCartBadge(); scheduleCartSnapshotSave(); render(); }

  /* ================= Buyurtmalar ================= */

  const when = (o) => { const d = new Date(o.createdAt); return Number.isNaN(+d) ? esc(o.date) : `${d.getDate()} ${(uiLang === 'ru' ? ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'] : ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'])[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`}`; };
  const liveOf = (i) => products.find((p) => p.status !== 'DELETED' && String(p.id) === String(i.product_id || i.productId || '')) || resolveOrderItemToLiveProduct(i)?.product;
  const itemImg = (i) => { const live = liveOf(i); return i.img || (live && info(live).img) || ''; };
  const stage = (o) => (o.status === 'DELIVERED' ? 3 : ['HANDED_TO_CARRIER', 'IN_TRANSIT', 'DELIVERED'].includes(o.shipment?.status) ? 2 : o.status === 'PROCESSING' ? 1 : 0);
  const STAGES = () => [['check', say('Qabul qilindi', 'Принят')], ['box', say('Tayyorlanmoqda', 'Собираем')], ['truck', say('Yo‘lda', 'В пути')], ['home', say('Yetkazildi', 'Доставлен')]];
  const word = (o) => (o.status === 'CANCELLED' ? say('Bekor qilingan', 'Отменён') : orderDisplayStatus(o) === 'REJECTED' ? say('Chek rad etilgan', 'Чек отклонён') : isReceiptPendingReview(o) ? say('Chek tekshirilmoqda', 'Проверяем чек') : STAGES()[stage(o)][1]);
  const waiting = (o) => o.status !== 'CANCELLED' && !!renderPendingPaymentContinuationHtml(o);
  const track = (o) => (o.status === 'CANCELLED' ? '' : `<ol class="ub-track" style="--at:${stage(o)}">${STAGES().map(([i, l], n) => `<li class="${n < stage(o) || stage(o) === 3 ? 'is-done' : n === stage(o) ? 'is-now' : ''}"><i>${ico(i)}</i><span>${l}</span></li>`).join('')}</ol>`);
  const rateable = (o) => (o.status === 'DELIVERED' && window.UReviews ? [...new Map(o.items.map((i) => liveOf(i)).filter((p) => p && !window.UReviews.mine(p.id)).map((p) => [p.id, p])).values()] : []);
  let shown = 12;
  function ordersPage(container) {
    const list = [...orders].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    if (!list.length) { container.innerHTML = `<div class="u-page ub-orders"><div class="u-empty ub-bare">${ico('box')}<h1>${say('Hali buyurtma yo‘q', 'Заказов пока нет')}</h1><button type="button" class="u-btn is-main" data-u="all">${say('Tovarlarni ko‘rish', 'Смотреть товары')}</button><button type="button" class="u-btn" data-ub="code">${say('Kod bilan topish', 'Найти по коду')}</button></div></div>`; return; }
    const sum = (o) => o.items.reduce((n, i) => n + (Number(i.qty) || 1), 0);
    container.innerHTML = `<div class="u-page ub-orders"><div class="u-c-head"><h1>${say('Buyurtmalarim', 'Мои заказы')}</h1><button type="button" class="u-round" data-ub="code" aria-label="${say('Kod bilan topish', 'Найти по коду')}">${ico('search')}</button></div><div class="ub-list">${list.slice(0, shown).map((o) => `<article class="ub-order is-${esc(String(o.status).toLowerCase())}"><button type="button" data-ub="order" data-id="${esc(o.id)}"><span class="ub-order-top"><b>${word(o)}</b><small>${when(o)} · №${esc(o.id)}</small></span><span class="ub-pics">${o.items.slice(0, 4).map((i) => `<span class="u-shot">${pic(itemImg(i), 62)}</span>`).join('')}${o.items.length > 4 ? `<em>+${o.items.length - 4}</em>` : ''}</span>${['NEW', 'PROCESSING'].includes(o.status) ? track(o) : ''}<span class="ub-order-sum"><small>${say(`${sum(o)} ta tovar`, `${sum(o)} шт.`)}</small><b>${cash(o.payableTotal ?? o.totalPrice)}</b></span></button>
      <div class="ub-acts">${waiting(o) ? `<button type="button" class="u-btn is-main" data-ub="order" data-id="${esc(o.id)}">${ico('card')}${say('To‘lash', 'Оплатить')}</button>` : ''}${rateable(o).length ? `<button type="button" class="u-btn" data-ub="rate" data-id="${esc(o.id)}">${ico('star')}${say('Baho berish', 'Оценить')}</button>` : ''}${o.status !== 'NEW' ? `<button type="button" class="u-btn" data-ub="again" data-id="${esc(o.id)}">${ico('repeat')}${say('Yana olish', 'Повторить')}</button>` : ''}</div></article>`).join('')}</div>${list.length > shown ? `<button type="button" class="u-btn is-wide" data-ub="orders-more">${say('Yana ko‘rsatish', 'Показать ещё')}</button>` : ''}</div>`;
  }
  // Bitta buyurtma: eng kerakli narsa tepada (qayerda), keyin tovarlar, manzil va pul.
  function orderHtml(o) {
    const row = (l, v) => (v ? `<div><dt>${l}</dt><dd>${v}</dd></div>` : ''), s = o.shipment || {}, d = o.delivery || {};
    const off = (l, v) => (Number(v) > 0 ? row(l, `−${cash(v)}`) : ''), tel = (v) => (v ? `<a href="tel:${esc(String(v).replace(/[^\d+]/g, ''))}">${esc(v)}</a>` : '');
    const pay = renderPendingPaymentContinuationHtml(o), back = renderReturnWorkflowHtml(o), rate = rateable(o);
    return `<div id="u-sheet" class="is-on ub-order-sheet" data-ub="order-x"><section role="dialog" aria-modal="true" aria-label="${say('Buyurtma', 'Заказ')} ${esc(o.id)}"><header><h3>${word(o)}</h3><button type="button" class="u-round" data-ub="order-x" aria-label="${say('Yopish', 'Закрыть')}">${ico('x')}</button></header><div class="u-sheet-body">
      <p class="ub-sub">№${esc(o.id)} · ${when(o)}</p>${track(o)}${o.status === 'CANCELLED' && o.cancelReason ? `<p class="ub-why">${esc(o.cancelReason)}</p>` : ''}${pay ? `<div class="ub-pay">${pay}</div>` : ''}
      <div class="ub-lines">${o.items.map((i) => { const p = liveOf(i); return `<article class="ub-line is-small"><${p ? `button type="button" data-ub="item" data-id="${esc(p.id)}"` : 'span'} class="u-shot">${pic(itemImg(i), 62)}</${p ? 'button' : 'span'}><div><b class="ub-name">${esc(orderItemName(i))}</b><small>${[kindOf(i), `${esc(i.qty)} × ${spaced(i.price)}`].filter(Boolean).join(' · ')}</small></div><b class="ub-line-sum">${spaced(i.price * i.qty)}</b></article>`; }).join('')}</div>
      <dl class="ub-sum">${row(say('Tovarlar', 'Товары'), cash(o.subtotal ?? o.totalPrice))}${off(`${say('Promo-kod', 'Промокод')} ${esc(o.promoCode || '')}`, o.promoDiscount)}${off(say('Chegirma', 'Скидка'), o.tierDiscount)}${off(say('Shaxsiy chegirma', 'Личная скидка'), o.vipDiscount)}${row(esc(deliveryTariffLabel(d)), esc(deliveryTariffValue(d, o.deliveryFee)))}<div class="is-total"><dt>${say('Jami', 'Итого')}</dt><dd>${cash(o.payableTotal ?? o.totalPrice)}</dd></div></dl>
      <dl class="ub-sum is-info">${row(say('Yetkazish', 'Доставка'), esc(deliverySnapshotLabel(o)))}${row(say('Manzil', 'Адрес'), esc([(o.region && regionLabel(o.region) !== o.region ? regionLabel(o.region) : d.regionLabel) || o.region, o.district && districtLabelForUi(o.district), o.address].filter(Boolean).join(', ')))}${row(say('Filial', 'Филиал'), esc(d.branchName || ''))}${row(say('Haydovchi', 'Водитель'), [esc(s.carNumber || ''), tel(s.driverPhone)].filter(Boolean).join(' · '))}${row(say('Trek raqami', 'Трек-номер'), esc(s.trackingNumber || ''))}${row(say('To‘lov', 'Оплата'), esc(o.payment?.label || payMethodLabel(o.payMethod)))}</dl>
      ${back ? `<div class="ub-back">${back}</div>` : ''}<div class="ub-acts">${o.status === 'PROCESSING' ? `<button type="button" class="u-btn is-main" onclick="confirmOrderReceived(${Number(o.id)})">${ico('check')}${say('Oldim', 'Я получил(а)')}</button>` : ''}${rate.length ? `<button type="button" class="u-btn is-main" data-ub="rate" data-id="${esc(o.id)}">${ico('star')}${say('Baho berish', 'Оценить')}</button>` : ''}<button type="button" class="u-btn" data-ub="again" data-id="${esc(o.id)}">${ico('repeat')}${say('Yana olish', 'Повторить')}</button><button type="button" class="u-btn" onclick="openOrderHelpSheet(${Number(o.id)})">${ico('chat')}${say('Yordam kerak', 'Нужна помощь')}</button>${customerCanCancelOrder(o) ? `<button type="button" class="u-btn is-danger" onclick="openCancelOrderSheet(${Number(o.id)}, event)">${say('Bekor qilish', 'Отменить')}</button>` : ''}</div></div></section></div>`;
  }

  /* ================= Profil ================= */

  function profilePage(container) {
    const has = (v) => v && v !== '+998', c = shopContact || {}, { coords, address } = shopLocationQuery();
    const row = (icon, title, act, { sub = '', dot = false } = {}) => `<button type="button" ${act}><i>${ico(icon)}</i><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${dot ? '<em></em>' : ''}${ico('next')}</button>`;
    const link = (icon, title, href, sub = '') => `<a href="${esc(href)}" ${/^tel:/.test(href) ? '' : 'target="_blank" rel="noopener"'}><i>${ico(icon)}</i><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${ico('next')}</a>`;
    const active = orders.filter((o) => ['NEW', 'PROCESSING'].includes(o.status)).length, tg = cleanSocialNick(c.telegram), ig = cleanSocialNick(c.instagram);
    container.innerHTML = `<div class="u-page ub-profile"><div class="ub-me"><span class="ub-ava">${currentProfileAvatarHtml()}</span><div><h1>${esc(currentProfileDisplayName())}</h1>${has(currentUser.phone) ? `<p>${esc(currentUser.phone)}</p>` : ''}</div><button type="button" class="u-round" data-ub="edit" aria-label="${say('O‘zgartirish', 'Изменить')}">${ico('pen')}</button></div>
      ${typeof renderPendingInviteBannerHtml === 'function' ? renderPendingInviteBannerHtml() : ''}${myStatus.isBlocked ? `<p class="ub-why">${say('Do‘kon buyurtma berishni cheklagan', 'Магазин ограничил заказы')}${myStatus.blockReason ? `: ${esc(myStatus.blockReason)}` : ''}</p>` : ''}
      <div class="ub-tiles"><button type="button" data-u="tab" data-tab="orders">${ico('box')}<b>${say('Buyurtmalar', 'Заказы')}</b><small>${active ? say(`${active} tasi yo‘lda`, `В пути: ${active}`) : ''}</small></button><button type="button" data-u="likes">${ico('heart')}<b>${say('Yoqqanlar', 'Избранное')}</b><small>${favoriteProductIds.size || ''}</small></button><button type="button" onclick="openPage('RECENT','nav-profile')">${ico('eye')}<b>${say('Ko‘rilgan', 'Просмотры')}</b><small></small></button><button type="button" onclick="openCampaignsPage()">${ico('gift')}<b>${say('Aksiyalar', 'Акции')}</b><small></small></button></div>
      <div class="ub-rows">${isUserAnAdmin ? row('shield', say('Boshqaruvga qaytish', 'Вернуться в управление'), 'onclick="toggleAdminRole()"') : ''}${row('chat', say('Do‘konga yozish', 'Написать магазину'), 'onclick="openAdminSupportOrUserSupport()"', { dot: profileSupportNeedsBadge() })}${window.UDemo?.on ? row('trash', say('Boshidan boshlash', 'Начать сначала'), 'onclick="UDemo.reset()"') : row('key', say('Kirish va parol', 'Вход и пароль'), 'onclick="openShopWebCredentials()"')}${browserBridge?.authenticated && !window.UDemo?.on ? row('out', say('Chiqish', 'Выйти'), 'onclick="performWebProfileSignOut()"') : ''}</div>
      ${c.phone || tg || ig || coords || address ? `<div class="ub-rows">${c.phone ? link('phone', esc(c.phone), `tel:${String(c.phone).replace(/[^\d+]/g, '')}`, c.workHours ? esc(c.workHours) : '') : ''}${tg ? link('chat', 'Telegram', `https://t.me/${encodeURIComponent(tg)}`, `@${esc(tg)}`) : ''}${ig ? link('camera', 'Instagram', `https://instagram.com/${encodeURIComponent(ig)}`, `@${esc(ig)}`) : ''}${coords || address ? link('pin', say('Xaritada', 'На карте'), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords || address)}`, esc(address || '')) : ''}</div>` : ''}</div>`;
    safeCreateIcons();
  }

  /* ================= Bosishlar ================= */

  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-ub]'); if (!b || !B.isOn()) return;
    const act = b.dataset.ub, id = b.dataset.id, order = id && orders.find((o) => String(o.id) === id);
    if (act === 'order-x') { if (b !== e.target && b.id === 'u-sheet') return; selectedOrderModal = null; render(); }
    else if (act === 'qty') changeQty(b.dataset.key, Number(b.dataset.d));
    else if (act === 'pack') changeBundleCartQty(b.dataset.key, Number(b.dataset.d));
    else if (act === 'undo' && lastGone) { cart[lastGone[0]] = lastGone[1]; lastGone = null; $('#u-note')?.classList.remove('is-on'); store(); }
    else if (act === 'clear') void clearCartWithConfirm();
    else if (act === 'promo') { promoOpen = true; render(); $('#cart-promo-code')?.focus(); }
    else if (act === 'go') void openCheckoutForm();
    else if (act === 'order' && order) openOrderModal(order.id);
    else if (act === 'item') { selectedOrderModal = null; renderModalContainer(); B.openProduct(id); }
    else if (act === 'again' && order) { selectedOrderModal = null; void reorderFromOrder(order.id); }
    else if (act === 'rate' && order) { const list = rateable(order); selectedOrderModal = null; render(); if (list.length === 1) window.UReviews.write(list[0].id); else sheet(say('Qaysi tovar?', 'Какой товар?'), `<div class="ub-rows">${list.map((p) => `<button type="button" data-ur="write" data-id="${esc(p.id)}"><span class="u-shot">${pic(info(p).img, 48)}</span><span><b>${esc(productName(p))}</b></span>${ico('next')}</button>`).join('')}</div>`); }
    else if (act === 'orders-more') { shown += 12; render(); }
    else if (act === 'code') openGuestTracking();
    else if (act === 'edit') { activePopupModal = 'REGISTRATION'; render(); }
  });
  doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('.ub-order-sheet')) { e.stopImmediatePropagation(); selectedOrderModal = null; render(); } }, true);
  doc.addEventListener('change', (e) => { if (e.target.matches?.('[data-ub-vip]')) toggleVipDiscount(); });

  return { cart: cartPage, orders: ordersPage, order: orderHtml, profile: profilePage, closeSheet, guest, rows };
})();
