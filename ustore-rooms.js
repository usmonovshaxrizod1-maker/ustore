/* UStorE admin: "Do'kon" ichidagi xonalar — yetkazish, to'lov, qoidalar, hujjatlar, xodimlar, jurnal, savatlar, bosh sahifa kataloglari.
   Bu yerda faqat ko'rinish. Qoralama, tekshiruv va saqlash ustore-shop-app.js'dagi eski funksiyalarda qoladi. */
window.URooms = (() => {
  'use strict';
  const doc = document;
  const say = (uz, ru) => tr(uz, ru);
  const esc = (v) => escapeHtml(v ?? '');
  const icon = (n) => `<i data-lucide="${n}"></i>`;
  const G = () => window.UGoods;
  const digits = (v) => String(v ?? '').replace(/\D/g, '');
  const spaced = (v) => (v == null || v === '' ? '' : G().spaced(v));
  const name = (r) => (uiLang === 'ru' ? r.nameRu : r.nameUz).replace(/ viloyati$| область$/, '');
  const flip = (attrs, on, label) => `<label class="gd-switch"><input type="checkbox" ${attrs} ${on ? 'checked' : ''} aria-label="${esc(label)}"><i></i></label>`;
  const seg = (act, list, now) => `<div class="rm-seg" role="group">${list.map(([id, label]) => `<button type="button" data-rm="${act}" data-v="${id}" aria-pressed="${String(id) === String(now)}">${label}</button>`).join('')}</div>`;
  const part = (title, html, note = '') => `<section class="rm-part"><h4>${title}${note ? `<small>${note}</small>` : ''}</h4>${html}</section>`;
  const row = ({ icon: ic, title, text, open, sw = '', off, pic }) => `<div class="dk-set rm-row${off ? ' is-off' : ''}"><button type="button" ${open}>${pic || `<span class="dk-ic">${icon(ic)}</span>`}<span><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</span>${sw ? '' : icon('chevron-right')}</button>${sw}</div>`;
  const empty = (art, text, more = '') => `<div class="gd-empty"><img src="./assets/art/${art}.webp" alt="" width="84" height="84"><b>${text}</b>${more}</div>`;
  const page = (container, title, body, onBack) => { renderPageShell(container, title, `<div class="gd rm">${body}</div>`, onBack ? { onBack } : {}); safeCreateIcons(); };
  const saveBar = (id, hidden, save, cancel) => `<div id="${id}" class="rm-save ${hidden ? 'hidden' : ''}"><button type="button" class="gd-save" ${save}>${say('Saqlash', 'Сохранить')}</button><button type="button" class="gd-quiet" ${cancel}>${say('Bekor', 'Отмена')}</button></div>`;

  /* ================= Hududlar: bitta umumiy bo'lak ================= */

  // Qayerda ishlatilishiga qarab (yetkazish usuli, pochta, to'lov) hududlar ro'yxatini topadi.
  function scope(key) {
    const [type, id] = key.split(':');
    if (type === 'D') { const m = fulfillmentDraft.delivery[DELIVERY_CONFIG_KEYS[id]]; return { type, id, owner: m, fresh: () => (id === 'FIXED' ? { enabled: true, fee: null } : id === 'TAXI' ? { enabled: true, exactFee: null, minFee: null, maxFee: null } : { enabled: true }) }; }
    if (type === 'P') { const p = postProvider(id); return { type, id, owner: p, fresh: () => ({ enabled: true, payer: payerOf(p) || 'CUSTOMER' }) }; }
    return { type, id, owner: paymentMethodConfig(id), fresh: () => ({ enabled: true }) };
  }
  const chosen = (owner) => TOP_LEVEL_REGIONS.filter((r) => owner.regions?.[r.id]?.enabled);
  const payerOf = (p) => { const all = [...new Set(chosen(p).map((r) => p.regions[r.id].payer || 'CUSTOMER'))]; return all.length > 1 ? '' : all[0]; };
  function ownText(s, e) {
    const out = [];
    if (s.type === 'D' && s.id === 'FIXED' && e.fee != null) out.push(money(e.fee));
    if (s.type === 'D' && s.id === 'TAXI' && (e.exactFee ?? e.minFee ?? e.maxFee) != null) out.push(e.exactFee != null ? money(e.exactFee) : `${spaced(e.minFee ?? 0)}–${spaced(e.maxFee ?? '')}`);
    if (e.districts?.length) out.push(`${e.districts.length} ${say('ta tuman', 'районов')}`);
    if (e.estimatedTime) out.push(e.estimatedTime);
    if (e.comment) out.push(e.comment);
    return out.join(' · ');
  }
  function regions(key, title) {
    const s = scope(key), on = chosen(s.owner), all = on.length === TOP_LEVEL_REGIONS.length, own = on.filter((r) => ownText(s, s.owner.regions[r.id]));
    return part(title, `<div class="rm-chips"><button type="button" data-rm="region-all" data-scope="${key}" aria-pressed="${all}">${say('Hamma joy', 'Везде')}</button>${TOP_LEVEL_REGIONS.map((r) => `<button type="button" data-rm="region" data-scope="${key}" data-v="${r.id}" aria-pressed="${!!s.owner.regions?.[r.id]?.enabled}">${esc(name(r))}</button>`).join('')}</div>
      ${on.length ? `<details class="gd-fold" data-fold="${key}" ${openFolds.has(key) ? 'open' : ''}><summary>${say('Hududga alohida', 'Отдельно по регионам')}<small>${own.length || ''}</small></summary><div class="rm-own">${on.map((r) => `<button type="button" data-rm="region-own" data-scope="${key}" data-v="${r.id}"><b>${esc(name(r))}</b><small>${esc(ownText(s, s.owner.regions[r.id]) || say('Umumiy', 'Как у всех'))}</small>${icon('chevron-right')}</button>`).join('')}</div></details>` : `<p class="rm-warn">${say('Kamida bitta joyni tanlang.', 'Выберите хотя бы одно место.')}</p>`}`, all ? say('Butun O‘zbekiston', 'Весь Узбекистан') : `${on.length} ${say('ta', 'шт')}`);
  }
  const openFolds = new Set();
  const cash = (field, value, ph = '') => `<label class="gd-field rm-cash"><input inputmode="numeric" data-rm-in="${field}" value="${spaced(value)}" placeholder="${ph}"><em>${say('so‘m', 'сум')}</em></label>`;
  function ownSheet(key, regionId) {
    const s = scope(key), e = s.owner.regions[regionId], r = TOP_LEVEL_REGIONS.find((x) => x.id === regionId), towns = fulfillmentDistrictOptions(regionId), t = (k) => `data-own="${k}"`;
    const field = (label, html) => `<label class="gd-field"><span>${label}</span>${html}</label>`, sum = (label, k) => field(label, `<input inputmode="numeric" ${t(k)} data-num value="${spaced(e[k])}" placeholder="${say('Umumiy narx', 'Общая цена')}">`);
    const el = G().sheet(name(r), `<div class="rm rm-in">${s.type === 'D' && s.id === 'FIXED' ? sum(say('Narxi, so‘m', 'Цена, сум'), 'fee') : ''}${s.type === 'D' && s.id === 'TAXI' ? `<div class="rm-two">${sum(say('Dan, so‘m', 'От, сум'), 'minFee')}${sum(say('Gacha, so‘m', 'До, сум'), 'maxFee')}</div>` : ''}
      ${s.type === 'P' ? part(say('Kim to‘laydi?', 'Кто платит?'), seg('own-payer', [['CUSTOMER', say('Mijoz', 'Клиент')], ['SELLER', say('Do‘kon', 'Магазин')]], e.payer || 'CUSTOMER')) : ''}
      ${s.type === 'M' ? '' : `${field(say('Qancha vaqtda', 'За сколько'), `<input ${t('estimatedTime')} maxlength="60" value="${esc(e.estimatedTime)}" placeholder="${say('Umumiy', 'Как у всех')}">`)}${field(say('Izoh', 'Комментарий'), `<input ${t('comment')} maxlength="200" value="${esc(e.comment)}">`)}`}
      ${towns.length ? part(say('Tumanlar', 'Районы'), `<div class="rm-chips">${towns.map((d) => { return `<button type="button" data-town="${esc(d)}" aria-pressed="${!!e.districts?.includes(d)}">${esc(districtLabelForUi(d))}</button>`; }).join('')}</div>`, say('tanlanmasa — hammasi', 'не выбрано — все')) : ''}
      <button type="button" class="gd-save">${say('Tayyor', 'Готово')}</button></div>`, 'dk-wide-sheet');
    el.addEventListener('input', (ev) => { const k = ev.target.dataset.own; if (!k) return; if (ev.target.dataset.num !== undefined) { const n = digits(ev.target.value); ev.target.value = spaced(n); e[k] = n === '' ? null : Number(n); } else e[k] = ev.target.value.trim() || null; });
    el.addEventListener('click', (ev) => {
      const town = ev.target.closest('[data-town]'), payer = ev.target.closest('[data-rm="own-payer"]');
      if (town) { const now = town.getAttribute('aria-pressed') !== 'true'; town.setAttribute('aria-pressed', now); toggleDistrictSelection(e, encodedDistrictValue(town.dataset.town), now); }
      if (payer) { ev.stopPropagation(); e.payer = payer.dataset.v; payer.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === payer)); }
      if (ev.target.closest('.gd-save')) G().closeSheet();
      if (ev.target.closest('.gd-save,[data-gd="close"]')) rerenderFulfillmentBody();
    });
  }

  /* ================= Yetkazib berish ================= */

  const WAYS = () => [
    ['FREE', 'gift', say('Bepul', 'Бесплатно')], ['FIXED', 'truck', say('Kuryer', 'Курьер')], ['TAXI', 'car-front', say('Taksi', 'Такси')], ['POST', 'package-open', say('Pochta', 'Почта')],
  ];
  const wayTitle = (kind) => WAYS().find((w) => w[0] === kind)[2];
  const wayOf = (kind) => (kind === 'POST' ? fulfillmentDraft.delivery.post : fulfillmentDraft.delivery[DELIVERY_CONFIG_KEYS[kind]]);
  const where = (m) => { const n = chosen(m).length; return n === TOP_LEVEL_REGIONS.length ? say('butun O‘zbekiston', 'весь Узбекистан') : n === 1 ? name(chosen(m)[0]) : `${n} ${say('ta hudud', 'регионов')}`; };
  // Hamma tanlangan hududda narx bir xil bo'lsa, u bitta "Narxi" maydonida ko'rinadi.
  function onePrice(m) { const own = [...new Set(chosen(m).map((r) => m.regions[r.id].fee).filter((v) => v != null))]; return m.general?.enabled && m.general.fee != null ? m.general.fee : own.length === 1 && chosen(m).every((r) => m.regions[r.id].fee != null) ? own[0] : null; }
  function wayText(kind) {
    const m = wayOf(kind); if (!m.enabled) return say('O‘chiq', 'Выключено');
    if (kind === 'POST') return m.providers.filter((p) => p.enabled).map((p) => p.name).join(', ') || say('Pochta tanlanmagan', 'Почта не выбрана');
    const price = kind === 'FIXED' ? (onePrice(m) != null ? money(onePrice(m)) : say('har xil narx', 'разные цены')) : kind === 'FREE' && m.minimumEnabled ? `${money(m.minimumSubtotal)}${say('dan', ' и выше')}` : '';
    return [price, where(m)].filter(Boolean).join(' · ');
  }
  function deliveryMenu() {
    return `<div class="rm-list">${WAYS().map(([kind, ic, title]) => row({ icon: ic, title, text: wayText(kind), off: !wayOf(kind).enabled, open: `onclick="setDeliveryPageView('${kind}')"`, sw: flip(`data-rm-flip="way" data-v="${kind}"`, wayOf(kind).enabled, title) })).join('')}</div>${fulfillmentDraftActionHtml()}`;
  }
  const head = (attrs, on, title, text) => `<div class="rm-head${on ? ' is-on' : ''}"><span><b>${esc(title)}</b><small>${text}</small></span>${flip(attrs, on, title)}</div>`;
  const TIMES = () => [say('1 soatda', 'За час'), say('Shu kuni', 'В тот же день'), say('1–2 kunda', 'За 1–2 дня'), say('3–5 kunda', 'За 3–5 дней')];
  const timing = (value) => part(say('Qancha vaqtda?', 'За сколько?'), `<div class="rm-chips">${TIMES().map((x) => `<button type="button" data-rm="time" data-v="${esc(x)}" aria-pressed="${x === value}">${esc(x)}</button>`).join('')}</div><label class="gd-field"><input data-rm-in="time" maxlength="60" value="${esc(value)}" placeholder="${say('Boshqa vaqt', 'Другое время')}"></label>`);
  function deliveryBody(kind) {
    const m = wayOf(kind);
    if (kind === 'POST') return `<div class="gd rm">${head('data-rm-flip="on"', m.enabled, wayTitle(kind), m.enabled ? say('Ishlayapti', 'Работает') : say('O‘chiq', 'Выключено'))}${m.enabled ? m.providers.map(postCard).join('') : ''}</div>`;
    const g = m.general || {}, own = g.enabled ? g : {}, price = kind === 'FIXED' ? onePrice(m) : null, mode = own.exactFee != null ? 'exact' : own.minFee != null || own.maxFee != null || taxiMode === 'range' ? 'range' : 'none', taxi = taxiMode || mode;
    return `<div class="gd rm">${head('data-rm-flip="on"', m.enabled, wayTitle(kind), m.enabled ? say('Ishlayapti', 'Работает') : say('O‘chiq', 'Выключено'))}${m.enabled ? `
      ${kind === 'FREE' ? part(say('Qachon bepul?', 'Когда бесплатно?'), `${seg('free', [['', say('Doim', 'Всегда')], ['1', say('Summadan boshlab', 'От суммы')]], m.minimumEnabled ? '1' : '')}${m.minimumEnabled ? cash('free-min', m.minimumSubtotal, '300 000') : ''}`) : ''}
      ${kind === 'FIXED' ? part(say('Narxi', 'Цена'), cash('fee', price, price == null && chosen(m).some((r) => m.regions[r.id].fee != null) ? say('Har xil', 'Разная') : '30 000')) : ''}
      ${kind === 'TAXI' ? part(say('Narxi', 'Цена'), `${seg('taxi', [['none', say('Haydovchi aytadi', 'Скажет водитель')], ['range', say('Oraliq', 'Диапазон')], ['exact', say('Aniq', 'Точная')]], taxi)}${taxi === 'range' ? `<div class="rm-two">${cash('minFee', own.minFee, say('dan', 'от'))}${cash('maxFee', own.maxFee, say('gacha', 'до'))}</div>` : taxi === 'exact' ? cash('exactFee', own.exactFee, '25 000') : ''}`) : ''}
      ${timing(own.estimatedTime || '')}${regions(`D:${kind}`, say('Qayerga?', 'Куда?'))}
      <details class="gd-fold" data-fold="note" ${openFolds.has('note') ? 'open' : ''}><summary>${say('Mijozga izoh', 'Комментарий клиенту')}<small>${own.comment ? '1' : ''}</small></summary><label class="gd-field"><input data-rm-in="comment" maxlength="200" value="${esc(own.comment)}" placeholder="${say('Masalan: kuryer oldindan qo‘ng‘iroq qiladi', 'Например: курьер позвонит заранее')}"></label></details>` : ''}</div>`;
  }
  let taxiMode = '';
  function postCard(p) {
    const payer = payerOf(p);
    return `<div class="rm-card">${head(`data-rm-flip="post" data-v="${p.id}"`, p.enabled, p.name, p.enabled ? where(p) : say('O‘chiq', 'Выключено'))}${p.enabled ? `${p.id === 'OTHER' ? `<label class="gd-field"><span>${say('Pochta nomi', 'Название почты')}</span><input data-rm-in="post-name" maxlength="80" value="${esc(p.name)}"></label>` : ''}
      ${part(say('Yetkazishga kim to‘laydi?', 'Кто платит за доставку?'), seg(`payer:${p.id}`, [['CUSTOMER', say('Mijoz', 'Клиент')], ['SELLER', say('Do‘kon', 'Магазин')]], payer), payer ? '' : say('har xil', 'по-разному'))}${regions(`P:${p.id}`, say('Qayerga?', 'Куда?'))}` : ''}</div>`;
  }
  function renderDelivery(container) {
    const view = WAYS().some((w) => w[0] === fulfillmentDeliveryPageView) ? fulfillmentDeliveryPageView : 'MENU';
    if (view === 'MENU') { taxiMode = ''; page(container, say('Yetkazib berish', 'Доставка'), deliveryMenu(), 'closeFulfillmentSettingsPage()'); return; }
    fulfillmentDeliveryKind = view;
    renderPageShell(container, wayTitle(view), `<div id="fulfillment-body">${deliveryBody(view)}</div>${fulfillmentDraftActionHtml()}`, { onBack: 'closeDeliveryMethodDetail()' });
    safeCreateIcons();
  }

  /* ================= To'lov ================= */

  const PAYS = () => [
    ['CASH', 'banknote', say('Naqd', 'Наличные')], ['CARD', 'credit-card', say('Karta', 'Карта')],
    clickAccessGranted && ['CLICK', 'zap', 'Click', 'ACQUIRING_CLICK'], paymeAccessGranted && ['PAYME', 'zap', 'Payme', 'ACQUIRING_PAYME'], ['QR', 'qr-code', 'QR'],
  ].filter(Boolean);
  const linked = (id) => { const c = id === 'CLICK' ? clickConnectionStatus : paymeConnectionStatus; return c?.status === 'CONNECTED' && c?.verified === true; };
  function payText(id) {
    const m = paymentMethodConfig(id), auto = id === 'CLICK' || id === 'PAYME';
    if (auto && !linked(id) && !m?.enabled) return say('Ulash kerak', 'Нужно подключить');
    if (!m?.enabled) return say('O‘chiq', 'Выключено');
    if (id === 'CARD') { const n = digits(m.cardNumber).slice(-4); return [n && `•••• ${n}`, m.receiptRequired && say('chek so‘raladi', 'нужен чек')].filter(Boolean).join(' · ') || say('Karta kiritilmagan', 'Карта не указана'); }
    if (id === 'QR') return (m.providers || []).filter((p) => p.enabled).map((p) => p.name).join(', ') || say('QR yuklanmagan', 'QR не загружен');
    return auto ? say('Pul avtomatik tasdiqlanadi', 'Оплата подтверждается сама') : where(m);
  }
  function payMenu() {
    return `<div class="gd rm"><div class="rm-list">${PAYS().map(([id, ic, title, view]) => { const m = paymentMethodConfig(id), can = m && (view ? linked(id) || m.enabled : true); return row({ icon: ic, title, text: payText(id), off: !m?.enabled, open: `onclick="setPaymentsPageView('${view || id}')"`, sw: can ? flip(`data-rm-flip="pay" data-v="${id}" data-view="${view || id}"`, m.enabled, title) : '' }); }).join('')}</div>${fulfillmentDraftActionHtml()}</div>`;
  }
  function payMethod(m) {
    const title = (PAYS().find((p) => p[0] === m.id) || [])[2] || m.name;
    return `<div class="gd rm">${head('data-rm-flip="pay-on"', m.enabled, title, m.enabled ? say('Ishlayapti', 'Работает') : say('O‘chiq', 'Выключено'))}${m.enabled ? `${m.id === 'CARD' ? cardForm(m) : m.id === 'QR' ? `<div class="fc-qr-provider-grid">${(m.providers || []).map(renderQrProviderSettings).join('')}</div>` : ''}${regions(`M:${m.id}`, say('Qayerda ishlaydi?', 'Где работает?'))}` : ''}</div>`;
  }
  // Click va Payme: kalitlarni do'kon egasi o'zi yozadi, tekshiruv eski connectClick/connectPayme'da.
  function acquiring(id, conn, progress) {
    const click = id === 'CLICK', title = click ? 'Click' : 'Payme', wrap = (html) => `<div class="gd rm">${html}</div>`, off = `<button type="button" class="gd-quiet is-red dk-wide" onclick="disconnect${title}()">${say('Uzish', 'Отключить')}</button>`;
    if (conn === null) return wrap('<div class="dk-wait"></div><div class="dk-wait"></div>');
    if (conn.status !== 'CONNECTED') {
      const f = (key, label, secret) => `<label class="gd-field"><span>${label}</span><input id="${id.toLowerCase()}-${key}-input" type="${secret ? 'password' : 'text'}" autocomplete="off" spellcheck="false"></label>`;
      return wrap(`${part(say(`${title}ni ulash`, `Подключить ${title}`), `<p class="rm-count">${say(`Bu raqamlar ${title} kabinetingizda turadi. Ulangach, to‘lov o‘zi tasdiqlanadi.`, `Эти данные есть в вашем кабинете ${title}. После подключения оплата подтверждается сама.`)}</p>${click ? f('merchant-id', 'Merchant ID') + f('service-id', 'Service ID') + f('merchant-user-id', 'Merchant User ID') + f('secret-key', 'Secret Key', 1) : f('merchant-id', 'Merchant ID') + f('login', 'Login') + f('password', 'Password', 1)}`)}<button type="button" id="${id.toLowerCase()}-connect-btn" class="gd-save dk-wide" onclick="connect${title}()">${say('Ulash', 'Подключить')}</button>`);
    }
    if (!conn.verified) {
      const n = Math.min(3, progress?.confirmedCount || 0), wait = progress?.pending;
      return wrap(`<div class="rm-hero"><b>${n} / 3</b><span>${say('sinov to‘lovi o‘tdi', 'тестовых платежа прошло')}</span><progress max="3" value="${n}"></progress></div>${part(say('Avval sinab ko‘ring', 'Сначала проверьте'), `<p class="rm-count">${say('3 ta kichik to‘lov qilasiz. Uchalasi o‘tsa, usul mijozlarga ochiladi.', 'Сделайте 3 маленьких платежа. Если все пройдут, способ откроется клиентам.')}</p>${wait ? `<p class="rm-warn">${click ? say('Click ilovangizga so‘rov bordi. Tasdiqlab, shu yerga qayting.', 'В приложение Click пришёл запрос. Подтвердите и вернитесь.') : say('To‘lagan bo‘lsangiz, holatni yangilang.', 'Если оплатили, обновите статус.')}</p><button type="button" class="gd-save dk-wide" onclick="refresh${title}TestProgress()">${say('To‘ladim, tekshirish', 'Оплатил, проверить')}</button>` : `<label class="gd-field"><span>${say('Summa, so‘m', 'Сумма, сум')}</span><input type="number" id="${id.toLowerCase()}-test-amount-input" value="1000" min="500" max="50000" step="100"></label>${click ? `<label class="gd-field"><span>${say('Click ulangan telefon', 'Телефон с Click')}</span><input type="tel" id="click-test-phone-input" placeholder="998901234567"></label>` : ''}<button type="button" id="${id.toLowerCase()}-test-btn" class="gd-save dk-wide" onclick="start${title}TestPayment()">${say('Sinash', 'Проверить')}</button>`}`)}${off}`);
    }
    const method = paymentMethodConfig(id);
    return `<div id="fulfillment-body">${method ? payMethod(method) : ''}</div>${wrap(off)}`;
  }
  function cardForm(m) {
    const kept = fulfillmentConfig?.payments?.methods?.find((x) => x.id === 'CARD'), has = !!String(kept?.cardNumber || '').trim(), receipt = `<div class="rm-perm"><span>${say('Mijoz chek yuklaydi', 'Клиент прикладывает чек')}</span>${flip(`onchange="setCardSetting('receiptRequired',this.checked);syncFulfillmentActionVisibility()"`, m.receiptRequired, say('Chek yuklash majburiy', 'Чек обязателен'))}</div>`;
    if (has && !cardReplacementEditorOpen) return part(say('Karta', 'Карта'), `<div class="rm-bank"><b>•••• •••• •••• ${esc(digits(kept.cardNumber).slice(-4))}</b><small>${esc(kept.cardHolder)}</small><button type="button" class="gd-quiet" onclick="beginCardReplacement()">${icon('pencil')}${say('Almashtirish', 'Заменить')}</button></div>${receipt}`);
    return part(has ? say('Yangi karta', 'Новая карта') : say('Karta', 'Карта'), `<label class="gd-field"><span>${say('Karta raqami', 'Номер карты')}</span><input inputmode="numeric" autocomplete="off" maxlength="32" value="${esc(m.cardNumber)}" oninput="setCardSetting('cardNumber',this.value)" placeholder="8600 0000 0000 0000"></label><label class="gd-field"><span>${say('Karta egasi', 'Владелец карты')}</span><input autocomplete="off" maxlength="120" value="${esc(m.cardHolder)}" oninput="setCardSetting('cardHolder',this.value)" placeholder="${say('Ism Familiya', 'Имя Фамилия')}"></label>${receipt}<p class="rm-count">${say('CVV, PIN va SMS kodni hech qayerga yozmang.', 'CVV, PIN и SMS-код нигде не вводите.')}</p><div class="rm-act"><button type="button" class="gd-save" onclick="saveCardReplacement()" ${fulfillmentSavePending ? 'disabled' : ''}>${say('Saqlash', 'Сохранить')}</button>${has ? `<button type="button" class="gd-quiet" onclick="cancelCardReplacement()">${say('Bekor', 'Отмена')}</button>` : ''}</div>`);
  }
  // Ro'yxatdagi tugma: sozlangan usul darhol yoqiladi, sozlanmagani o'z sahifasini ochadi.
  async function quickFlip(input, method, open) {
    const on = input.checked; method.enabled = on;
    if (on) {
      if (method.regions && !chosen(method).length) method.regions = Object.fromEntries(TOP_LEVEL_REGION_IDS.map((id) => [id, { enabled: true }]));
      const bad = commerce.validateConfig(fulfillmentDraft, TOP_LEVEL_REGION_IDS).issues.length || (method.providers && !method.providers.some((p) => p.enabled && (method.id !== 'QR' || p.paymentUrl)));
      if (bad) { open(); return; }
    }
    input.disabled = true;
    if (!(await saveFulfillmentSettings())) method.enabled = !on;
    render();
  }

  /* ================= Buyurtma qoidalari ================= */

  function policy() {
    return `<div class="gd rm rm-bare fc-order-policy-panel">${head('data-rm-flip="policy" data-v="customerCancellationEnabled"', customerCancellationEnabled, say('Mijoz bekor qila oladi', 'Клиент может отменить'), customerCancellationEnabled ? say('Yoqilgan', 'Включено') : say('O‘chiq', 'Выключено'))}
      ${customerCancellationEnabled ? part(say('Qachongacha?', 'До какого момента?'), seg('policy:customerCancelCutoff', [['NEW_ONLY', say('Qabul qilinguncha', 'До принятия')], ['BEFORE_SHIPPED', say('Jo‘natilguncha', 'До отправки')], ['ANY_NON_TERMINAL', say('Yetkazilguncha', 'До доставки')]], customerCancelCutoff)) : ''}
      ${head('data-rm-flip="policy" data-v="returnRequestsEnabled"', returnRequestsEnabled, say('Tovarni qaytarish', 'Возврат товара'), returnRequestsEnabled ? `${returnWindowDays} ${say('kun ichida', 'дн.')}` : say('O‘chiq', 'Выключено'))}
      ${returnRequestsEnabled ? `${part(say('Necha kun ichida?', 'В течение скольких дней?'), `<div class="rm-chips">${[3, 7, 14, 30].map((d) => `<button type="button" data-rm="policy:returnWindowDays" data-v="${d}" aria-pressed="${Number(returnWindowDays) === d}">${d}</button>`).join('')}<label class="rm-mini"><input type="number" min="1" max="365" value="${esc(returnWindowDays)}" onchange="saveOrderPolicies({returnWindowDays:this.value})" aria-label="${say('Kun', 'Дней')}"></label></div>`)}
        ${part(say('Shartlar', 'Условия'), `<label class="gd-field"><textarea rows="3" maxlength="1200" placeholder="${say('Masalan: yorlig‘i olinmagan bo‘lsin', 'Например: с биркой, без следов носки')}" onchange="saveOrderPolicies({returnPolicyText:this.value})">${esc(returnPolicyText)}</textarea></label>`)}` : ''}</div>`;
  }
  const NOTES = () => [say('Ertaga ochamiz', 'Откроемся завтра'), say('Bugun dam olamiz', 'Сегодня выходной'), say('Hisob-kitob qilyapmiz', 'Идёт инвентаризация')];
  function pauseCard() {
    return `<div class="fc-settings-detail-card rm-bare">${head('data-rm-flip="orders"', !ordersPaused, say('Buyurtma qabul qilish', 'Приём заказов'), ordersPaused ? say('To‘xtatilgan. Do‘kon ochiq turadi', 'Остановлен. Магазин виден') : say('Ishlayapti', 'Работает'))}${ordersPaused ? part(say('Mijoz nimani ko‘radi?', 'Что увидит клиент?'), `<div class="rm-chips">${NOTES().map((x) => `<button type="button" data-rm="pause-note" data-v="${esc(x)}" aria-pressed="${x === ordersPausedNote}">${esc(x)}</button>`).join('')}</div><label class="gd-field"><input id="orders-paused-note" maxlength="500" value="${esc(ordersPausedNote)}" placeholder="${say('O‘zingiz yozing', 'Свой текст')}" onchange="saveOrdersPausedNote(this.value)"></label>`) : ''}</div>`;
  }
  function guestCard(enabled, phone, telegram, instagram) {
    const f = (id, label, value, ph, type = 'text') => `<label class="gd-field"><span>${label}</span><input id="${id}" type="${type}" oninput="rememberGuestCheckoutContacts()" value="${esc(value)}" placeholder="${ph}"></label>`;
    return `<div class="gd rm rm-bare fc-guest-settings"><div class="rm-head${enabled ? ' is-on' : ''}"><span><b>${say('Ro‘yxatdan o‘tmasdan buyurtma', 'Заказ без регистрации')}</b><small>${say('Mijoz ism va telefon yozadi', 'Клиент пишет имя и телефон')}</small></span><label class="gd-switch"><input id="guest-checkout-enabled" type="checkbox" aria-label="${say('Mehmon buyurtmalariga ruxsat berish', 'Разрешить гостевые заказы')}" aria-controls="guest-checkout-fields" ${enabled ? 'checked' : ''} onchange="toggleGuestCheckoutFields(this)"><i></i></label></div>
      <div id="guest-checkout-fields" class="rm-part" ${enabled ? '' : 'hidden'}><h4>${say('Mijoz sizga qayerdan yozadi?', 'Как клиент вам напишет?')}</h4>${f('guest-contact-phone', say('Telefon', 'Телефон'), phone, '+998 90 123 45 67', 'tel')}${f('guest-contact-telegram', 'Telegram', telegram, '@username')}${f('guest-contact-instagram', 'Instagram', instagram, '@username')}<button id="guest-settings-save" type="button" class="gd-save" onclick="saveGuestCheckoutSettings(this)">${say('Saqlash', 'Сохранить')}</button></div><p id="guest-settings-error" role="alert" class="rm-warn"></p></div>`;
  }

  /* ================= Hujjatlar ================= */

  function renderLegal(container) {
    if (!legalDraft) legalDraft = JSON.parse(JSON.stringify(legalDocuments || []));
    const consent = (d) => d.type === 'PRIVACY' || d.type === 'TERMS';
    page(container, say('Hujjatlar', 'Документы'), `<div class="rm-list">${legalDraft.map((d) => row({ icon: d.type === 'PRIVACY' ? 'shield-check' : 'file-text', title: legalDocTitle(d), off: !d.enabled, text: d.enabled ? (consent(d) ? say('Ro‘yxatdan o‘tishda rozilik olinadi', 'Согласие при регистрации') : say('Do‘kon pastida turadi', 'Внизу магазина')) : say('O‘chiq', 'Выключено'), open: `data-rm="legal" data-v="${esc(d.type)}"`, sw: flip(`data-rm-flip="legal" data-v="${esc(d.type)}"`, d.enabled, legalDocTitle(d)) })).join('') || empty('box', say('Hujjat yo‘q', 'Документов нет'))}</div>
      <p class="rm-note">${icon('scale')}${say('Matnlar umumiy namuna. Yoqishdan oldin o‘qib, o‘zingizga moslang.', 'Тексты типовые. Прочитайте и поправьте под себя перед включением.')}</p>${saveBar('legal-dirty-actions', !legalDraftIsDirty(), 'onclick="saveLegalSettings()"', 'onclick="cancelLegalDraftChanges()"')}`, "legalDraft=null;openPage('SETTINGS')");
  }
  function legalSheet(type) {
    const d = legalDraft.find((x) => x.type === type); let lang = uiLang === 'ru' ? 'ru' : 'uz';
    const key = () => (lang === 'ru' ? 'contentRu' : 'contentUz');
    const el = G().sheet(legalDocTitle(d), `<div class="rm rm-in">${seg('legal-lang', [['uz', 'O‘zbekcha'], ['ru', 'Русский']], lang)}<label class="gd-field"><textarea class="rm-long" spellcheck="false"></textarea></label><button type="button" class="gd-save">${say('Tayyor', 'Готово')}</button></div>`, 'dk-wide-sheet'), box = el.querySelector('textarea');
    box.value = d[key()] || ''; box.addEventListener('input', () => setLegalDocumentContent(type, lang, box.value));
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rm="legal-lang"]'); if (b) { lang = b.dataset.v; box.value = d[key()] || ''; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
      if (e.target.closest('.gd-save')) G().closeSheet();
    });
  }

  /* ================= Xodimlar va rollar ================= */

  function renderStaff(container) {
    const owner = staffRole === 'OWNER', wait = staffListLoading && !staffListLoaded;
    page(container, say('Xodimlar', 'Сотрудники'), `${owner ? `<button type="button" class="gd-save rm-add" onclick="openStaffInviteForm()">${icon('user-plus')}${say('Xodim qo‘shish', 'Добавить сотрудника')}</button>` : ''}
      <div class="rm-list">${wait ? '<div class="dk-wait"></div><div class="dk-wait"></div>' : staffList.map((m) => row({ icon: m.role === 'OWNER' ? 'crown' : 'user-round', title: staffMemberLabel(m), off: m.status === 'DISABLED', text: m.status === 'DISABLED' ? say('Bloklangan', 'Заблокирован') : m.role === 'OWNER' ? say('Do‘kon egasi', 'Владелец') : m.roles.map((r) => r.name).join(', ') || say('Vazifasi yo‘q', 'Нет роли'), open: `onclick="openStaffDetail('${esc(m.tgId)}')"` })).join('')}</div>
      ${owner && staffPendingInvites.length ? `<div class="rm-list"><h4>${say('Javob kutilmoqda', 'Ждём ответа')}</h4>${staffPendingInvites.map((i) => `<div class="dk-set rm-row"><button type="button" disabled><span class="dk-ic">${icon('send')}</span><span><b>${esc(i.username ? `@${i.username}` : i.tgId)}</b></span></button><button type="button" class="dk-del" onclick="cancelStaffInvite('${esc(i.id)}')" aria-label="${say('Taklifni bekor qilish', 'Отменить приглашение')}">${icon('x')}</button></div>`).join('')}</div>` : ''}
      ${owner ? `<div class="rm-list"><h4>${say('Boshqarish', 'Управление')}</h4>${row({ icon: 'shield', title: say('Vazifalar', 'Роли'), text: say('Kim nima qila oladi', 'Кто что может'), open: 'onclick="openRolesPage()"' })}${row({ icon: 'crown', title: say('Do‘konni boshqaga berish', 'Передать магазин'), open: 'onclick="openTransferOwnershipSheet()"' })}</div>` : ''}`);
  }
  function renderRoles(container) {
    page(container, say('Vazifalar', 'Роли'), `<button type="button" class="gd-save rm-add" onclick="openRoleForm()">${icon('plus')}${say('Vazifa yaratish', 'Создать роль')}</button><div class="rm-list">${rolesLoading && !rolesLoaded ? '<div class="dk-wait"></div><div class="dk-wait"></div>' : roleList.map((r) => row({ icon: 'shield', title: r.name, text: `${r.permissions.length} ${say('ta ruxsat', 'прав')} · ${r.usedCount || 0} ${say('kishi', 'чел.')}`, open: `onclick="openRoleForm('${esc(r.id)}')"`, sw: r.isSystem ? '' : `<button type="button" class="dk-del" onclick="deleteRoleAt('${esc(r.id)}')" aria-label="${say('O‘chirish', 'Удалить')}">${icon('trash-2')}</button>` })).join('') || empty('box', say('Vazifa yo‘q', 'Ролей нет'))}</div>`, 'openStaffPage()');
  }

  // Oynalar: tekshiruv va yuborish eski funksiyalarda (id va data-belgilar shular uchun).
  const roleChips = (attr, on) => (roleList.length ? `<div class="rm-ticks">${roleList.map((r) => `<label><input type="checkbox" ${attr}="${esc(r.id)}" ${on.has(String(r.id)) ? 'checked' : ''}><span>${esc(r.name)}</span></label>`).join('')}</div>` : `<button type="button" class="gd-quiet" onclick="UGoods.closeSheet();openRolesPage();openRoleForm()">${icon('plus')}${say('Vazifa yaratish', 'Создать роль')}</button>`);
  function inviteSheet() {
    const old = doc.querySelector('#fc-staff-invite-root .rm-roles');
    if (old) { old.innerHTML = roleChips('data-invite-role-id', new Set()); safeCreateIcons(); return; }
    G().sheet(say('Xodim qo‘shish', 'Добавить сотрудника'), `<div class="rm rm-in" id="fc-staff-invite-root"><label class="gd-field"><span>${say('Telegram raqami (ID)', 'Telegram ID')}</span><input id="staff-invite-tgid" inputmode="numeric" placeholder="123456789"></label><label class="gd-field"><span>Username · ${say('ixtiyoriy', 'необязательно')}</span><input id="staff-invite-username" placeholder="username"></label>${part(say('Vazifasi', 'Роль'), `<div class="rm-roles">${roleChips('data-invite-role-id', new Set())}</div>`)}<button type="button" id="staff-invite-submit-btn" class="gd-save" onclick="submitStaffInvite()">${say('Taklif yuborish', 'Отправить приглашение')}</button></div>`, 'dk-wide-sheet');
  }
  const permRow = (label, attrs, on, off) => `<div class="rm-perm"><span>${esc(label)}</span>${flip(`${attrs} ${off ? 'disabled' : ''}`, on, label)}</div>`;
  const permGroups = (list, line) => Object.entries(list.reduce((g, p) => { (g[p.split('.')[0]] ||= []).push(p); return g; }, {})).map(([g, ps]) => `<div class="rm-perms"><h4>${esc(permissionGroupLabel(g))}</h4>${ps.map(line).join('')}</div>`).join('');
  function roleSheet(d) {
    G().sheet(d.id ? say('Vazifani o‘zgartirish', 'Изменить роль') : say('Yangi vazifa', 'Новая роль'), `<div class="rm rm-in" id="fc-role-form-root"><label class="gd-field"><span>${say('Nomi', 'Название')}</span><input id="role-f-name" maxlength="60" value="${esc(d.name)}" placeholder="${say('Masalan: sotuvchi', 'Например: продавец')}"></label>${permGroups(allPermissions.filter((p) => p !== 'staff.permissions.manage'), (p) => permRow(permissionLabel(p), `onchange="toggleRoleDraftPermission('${p}')"`, d.permissions.includes(p)))}<button type="button" class="gd-save rm-stick" onclick="saveRoleForm()">${say('Saqlash', 'Сохранить')}</button></div>`, 'dk-wide-sheet');
  }
  function staffSheet(m, edit, may) {
    const id = esc(m.tgId), boss = m.role === 'OWNER', owner = staffRole === 'OWNER', manager = m.roles.some((r) => r.key === 'MANAGER'), top = doc.querySelector('#fc-staff-detail-root')?.closest('.gd-sheet-body')?.scrollTop || 0, open = doc.querySelector('#fc-staff-detail-root .gd-fold')?.open;
    const el = G().sheet(staffMemberLabel(m), `<div class="rm rm-in" id="fc-staff-detail-root"><p class="rm-count">${m.phone ? `${esc(m.phone)} · ` : ''}ID ${id}</p>${boss ? `<p class="rm-count">${say('Do‘kon egasi. Hamma narsaga ruxsati bor.', 'Владелец. Ему доступно всё.')}</p>` : `
      ${owner ? part(say('Vazifasi', 'Роль'), `${roleChips('data-role-id', new Set(m.roles.map((r) => String(r.id))))}<button type="button" class="gd-save" onclick="saveStaffRoles('${id}')">${say('Saqlash', 'Сохранить')}</button>`) : ''}
      ${may && edit.length ? `<details class="gd-fold" ${open ? 'open' : ''}><summary>${say('Alohida ruxsatlar', 'Отдельные права')}</summary><div class="rm-own">${permGroups(edit, (p) => permRow(permissionLabel(p), `onchange="setStaffPermission('${id}','${p}',this)"`, m.permissions?.includes(p), manager && p === 'domains.manage'))}</div></details>` : ''}
      ${owner ? `<div class="rm-two"><button type="button" class="gd-quiet" onclick="toggleStaffBlocked('${id}',${m.status !== 'DISABLED'})">${m.status === 'DISABLED' ? say('Blokdan chiqarish', 'Разблокировать') : say('Bloklash', 'Заблокировать')}</button><button type="button" class="gd-quiet is-red" onclick="removeStaffMember('${id}')">${say('Ishdan olish', 'Удалить')}</button></div>` : ''}`}</div>`, 'dk-wide-sheet');
    if (top) el.querySelector('.gd-sheet-body').scrollTop = top;
  }
  function ownerSheet(list) {
    G().sheet(say('Do‘konni boshqaga berish', 'Передать магазин'), `<div class="rm rm-in" id="fc-transfer-ownership-root">${list.length ? `<p class="rm-warn">${say('Bundan keyin do‘konni siz emas, u boshqaradi. Qaytarib bo‘lmaydi.', 'После этого магазином управляет он, а не вы. Отменить нельзя.')}</p><label class="gd-field"><span>${say('Kimga?', 'Кому?')}</span><select id="transfer-target-tgid" class="gd-select">${list.map((m) => `<option value="${esc(m.tgId)}">${esc(staffMemberLabel(m))}</option>`).join('')}</select></label><div class="rm-ticks"><label><input type="checkbox" id="transfer-confirm-checkbox"><span>${say('Tushundim', 'Понимаю')}</span></label></div><button type="button" class="gd-save is-red" onclick="submitTransferOwnership()">${say('Do‘konni berish', 'Передать')}</button>` : `<p class="rm-count">${say('Avval o‘sha odamni xodim qilib qo‘shing.', 'Сначала добавьте этого человека сотрудником.')}</p><button type="button" class="gd-save" onclick="UGoods.closeSheet();openStaffInviteForm()">${say('Xodim qo‘shish', 'Добавить сотрудника')}</button>`}</div>`);
  }

  /* ================= Kim nima qildi ================= */

  // Ruscha nom: "nima" + "nima qilindi". O'zbekchasi AUDIT_ACTION_LABELS_UZ'da.
  const RU_WHAT = [['ORDER_STATUS', 'Статус заказа'], ['ORDER_INTERNAL_NOTE', 'Заметка к заказу'], ['ORDER_POLICIES', 'Правила заказов'], ['ORDER_RETURN', 'Возврат'], ['ORDERS', 'Приём заказов'], ['ORDER', 'Заказ'], ['REVIEW', 'Отзыв'], ['SHOP_OPENED', 'Магазин открыли'], ['SHIPMENT', 'Доставка'], ['PRODUCT_FEATURED', 'Товар на главной'], ['PRODUCT_SORT', 'Порядок товаров'], ['PRODUCT_VISIBILITY', 'Показ товара'], ['PRODUCTS_BULK_DISCOUNT', 'Скидка на товары'], ['PRODUCTS_BULK', 'Товары'], ['PRODUCT', 'Товар'], ['BULK_STOCK', 'Остатки'], ['STOCK_KIRIM', 'Приход на склад'], ['FEATURED_CATEGORIES', 'Каталоги на главной'], ['CATEGORIES', 'Каталоги'], ['CATEGORY', 'Каталог'], ['BANNER', 'Баннер'], ['DESIGN_SETTINGS', 'Дизайн'], ['MARKETING_SETTINGS', 'Настройки маркетинга'], ['PROMO', 'Промокод'], ['BUNDLE', 'Набор'], ['DISCOUNT_TIER', 'Скидка от суммы'], ['AUTOMATIC_GIFT', 'Подарок'], ['REWARD_RULE', 'Правило подарка'], ['CUSTOMER_DISCOUNT', 'Скидка клиенту'], ['STAFF_INVITE', 'Приглашение сотрудника'], ['STAFF_ROLES', 'Права сотрудника'], ['STAFF', 'Сотрудник'], ['ROLE', 'Роль'], ['OWNERSHIP', 'Магазин'], ['ADMIN', 'Администратор'], ['SUPPORT_TICKET', 'Обращение'], ['ABANDONED_CART', 'Напоминание о корзине'], ['BILLZ', 'BILLZ'], ['CLICK', 'Click'], ['PAYME', 'Payme'], ['UZUM', 'Uzum'], ['PAYMENT_RECEIPT', 'Чек оплаты'], ['EXCEL_IMPORT', 'Импорт Excel'], ['SHOP_CONTACT', 'Данные магазина'], ['SHOP_LOGO', 'Логотип'], ['START_MESSAGE', 'Приветствие бота'], ['FULFILLMENT_CONFIG', 'Доставка и оплата'], ['LOW_STOCK_THRESHOLD', 'Граница остатка'], ['LEGAL_DOCUMENTS', 'Документы'], ['DELIVERY_BRANCHES', 'Филиалы доставки'], ['USER', 'Клиент'], ['TRASH', 'Корзина удалённых']];
  const RU_DONE = [[/_(CREATED|ADDED|CONNECTED)$/, 'добавили'], [/_(DELETED|REMOVED|TRASHED|PURGED|PURGED_NOW)$/, 'удалили'], [/_(CANCELLED|DEACTIVATED|DISCONNECTED|CLEARED|ROLLED_BACK|UNLINKED)$/, 'отключили'], [/_(BLOCKED)$/, 'заблокировали'], [/_UNBLOCKED$/, 'разблокировали'], [/_PAUSED$/, 'остановили'], [/_RESUMED$/, 'возобновили'], [/_(MOVED|REORDERED)$/, 'переместили'], [/_RESTORED$/, 'восстановили'], [/_TRANSFERRED$/, 'передали'], [/_(APPROVED|ACCEPTED|CONFIRMED_BY_CUSTOMER)$/, 'подтвердили'], [/_REJECTED$/, 'отклонили'], [/_(ANSWERED|MESSAGE)$/, 'ответили'], [/_CLOSED$/, 'закрыли'], [/_WARNED$/, 'предупредили'], [/_(UPDATED|CHANGED|APPLIED)$/, 'изменили']];
  function actionName(a) {
    if (uiLang !== 'ru') return auditActionLabel(a);
    const what = RU_WHAT.find(([k]) => a.startsWith(k)); if (!what) return auditActionLabel(a);
    const done = a === 'ORDER_CANCELLED' ? 'отменили' : RU_DONE.find(([r]) => r.test(a))?.[1]; return done ? `${what[1]}: ${done}` : what[1];
  }
  const RU_THING = { order: 'Заказ', order_return: 'Возврат', product: 'Товар', products: 'Товары', category: 'Каталог', categories: 'Каталоги', shop_settings: 'Настройки', design_settings: 'Дизайн', shop_legal_documents: 'Документы', support_ticket: 'Обращение', app_user: 'Клиент', staff: 'Сотрудник', role: 'Роль', shop_membership: 'Сотрудник', staff_invite: 'Приглашение', promotion: 'Промокод', promo: 'Промокод', banner: 'Баннер', bundle: 'Набор', customer_discount: 'Скидка клиенту', payment: 'Оплата', shipment: 'Доставка' };
  const thingName = (e) => (uiLang === 'ru' && RU_THING[e]) || (e === 'promo' ? 'Promo-kod' : auditEntityLabel(e));
  const AUDIT_ICON = { order: 'package', order_return: 'rotate-ccw', product: 'shirt', products: 'shirt', category: 'folder', categories: 'folder', shop_settings: 'settings', design_settings: 'palette', shop_legal_documents: 'file-text' };
  const dayName = (at) => { const d = new Date(at), a = new Date(); a.setHours(0, 0, 0, 0); const n = Math.round((a - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? say('Bugun', 'Сегодня') : n === 1 ? say('Kecha', 'Вчера') : d.toLocaleDateString('ru-RU'); };
  const search = (id, value, call, ph) => `<label class="gd-search">${icon('search')}<input type="search" id="${id}" value="${esc(value)}" oninput="${call}(this.value)" placeholder="${ph}" autocomplete="off"></label>`;
  const pager = (now, all, call) => (all > 1 ? `<div class="rm-pages"><button type="button" class="gd-quiet" onclick="${call}(${now - 1})" ${now <= 1 ? 'disabled' : ''} aria-label="${say('Oldingi', 'Назад')}">${icon('chevron-left')}</button><span>${now} / ${all}</span><button type="button" class="gd-quiet" onclick="${call}(${now + 1})" ${now >= all ? 'disabled' : ''} aria-label="${say('Keyingi', 'Вперёд')}">${icon('chevron-right')}</button></div>` : '');
  // Qidirayotganda sahifa qayta chiziladi: yozayotgan joy yo'qolmasin.
  function keepFocus(id, draw) { const was = doc.activeElement?.id === id ? doc.activeElement.selectionStart : null; draw(); const el = doc.getElementById(id); if (was != null && el) { el.focus(); el.setSelectionRange(was, was); } }
  function renderAudit(container) {
    const filtered = auditLogAction || auditLogEntity || auditLogDateFrom || auditLogDateTo; let day = '';
    keepFocus('rm-audit-q', () => page(container, say('Kim nima qildi', 'Кто что делал'), `<div class="gd-top">${search('rm-audit-q', auditLogSearch, 'setAuditLogSearch', say('Amal, xodim yoki tovar', 'Действие, сотрудник, товар'))}<button type="button" class="gd-more${filtered ? ' is-on' : ''}" data-rm="audit-filter" aria-label="${say('Filtr', 'Фильтр')}">${icon('sliders-horizontal')}</button></div>
      <div class="rm-list">${auditLogLoading && !auditLogLoaded ? '<div class="dk-wait"></div><div class="dk-wait"></div><div class="dk-wait"></div>' : auditLogEntries.map((x) => { const d = dayName(x.createdAt), top = d === day ? '' : `<h4>${esc(day = d)}</h4>`; return top + row({ icon: AUDIT_ICON[x.entityType] || 'activity', title: actionName(x.action), text: `${x.adminName || x.adminTgId} · ${new Date(x.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`, open: `onclick="openAuditDetail('${esc(x.id)}')"` }); }).join('') || empty('box', say('Hali amal yo‘q', 'Действий пока нет'))}</div>${pager(auditLogPage, auditLogTotalPages, 'goToAuditLogPage')}`));
  }
  function auditSheet(x) {
    const line = (label, value) => (value ? `<div class="rm-perm"><span>${label}</span><b>${esc(value)}</b></div>` : '');
    G().sheet(actionName(x.action), `<div class="rm rm-in"><div class="rm-perms">${line(say('Kim', 'Кто'), x.adminName || x.adminTgId)}${line(say('Qachon', 'Когда'), new Date(x.createdAt).toLocaleString('ru-RU'))}${line(say('Nima', 'Что'), [thingName(x.entityType), x.entityId && `#${x.entityId}`].filter(Boolean).join(' '))}</div>${x.details && Object.keys(x.details).length ? `<details class="gd-fold"><summary>${say('Batafsil', 'Подробно')}</summary><pre class="rm-raw">${esc(JSON.stringify(x.details, null, 2))}</pre></details>` : ''}</div>`);
  }
  function auditFilter() {
    const list = (all, now, label, call, first) => `<label class="gd-field"><span>${first}</span><select class="gd-select" onchange="${call}(this.value)"><option value="">${say('Hammasi', 'Все')}</option>${[...new Set([...all, now].filter(Boolean))].map((v) => `<option value="${esc(v)}" ${v === now ? 'selected' : ''}>${esc(label(v))}</option>`).join('')}</select></label>`;
    const el = G().sheet(say('Filtr', 'Фильтр'), `<div class="rm rm-in">${list(auditLogEntries.map((x) => x.entityType), auditLogEntity, thingName, 'setAuditLogEntity', say('Nima', 'Что'))}${list(auditLogEntries.map((x) => x.action), auditLogAction, actionName, 'setAuditLogAction', say('Amal', 'Действие'))}<div class="rm-two"><label class="gd-field"><span>${say('Dan', 'С')}</span><input type="date" value="${esc(auditLogDateFrom)}" onchange="setAuditLogDateFrom(this.value)"></label><label class="gd-field"><span>${say('Gacha', 'По')}</span><input type="date" value="${esc(auditLogDateTo)}" onchange="setAuditLogDateTo(this.value)"></label></div><button type="button" class="gd-save">${say('Ko‘rsatish', 'Показать')}</button><button type="button" class="gd-quiet" data-clear>${say('Tozalash', 'Сбросить')}</button></div>`);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-clear]')) { auditLogAction = auditLogEntity = ''; clearAuditLogDates(); } if (e.target.closest('.gd-save,[data-clear]')) G().closeSheet(); });
  }

  /* ================= Tashlab ketilgan savatlar ================= */

  function renderCarts(container) {
    const s = abandonedCartsSummary, n = s.eligible || 0, c = abandonedCampaign;
    keepFocus('rm-cart-q', () => page(container, say('Tashlab ketilgan savatlar', 'Брошенные корзины'), `${n ? `<div class="rm-hero"><b>${n}</b><span>${say('mijozga eslatish mumkin', 'клиентам можно напомнить')}</span><button type="button" class="gd-save" onclick="createAbandonedCartCampaign(true)">${icon('send')}${say('Hammasiga eslatish', 'Напомнить всем')}</button></div>` : ''}
      ${c ? `<div class="rm-hero is-flat"><span>${say('Yuborilmoqda', 'Отправляем')} · ${c.sentCount || 0} / ${c.totalCount || 0}</span><progress max="${c.totalCount || 1}" value="${(c.sentCount || 0) + (c.skippedCount || 0) + (c.failedCount || 0)}"></progress></div>` : ''}
      ${abandonedCarts.length || abandonedCartsSearch ? `<div class="gd-top">${search('rm-cart-q', abandonedCartsSearch, 'setAbandonedCartSearch', say('Ism yoki telefon', 'Имя или телефон'))}</div>` : ''}
      <div class="rm-list">${abandonedCartsLoading && !abandonedCartsLoaded ? '<div class="dk-wait"></div><div class="dk-wait"></div>' : abandonedCarts.map((x) => { const can = x.reminderEligible || x.ageBucket === 'OLD'; return `<div class="rm-cart"><div><b>${esc(x.customerName || x.username || x.phone || `#${x.tgId}`)}</b><small>${cartAgeLabel(x.updatedAt)}${x.reminderCount ? ` · ${say('eslatilgan', 'напомнили')} ${x.reminderCount}` : ''}</small></div><strong>${money(x.cartValue)}</strong><p>${x.items.map((i) => `${esc(i.name)}${i.qty > 1 ? ` × ${i.qty}` : ''}`).join(', ')}</p>${can ? `<button type="button" class="gd-quiet" onclick="remindAbandonedCart('${esc(x.tgId)}',this)">${icon('send')}${say('Eslatish', 'Напомнить')}</button>` : ''}</div>`; }).join('') || empty('bag', say('Tashlab ketilgan savat yo‘q', 'Брошенных корзин нет'))}</div>${pager(abandonedCartsPage, abandonedCartsTotalPages, 'goToAbandonedCartPage')}`));
  }

  /* ================= Bosh sahifa kataloglari ================= */

  const goodsOf = (id) => products.filter((p) => G().inside(p.categoryId, id) && p.status !== 'DELETED');
  const pic = (p) => (p.thumbImg || p.img ? `<img src="${esc(p.thumbImg || p.img)}" alt="" width="44" height="44" loading="lazy">` : `<span class="gd-nopic">${icon('package')}</span>`);
  // Saqlangan holat: ro'yxat serverdan qayta kelsa (yangi massiv) o'zi yangilanadi.
  let base = null;
  const shape = () => JSON.stringify(featuredCategories.map((e) => [e.categoryId, e.productIds]));
  function renderFeatured(container) {
    if (!base || base.ref !== featuredCategories) base = { ref: featuredCategories, json: shape() };
    const list = featuredCategories.map((e) => ({ e, c: categories.find((x) => x.id === e.categoryId) })).filter((x) => x.c), last = list.length - 1;
    page(container, say('Bosh sahifa kataloglari', 'Каталоги на главной'), `<div class="rm-list">${list.map(({ e, c }, i) => { const own = e.productIds.map((id) => products.find((p) => p.id === id)).filter(Boolean), show = own.length ? own : goodsOf(c.id).slice(0, 6); return `<div class="rm-feat"><div><b>${esc(categoryName(c))}</b><small>${own.length ? `${own.length} ${say('ta tovar tanlangan', 'товаров выбрано')}` : say('Tovarlar o‘zi chiqadi', 'Товары подбираются сами')}</small></div><span class="rm-move"><button type="button" data-rm="feat-up" data-v="${c.id}" ${i ? '' : 'disabled'} aria-label="${say('Tepaga', 'Выше')}">${icon('chevron-up')}</button><button type="button" data-rm="feat-down" data-v="${c.id}" ${i < last ? '' : 'disabled'} aria-label="${say('Pastga', 'Ниже')}">${icon('chevron-down')}</button><button type="button" class="dk-del" data-rm="feat-off" data-v="${c.id}" aria-label="${say('Olib tashlash', 'Убрать')}">${icon('x')}</button></span><button type="button" class="rm-pics" data-rm="feat-goods" data-v="${c.id}">${show.map(pic).join('')}<em>${icon('pencil')}</em></button></div>`; }).join('') || empty('box', say('Bosh sahifada katalog yo‘q', 'На главной нет каталогов'))}</div>
      ${featuredCategories.length < 8 ? `<button type="button" class="gd-quiet dk-wide" data-rm="feat-add">${icon('plus')}${say('Katalog qo‘shish', 'Добавить каталог')} · ${featuredCategories.length}/8</button>` : ''}${saveBar('rm-feat-save', shape() === base.json, `data-rm="feat-save" ${featuredCategoriesSaving ? 'disabled' : ''}`, 'data-rm="feat-undo"')}`);
  }
  function featuredFresh() { if (base?.ref === featuredCategories && shape() !== base.json) featuredCategories = JSON.parse(base.json).map(([categoryId, productIds]) => ({ categoryId, productIds })); }
  function featGoods(id) {
    const entry = featuredCategories.find((e) => e.categoryId === id), all = goodsOf(id), ids = new Set(entry.productIds), at = say('6 tagacha tanlang', 'Выберите до 6');
    const el = G().sheet(categoryName(categories.find((c) => c.id === id)), `<div class="rm rm-in"><p class="rm-count">${at} · <b>${ids.size}</b></p><div class="rm-goods">${all.slice(0, 120).map((p) => `<button type="button" data-id="${esc(p.id)}" aria-pressed="${ids.has(p.id)}">${p.thumbImg || p.img ? `<img src="${esc(p.thumbImg || p.img)}" alt="" loading="lazy">` : `<span class="gd-nopic">${icon('package')}</span>`}<small>${esc(productName(p))}</small></button>`).join('')}</div><button type="button" class="gd-save">${say('Tayyor', 'Готово')}</button></div>`, 'dk-wide-sheet');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (b) { const k = b.dataset.id, on = ids.has(k); if (!on && ids.size >= 6) { showActionToast(at, 'error', 1500); return; } if (on) ids.delete(k); else ids.add(k); b.setAttribute('aria-pressed', !on); el.querySelector('.rm-count b').textContent = ids.size; }
      if (e.target.closest('.gd-save')) { entry.productIds = [...ids]; G().closeSheet(); render(); }
    });
  }

  /* ================= Billz ================= */

  function renderBillz(container) {
    const tab = ['IMPORT', 'IMPORTED', 'DELETED'].includes(billzSubTab) ? billzSubTab : 'IMPORT', wait = '<div class="dk-wait"></div><div class="dk-wait"></div>', pages = typeof billzBrowsePageSize === 'number' ? Math.ceil(billzBrowseCount / billzBrowsePageSize) : 1;
    const stockOf = (x) => (x.isVariative ? (x.variants || []).reduce((n, v) => n + (Number(v.stock) || 0), 0) : x.stock), info = (x) => `<span><b>${esc(x.name)}</b><small>${money(x.price)} · ${stockOf(x) ?? 0} ${say('dona', 'шт')}</small></span>`;
    const pickRow = (x, on, call) => `<button type="button" class="rm-pick" onclick="${call}" aria-pressed="${on}">${info(x)}<i>${on ? icon('check') : ''}</i></button>`, bar = (n, label, call, busy, red) => (n ? `<div class="rm-save"><button type="button" class="gd-save${red ? ' is-red' : ''}" onclick="${call}" ${busy ? 'disabled' : ''}>${label} · ${n}</button></div>` : '');
    const body = { IMPORT: () => `<div class="gd-top">${search('billz-browse-search-input', billzBrowseSearch, 'handleBillzBrowseSearchDebounced', say('Tovar nomi', 'Название товара'))}</div><div class="rm-two rm-gap"><select id="billz-browse-cat-select" class="gd-select" onchange="setBillzBrowseCategory(this.value)" aria-label="${say('Katalog', 'Каталог')}"><option value="">${say('Hamma katalog', 'Все каталоги')}</option>${(billzBrowseCategories || []).map((c) => `<option value="${esc(c.id)}" ${c.id === billzBrowseSelectedCatId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><select class="gd-select" onchange="setBillzBrowsePageSize(this.value)" aria-label="${say('Sahifada nechta', 'Сколько на странице')}">${[10, 25, 50, 100].map((n) => `<option value="${n}" ${billzBrowsePageSize === n ? 'selected' : ''}>${n} ${say('tadan', 'шт')}</option>`).join('')}<option value="ALL" ${billzBrowsePageSize === 'ALL' ? 'selected' : ''}>${say('Hammasi', 'Все')}</option></select></div><button type="button" class="gd-quiet dk-wide" onclick="showAllUnimportedBillzItems()">${icon('sparkles')}${say('Hali olinmaganlarning hammasi', 'Все ещё не загруженные')}</button>
        <div class="rm-list">${billzBrowseLoading ? wait : billzBrowseItems.map((x) => pickRow(x, billzBrowseSelectedIds.has(x.billzProductId), `toggleBillzItemSelected('${esc(x.billzProductId)}')`)).join('') || empty('box', say('Yangi tovar yo‘q', 'Новых товаров нет'))}</div>${pager(billzBrowsePage, pages, 'goToBillzBrowsePage')}${bar(billzBrowseSelectedIds.size, say('Do‘konga olish', 'Добавить в магазин'), 'openBillzImportConfirmModal()')}`,
      IMPORTED: () => `<div class="rm-list">${billzImportedLoading ? wait : billzImportedItems.map((x) => pickRow(x, billzImportedSelectedIds.has(x.id), `toggleBillzImportedSelected('${esc(x.id)}')`)).join('') || empty('box', say('Billz’dan olingan tovar yo‘q', 'Товаров из Billz нет'))}</div>${bar(billzImportedSelectedIds.size, billzUnlinking ? say('Bajarilmoqda…', 'Выполняется…') : say('Billz’dan uzish', 'Отвязать от Billz'), 'unlinkSelectedBillzImports()', billzUnlinking, true)}`,
      DELETED: () => `<div class="rm-list">${billzDeletedLoading ? wait : billzDeletedItems.map((x) => `<div class="rm-pick">${info(x)}<button type="button" class="gd-quiet" onclick="restoreBillzProduct('${esc(x.id)}')">${say('Tiklash', 'Вернуть')}</button></div>`).join('') || empty('box', say('O‘chirilgan tovar yo‘q', 'Удалённых товаров нет'))}</div>` }[tab]();
    const n = (list) => (list.length ? ` · ${list.length}` : '');
    keepFocus('billz-browse-search-input', () => page(container, 'Billz', `<div class="rm-tabs">${seg('billz', [['IMPORT', say('Yangi', 'Новые')], ['IMPORTED', `${say('Olingan', 'Загружены')}${n(billzImportedItems)}`], ['DELETED', `${say('O‘chgan', 'Удалены')}${n(billzDeletedItems)}`]], tab)}</div>${body}`));
  }

  /* ================= Bosishlar ================= */

  const redraw = () => rerenderFulfillmentBody();
  const dirty = () => syncFulfillmentActionVisibility();
  const VALUES = ['fee', 'exactFee', 'minFee', 'maxFee', 'comment', 'estimatedTime'];
  // O'chiq turgan eski umumiy qiymat ekranda ko'rinmaydi, shuning uchun yoqishda tozalanadi (aks holda eski narx jimgina ishlab ketardi).
  const general = () => { const g = ensureGeneral(fulfillmentDeliveryKind); if (!g.enabled) VALUES.forEach((k) => { if (k in g) g[k] = null; }); g.enabled = true; return g; };
  const quiet = (kind) => { const g = ensureGeneral(kind); g.enabled = VALUES.some((k) => g[k] != null && g[k] !== ''); };
  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-rm]'); if (!b || b.closest('#gd-sheet')) return;
    const [act, extra] = b.dataset.rm.split(':'), v = b.dataset.v, key = b.dataset.scope;
    if (act === 'region') { const s = scope(key); if (s.owner.regions[v]?.enabled) delete s.owner.regions[v]; else s.owner.regions[v] = { ...(s.owner.regions[v] || {}), ...s.fresh() }; redraw(); }
    else if (act === 'region-all') { const s = scope(key), all = chosen(s.owner).length === TOP_LEVEL_REGIONS.length; s.owner.regions = all ? {} : Object.fromEntries(TOP_LEVEL_REGION_IDS.map((id) => [id, s.owner.regions[id]?.enabled ? s.owner.regions[id] : s.fresh()])); redraw(); }
    else if (act === 'region-own') ownSheet(key, v);
    else if (act === 'free') { fulfillmentDraft.delivery.free.minimumEnabled = !!v; redraw(); }
    else if (act === 'taxi') { taxiMode = v; const g = general(); if (v !== 'exact') g.exactFee = null; if (v !== 'range') g.minFee = g.maxFee = null; quiet('TAXI'); redraw(); }
    else if (act === 'time') { const g = general(); g.estimatedTime = g.estimatedTime === v ? null : v; quiet(fulfillmentDeliveryKind); redraw(); }
    else if (act === 'payer') { const p = postProvider(extra); chosen(p).forEach((r) => { p.regions[r.id].payer = v; }); redraw(); }
    else if (act === 'policy') void saveOrderPolicies({ [extra]: extra === 'returnWindowDays' ? Number(v) : v });
    else if (act === 'pause-note') void saveOrdersPausedNote(v).then?.(() => rerenderOrderPauseDetailCard());
    else if (act === 'draft-save') void saveFulfillmentSettings().then((ok) => { if (ok && !doc.getElementById('fulfillment-body')) render(); });
    else if (act === 'draft-undo') { taxiMode = ''; cancelFulfillmentDraftChanges(); if (!doc.getElementById('fulfillment-body')) render(); }
    else if (act === 'legal') legalSheet(v);
    else if (act === 'billz') setBillzSubTab(v);
    else if (act === 'audit-filter') auditFilter();
    else if (act === 'feat-add') G().pickCategory(say('Katalog qo‘shish', 'Добавить каталог'), '', (id) => { if (id && !featuredCategories.some((x) => x.categoryId === id)) featuredCategories.push({ categoryId: id, productIds: [] }); render(); });
    else if (act === 'feat-goods') featGoods(v);
    else if (act === 'feat-off') { featuredCategories.splice(featuredCategories.findIndex((x) => x.categoryId === v), 1); render(); }
    else if (act === 'feat-up' || act === 'feat-down') { const i = featuredCategories.findIndex((x) => x.categoryId === v), j = i + (act === 'feat-up' ? -1 : 1); if (featuredCategories[j]) [featuredCategories[i], featuredCategories[j]] = [featuredCategories[j], featuredCategories[i]]; render(); }
    else if (act === 'feat-undo') { featuredFresh(); render(); }
    else if (act === 'feat-save') void saveFeaturedCategories();
  });
  doc.addEventListener('toggle', (e) => { const k = e.target.dataset?.fold; if (k) openFolds[e.target.open ? 'add' : 'delete'](k); }, true);
  doc.addEventListener('change', (e) => {
    const t = e.target, act = t.dataset?.rmFlip, v = t.dataset?.v; if (!act) return;
    if (act === 'way') void quickFlip(t, wayOf(v), () => setDeliveryPageView(v));
    else if (act === 'pay') void quickFlip(t, paymentMethodConfig(v), () => setPaymentsPageView(t.dataset.view));
    else if (act === 'on') { const m = wayOf(fulfillmentDeliveryKind); m.enabled = t.checked; if (t.checked && m.regions && !chosen(m).length) { const s = scope(`D:${fulfillmentDeliveryKind}`); m.regions = Object.fromEntries(TOP_LEVEL_REGION_IDS.map((id) => [id, s.fresh()])); } redraw(); }
    else if (act === 'post') { const p = postProvider(v); p.enabled = t.checked; if (t.checked && !chosen(p).length) p.regions = Object.fromEntries(TOP_LEVEL_REGION_IDS.map((id) => [id, { enabled: true, payer: 'CUSTOMER' }])); redraw(); }
    else if (act === 'pay-on') { const m = paymentMethodConfig(paymentsPageViewMethodId()); m.enabled = t.checked; if (t.checked && !chosen(m).length) m.regions = Object.fromEntries(TOP_LEVEL_REGION_IDS.map((id) => [id, { enabled: true }])); redraw(); }
    else if (act === 'policy') void saveOrderPolicies({ [v]: t.checked });
    else if (act === 'orders') void toggleOrdersPaused(!t.checked);
    else if (act === 'legal') { legalDraft.find((d) => d.type === v).enabled = t.checked; render(); }
  });
  doc.addEventListener('input', (e) => {
    const t = e.target, k = t.dataset?.rmIn; if (!k) return;
    if (k === 'time') { general().estimatedTime = t.value.trim() || null; quiet(fulfillmentDeliveryKind); }
    else if (k === 'comment') { general().comment = t.value.trim() || null; quiet(fulfillmentDeliveryKind); }
    else if (k === 'post-name') setPostProviderName('OTHER', t.value);
    else {
      const n = digits(t.value).slice(0, 9), value = n === '' ? null : Number(n); t.value = spaced(n);
      if (k === 'free-min') fulfillmentDraft.delivery.free.minimumSubtotal = value || 0;
      else if (k === 'fee') { const m = wayOf('FIXED'), was = onePrice(m), g = general(); chosen(m).forEach((r) => { if (m.regions[r.id].fee === was) m.regions[r.id].fee = null; }); g.fee = value; quiet('FIXED'); }
      else { general()[k] = value; quiet('TAXI'); }
    }
    dirty();
  });

  return { renderDelivery, deliveryBody, acquiring, payMenu, payMethod, draftBar: (hidden, busy) => saveBar('fulfillment-dirty-actions', hidden, `data-rm="draft-save" ${busy ? 'disabled' : ''}`, 'data-rm="draft-undo"'), policy, pauseCard, guestCard, renderLegal, renderStaff, renderRoles, renderAudit, renderCarts, renderBillz, renderFeatured, featuredFresh, inviteSheet, roleSheet, staffSheet, ownerSheet, auditSheet };
})();
