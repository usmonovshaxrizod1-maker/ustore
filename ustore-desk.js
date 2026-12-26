/* UStorE admin: Buyurtmalar ro'yxati, Ombor, Marketing va "Do'kon" sahifalari.
   Eski to'liq oynalar (promo, to'plam, banner, to'lov va h.k.) shu yerdan ochiladi. */
window.UDesk = (() => {
  'use strict';
  const doc = document;
  const say = (uz, ru) => tr(uz, ru);
  const esc = (v) => escapeHtml(v ?? '');
  const icon = (n) => `<i data-lucide="${n}"></i>`;
  const G = () => window.UGoods;
  const num = (v) => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0;
  const spaced = (v) => G().spaced(v);
  const iso = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  /* ================= Buyurtmalar ================= */

  let ordLimit = 40, ordFilterOpen = false, ordTab = 'TODO';
  const TABS = () => [
    ['TODO', say('Bajarish kerak', 'К выполнению'), (o) => ['NEW', 'PROCESSING'].includes(o.status) || isReceiptPendingReview(o) || (o.returnRequest && !['COMPLETED', 'REJECTED'].includes(o.returnRequest.status))],
    ['NEW', say('Yangi', 'Новые'), (o) => o.status === 'NEW'],
    ['PROCESSING', say('Jarayonda', 'В работе'), (o) => o.status === 'PROCESSING'],
    ['DELIVERED', say('Yetkazilgan', 'Доставлены'), (o) => o.status === 'DELIVERED'],
    ['CANCELLED', say('Bekor', 'Отменены'), (o) => o.status === 'CANCELLED'],
    ['ALL', say('Hammasi', 'Все'), () => true],
  ];
  function ordersScope() {
    const f = adminOrderFilters, q = String(f.search || '').trim().toLowerCase().replace(/^#/, ''), digits = q.replace(/\D/g, '');
    return filterOrdersBySelectedDate(orders).filter((o) => (f.region === 'ALL' || orderRegionFilterKey(o) === f.region) && (f.payment === 'ALL' || o.payMethod === f.payment)
      && (!q || String(o.id).includes(q) || String(o.user || '').toLowerCase().includes(q) || (digits.length > 2 && String(o.phone || '').replace(/\D/g, '').includes(digits)) || (o.items || []).some((i) => String(i.name || '').toLowerCase().includes(q))));
  }
  const dayOf = (o) => { const d = orderCreatedDate(o); if (!d) return ''; const today = new Date(); today.setHours(0, 0, 0, 0); const days = Math.floor((today - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return days <= 0 ? say('Bugun', 'Сегодня') : days === 1 ? say('Kecha', 'Вчера') : uiLang === 'ru' ? d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : `${d.getDate()}-${['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'][d.getMonth()]}`; };
  function orderRow(o) {
    const next = adminOrderNextAction(o), items = o.items || [], count = items.reduce((n, i) => n + (Number(i.qty) || 1), 0), d = orderCreatedDate(o);
    const pics = items.slice(0, 3).map((i) => (i.img ? `<img src="${esc(i.img)}" alt="" width="40" height="40" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="gd-nopic">${icon('package')}</span>`)).join('');
    return `<article class="dk-order" data-order="${o.id}"><button type="button" class="dk-order-main" data-dk="order">
        <span class="dk-pics" data-n="${Math.min(3, items.length)}">${pics}</span>
        <span class="dk-who"><b>${esc(o.user || say('Mijoz', 'Клиент'))}</b><small>#${o.id} · ${d ? d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : ''} · ${count} ${say('dona', 'шт')}</small></span>
        <span class="dk-sum"><b>${spaced(o.payableTotal ?? o.totalPrice)}</b><small class="dk-st is-${esc(o.status)}">${esc(statusLabel(orderDisplayStatus(o)))}</small></span></button>
      ${next ? `<div class="dk-next">${o.phone ? `<a href="tel:${esc(String(o.phone).replace(/[^\d+]/g, ''))}" aria-label="${say('Qo‘ng‘iroq qilish', 'Позвонить')}">${icon('phone')}</a>` : ''}<button type="button" onclick="${next.action}">${icon(next.icon)}${esc(next.kind === 'RECEIPT' ? say('Chek to‘g‘ri', 'Чек верный') : o.status === 'NEW' && next.icon !== 'ban' ? say('Qabul qilish', 'Принять') : o.status === 'PROCESSING' ? say('Yetkazildi', 'Доставлен') : next.primary)}</button></div>` : ''}</article>`;
  }
  function renderOrdersPage(container) {
    let root = container.querySelector(':scope > .dk-orders');
    if (!root || root.dataset.lang !== uiLang) {
      container.innerHTML = `<div class="gd dk-orders" data-lang="${uiLang}">
        <div class="gd-top"><label class="gd-search">${icon('search')}<input type="search" id="dk-order-q" value="${esc(adminOrderFilters.search)}" placeholder="${say('Raqam, mijoz, telefon', 'Номер, клиент, телефон')}" autocomplete="off"></label><button type="button" class="gd-more" data-dk="ord-filter" aria-label="${say('Filtr', 'Фильтр')}">${icon('sliders-horizontal')}</button></div>
        <div class="dk-filter" hidden></div><div class="gd-chips dk-tabs" role="tablist"></div><div class="dk-list"></div></div>`;
      root = container.firstElementChild;
    }
    paintOrders();
  }
  function paintOrders() {
    const root = doc.querySelector('.dk-orders'); if (!root) return;
    const scope = ordersScope(), tabs = TABS(), f = adminOrderFilters;
    if (f.status !== 'ALL') { ordTab = tabs.some((t) => t[0] === f.status) ? f.status : 'ALL'; f.status = 'ALL'; }
    const list = scope.filter(tabs.find((t) => t[0] === ordTab)[2]).sort((a, b) => (orderCreatedDate(b) || 0) - (orderCreatedDate(a) || 0));
    const on = f.region !== 'ALL' || f.payment !== 'ALL' || !!(ordersDateFrom && ordersDateTo);
    root.querySelector('[data-dk="ord-filter"]').classList.toggle('is-on', on);
    root.querySelector('.dk-tabs').innerHTML = tabs.map(([k, l, test]) => `<button type="button" role="tab" aria-selected="${ordTab === k}" class="${ordTab === k ? 'is-on' : ''}" data-dk="ord-tab" data-tab="${k}">${l}<small>${scope.filter(test).length}</small></button>`).join('');
    const box = root.querySelector('.dk-filter');
    box.hidden = !ordFilterOpen;
    if (ordFilterOpen) {
      const pays = [...new Set(orders.map((o) => o.payMethod).filter(Boolean))], regions = new Set(orders.map(orderRegionFilterKey));
      box.innerHTML = `<select data-dk="region" aria-label="${say('Hudud', 'Регион')}"><option value="ALL">${say('Hamma hudud', 'Все регионы')}</option>${REGION_DEFS.filter((r) => regions.has(r.code)).map((r) => `<option value="${r.code}" ${f.region === r.code ? 'selected' : ''}>${esc(uiLang === 'ru' ? r.nameRu : r.nameUz)}</option>`).join('')}</select>
        <select data-dk="payment" aria-label="${say('To‘lov', 'Оплата')}"><option value="ALL">${say('Hamma to‘lov', 'Любая оплата')}</option>${pays.map((p) => `<option value="${esc(p)}" ${f.payment === p ? 'selected' : ''}>${esc(orders.find((o) => o.payMethod === p)?.payment?.label || p)}</option>`).join('')}</select>
        <button type="button" onclick="openOrdersCalendarModal(event)">${icon('calendar-days')}${ordersDateFrom && ordersDateTo ? `${esc(ordersDateFrom.slice(5))} – ${esc(ordersDateTo.slice(5))}` : say('Sana', 'Дата')}</button>${on ? `<button type="button" data-dk="ord-clear">${say('Tozalash', 'Сбросить')}</button>` : ''}`;
    }
    let day = null;
    root.querySelector('.dk-list').innerHTML = list.length ? list.slice(0, ordLimit).map((o) => { const d = dayOf(o), head = d !== day ? `<h4>${esc(d)}</h4>` : ''; day = d; return head + orderRow(o); }).join('') + (list.length > ordLimit ? `<button type="button" class="gd-quiet dk-wide" data-dk="ord-more">${say('Yana ko‘rsatish', 'Показать ещё')}</button>` : '')
      : `<div class="gd-empty"><img src="./assets/art/${ordTab === 'TODO' ? 'check' : 'box'}.webp" alt="" width="84" height="84"><b>${ordTab === 'TODO' && !f.search ? say('Hammasi bajarilgan', 'Всё выполнено') : say('Buyurtma yo‘q', 'Заказов нет')}</b></div>`;
    safeCreateIcons();
  }

  /* ================= Ombor ================= */

  const stock = { q: '', filter: 'ALL', limit: 60, dirty: new Map() };
  const skus = (p) => (productVariants(p).length ? productVariants(p).map((v) => ({ sku: v.sku, stock: Number(v.qty) || 0, label: [v.color, v.size].filter(Boolean).join(' · ') })) : [{ sku: p.sku, stock: p.stock, label: '' }]);
  const stockRow = (p) => `<div class="dk-stock${productVariants(p).length ? ' has-kinds' : ''}" data-id="${p.id}"><div class="dk-stock-name">${p.thumbImg || p.img ? `<img src="${esc(p.thumbImg || p.img)}" alt="" width="44" height="44" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="gd-nopic">${icon('image')}</span>`}<b>${esc(p.name)}</b></div>${skus(p).map((s) => { const now = stock.dirty.has(s.sku) ? stock.dirty.get(s.sku) : s.stock; return `<div class="dk-qty${now <= 0 ? ' is-out' : now <= shopLowStockThreshold ? ' is-low' : ''}" data-sku="${esc(s.sku)}">${s.label ? `<span>${esc(s.label)}</span>` : ''}<button type="button" data-dk="minus" aria-label="−">${icon('minus')}</button><input inputmode="numeric" value="${now}" aria-label="${say('Qoldiq', 'Остаток')}"><button type="button" data-dk="plus" aria-label="+">${icon('plus')}</button></div>`; }).join('')}</div>`;
  function renderStock(container) {
    if (!hasPermission('stock.manage')) return false;
    if (warehouseSubTab === 'HARAKATLAR') {
      container.innerHTML = `<div class="gd dk-moves"><div class="dk-head"><button type="button" data-dk="stock-back" aria-label="${say('Orqaga', 'Назад')}">${icon('arrow-left')}</button><h3>${say('Kirim va chiqim', 'Приход и расход')}</h3></div><div class="fc-warehouse-content">${renderWarehouseHarakatlarHtml()}</div></div>`;
      return true;
    }
    if (!container.querySelector(':scope > .dk-stocks')) {
      container.innerHTML = `<div class="gd dk-stocks"><div class="gd-top"><label class="gd-search">${icon('search')}<input type="search" id="dk-stock-q" value="${esc(stock.q)}" placeholder="${say('Tovar yoki kod', 'Товар или код')}" autocomplete="off"></label><button type="button" class="gd-more" data-dk="moves" aria-label="${say('Kirim va chiqim', 'Приход и расход')}">${icon('history')}</button></div><div class="gd-chips dk-tabs"></div><div class="gd-list"></div></div>`;
    }
    paintStock(); return true;
  }
  function paintStock() {
    const root = doc.querySelector('.dk-stocks'); if (!root) return;
    const tests = { ALL: () => true, LOW: (p) => p.stock > 0 && p.stock <= shopLowStockThreshold, OUT: (p) => !(p.stock > 0) };
    const scope = stock.q.trim() ? searchProducts(stock.q) : products, list = scope.filter(tests[stock.filter]);
    root.querySelector('.dk-tabs').innerHTML = [['ALL', say('Hammasi', 'Все')], ['LOW', say('Kam qoldi', 'Мало')], ['OUT', say('Tugagan', 'Нет')]].map(([k, l]) => `<button type="button" class="${stock.filter === k ? 'is-on' : ''}" data-dk="stock-tab" data-tab="${k}">${l}<small>${scope.filter(tests[k]).length}</small></button>`).join('') + `<button type="button" data-dk="limit">${icon('bell')}${say('Kam deb', 'Мало от')} ≤ ${shopLowStockThreshold}</button>`;
    root.querySelector('.gd-list').innerHTML = list.slice(0, stock.limit).map(stockRow).join('') + (list.length > stock.limit ? `<button type="button" class="gd-quiet dk-wide" data-dk="stock-more">${say('Yana ko‘rsatish', 'Показать ещё')}</button>` : '') || `<div class="gd-empty"><b>${say('Topilmadi', 'Не найдено')}</b></div>`;
    safeCreateIcons(); stockBar();
  }
  function stockBar() {
    let bar = doc.getElementById('dk-save');
    if (!stock.dirty.size || currentTab !== 'warehouse' || activePage) { bar?.remove(); return; }
    if (!bar) { bar = doc.createElement('div'); bar.id = 'dk-save'; doc.body.appendChild(bar); }
    bar.innerHTML = `<button type="button" data-dk="stock-undo">${say('Bekor', 'Отмена')}</button><button type="button" class="gd-save" data-dk="stock-save">${say('Saqlash', 'Сохранить')} · ${stock.dirty.size}</button>`;
  }
  function setQty(row, value) {
    const sku = row.dataset.sku, real = products.flatMap(skus).find((s) => s.sku === sku)?.stock ?? 0, v = Math.max(0, value);
    if (v === real) stock.dirty.delete(sku); else stock.dirty.set(sku, v);
    const input = row.querySelector('input'); if (num(input.value) !== v || input.value === '') input.value = v;
    row.classList.toggle('is-changed', v !== real); stockBar();
  }
  async function saveStock() {
    const all = [...stock.dirty].map(([sku, value]) => ({ sku, stock: value }));
    showActionToast(say('Saqlanmoqda…', 'Сохраняется…'), 'saving');
    try {
      let failed = 0;
      for (let i = 0; i < all.length; i += 300) { const r = await callApi('bulk_stock_update', { updates: all.slice(i, i + 300) }); (r.products || []).forEach(upsertLocalProduct); const bad = new Set((r.errors || []).map((x) => x.sku)); failed += bad.size; all.slice(i, i + 300).forEach((u) => { if (!bad.has(u.sku)) stock.dirty.delete(u.sku); }); }
      saveCatalogCache(); paintStock();
      showActionToast(failed ? `${failed} ${say('tasi saqlanmadi', 'не сохранено')}` : say('Saqlandi', 'Сохранено'), failed ? 'error' : 'success', 1800);
    } catch (e) { console.error(e); showActionToast(say('Saqlanmadi. Internetni tekshiring.', 'Не сохранено. Проверьте интернет.'), 'error', 2400); }
  }

  /* ================= Marketing ================= */

  // Har maqsad: 1) nimaga 2) qancha 3) qachongacha → bitta gap xulosa → ishga tushadi.
  const GOALS = () => [
    { id: 'sale', art: 'tile-pink', icon: 'percent', title: say('Narxni tushirish', 'Снизить цены'), note: say('Tanlangan tovarlarga chegirma', 'Скидка на выбранные товары'), ask: ['scope', 'percent'], sum: (d) => say(`${scopeText(d)} −${d.percent}% bo‘ladi, eski narx chizilib turadi.`, `${scopeText(d)}: −${d.percent}%, старая цена будет зачёркнута.`) },
    { id: 'promo', icon: 'ticket-percent', title: say('Promo-kod berish', 'Дать промокод'), note: say('Kodni yozgan arzon oladi', 'Скидка по коду'), ask: ['code', 'scope', 'percent', 'min', 'until'], sum: (d) => say(`${d.code} kodini yozgan mijoz ${scopeText(d).toLowerCase()} −${d.percent}% oladi${d.min ? `, ${spaced(d.min)} so‘mdan` : ''}. ${untilText(d)}`, `По коду ${d.code} скидка ${d.percent}%${d.min ? ` от ${spaced(d.min)} сум` : ''}. ${untilText(d)}`) },
    { id: 'more', icon: 'trending-up', title: say('Ko‘proq xarid qildirish', 'Увеличить чек'), note: say('Ko‘p olsa arzonroq', 'Больше покупка — больше скидка'), ask: ['steps', 'until'], sum: (d) => say(`${d.steps.map((s) => `${spaced(s.amount)} so‘mdan −${s.percent}%`).join(', ')}. ${untilText(d)}`, `${d.steps.map((s) => `от ${spaced(s.amount)} сум −${s.percent}%`).join(', ')}. ${untilText(d)}`) },
    { id: 'gift', icon: 'gift', title: say('Sovg‘a qo‘shish', 'Дать подарок'), note: say('Ma’lum summadan sovg‘a', 'Подарок от суммы'), ask: ['amount', 'gift', 'until'], sum: (d) => say(`${spaced(d.amount)} so‘mdan oshgan buyurtmaga «${d.gift?.name || '…'}» sovg‘a. ${untilText(d)}`, `К заказу от ${spaced(d.amount)} сум подарок «${d.gift?.name || '…'}». ${untilText(d)}`) },
    { id: 'bundle', icon: 'package-plus', title: say('To‘plam sotish', 'Продать набором'), note: say('Birga olsa arzonroq', 'Вместе дешевле'), ask: ['items', 'price', 'until'], sum: (d) => { const full = d.items.reduce((s, p) => s + p.price, 0); return say(`${d.items.length} ta tovar birga ${spaced(d.price)} so‘m${full > d.price ? ` (alohida ${spaced(full)})` : ''}. ${untilText(d)}`, `${d.items.length} товара вместе ${spaced(d.price)} сум${full > d.price ? ` (отдельно ${spaced(full)})` : ''}. ${untilText(d)}`); } },
    { id: 'vip', icon: 'gem', title: say('Yaxshi mijozni siylash', 'Поощрить клиентов'), note: say('Eng ko‘p olganlarga chegirma', 'Скидка лучшим покупателям'), perm: 'customers.manage', ask: ['top', 'percent', 'until'], sum: (d) => say(`Eng ko‘p xarid qilgan ${d.top} mijozga −${d.percent}%. ${untilText(d)}`, `${d.top} лучшим клиентам −${d.percent}%. ${untilText(d)}`) },
    { id: 'coupon', icon: 'repeat-2', title: say('Qayta sotib oldirish', 'Вернуть клиента'), note: say('Xariddan keyin kupon', 'Купон после покупки'), ask: ['amount', 'percent', 'days'], sum: (d) => say(`${spaced(d.amount)} so‘mdan xarid qilganga keyingi safar uchun −${d.percent}% kupon, ${d.days} kun ishlaydi.`, `За покупку от ${spaced(d.amount)} сум купон −${d.percent}% на ${d.days} дн.`) },
    { id: 'banner', icon: 'image', title: say('E’lon qo‘yish', 'Повесить баннер'), note: say('Bosh sahifada rasm', 'Картинка на главной'), run: () => openBannerForm() },
    { id: 'cart', icon: 'shopping-cart', title: say('Savatni eslatish', 'Напомнить о корзине'), note: say('Olmay ketganlarga xabar', 'Тем, кто не купил'), run: () => openAbandonedCartsPage() },
  ].filter((g) => !g.perm || hasPermission(g.perm));
  const scopeText = (d) => d.scope === 'ALL' ? say('Hamma tovarga', 'На все товары') : d.scope === 'CATEGORY' ? `${d.categories.map((c) => categoryName(c)).join(', ')} ${say('katalogiga', '')}`.trim() : say(`${d.products.length} ta tovarga`, `На ${d.products.length} товаров`);
  const untilText = (d) => (d.until ? say(`${d.until.split('-').reverse().slice(0, 2).join('.')} gacha.`, `До ${d.until.split('-').reverse().slice(0, 2).join('.')}.`) : say('O‘chirguningizcha ishlaydi.', 'Пока не выключите.'));

  let wiz = null;
  function openGoal(id) {
    const goal = GOALS().find((g) => g.id === id);
    if (goal.run) return goal.run();
    const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ', word = (norm(shopDisplayName()).replace(/[^a-z]/g, '').slice(0, 5) || 'sale').toUpperCase();
    wiz = { goal, scope: id === 'sale' ? 'CATEGORY' : 'ALL', categories: [], products: [], percent: 10, min: 0, until: goal.ask.includes('until') ? iso(7) : null, code: `${word}${10 + Math.floor(Math.random() * 89)}${letters[Math.floor(Math.random() * 23)]}`, steps: [{ amount: 300000, percent: 5 }, { amount: 600000, percent: 10 }], amount: 300000, gift: null, items: [], price: 0, top: 10, days: 30 };
    const el = G().sheet(goal.title, '<div class="dk-wiz"></div><div class="dk-go"><p class="dk-sum-line"></p><button type="button" class="gd-save" data-wz="go">' + say('Ishga tushirish', 'Запустить') + '</button></div>', 'dk-wide-sheet');
    el.addEventListener('click', wizClick); el.addEventListener('input', wizInput);
    paintWiz();
  }
  const norm = (v) => window.ULex.clean(v);
  const chipRow = (name, values, now, text) => `<div class="gd-pct">${values.map((v) => `<button type="button" data-wz="${name}" data-v="${v}" class="${String(now) === String(v) ? 'is-on' : ''}">${text(v)}</button>`).join('')}</div>`;
  const small = (label, name, value, suffix = '') => `<label class="gd-field"><span>${label}</span><input data-wf="${name}" inputmode="numeric" value="${value ? spaced(value) : ''}" placeholder="0">${suffix ? `<em>${suffix}</em>` : ''}</label>`;
  const FIELDS = {
    scope: () => `<div class="dk-q"><b>${say('Nimaga?', 'На что?')}</b><div class="gp-tabs dk-three">${[['ALL', say('Hammasi', 'Всё')], ['CATEGORY', say('Katalog', 'Каталог')], ['PRODUCT', say('Tovar', 'Товар')]].map(([k, l]) => `<button type="button" data-wz="scope" data-v="${k}" class="${wiz.scope === k ? 'is-on' : ''}">${l}</button>`).join('')}</div>${wiz.scope === 'ALL' ? '' : picks(wiz.scope === 'CATEGORY' ? wiz.categories : wiz.products, wiz.scope === 'CATEGORY' ? 'add-cat' : 'add-goods')}</div>`,
    percent: () => `<div class="dk-q"><b>${say('Qancha?', 'Сколько?')}</b><div class="gd-pct dk-pct">${[5, 10, 15, 20, 30].map((v) => `<button type="button" data-wz="percent" data-v="${v}" class="${wiz.percent === v ? 'is-on' : ''}">${v}%</button>`).join('')}<label><input data-wf="percent" inputmode="numeric" maxlength="2" value="${wiz.percent || ''}" aria-label="${say('Foiz', 'Процент')}">%</label></div></div>`,
    until: () => `<div class="dk-q"><b>${say('Qachongacha?', 'До какого?')}</b><div class="gd-pct">${[[3, say('3 kun', '3 дня')], [7, say('1 hafta', '1 неделя')], [30, say('1 oy', '1 месяц')]].map(([n, l]) => `<button type="button" data-wz="until" data-v="${iso(n)}" class="${wiz.until === iso(n) ? 'is-on' : ''}">${l}</button>`).join('')}</div><div class="dk-date"><input type="date" data-wf="until" min="${iso(0)}" value="${wiz.until || ''}" aria-label="${say('Sana', 'Дата')}">${wiz.goal.id === 'vip' ? '' : `<button type="button" data-wz="until" data-v="" class="${wiz.until ? '' : 'is-on'}">${say('Muddatsiz', 'Без срока')}</button>`}</div></div>`,
    code: () => `<label class="gd-field"><span>${say('Kod', 'Код')}</span><input data-wf="code" value="${esc(wiz.code)}" maxlength="40" autocapitalize="characters" autocomplete="off"></label>`,
    min: () => small(say('Eng kam summa (shart emas)', 'Мин. сумма (необязательно)'), 'min', wiz.min),
    amount: () => `<div class="dk-q"><b>${wiz.goal.id === 'coupon' ? say('Qancha xarid qilsa?', 'За какую покупку?') : say('Qancha summadan?', 'От какой суммы?')}</b>${small(say('So‘m', 'Сум'), 'amount', wiz.amount)}</div>`,
    steps: () => `<div class="dk-q"><b>${say('Qancha olsa, qancha arzon?', 'Сколько купит — такая скидка')}</b>${wiz.steps.map((s, i) => `<div class="dk-step" data-i="${i}"><input data-ws="amount" inputmode="numeric" value="${spaced(s.amount)}" aria-label="${say('Summa', 'Сумма')}"><span>${say('so‘mdan', 'сум')} −</span><input data-ws="percent" inputmode="numeric" value="${s.percent}" aria-label="%"><span>%</span>${wiz.steps.length > 1 ? `<button type="button" data-wz="step-del" aria-label="${say('O‘chirish', 'Удалить')}">${icon('x')}</button>` : ''}</div>`).join('')}${wiz.steps.length < 5 ? `<button type="button" class="gd-quiet" data-wz="step-add">${icon('plus')}${say('Yana bosqich', 'Ещё ступень')}</button>` : ''}</div>`,
    gift: () => `<div class="dk-q"><b>${say('Qaysi sovg‘a?', 'Какой подарок?')}</b>${picks(wiz.gift ? [wiz.gift] : [], 'pick-gift')}</div>`,
    items: () => `<div class="dk-q"><b>${say('Qaysi tovarlar birga?', 'Какие товары вместе?')}</b>${picks(wiz.items, 'add-items')}</div>`,
    price: () => small(say('To‘plam narxi', 'Цена набора'), 'price', wiz.price),
    top: () => `<div class="dk-q"><b>${say('Nechta mijozga?', 'Скольким клиентам?')}</b>${chipRow('top', [5, 10, 20], wiz.top, (v) => v)}</div>`,
    days: () => `<div class="dk-q"><b>${say('Kupon necha kun ishlaydi?', 'Сколько дней действует купон?')}</b>${chipRow('days', [14, 30, 60], wiz.days, (v) => `${v} ${say('kun', 'дн.')}`)}</div>`,
  };
  const picks = (list, act) => `<div class="gd-tags">${list.map((x, i) => `<em>${esc(x.parentId !== undefined && !x.price ? categoryName(x) : x.name)}<button type="button" data-wz="unpick" data-from="${act}" data-i="${i}" aria-label="${say('Olib tashlash', 'Убрать')}">${icon('x')}</button></em>`).join('')}<button type="button" class="gd-quiet" data-wz="${act}">${icon('plus')}${say('Tanlash', 'Выбрать')}</button></div>`;
  function paintWiz() { const el = doc.querySelector('#gd-sheet .dk-wiz'); if (!el) return; el.innerHTML = wiz.goal.ask.map((k) => FIELDS[k]()).join(''); safeCreateIcons(); paintSum(); }
  function wizProblem() {
    const d = wiz, ask = d.goal.ask;
    if (ask.includes('scope') && d.scope !== 'ALL' && !(d.scope === 'CATEGORY' ? d.categories : d.products).length) return say('Nimaga ekanini tanlang', 'Выберите, на что');
    if (ask.includes('percent') && !(d.percent > 0 && d.percent <= 95)) return say('Foizni yozing (1–95)', 'Укажите процент (1–95)');
    if (ask.includes('code') && !/^[A-Z0-9_-]{2,40}$/.test(d.code)) return say('Kod: lotin harfi va raqam', 'Код: латиница и цифры');
    if (ask.includes('amount') && !d.amount) return say('Summani yozing', 'Укажите сумму');
    if (ask.includes('gift') && !d.gift) return say('Sovg‘ani tanlang', 'Выберите подарок');
    if (ask.includes('items') && d.items.length < 2) return say('Kamida 2 ta tovar tanlang', 'Выберите минимум 2 товара');
    if (ask.includes('price') && !d.price) return say('To‘plam narxini yozing', 'Укажите цену набора');
    if (ask.includes('steps') && d.steps.some((s, i) => !s.amount || !(s.percent > 0 && s.percent <= 95) || (i && s.amount <= d.steps[i - 1].amount))) return say('Summalar o‘sib borsin', 'Суммы должны расти');
    if (d.goal.id === 'vip' && !d.until) return say('Sanani tanlang', 'Выберите дату');
    return '';
  }
  function paintSum() { const line = doc.querySelector('#gd-sheet .dk-sum-line'); if (!line) return; const bad = wizProblem(); line.classList.toggle('is-bad', !!bad); line.textContent = bad || wiz.goal.sum(wiz); }
  function wizInput(e) {
    const t = e.target;
    if (t.dataset.ws) { wiz.steps[Number(t.closest('[data-i]').dataset.i)][t.dataset.ws] = num(t.value); paintSum(); return; }
    const f = t.dataset.wf; if (!f) return;
    wiz[f] = f === 'until' ? t.value || null : f === 'code' ? t.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') : num(t.value);
    if (f === 'percent') doc.querySelectorAll('#gd-sheet [data-wz="percent"]').forEach((b) => b.classList.toggle('is-on', num(b.dataset.v) === wiz.percent));
    if (['amount', 'price', 'min'].includes(f)) t.value = wiz[f] ? spaced(wiz[f]) : '';
    paintSum();
  }
  // Tovar yoki katalog tanlash wizard ustida ochiladi, holat saqlanadi.
  function choose(kind, many, done) {
    const box = doc.createElement('div'); box.className = 'dk-over'; const chosen = new Map();
    box.innerHTML = `<div class="dk-over-card"><div class="gd-top"><label class="gd-search">${icon('search')}<input type="search" placeholder="${kind === 'cat' ? say('Katalog', 'Каталог') : say('Tovar', 'Товар')}"></label></div><div class="gd-picks"></div><button type="button" class="gd-save">${say('Tayyor', 'Готово')}</button></div>`;
    const paint = () => { const q = box.querySelector('input').value.trim(); const list = kind === 'cat' ? categories.filter((c) => !q || norm(G().pathOf(c.id).join(' ')).includes(norm(q))) : (q ? searchProducts(q) : products.filter((p) => p.stock > 0)).slice(0, 60); box.querySelector('.gd-picks').innerHTML = list.map((x) => `<button type="button" class="gd-cat${chosen.has(x.id) ? ' is-on' : ''}" data-id="${x.id}"><span>${esc(kind === 'cat' ? G().pathOf(x.id).join(' › ') : x.name)}</span>${kind === 'cat' ? '' : `<small>${spaced(x.price)}</small>`}</button>`).join(''); };
    const close = () => { box.remove(); done([...chosen.values()]); };
    box.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-id]'); if (b) { const x = (kind === 'cat' ? categories : products).find((y) => String(y.id) === b.dataset.id); if (!many) { chosen.set(x.id, x); return close(); } if (chosen.has(x.id)) chosen.delete(x.id); else chosen.set(x.id, x); b.classList.toggle('is-on'); return; } if (e.target.closest('.gd-save') || e.target === box) close(); });
    box.querySelector('input').addEventListener('input', paint);
    doc.querySelector('#gd-sheet').appendChild(box); paint(); safeCreateIcons();
  }
  const merge = (a, b) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];
  function wizClick(e) {
    const b = e.target.closest('[data-wz]'); if (!b || !wiz) return;
    const k = b.dataset.wz, v = b.dataset.v, i = Number(b.dataset.i);
    if (k === 'go') return void launch();
    if (k === 'scope') wiz.scope = v; else if (['percent', 'top', 'days'].includes(k)) wiz[k] = Number(v); else if (k === 'until') wiz.until = v || null;
    else if (k === 'step-add') { const last = wiz.steps.at(-1); wiz.steps.push({ amount: last.amount * 2, percent: Math.min(95, last.percent + 5) }); } else if (k === 'step-del') wiz.steps.splice(Number(b.closest('[data-i]').dataset.i), 1);
    else if (k === 'unpick') { const from = b.dataset.from; if (from === 'pick-gift') wiz.gift = null; else wiz[{ 'add-cat': 'categories', 'add-goods': 'products', 'add-items': 'items' }[from]].splice(i, 1); }
    else if (k === 'add-cat') return choose('cat', true, (x) => { wiz.categories = merge(wiz.categories, x); paintWiz(); });
    else if (k === 'add-goods') return choose('goods', true, (x) => { wiz.products = merge(wiz.products, x); paintWiz(); });
    else if (k === 'add-items') return choose('goods', true, (x) => { wiz.items = merge(wiz.items, x); if (!wiz.price) wiz.price = Math.round(wiz.items.reduce((s, p) => s + p.price, 0) * 0.9 / 1000) * 1000; paintWiz(); });
    else if (k === 'pick-gift') return choose('goods', false, (x) => { wiz.gift = x[0] || wiz.gift; paintWiz(); });
    paintWiz();
  }
  async function launch() {
    if (wiz.busy || wizProblem()) return paintSum();
    const d = wiz, name = d.goal.title, startsAt = null, endsAt = d.until ? `${d.until}T23:59:59+05:00` : null, categoryIds = d.scope === 'CATEGORY' ? d.categories.map((c) => c.id) : [], productIds = d.scope === 'PRODUCT' ? d.products.map((p) => p.id) : [], base = { name, startsAt, endsAt, isActive: true };
    d.busy = true; const btn = doc.querySelector('#gd-sheet [data-wz="go"]'); btn.disabled = true; showActionToast(say('Saqlanmoqda…', 'Сохраняется…'), 'saving');
    try {
      if (d.goal.id === 'sale') {
        const ids = d.scope === 'PRODUCT' ? productIds : products.filter((p) => d.scope === 'ALL' || categoryIds.some((id) => G().inside(p.categoryId, id))).map((p) => p.id), discounted = ids.filter((id) => productHasDiscount(products.find((p) => p.id === id)));
        for (let i = 0; i < discounted.length; i += 400) (await callApi('bulk_clear_discount', { productIds: discounted.slice(i, i + 400), restorePrice: true })).products.forEach(upsertLocalProduct);
        for (let i = 0; i < ids.length; i += 400) (await callApi('bulk_apply_discount', { productIds: ids.slice(i, i + 400), percent: d.percent, mode: 'REDUCE_PRICE' })).products.forEach(upsertLocalProduct);
        saveCatalogCache();
      } else if (d.goal.id === 'promo') await callApi('promo_create', { ...base, name: `${name}: ${d.code}`, code: d.code, discountType: 'PERCENT', discountValue: d.percent, minOrderAmount: d.min || null, categoryIds, productIds, perCustomerLimit: 1, isPublic: false });
      else if (d.goal.id === 'more') await callApi('discount_tier_group_create', { ...base, steps: d.steps.map((s) => ({ thresholdAmount: s.amount, discountType: 'PERCENT', discountValue: s.percent })), categoryIds: [], productIds: [] });
      else if (d.goal.id === 'gift') await callApi('automatic_gift_create', { ...base, name: `${name}: ${d.gift.name}`.slice(0, 120), conditionType: 'ORDER_AMOUNT', thresholdAmount: d.amount, giftProductId: d.gift.id, giftQuantity: 1, stockZeroPolicy: 'AUTO_PAUSE' });
      else if (d.goal.id === 'bundle') { const items = d.items.map((p) => ({ productId: p.id, qty: 1 })); let coverImageUrl = null; try { const file = await createBundleCollageFile(items); if (file) coverImageUrl = await uploadImageSnapshot({ file }, null, false); } catch (e) { console.warn(e); } await callApi('bundle_create', { ...base, name: d.items.map((p) => p.name).join(' + ').slice(0, 120), description: null, items, bundlePrice: d.price, coverImageUrl }); }
      else if (d.goal.id === 'coupon') await callApi('reward_rule_create', { triggerType: 'ORDER_TOTAL', thresholdAmount: d.amount, rewardType: 'PERCENT', rewardValue: d.percent, codeExpiryDays: d.days, periodDays: null, transferable: false, isActive: true });
      else if (d.goal.id === 'vip') { const r = await callApi('get_customer_report', { segment: 'TOP_SPEND', page: 1, pageSize: Math.max(10, d.top) }); const tgIds = (r.customers || r.rows || []).slice(0, d.top).map((c) => c.tgId).filter(Boolean); if (!tgIds.length) throw new Error('no_customers'); await callApi('customer_discount_create', { tgIds, name, discountType: 'PERCENT', discountValue: d.percent, endsAt }); }
      marketingCampaignsLoaded = false; G().closeSheet(); wiz = null;
      showActionToast(say('Ishga tushdi', 'Запущено'), 'success', 1600);
      await loadRunning(true);
    } catch (e) {
      console.error(e); d.busy = false; btn.disabled = false;
      const m = String(e?.details?.error || e?.message || '');
      showActionToast(m === 'no_customers' ? say('Hali xarid qilgan mijoz yo‘q', 'Покупателей ещё нет') : /duplicate|exists|23505/.test(m) ? say('Bu kod band. Boshqasini yozing.', 'Код занят. Введите другой.') : say('Saqlanmadi', 'Не сохранено'), 'error', 2600);
    }
  }

  let running = null, runningBusy = false;
  async function loadRunning(force = false) {
    if (runningBusy || (running && !force)) return;
    runningBusy = true;
    try { await Promise.all([loadBannerListLazy(true), loadBundleListLazy(true), loadTierListLazy(true), loadRewardRuleListLazy(true), loadPersonalDiscountBatchListLazy(true), loadPromoListLazy(true)]); running = true; }
    finally { runningBusy = false; if (activePage === 'MARKETING_HUB') paintRunning(); }
  }
  const date = (v) => { if (!v) return ''; const d = new Date(v); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const off = (t, v) => (t === 'FIXED' ? `−${spaced(v)} ${say('so‘m', 'сум')}` : `−${v}%`);
  // Bir xil ko'rinishdagi qatorlar: nomi, xulosasi, yoqish tugmasi, bosilsa to'liq oynasi.
  const runningItems = () => [
    ...promoList.map((x) => ({ kind: 'promo', icon: 'ticket-percent', x, title: x.code, text: `${off(x.discountType, x.discountValue)}${x.usedCount ? ` · ${x.usedCount} ${say('marta ishlatildi', 'исп.')}` : ''}`, open: () => openPromoForm(x.id), set: (v) => callApi('promo_update', { id: x.id, isActive: v }), del: () => callApi('promo_delete', { id: x.id }) })),
    ...tierList.map((x) => ({ kind: 'tier', icon: 'trending-up', x, title: x.name || say('Ko‘p olsa arzon', 'Скидка от суммы'), text: (x.steps || []).map((s) => `${spaced(s.thresholdAmount)} → ${off(s.discountType, s.discountValue)}`).join(', '), open: () => openTierGroupForm(x.id), set: (v) => callApi('discount_tier_group_update', { ...x, isActive: v }), del: () => callApi('discount_tier_group_delete', { id: x.id }) })),
    ...rewardRuleList.map((x) => ({ kind: 'gift', icon: 'gift', x, title: x.name, text: x.thresholdAmount ? `${spaced(x.thresholdAmount)} ${say('so‘mdan', 'сум')}` : say('Tovarga sovg‘a', 'К товару'), open: () => openRewardRuleForm(x.id), set: (v) => callApi('automatic_gift_update', { ...x, isActive: v }), del: () => callApi('automatic_gift_delete', { id: x.id }) })),
    ...couponRewardRules.map((x) => ({ kind: 'coupon', icon: 'repeat-2', x, title: say('Xariddan keyin kupon', 'Купон после покупки'), text: `${spaced(x.thresholdAmount)} → ${off(x.rewardType, x.rewardValue)}`, open: () => openCouponRewardForm(x.id), set: (v) => callApi('reward_rule_update', { ...x, isActive: v }), del: () => callApi('reward_rule_delete', { id: x.id }) })),
    ...bundleList.map((x) => ({ kind: 'bundle', icon: 'package-plus', x, title: x.name, text: `${spaced(x.bundlePrice)} ${say('so‘m', 'сум')}`, open: () => openBundleForm(x.id), set: (v) => callApi('bundle_update', { ...x, isActive: v }), del: () => callApi('bundle_delete', { id: x.id }) })),
    ...personalDiscountBatchList.map((x) => ({ kind: 'vip', icon: 'gem', x, title: x.name || say('Mijozlarga chegirma', 'Скидка клиентам'), text: off(x.discountType, x.discountValue), open: () => openPersonalDiscountDetail(x.id), fixed: true })),
    ...bannerList.map((x) => ({ kind: 'banner', icon: 'image', x, title: x.title || say('E’lon', 'Баннер'), text: say('Bosh sahifada', 'На главной'), open: () => openBannerForm(x.id), set: (v) => callApi('banner_update', { id: x.id, isActive: v }), del: () => callApi('banner_delete', { id: x.id }) })),
  ];
  function paintRunning() {
    const host = doc.querySelector('.dk-running'); if (!host) return;
    if (!running) { host.innerHTML = '<div class="dk-wait"></div><div class="dk-wait"></div>'; return; }
    const over = (i) => i.x.endsAt && new Date(i.x.endsAt) < new Date(), all = runningItems(), live = all.filter((i) => i.x.isActive && !over(i)), rest = all.filter((i) => !live.includes(i)), sale = products.filter(productHasDiscount).length;
    const row = (i) => `<div class="dk-run${live.includes(i) ? '' : ' is-off'}" data-run="${all.indexOf(i)}"><button type="button" data-dk="run-open"><span class="dk-ic">${icon(i.icon)}</span><span><b>${esc(i.title)}</b><small>${esc(i.text)}${i.x.endsAt ? ` · ${over(i) ? say('tugagan', 'завершено') : `${date(i.x.endsAt)} ${say('gacha', 'до')}`}` : ''}</small></span></button>${i.fixed || over(i) ? '' : `<label class="gd-switch"><input type="checkbox" data-dk="run-set" ${i.x.isActive ? 'checked' : ''} aria-label="${say('Yoqilgan', 'Включено')}"><i></i></label>`}${i.del && (over(i) || !i.x.isActive) ? `<button type="button" class="dk-del" data-dk="run-del" aria-label="${say('O‘chirish', 'Удалить')}">${icon('trash-2')}</button>` : ''}</div>`;
    host.innerHTML = `<h4>${say('Ishlayapti', 'Работает')} · ${live.length + (sale ? 1 : 0)}</h4>${sale ? `<div class="dk-run"><button type="button" onclick="UGoods.show('SALE')"><span class="dk-ic">${icon('percent')}</span><span><b>${say('Chegirmadagi tovarlar', 'Товары со скидкой')}</b><small>${sale} ${say('ta', 'шт')}</small></span></button></div>` : ''}${live.map(row).join('')}${!live.length && !sale ? `<p class="dk-none">${say('Hozircha yo‘q', 'Пока ничего')}</p>` : ''}${rest.length ? `<details class="gd-fold"><summary>${say('O‘chirilgan va tugagan', 'Выключенные и завершённые')}<small>${rest.length}</small></summary>${rest.map(row).join('')}</details>` : ''}`;
    host.items = all; safeCreateIcons();
  }
  function renderMarketing(container) {
    container.innerHTML = `<div class="gd dk-marketing"><h2 class="dk-title">${say('Nima qilmoqchisiz?', 'Что хотите сделать?')}</h2><div class="dk-goals">${GOALS().map((g) => `<button type="button" data-dk="goal" data-goal="${g.id}"><span class="dk-ic">${icon(g.icon)}</span><b>${g.title}</b><small>${g.note}</small></button>`).join('')}</div><section class="dk-running"></section>
      <label class="dk-line"><span><b>${say('Chegirmalar qo‘shilsin', 'Суммировать скидки')}</b><small>${say('O‘chiq bo‘lsa eng foydalisi ishlaydi', 'Если выключено — работает самая выгодная')}</small></span><span class="gd-switch"><input type="checkbox" data-dk="combine" ${allowDiscountCombining ? 'checked' : ''}><i></i></span></label>
      ${allowDiscountCombining ? `<label class="dk-line"><span><b>${say('Jami ko‘pi bilan, %', 'Максимум всего, %')}</b></span><input type="number" min="1" max="100" data-dk="combine-max" value="${maxCombinedDiscountPercent ?? ''}" placeholder="—"></label>` : ''}</div>`;
    paintRunning(); void loadRunning(); safeCreateIcons();
  }

  /* ================= Do'kon: hamma parametr bitta sahifada ================= */

  const on = (v) => (v ? say('Yoqilgan', 'Включено') : say('O‘chiq', 'Выключено'));
  function settings() {
    const set = hasPermission('shop.settings.manage'), staff = staffRole === 'OWNER' || hasPermission('staff.manage') || hasPermission('staff.permissions.manage'), pay = fulfillmentConfig?.payments || fulfillmentConfig?.payment || {}, c = shopContact || {};
    return [
      [say('Ko‘rinish', 'Внешний вид'), [
        set && { icon: 'palette', title: say('Dizayn', 'Дизайн'), run: () => openDesignSettings(), words: 'rang цвет theme mavzu uslub стиль shrift bosh sahifa ko‘rinish ui banner', dot: window.UAdmin.hasDraft() },
        hasPermission('marketing.manage') && { icon: 'layout-grid', title: say('Bosh sahifa kataloglari', 'Каталоги на главной'), value: featuredCategories.length || '', run: () => openFeaturedCategoriesPage(), words: 'katalog каталог featured' },
        set && { icon: 'store', title: say('Nom, logo va aloqa', 'Название, логотип, контакты'), value: c.phone || '', run: () => openShopInfoModal(), words: 'telefon телефон manzil адрес instagram telegram facebook youtube xarita карта logo логотип email ish vaqti haqida о магазине nomi' },
      ]],
      [say('Sotuv', 'Продажи'), [
        set && { icon: 'shopping-bag', title: say('Buyurtma qabul qilish', 'Приём заказов'), toggle: !ordersPaused, flip: (v) => { void toggleOrdersPaused(!v); }, more: () => openOrderPauseSettingsPage(), words: 'pauza to‘xtatish пауза ta’til dam' },
        set && { icon: 'truck', title: say('Yetkazib berish', 'Доставка'), run: () => openDeliverySettingsPage(), words: 'kuryer курьер taksi такси pochta почта bepul бесплатно narx hudud регион olib ketish самовывоз' },
        set && { icon: 'credit-card', title: say('To‘lov', 'Оплата'), run: () => openPaymentSettingsPage(), words: 'naqd наличные karta карта click payme uzum qr chek чек ekvayring эквайринг' },
        set && { icon: 'circle-x', title: say('Mijoz bekor qila oladi', 'Клиент может отменить'), toggle: customerCancellationEnabled, flip: (v) => void saveOrderPolicies({ customerCancellationEnabled: v }), more: () => openOrderPolicySettingsPage(), words: 'otmena отмена bekor' },
        set && { icon: 'rotate-ccw', title: say('Tovarni qaytarish', 'Возврат товара'), toggle: returnRequestsEnabled, flip: (v) => void saveOrderPolicies({ returnRequestsEnabled: v }), more: () => openOrderPolicySettingsPage(), words: 'vozvrat возврат kun muddat qoida' },
        set && { icon: 'file-text', title: say('Hujjatlar', 'Документы'), run: () => openLegalSettingsPage(), words: 'oferta оферта shartlar maxfiylik политика конфиденциальность' },
      ]],
      [say('Odamlar', 'Люди'), [
        hasPermission('reports.view') && { icon: 'users', title: say('Mijozlar', 'Клиенты'), run: () => { openReportsPage(); setReportsTab('CUSTOMERS'); }, words: 'xaridor покупатели vip blok' },
        staff && { icon: 'id-card', title: say('Xodimlar', 'Сотрудники'), run: () => openStaffPage(), words: 'rol роль ruxsat права menejer operator admin taklif' },
        hasPermission('products.manage') && { icon: 'star', title: say('Tovar izohlari', 'Отзывы о товарах'), run: () => openPage('REVIEWS'), words: 'baho otziv отзыв рейтинг yulduz javob comment' },
        hasPermission('support.manage') && { icon: 'messages-square', title: say('Mijoz savollari', 'Вопросы клиентов'), dot: profileSupportNeedsBadge(), run: () => openAdminSupportOrUserSupport(), words: 'yordam chat чат поддержка' },
        canViewAuditLog && { icon: 'history', title: say('Kim nima qildi', 'Кто что делал'), run: () => openAuditLogPage(), words: 'jurnal журнал audit amallar tarixi' },
      ]],
      [say('Hisobot', 'Отчёты'), [hasPermission('reports.view') && { icon: 'chart-column', title: say('Savdo hisoboti', 'Отчёт о продажах'), run: () => openReportsPage(), words: 'daromad foyda выручка statistika статистика excel' }]],
      [say('Ulanishlar', 'Подключения'), [
        canOpenHallPage() && { icon: 'box', title: say('3D zal', '3D зал'), run: () => openPage('HALL_SETTINGS', 'nav-profile'), words: '3d zal hall virtual' },
        canManageDomainsPage() && { icon: 'globe', title: say('Sayt manzili', 'Адрес сайта'), run: () => openDomainsSettingsPage(), words: 'domen домен dns cloudflare eskiz subdomen ustr.uz' },
        set && { icon: 'send', title: say('Bot salomlashuvi', 'Приветствие бота'), run: () => { activePopupModal = 'START_MESSAGE'; render(); }, words: 'telegram start xabar бот сообщение' },
        billzAccessGranted && set && { icon: 'scan-barcode', title: 'Billz', run: () => openBillzSettings(), words: 'sinxron kassa склад ombor' },
        hasPermission('products.import_export') && { icon: 'file-spreadsheet', title: say('Excel’dan olish', 'Загрузка из Excel'), run: () => openExcelImportModal(), words: 'import jadval xlsx' },
      ]],
      [say('Hisobim', 'Мой аккаунт'), [
        { icon: 'user-round', title: currentProfileDisplayName(), value: currentUser.phone && currentUser.phone !== '+998' ? currentUser.phone : '', run: () => { activePopupModal = 'REGISTRATION'; render(); }, words: 'ism имя profil профиль' },
        { icon: 'key-round', title: say('Kirish va parol', 'Вход и пароль'), run: () => openShopWebCredentials(), words: 'login логин parol пароль web' },
        browserBridge?.authenticated && { icon: 'log-out', title: say('Chiqish', 'Выйти'), run: () => performWebProfileSignOut(), words: 'logout' },
      ]],
    ].map(([title, items]) => [title, items.filter(Boolean)]).filter(([, items]) => items.length);
  }
  let shopItems = [], shopQ = '';
  function renderShop(container) {
    container.innerHTML = `<div class="gd dk-shop"><div class="gd-top"><label class="gd-search">${icon('search')}<input type="search" id="dk-shop-q" value="${esc(shopQ)}" placeholder="${say('Sozlama qidirish', 'Найти настройку')}" autocomplete="off"></label></div>${typeof renderPendingInviteBannerHtml === 'function' ? renderPendingInviteBannerHtml() : ''}${window.UAdmin.draftBarHtml()}<div class="dk-groups"></div></div>`;
    paintShop();
  }
  function paintShop() {
    const host = doc.querySelector('.dk-groups'); if (!host) return;
    const q = norm(shopQ).split(' ').filter(Boolean), groups = settings(); shopItems = groups.flatMap((g) => g[1]);
    const hit = (i) => { const text = norm(`${i.title} ${i.words}`); return q.every((w) => text.includes(w)); };
    host.innerHTML = groups.map(([title, items]) => { const list = items.filter(hit); return list.length ? `<section><h4>${esc(title)}</h4><div class="gd-list">${list.map((i) => { const n = shopItems.indexOf(i), t = i.toggle !== undefined; return `<div class="dk-set"><button type="button" data-dk="set" data-n="${n}"><span class="dk-ic">${icon(i.icon)}</span><b>${esc(i.title)}</b>${i.value ? `<small>${esc(i.value)}</small>` : ''}${i.dot ? '<em></em>' : ''}${t ? '' : icon('chevron-right')}</button>${t ? `<label class="gd-switch"><input type="checkbox" data-dk="flip" data-n="${n}" ${i.toggle ? 'checked' : ''} aria-label="${esc(i.title)}: ${on(i.toggle)}"><i></i></label>` : ''}</div>`; }).join('')}</div></section>` : ''; }).join('') || `<div class="gd-empty"><b>${say('Topilmadi', 'Не найдено')}</b></div>`;
    safeCreateIcons();
  }

  /* ================= Tovar izohlari ================= */

  const rev = { filter: 'waiting', list: [], more: false, waiting: 0, state: '' };
  function renderReviews(container) {
    renderPageShell(container, say('Tovar izohlari', 'Отзывы о товарах'), '<div class="gd dk-revs"></div>');
    paintReviews(); void loadReviews();
  }
  async function loadReviews(more) {
    const filter = rev.filter; if (!more) rev.state = 'wait';
    try {
      const r = await callApi('list_reviews', { filter, offset: more ? rev.list.length : 0 }); if (filter !== rev.filter) return;
      Object.assign(rev, { list: more ? [...rev.list, ...r.reviews] : r.reviews, more: r.more, waiting: r.waiting, state: '' });
    } catch (e) { console.error(e); rev.state = 'error'; }
    paintReviews();
  }
  function paintReviews() {
    const host = doc.querySelector('.dk-revs'); if (!host) return;
    const tabs = [['waiting', say('Javob kutmoqda', 'Ждут ответа')], ['low', say('1–3 yulduz', '1–3 звезды')], ['all', say('Hammasi', 'Все')]];
    host.innerHTML = `<div class="gd-chips dk-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${rev.filter === k}" class="${rev.filter === k ? 'is-on' : ''}" data-dk="rev-tab" data-tab="${k}">${l}${k === 'waiting' && rev.waiting ? `<small>${rev.waiting}</small>` : ''}</button>`).join('')}</div>
      ${rev.state === 'wait' && !rev.list.length ? `<div class="gd-empty"><b>${say('Yuklanmoqda', 'Загрузка')}</b></div>` : rev.state === 'error' ? `<div class="gd-empty"><b>${say('Yuklanmadi', 'Не загрузилось')}</b><button type="button" class="gd-quiet" data-dk="rev-again">${say('Qayta urinish', 'Повторить')}</button></div>`
        : rev.list.length ? `<div class="dk-rev-list">${rev.list.map((r) => { const p = products.find((x) => String(x.id) === String(r.productId)); return `<article class="dk-rev${r.isHidden ? ' is-hidden' : ''}" data-rev="${esc(r.id)}"><header>${p?.thumbImg || p?.img ? `<img src="${esc(p.thumbImg || p.img)}" alt="" width="46" height="46" loading="lazy">` : `<span class="gd-nopic">${icon('package')}</span>`}<div><b>${esc(p ? productName(p) : say('O‘chirilgan tovar', 'Удалённый товар'))}</b><small>${esc(r.author || say('Mijoz', 'Клиент'))}${r.orderId ? ` · №${esc(r.orderId)}` : ''} · ${window.UReviews.day(r.createdAt)}</small></div>${window.UReviews.five(r.rating)}</header>
          ${r.body ? `<p>${esc(r.body)}</p>` : ''}${r.images?.length ? `<div class="dk-rev-pics">${r.images.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="" width="64" height="64" loading="lazy"></a>`).join('')}</div>` : ''}${r.reply ? `<div class="dk-rev-reply"><b>${say('Javobingiz', 'Ваш ответ')}</b><p>${esc(r.reply)}</p></div>` : ''}
          <footer><button type="button" class="gd-quiet" data-dk="rev-reply">${icon('reply')}${r.reply ? say('Javobni o‘zgartirish', 'Изменить ответ') : say('Javob berish', 'Ответить')}</button><button type="button" class="gd-quiet" data-dk="rev-hide">${icon(r.isHidden ? 'eye' : 'eye-off')}${r.isHidden ? say('Ko‘rsatish', 'Показать') : say('Yashirish', 'Скрыть')}</button></footer></article>`; }).join('')}</div>${rev.more ? `<button type="button" class="gd-quiet dk-wide" data-dk="rev-more">${say('Yana ko‘rsatish', 'Показать ещё')}</button>` : ''}`
          : `<div class="gd-empty"><img src="./assets/art/${rev.filter === 'waiting' ? 'check' : 'box'}.webp" alt="" width="84" height="84"><b>${rev.filter === 'waiting' ? say('Hammasiga javob berilgan', 'На всё отвечено') : say('Izoh yo‘q', 'Отзывов нет')}</b></div>`}`;
    safeCreateIcons();
  }
  async function saveReview(r, patch) {
    const open = () => (!r.reply && !r.isHidden ? 1 : 0), before = open();
    try { const res = await callApi('manage_review', { reviewId: r.id, ...patch }); Object.assign(r, res.review); rev.waiting = Math.max(0, rev.waiting + open() - before); paintReviews(); showActionToast(say('Saqlandi', 'Сохранено'), 'success', 1200); return true; }
    catch (e) { console.error(e); showActionToast(say('Saqlanmadi', 'Не сохранено'), 'error', 1800); return false; }
  }
  function replyTo(r) {
    const ready = [say('Rahmat, yana kutamiz!', 'Спасибо, ждём вас снова!'), say('Uzr so‘raymiz, hozir bog‘lanamiz.', 'Извините, сейчас с вами свяжемся.')];
    const el = G().sheet(say('Javob', 'Ответ'), `${r.body ? `<p class="dk-rev-q">${esc(r.body)}</p>` : ''}<label class="gd-field"><textarea rows="4" maxlength="1000">${esc(r.reply || '')}</textarea></label><div class="gd-chips">${ready.map((t) => `<button type="button" data-ready>${esc(t)}</button>`).join('')}</div><button type="button" class="gd-save">${say('Yuborish', 'Отправить')}</button>`);
    const input = el.querySelector('textarea'); input.focus();
    el.querySelectorAll('[data-ready]').forEach((b) => b.addEventListener('click', () => { input.value = b.textContent; input.focus(); }));
    el.querySelector('.gd-save').addEventListener('click', async () => { if (await saveReview(r, { reply: input.value.trim() })) G().closeSheet(); });
  }

  /* ================= Bosishlar ================= */

  doc.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-dk]'); if (!b || ['SELECT', 'INPUT'].includes(b.tagName)) return;
    const act = b.dataset.dk, items = doc.querySelector('.dk-running')?.items, run = b.closest('[data-run]') && items?.[Number(b.closest('[data-run]').dataset.run)];
    if (act === 'order') openOrderModal(orders.find((o) => String(o.id) === b.closest('[data-order]').dataset.order)?.id);
    else if (act === 'ord-tab') { ordTab = b.dataset.tab; ordLimit = 40; paintOrders(); }
    else if (act === 'ord-more') { ordLimit += 40; paintOrders(); }
    else if (act === 'ord-filter') { ordFilterOpen = !ordFilterOpen; paintOrders(); }
    else if (act === 'ord-clear') { Object.assign(adminOrderFilters, { region: 'ALL', payment: 'ALL' }); ordersDateFrom = ordersDateTo = ''; paintOrders(); }
    else if (act === 'plus' || act === 'minus') { const row = b.closest('.dk-qty'); setQty(row, num(row.querySelector('input').value) + (act === 'plus' ? 1 : -1)); }
    else if (act === 'stock-tab') { stock.filter = b.dataset.tab; stock.limit = 60; paintStock(); }
    else if (act === 'stock-more') { stock.limit += 60; paintStock(); }
    else if (act === 'stock-save') void saveStock();
    else if (act === 'stock-undo') { stock.dirty.clear(); paintStock(); }
    else if (act === 'moves') switchWarehouseSubTab('HARAKATLAR');
    else if (act === 'stock-back') switchWarehouseSubTab('QOLDIQ');
    else if (act === 'limit') { const el = G().sheet(say('Nechta qolsa ogohlantirilsin?', 'При каком остатке предупреждать?'), `<label class="gd-field"><input type="number" inputmode="numeric" min="1" max="9999" value="${shopLowStockThreshold}"></label><button type="button" class="gd-save">${say('Saqlash', 'Сохранить')}</button>`); el.querySelector('.gd-save').addEventListener('click', async () => { const v = Math.max(1, num(el.querySelector('input').value)); G().closeSheet(); const was = shopLowStockThreshold; shopLowStockThreshold = v; paintStock(); try { await callApi('set_low_stock_threshold', { threshold: v }); } catch (err) { console.error(err); shopLowStockThreshold = was; paintStock(); showActionToast(say('Saqlanmadi', 'Не сохранено'), 'error', 1800); } }); }
    else if (act === 'rev-tab') { rev.filter = b.dataset.tab; rev.list = []; rev.state = 'wait'; paintReviews(); void loadReviews(); }
    else if (act === 'rev-more') void loadReviews(true);
    else if (act === 'rev-again') void loadReviews();
    else if (act === 'rev-reply' || act === 'rev-hide') { const r = rev.list.find((x) => x.id === b.closest('[data-rev]').dataset.rev); if (act === 'rev-reply') replyTo(r); else void saveReview(r, { isHidden: !r.isHidden }); }
    else if (act === 'goal') openGoal(b.dataset.goal);
    else if (act === 'run-open') run?.open();
    else if (act === 'run-del') { if (!(await fcConfirm(say('O‘chirilsinmi?', 'Удалить?'), run.title))) return; try { await run.del(); await loadRunning(true); } catch (err) { console.error(err); showActionToast(say('O‘chirilmadi', 'Не удалено'), 'error', 1800); } }
    else if (act === 'set') { const i = shopItems[Number(b.dataset.n)]; (i.more || i.run)(); window.scrollTo(0, 0); }
  });
  doc.addEventListener('change', async (e) => {
    const t = e.target, act = t.dataset?.dk;
    if (t.closest?.('.dk-qty')) { setQty(t.closest('.dk-qty'), num(t.value)); return; }
    if (act === 'region' || act === 'payment') { adminOrderFilters[act] = t.value; paintOrders(); }
    else if (act === 'flip') { shopItems[Number(t.dataset.n)].flip(t.checked); }
    else if (act === 'combine') { await saveMarketingSettings({ allowDiscountCombining: t.checked }); render(); }
    else if (act === 'combine-max') void saveMarketingSettings({ maxCombinedDiscountPercent: num(t.value) || null });
    else if (act === 'run-set') { const run = doc.querySelector('.dk-running').items[Number(t.closest('[data-run]').dataset.run)], v = t.checked; run.x.isActive = v; paintRunning(); try { await run.set(v); marketingCampaignsLoaded = false; } catch (err) { console.error(err); run.x.isActive = !v; paintRunning(); showActionToast(say('Saqlanmadi', 'Не сохранено'), 'error', 1800); } }
  });
  let timer = null;
  doc.addEventListener('input', (e) => {
    const later = (fn) => { clearTimeout(timer); timer = setTimeout(fn, 140); };
    if (e.target.id === 'dk-order-q') { adminOrderFilters.search = e.target.value; later(paintOrders); }
    if (e.target.id === 'dk-stock-q') { stock.q = e.target.value; stock.limit = 60; later(paintStock); }
    if (e.target.id === 'dk-shop-q') { shopQ = e.target.value; later(paintShop); }
    if (e.target.closest?.('.dk-qty') && e.target.value !== '') setQty(e.target.closest('.dk-qty'), num(e.target.value));
  });
  return { renderOrders: renderOrdersPage, renderStock, renderMarketing, renderShop, renderReviews, openGoal, reload: () => loadRunning(true), sync: stockBar };
})();
