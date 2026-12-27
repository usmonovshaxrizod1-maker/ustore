/* UStorE admin: Hisobotlar. "Umumiy" sahifa shu yerda chiziladi,
   Savdo/Mijozlar/Tovarlar ichini ilovaning o'z funksiyalari beradi. */
window.UReport = (() => {
  'use strict';
  const doc = document;
  const say = (uz, ru) => tr(uz, ru);
  const esc = (v) => escapeHtml(v ?? '');
  const icon = (n) => `<i data-lucide="${n}"></i>`;
  const n0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const sum = (v) => money(Math.round(n0(v)));
  const count = (v) => formatNumber(n0(v));
  const MONTHS = [['Yan', 'Янв'], ['Fev', 'Фев'], ['Mar', 'Мар'], ['Apr', 'Апр'], ['May', 'Май'], ['Iyn', 'Июн'], ['Iyl', 'Июл'], ['Avg', 'Авг'], ['Sen', 'Сен'], ['Okt', 'Окт'], ['Noy', 'Ноя'], ['Dek', 'Дек']];
  const DAYS = [['Du', 'Пн'], ['Se', 'Вт'], ['Ch', 'Ср'], ['Pa', 'Чт'], ['Ju', 'Пт'], ['Sh', 'Сб'], ['Ya', 'Вс']];
  const short = (v) => {
    const n = n0(v), cut = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
    if (n >= 1e9) return `${cut(n / 1e9)} ${say('mlrd', 'млрд')}`;
    if (n >= 1e6) return `${cut(n / 1e6)} ${say('mln', 'млн')}`;
    if (n >= 1e3) return `${Math.round(n / 1e3)} ${say('ming', 'тыс')}`;
    return String(n);
  };

  // O'sish yashil va yuqoriga, tushish qizil va pastga: rangni ajratmaydiganlar strelkadan biladi.
  function delta(value, small = false) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '';
    const v = Math.round(Number(value)), dir = v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
    const words = v > 0 ? say('o‘sdi', 'рост') : v < 0 ? say('tushdi', 'падение') : say('o‘zgarmadi', 'без изменений');
    return `<span class="rp-delta is-${dir}${small ? ' is-small' : ''}" aria-label="${words} ${Math.abs(v)}%">${icon(dir === 'up' ? 'arrow-up-right' : dir === 'down' ? 'arrow-down-right' : 'minus')}${Math.abs(v)}%</span>`;
  }
  const tip = (title, value, note = '') => `data-tip="${esc(JSON.stringify([title, value, note]))}"`;
  const head = (title, extra = '') => `<header><h3>${title}</h3>${extra}</header>`;
  const empty = (text) => `<p class="rp-empty">${text}</p>`;

  /* ---------- Bo'laklar ---------- */

  function stems(d) {
    const rows = d.salesTimeline || [], prev = d.prevTimeline || [];
    if (!rows.length) return '';
    // "Bu oy" uchun hali kelmagan kunlar chizilmaydi, faqat joyi qoladi.
    const today = Date.now(), future = (r) => r.key?.length === 10 && Date.parse(r.key) > today;
    const max = Math.max(1, ...rows.map((r) => n0(r.salesAmount)), ...prev.map((r) => n0(r.salesAmount)));
    const h = (v) => Math.round((n0(v) / max) * 1000) / 10;
    let last = -1; rows.forEach((r, i) => { if (!future(r)) last = i; });
    const step = Math.max(1, Math.ceil(rows.length / 6));
    const line = prev.length > 1 ? prev.slice(0, rows.length).map((r, i) => `${(((i + 0.5) / rows.length) * 100).toFixed(2)},${(100 - h(r.salesAmount)).toFixed(1)}`).join(' ') : '';
    return `<div class="rp-stems" role="img" aria-label="${esc(`${say('Savdo', 'Продажи')}: ${sum(d.totalSales)}`)}">
      ${line ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line}" vector-effect="non-scaling-stroke"/></svg>` : ''}
      ${rows.map((r, i) => (future(r) ? '<span></span>' : `<span class="${i === last ? 'is-now' : ''}" ${tip(r.label, sum(r.salesAmount), `${count(r.orderCount)} ${say('buyurtma', 'заказов')}`)}><i style="--h:${h(r.salesAmount)}%;--i:${i}"></i></span>`)).join('')}
    </div>
    <div class="rp-axis">${rows.map((r, i) => (i % step === 0 ? `<small style="left:${(((i + 0.5) / rows.length) * 100).toFixed(1)}%">${esc(r.label)}</small>` : '')).join('')}</div>
    ${line ? `<p class="rp-legend"><span><i></i>${say('Shu davr', 'Этот период')}</span><span><i class="is-prev"></i>${say('Oldingi davr', 'Прошлый период')}</span></p>` : ''}`;
  }

  function goal(d) {
    const now = (d.months || []).at(-1)?.salesAmount || 0, plan = n0(d.salesGoal), can = hasPermission('shop.settings.manage');
    if (!plan) return can ? `<button type="button" class="rp-goal is-new" data-rp="goal">${icon('target')}${say('Oylik reja qo‘yish', 'Поставить план на месяц')}</button>` : '';
    const t = new Date(), left = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate() - t.getDate(), pc = Math.round((now / plan) * 100);
    return `<${can ? 'button type="button" data-rp="goal"' : 'div'} class="rp-goal${pc >= 100 ? ' is-done' : ''}"><span>${icon(pc >= 100 ? 'trophy' : 'target')}<b>${pc}%</b> ${say('oylik reja', 'плана на месяц')}<em>${short(now)} / ${short(plan)}</em></span><i><i style="width:${Math.min(100, pc)}%"></i></i>
      <small>${pc >= 100 ? say('Reja bajarildi', 'План выполнен') : say(`${short(plan - now)} qoldi · ${left} kun`, `Осталось ${short(plan - now)} · ${left} дн.`)}</small></${can ? 'button' : 'div'}>`;
  }

  // Kichik kartalardagi mitti chizmalar: soni va shaklini bir qarashda ko'rsatadi.
  const spark = (rows, key) => {
    const list = (rows || []).slice(-14), max = Math.max(1, ...list.map((r) => n0(r[key])));
    return list.length > 2 ? `<span class="rp-spark" aria-hidden="true">${list.map((r) => `<i style="height:${Math.max(6, Math.round((n0(r[key]) / max) * 100))}%"></i>`).join('')}</span>` : '';
  };
  const ring = (part, whole) => (whole > 0 ? `<svg class="rp-ring" viewBox="0 0 36 36" aria-hidden="true"><circle r="15" cx="18" cy="18"/><circle r="15" cx="18" cy="18" pathLength="100" stroke-dasharray="${Math.min(100, Math.round((part / whole) * 100))} 100"/></svg>` : '');
  const card = (ic, label, value, note, change, art, go) => `<button type="button" class="rp-tile rp-card" data-rp="tab" data-v="${go}"><span class="rp-card-top"><span class="rp-ic">${icon(ic)}</span>${change}</span><span class="rp-card-low"><span><small class="rp-name">${label}</small><b>${value}</b><small>${note}</small></span>${art}</span></button>`;

  function cards(d) {
    const c = d.comparison || {}, rate = Math.round(n0(d.cancellationRate));
    const avg = (d.salesTimeline || []).map((r) => ({ a: r.orderCount ? r.salesAmount / r.orderCount : 0 }));
    return `<div class="rp-cards">
      ${card('shopping-bag', say('Buyurtmalar', 'Заказы'), count(d.orderCount), `${count(d.completedOrders)} ${say('yetkazildi', 'доставлено')}`, delta(c.orderCountChangePercent, true), spark(d.salesTimeline, 'orderCount'), 'SALES')}
      ${card('receipt-text', say('O‘rtacha chek', 'Средний чек'), short(d.avgOrderValue), `${count(d.totalUnitsSold)} ${say('dona sotildi', 'шт. продано')}`, delta(c.avgOrderChangePercent, true), spark(avg, 'a'), 'SALES')}
      ${card('users-round', say('Mijozlar', 'Клиенты'), count(d.totalCustomers), `${count(d.newCustomers)} ${say('yangi', 'новых')} · ${count(d.repeatCustomers)} ${say('qayta', 'повторных')}`, delta(c.customersChangePercent, true), ring(n0(d.repeatCustomers), n0(d.totalCustomers)), 'CUSTOMERS')}
      ${card('package-x', say('Bekor bo‘lgan', 'Отменено'), count(d.cancelledOrders), `${rate}% ${say('buyurtmadan', 'от заказов')}`, '', ring(n0(d.cancelledOrders), n0(d.orderCount)), 'SALES')}
    </div>`;
  }

  function waiting() {
    const list = typeof orders === 'undefined' ? [] : orders.filter((o) => ['NEW', 'PROCESSING'].includes(o.status)).sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    const age = (o) => { const h = Math.floor((Date.now() - new Date(o.createdAt || Date.now())) / 36e5); return h < 1 ? say('hozir', 'сейчас') : h < 24 ? `${h} ${say('soat', 'ч')}` : `${Math.floor(h / 24)} ${say('kun', 'дн')}`; };
    return `<section class="rp-tile rp-wait">${head(say('Kutayotgan buyurtmalar', 'Ждут отправки'), `<em>${list.length}</em>`)}
      ${list.length ? `<div>${list.slice(0, 4).map((o, i) => `<button type="button" class="${i ? '' : 'is-first'}" data-rp="order" data-v="${esc(o.id)}"><time>${age(o)}</time><span><b>${esc(o.user || say('Mijoz', 'Клиент'))}</b><small>#${esc(o.id)} · ${short(o.payableTotal ?? o.totalPrice)}</small></span>${icon('chevron-right')}</button>`).join('')}</div>
        ${list.length > 4 ? `<button type="button" class="rp-link" data-rp="orders">${say('Hammasi', 'Все')}</button>` : ''}`
      : empty(say('Hamma buyurtma yuborilgan', 'Все заказы отправлены'))}</section>`;
  }

  function months(d) {
    const rows = d.months || [], plan = n0(d.salesGoal), live = rows.filter((r) => r.salesAmount > 0);
    if (!live.length) return `<section class="rp-tile rp-months">${head(say('Oylar', 'По месяцам'))}${empty(say('Birinchi savdodan keyin to‘ladi', 'Появится после первой продажи'))}</section>`;
    const name = (k) => say(...MONTHS[Number(k.slice(5)) - 1]), max = Math.max(plan, ...rows.map((r) => r.salesAmount)), best = live.reduce((a, b) => (b.salesAmount > a.salesAmount ? b : a));
    const total = live.reduce((s, r) => s + r.salesAmount, 0);
    return `<section class="rp-tile rp-months">${head(say('Oylar', 'По месяцам'), `<small>${say('12 oy', '12 мес.')}</small>`)}
      <dl><div><dt>${say('Jami', 'Всего')}</dt><dd>${short(total)}</dd></div><div><dt>${say('Oyiga', 'В месяц')}</dt><dd>${short(total / live.length)}</dd></div><div><dt>${say('Eng yaxshi', 'Лучший')}</dt><dd>${name(best.key)} · ${short(best.salesAmount)}</dd></div></dl>
      <div class="rp-bars" role="img" aria-label="${esc(rows.map((r) => `${name(r.key)} ${short(r.salesAmount)}`).join(', '))}">
        ${plan ? `<span class="rp-plan" style="--h:${((plan / max) * 100).toFixed(1)}%"><em>${say('reja', 'план')}</em></span>` : ''}
        ${rows.map((r, i) => `<span class="${i === rows.length - 1 ? 'is-now' : ''}" ${tip(name(r.key), sum(r.salesAmount), `${count(r.orderCount)} ${say('buyurtma', 'заказов')}`)}><i style="--h:${((r.salesAmount / max) * 100).toFixed(1)}%;--i:${i}"></i><small>${name(r.key)}</small></span>`).join('')}
      </div></section>`;
  }

  // Chiziqli ro'yxat: bosqich, to'lov, hudud — hammasi bitta ko'rinishda.
  const lines = (rows, total) => `<div class="rp-lines">${rows.map((r, i) => {
    const pc = total > 0 ? Math.round((r.value / total) * 100) : 0, tag = r.act ? 'button type="button"' : 'div';
    return `<${tag} ${r.act || ''}><span><b>${esc(r.label)}</b>${r.note ? `<small>${esc(r.note)}</small>` : ''}<strong>${esc(r.text)}</strong><em>${pc}%</em></span><i><i style="width:${Math.max(r.value ? 2 : 0, pc)}%;--i:${i}"${r.tone ? ` class="is-${r.tone}"` : ''}></i></i></${r.act ? 'button' : 'div'}>`;
  }).join('')}</div>`;

  function stages(d) {
    const by = Object.fromEntries((d.orderStatuses || []).map((s) => [s.status, n0(s.count)])), rest = n0(by.CANCELLED) + n0(by.REJECTED);
    const rows = [['NEW', say('Yangi', 'Новые')], ['PROCESSING', say('Jarayonda', 'В работе')], ['DELIVERED', say('Yetkazildi', 'Доставлены')]].map(([k, label]) => ({ label, value: n0(by[k]), text: count(by[k]) }));
    if (rest) rows.push({ label: say('Bekor', 'Отменены'), value: rest, text: count(rest), tone: 'bad' });
    return `<section class="rp-tile">${head(say('Buyurtma holati', 'Статусы заказов'), `<small>${count(d.orderCount)}</small>`)}${d.orderCount ? lines(rows, d.orderCount) : empty(say('Buyurtma yo‘q', 'Заказов нет'))}</section>`;
  }

  function top(d) {
    const rows = (d.topProducts || []).slice(0, 5); if (!rows.length) return `<section class="rp-tile rp-top">${head(say('Ko‘p sotilgan', 'Лидеры продаж'))}${empty(say('Savdo yo‘q', 'Продаж нет'))}</section>`;
    const pic = (p) => { const x = products.find((q) => String(q.id) === String(p.productId)); return x?.thumbImg || x?.img ? `<img src="${esc(x.thumbImg || x.img)}" alt="" width="52" height="52" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="gd-nopic">${icon('package')}</span>`; };
    const [a, ...rest] = rows, max = n0(a.revenue) || 1;
    return `<section class="rp-tile rp-top">${head(say('Ko‘p sotilgan', 'Лидеры продаж'), `<button type="button" class="rp-link" data-rp="tab" data-v="PRODUCTS">${say('Hammasi', 'Все')}</button>`)}
      <div class="rp-first">${pic(a)}<span><small>1 · ${count(a.unitsSold)} ${say('dona', 'шт.')}</small><b>${esc(a.name)}</b><strong>${sum(a.revenue)}</strong></span></div>
      <ol>${rest.map((p, i) => `<li>${pic(p)}<span><b>${esc(p.name)}</b><i><i style="width:${Math.max(3, Math.round((p.revenue / max) * 100))}%"></i></i></span><strong>${short(p.revenue)}</strong></li>`).join('')}</ol></section>`;
  }

  function cash(d) {
    const c = d.cashFlow || {};
    const row = (label, value, cls = '') => `<div class="${cls}"><dt>${label}</dt><dd>${sum(value)}</dd></div>`;
    return `<section class="rp-tile rp-cash">${head(say('Pul', 'Деньги'))}<dl>
      ${row(say('Tushdi', 'Поступило'), c.paidAmount)}${n0(c.refundedAmount) ? row(say('Qaytarildi', 'Возвращено'), c.refundedAmount, 'is-down') : ''}
      ${row(say('Qo‘lda qoldi', 'Осталось'), c.netReceivedAmount, 'is-main')}${n0(c.uncollectedCashAmount) ? row(say('Kuryerda, olinmagan', 'Ещё не получено'), c.uncollectedCashAmount, 'is-wait') : ''}</dl></section>`;
  }

  function week(d) {
    const rows = d.weekdaySales || [], max = Math.max(0, ...rows.map((r) => r.salesAmount)); if (!max) return '';
    const full = [['Dushanba', 'Понедельник'], ['Seshanba', 'Вторник'], ['Chorshanba', 'Среда'], ['Payshanba', 'Четверг'], ['Juma', 'Пятница'], ['Shanba', 'Суббота'], ['Yakshanba', 'Воскресенье']], best = rows.findIndex((r) => r.salesAmount === max);
    return `<section class="rp-tile rp-week">${head(say('Hafta kunlari', 'Дни недели'), `<small>${say(...full[best])}</small>`)}
      <div class="rp-bars">${rows.map((r, i) => `<span class="${i === best ? 'is-now' : ''}" ${tip(say(...full[i]), sum(r.salesAmount), `${count(r.orderCount)} ${say('buyurtma', 'заказов')}`)}><i style="--h:${((r.salesAmount / max) * 100).toFixed(1)}%;--i:${i}"></i><small>${say(...DAYS[i])}</small></span>`).join('')}</div></section>`;
  }

  const share = (title, rows, act) => (rows.length ? `<section class="rp-tile">${head(title)}${lines(rows.slice(0, 5).map((r) => ({ label: reportLabel(r.label ?? r.regionLabel), value: n0(r.salesAmount), text: short(r.salesAmount), act: act?.(r) })), rows.reduce((s, r) => s + n0(r.salesAmount), 0))}</section>` : '');

  /* ---------- Savdo, Mijozlar, Tovarlar ---------- */

  const fail = () => `<section class="rp-tile rp-fail">${icon('cloud-off')}<b>${say('Hisobot ochilmadi', 'Отчёт не открылся')}</b><button type="button" class="rp-dark" data-rp="retry">${say('Qayta urinish', 'Повторить')}</button></section>`;
  const wait = () => `<div class="rp-stack is-wait" aria-busy="true"><div class="rp-tile"></div><div class="rp-tile"></div><div class="rp-tile"></div></div>`;
  const facts = (rows) => `<dl class="rp-facts">${rows.map(([k, v, note]) => `<div class="rp-tile"><dt>${k}</dt><dd>${v}</dd>${note ? `<small>${note}</small>` : ''}</div>`).join('')}</dl>`;
  const select = (key, all, options, value) => `<label class="rp-pick${value ? ' is-set' : ''}"><select data-rp-filter="${key}" aria-label="${all}"><option value="">${all}</option>${options.map(([k, l]) => `<option value="${esc(k)}"${k === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${icon('chevron-down')}</label>`;
  const chips = (kind, rows, now) => `<div class="rp-chips">${rows.map(([k, l]) => `<button type="button" aria-pressed="${k === now}" data-rp="${kind}" data-v="${k}">${l}</button>`).join('')}</div>`;
  const photo = (src) => (src ? `<img src="${esc(src)}" alt="" width="46" height="46" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="gd-nopic">${icon('package')}</span>`);
  const picOf = (id) => { const x = products.find((q) => String(q.id) === String(id)); return x?.thumbImg || x?.img; };

  function sales() {
    const d = reportSalesData; if (!d) return reportSalesError ? fail() : wait();
    const f = reportSalesFilters, pg = paginate(d.byProduct || [], reportSalesProductPage, 10), max = Math.max(1, ...(d.byProduct || []).map((p) => n0(p.revenue)));
    const status = [['NEW', say('Yangi', 'Новые')], ['PROCESSING', say('Jarayonda', 'В работе')], ['DELIVERED', say('Yetkazildi', 'Доставлены')], ['CANCELLED', say('Bekor', 'Отменены')]];
    return `<div class="rp-stack">
      <div class="rp-filters">${select('regionCode', say('Hamma hudud', 'Все регионы'), REGION_DEFS.map((r) => [r.code, tr(r.nameUz, r.nameRu)]), f.regionCode)}${select('payMethod', say('Hamma to‘lov', 'Все оплаты'), reportPaymentFilterOptions().map((o) => [o.value, o.label]), f.payMethod)}${select('status', say('Hamma holat', 'Все статусы'), status, f.status)}
        ${Object.values(f).some(Boolean) ? `<button type="button" class="rp-link" data-rp="clear">${say('Tozalash', 'Сбросить')}</button>` : ''}</div>
      <div class="rp-grid">
        <section class="rp-tile rp-hero"><header><small>${say('Savdo', 'Продажи')} · ${esc(reportsPeriodLabel())}</small></header><b class="rp-big">${sum(d.totalSales)}</b><p class="rp-under">${count(d.totalOrders)} ${say('buyurtma', 'заказов')} · ${say('o‘rtacha chek', 'средний чек')} ${short(d.avgOrderValue)}</p>${stems(d)}</section>
        ${cash(d)}${share(say('To‘lov turi', 'Способы оплаты'), d.byPaymentMethod || [])}${share(say('Hududlar', 'Регионы'), d.byRegion || [])}${salesMore()}
        <section class="rp-tile rp-wide">${head(say('Sotilgan tovarlar', 'Проданные товары'), `<small>${count((d.byProduct || []).length)}</small>`)}
          ${pg.items.length ? `<ol class="rp-rows">${pg.items.map((p) => `<li>${photo(picOf(p.productId))}<span class="rp-main"><b>${esc(p.name)}</b><i><i style="width:${Math.max(2, Math.round((n0(p.revenue) / max) * 100))}%"></i></i><small>${count(p.unitsSold)} ${say('dona', 'шт.')} · ${count(p.orderCount)} ${say('buyurtma', 'заказов')}</small></span><strong>${sum(p.revenue)}</strong></li>`).join('')}</ol>${renderPagerHTML(pg.page, pg.totalPages, 'setReportSalesProductPage')}` : empty(say('Savdo yo‘q', 'Продаж нет'))}</section>
      </div></div>`;
  }

  /* ---------- Qiziqish: do'kon yig'adigan, lekin savdoda ko'rinmaydigan ma'lumot ---------- */

  const people = (v) => `${count(v)} ${say('kishi', 'чел.')}`;
  // Tovar qatori bosilsa, tahrir oynasi ochiladi: narxi yoki rasmi shu yerda tuzatiladi.
  const goodsRows = (rows, note, end) => `<ol class="rp-rows">${rows.map((p) => `<li><button type="button" data-rp="edit" data-v="${esc(p.id)}">${photo(p.img || picOf(p.id))}<span class="rp-main"><b>${esc(p.name)}</b><small>${note(p)}</small></span><span class="rp-end"><strong>${end(p)}</strong></span></button></li>`).join('')}</ol>`;
  const more = (title, sub, body) => `<section class="rp-tile">${head(title, sub ? `<small>${sub}</small>` : '')}${body}</section>`;

  function interest() {
    const d = reportInsightsData; if (!d) return reportInsightsError ? fail() : wait();
    const f = d.funnel || {}, steps = [[say('Ko‘rdi', 'Смотрели'), f.looked, 'eye'], [say('Savatga soldi', 'В корзину'), f.carted, 'shopping-cart'], [say('Oldi', 'Купили'), f.bought, 'circle-check-big']], max = Math.max(1, n0(f.looked)), left = d.left || {}, r = d.reviews || {}, all = n0(r.count);
    const pc = n0(f.looked) ? Math.round((n0(f.bought) / n0(f.looked)) * 100) : 0;
    return `<div class="rp-grid rp-likes">
      <section class="rp-tile rp-wide rp-way">${head(say('Ko‘rgandan olgangacha', 'От просмотра до покупки'), `<small>${esc(reportsPeriodLabel())}</small>`)}
        ${n0(f.looked) ? `<b class="rp-big">${pc}%</b><p class="rp-under">${say('ko‘rgan mijozlar xarid qildi', 'посмотревших купили')}</p><div>${steps.map(([label, v, ic], i) => `<span style="--w:${Math.max(4, Math.round((n0(v) / max) * 100))}%;--i:${i}"><i></i>${icon(ic)}<b>${label}</b><strong>${count(v)}</strong></span>`).join('')}</div>` : empty(say('Hali hech kim kirmagan', 'Пока никто не заходил'))}</section>
      ${n0(left.people) ? `<section class="rp-tile rp-left">${head(say('Savatda qolgan', 'Осталось в корзинах'))}<b class="rp-mid">${sum(left.total)}</b><p class="rp-under">${people(left.people)} ${say('tashlab ketgan', 'не оформили')}</p><button type="button" class="rp-dark" data-rp="carts">${icon('send')}${say('Eslatish', 'Напомнить')}</button></section>` : ''}
      ${more(say('Kutishyapti', 'Ждут поступления'), say('keltirsangiz, sotiladi', 'привезёте — купят'), d.waiting?.length ? goodsRows(d.waiting, (p) => (p.stock ? `${count(p.stock)} ${say('dona bor', 'шт. есть')}` : `<em class="is-bad">${say('tugagan', 'закончился')}</em>`), (p) => people(p.people)) : empty(say('Kutayotgan mijoz yo‘q', 'Никто не ждёт')))}
      ${more(say('Ko‘rishadi, olishmaydi', 'Смотрят, но не берут'), say('narxi yoki rasmini tekshiring', 'проверьте цену и фото'), d.looked?.length ? goodsRows(d.looked, (p) => `${count(p.bought)} ${say('kishi oldi', 'купили')}`, (p) => `${count(p.people)} ${say('ko‘rdi', 'смотрели')}`) : empty(say('Bunday tovar yo‘q', 'Таких товаров нет')))}
      ${more(say('Yoqtirishadi', 'Нравится'), '', d.liked?.length ? goodsRows(d.liked, () => say('sevimlilarda', 'в избранном'), (p) => people(p.people)) : empty(say('Hali yo‘q', 'Пока нет')))}
      <section class="rp-tile rp-rev">${head(say('Sharhlar', 'Отзывы'), all ? `<button type="button" class="rp-link" data-rp="reviews">${n0(r.waiting) ? `${count(r.waiting)} ${say('javobsiz', 'без ответа')}` : say('Hammasi', 'Все')}</button>` : '')}
        ${all ? `<div class="rp-stars"><span><b>${String(r.average).replace('.', ',')}</b><small>${count(all)} ${say('sharh', 'отзывов')}</small></span>${lines([5, 4, 3, 2, 1].map((n) => ({ label: `${n} ★`, value: n0(r.stars?.[n - 1]), text: count(r.stars?.[n - 1]), tone: n < 3 ? 'bad' : '' })), all)}</div>` : empty(say('Hali sharh yo‘q', 'Отзывов пока нет'))}</section>
    </div><p class="rp-foot">${say('Do‘konga akkaunt yoki Telegram bilan kirgan mijozlar hisoblanadi.', 'Считаются клиенты, вошедшие через аккаунт или Telegram.')}</p>`;
  }

  const WAY = { FREE: ['Bepul', 'Бесплатно'], FIXED: ['Kuryer', 'Курьер'], TAXI: ['Taksi', 'Такси'], POST: ['Pochta', 'Почта'], UNKNOWN: ['Boshqa', 'Другое'] };
  function hours(d) {
    const rows = d.hours || [], max = Math.max(0, ...rows); if (!max) return '';
    const best = rows.indexOf(max), two = (n) => String(n % 24).padStart(2, '0');
    return `<section class="rp-tile rp-hours">${head(say('Qaysi soatda buyurtma ko‘p?', 'В какие часы заказывают?'), `<small>${two(best)}:00–${two(best + 1)}:00</small>`)}<div class="rp-bars">${rows.map((v, i) => `<span class="${i === best ? 'is-now' : ''}" ${tip(`${two(i)}:00–${two(i + 1)}:00`, `${count(v)} ${say('buyurtma', 'заказов')}`, '')}><i style="--h:${((v / max) * 100).toFixed(1)}%;--i:${i}"></i>${i % 6 ? '' : `<small>${two(i)}</small>`}</span>`).join('')}</div></section>`;
  }
  // "Savdo" sahifasining qo'shimcha kartalari. Ma'lumot bo'lmasa karta chizilmaydi.
  function salesMore() {
    const d = reportInsightsData; if (!d) return '';
    const del = d.delivery || [], all = del.reduce((s, r) => s + n0(r.orders), 0), h = d.deliveryHours == null ? null : n0(d.deliveryHours), off = d.discounts || {}, given = n0(off.promo) + n0(off.tier) + n0(off.vip), why = d.cancelReasons || [], back = d.returns || {};
    const time = h == null ? '' : h < 48 ? `${Math.max(1, Math.round(h))} ${say('soatda yetadi', 'ч. в пути')}` : `${Math.round(h / 24)} ${say('kunda yetadi', 'дн. в пути')}`;
    const reasons = (rows) => lines(rows.map((r) => ({ label: r.reason, value: n0(r.orders), text: count(r.orders), tone: 'bad' })), rows.reduce((s, r) => s + n0(r.orders), 0));
    return `${hours(d)}
      ${all ? more(say('Qanday yetkaziladi?', 'Как доставляют?'), time, lines(del.map((r) => ({ label: r.name || say(...(WAY[r.kind] || WAY.UNKNOWN)), value: n0(r.orders), text: count(r.orders) })), all)) : ''}
      ${given ? more(say('Chegirma berildi', 'Дали скидок'), `${count(off.orders)} ${say('buyurtmada', 'заказов')}`, `<b class="rp-mid">${sum(given)}</b>${off.codes?.length ? lines(off.codes.map((c) => ({ label: c.code, note: `${count(c.orders)} ${say('marta', 'раз')}`, value: n0(c.sales), text: short(c.sales) })), off.codes.reduce((s, c) => s + n0(c.sales), 0)) : ''}`) : ''}
      ${why.length ? more(say('Nega bekor bo‘ldi?', 'Почему отменяли?'), '', reasons(why)) : ''}
      ${n0(back.count) ? more(say('Nega qaytarishdi?', 'Почему возвращали?'), `${count(back.count)} ${say('ta', 'шт.')}${n0(back.refunded) ? ` · ${short(back.refunded)}` : ''}`, reasons(back.reasons || [])) : ''}`;
  }
  function stockFacts() {
    const s = reportInsightsData?.stock; if (!s || !n0(s.units)) return '';
    return facts([[say('Omborda', 'На складе'), `${count(s.units)} ${say('dona', 'шт.')}`], [say('Ombordagi tovar puli', 'Товара на сумму'), short(s.value)], [say('60 kundan beri sotilmagan', 'Не продаётся 60 дней'), `${count(s.asleep)} ${say('tovar', 'товаров')}`, n0(s.asleep) ? short(s.asleepValue) : '']]);
  }

  function customers() {
    const d = reportCustomerData; if (!d) return reportCustomerError ? fail() : wait();
    const k = d.kpi || {}, picking = vipSelectMode, can = hasPermission('customers.manage');
    const kinds = [['ALL', say('Hammasi', 'Все')], ['TOP_SPEND', say('Ko‘p xarid', 'Больше трат')], ['REPEAT', say('Qayta kelgan', 'Повторные')], ['NEW', say('Yangi', 'Новые')], ['DORMANT', say('Ko‘pdan beri yo‘q', 'Давно не были')], ['NEVER_ORDERED', say('Hali olmagan', 'Без заказов')], ['HIGH_CANCEL', say('Ko‘p bekor qilgan', 'Часто отменяют')]];
    const day = (v) => (v ? new Date(v).toLocaleDateString(uiLang === 'ru' ? 'ru-RU' : 'uz-UZ', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—');
    return `<div class="rp-stack">
      ${facts([[say('Jami', 'Всего'), count(k.totalCustomers)], [say('Yangi', 'Новые'), count(k.newCustomers)], [say('Qayta kelgan', 'Повторные'), count(k.repeatCustomers)], [say('O‘rtacha xarid', 'Средние траты'), short(k.avgCustomerSpend)]])}
      <div class="rp-filters"><label class="rp-find">${icon('search')}<input type="search" id="rp-find" value="${esc(reportCustomerSearch)}" placeholder="${d.piiVisible ? say('Ism yoki telefon', 'Имя или телефон') : say('Ism', 'Имя')}"></label>${can ? `<button type="button" class="rp-dark${picking ? ' is-soft' : ''}" data-rp="vip">${icon(picking ? 'x' : 'badge-percent')}${picking ? say('Bekor', 'Отмена') : say('Chegirma berish', 'Дать скидку')}</button>` : ''}</div>
      ${chips('segment', kinds, reportCustomerSegment)}
      <section class="rp-tile">${(d.customers || []).length ? `<ol class="rp-rows">${d.customers.map((c) => { const id = String(c.tgId), on = vipSelectedTgIds.has(id); return `<li><button type="button" class="${on ? 'is-on' : ''}" data-rp="${picking ? 'pick' : 'customer'}" data-v="${esc(id)}"${picking ? ` aria-pressed="${on}"` : ''}><span class="rp-face">${picking ? (on ? icon('check') : '') : esc(String(c.name || '?').trim().charAt(0).toUpperCase())}</span><span class="rp-main"><b>${esc(c.name)}</b><small>${c.phone ? `${esc(c.phone)} · ` : ''}${count(c.successfulOrders)} ${say('buyurtma', 'заказов')} · ${say('oxirgi', 'последний')} ${day(c.lastOrderAt)}</small></span><strong>${sum(c.totalSpent)}</strong></button></li>`; }).join('')}</ol>` : empty(say('Mijoz topilmadi', 'Клиенты не найдены'))}${renderPagerHTML(d.page, d.totalPages, 'goToReportCustomerPage')}</section>
      ${picking && vipSelectedTgIds.size ? `<div class="rp-sticky"><b>${vipSelectedTgIds.size} ${say('mijoz', 'клиентов')}</b><button type="button" class="rp-dark" data-rp="vip-go">${say('Davom etish', 'Продолжить')}</button></div>` : ''}</div>`;
  }

  function goods() {
    const d = reportProductData; if (!d) return reportProductError ? fail() : wait();
    const kinds = [['TOP_REVENUE', say('Ko‘p tushum', 'Больше выручки')], ['TOP_SOLD', say('Ko‘p sotilgan', 'Больше продано')], ['TRENDING_UP', say('O‘sayotgan', 'Растут')], ['TRENDING_DOWN', say('Pasaygan', 'Падают')], ['LEAST_SOLD', say('Kam sotilgan', 'Мало продано')], ['NEVER_SOLD', say('Sotilmagan', 'Не продавались')], ['LOW_STOCK', say('Kam qolgan', 'Заканчиваются')], ['OUT_OF_STOCK', say('Tugagan', 'Закончились')]];
    const list = d.products || [], max = Math.max(1, ...list.map((p) => n0(p.revenue)));
    const stock = (p) => (p.isDeleted ? say('o‘chirilgan', 'удалён') : p.stockState === 'OUT' ? `<em class="is-bad">${say('tugagan', 'закончился')}</em>` : p.currentStock === null || p.currentStock === undefined ? '' : `<${p.stockState === 'LOW' ? 'em' : 'span'}>${count(p.currentStock)} ${say('qoldi', 'осталось')}</${p.stockState === 'LOW' ? 'em' : 'span'}>`);
    const diff = (p) => (p.unitsSoldDelta ? `<span class="rp-delta is-small is-${p.unitsSoldDelta > 0 ? 'up' : 'down'}">${icon(p.unitsSoldDelta > 0 ? 'arrow-up-right' : 'arrow-down-right')}${count(Math.abs(p.unitsSoldDelta))}</span>` : '');
    return `<div class="rp-stack">${stockFacts()}${chips('view', kinds, reportProductView)}
      <section class="rp-tile">${head(`${count(d.totalCount)} ${say('tovar', 'товаров')}`, `<small>${say('davr savdosi', 'продажи за период')} ${short(d.totalSales)}</small>`)}
      ${list.length ? `<ol class="rp-rows">${list.map((p) => `<li>${photo(p.img || picOf(p.productId))}<span class="rp-main"><b>${esc(p.name)}</b><i><i style="width:${n0(p.revenue) ? Math.max(2, Math.round((n0(p.revenue) / max) * 100)) : 0}%"></i></i><small>${count(p.unitsSold)} ${say('sotildi', 'продано')}${stock(p) ? ` · ${stock(p)}` : ''}</small></span><span class="rp-end"><strong>${sum(p.revenue)}</strong>${diff(p)}</span></li>`).join('')}</ol>` : empty(say('Bunday tovar yo‘q', 'Таких товаров нет'))}${renderPagerHTML(d.page, d.totalPages, 'goToReportProductPage')}</section></div>`;
  }

  /* ---------- Sahifa ---------- */

  function overview() {
    if (reportOverviewError && !reportOverviewData) return fail();
    const d = reportOverviewData;
    if (!d) return `<div class="rp-grid is-wait" aria-busy="true"><div class="rp-tile rp-hero"></div><div class="rp-cards">${'<div class="rp-tile rp-card"></div>'.repeat(4)}</div><div class="rp-tile rp-wait"></div><div class="rp-tile rp-months"></div><div class="rp-tile"></div><div class="rp-tile"></div></div>`;
    return `<div class="rp-grid">
      <section class="rp-tile rp-hero"><header><small>${say('Savdo', 'Продажи')} · ${esc(reportsPeriodLabel())}</small>${delta(d.comparison?.totalSalesChangePercent)}</header>
        <b class="rp-big">${sum(d.totalSales)}</b>${goal(d)}${stems(d)}</section>
      ${cards(d)}${waiting()}${months(d)}${stages(d)}${top(d)}${cash(d)}
      ${share(say('To‘lov turi', 'Способы оплаты'), d.paymentBreakdown || [])}
      ${share(say('Hududlar', 'Регионы'), d.regionBreakdown || [], (r) => (r.regionCode && r.regionCode !== 'UNKNOWN' ? `data-rp="region" data-v="${esc(r.regionCode)}"` : ''))}
      ${week(d)}</div>`;
  }

  let seen = null;
  function render(container) {
    const tabs = [['OVERVIEW', say('Umumiy', 'Общий')], ['SALES', say('Savdo', 'Продажи')], ['CUSTOMERS', say('Mijozlar', 'Клиенты')], ['PRODUCTS', say('Tovarlar', 'Товары')], ['INTEREST', say('Qiziqish', 'Интерес')]];
    const tab = reportsActiveTab, body = (tab === 'INTEREST' ? interest : tab === 'SALES' ? sales : tab === 'CUSTOMERS' ? customers : tab === 'PRODUCTS' ? goods : overview)();
    const old = doc.getElementById('rp-find'), typing = old && doc.activeElement === old ? { text: old.value, at: old.selectionStart } : null;
    hideTip();
    const periods = Object.entries(REPORT_PERIOD_LABELS);
    renderPageShell(container, say('Hisobotlar', 'Отчёты'), `<div class="rp">
      <div class="rp-bar"><div class="rp-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-rp="tab" data-v="${k}">${l}</button>`).join('')}</div>
        <label class="rp-pick">${icon('calendar-days')}<select data-rp-period aria-label="${say('Davr', 'Период')}">${periods.map(([k, l]) => `<option value="${k}"${reportsPeriod === k ? ' selected' : ''}>${l()}</option>`).join('')}<option value="custom"${reportsPeriod === 'custom' ? ' selected' : ''}>${reportsPeriod === 'custom' ? esc(reportsPeriodLabel()) : say('Sana tanlash…', 'Выбрать даты…')}</option></select>${icon('chevron-down')}</label>
        ${tab === 'INTEREST' ? '' : `<button type="button" class="rp-dark" data-rp="pdf">${icon('download')}PDF</button>`}</div>
      ${body}</div>`, { wide: true });
    const root = container.querySelector('.rp'), key = tab === 'OVERVIEW' ? reportOverviewData : tab === 'SALES' ? reportSalesData : tab === 'INTEREST' ? reportInsightsData : null;
    if (key && key !== seen) { seen = key; root.classList.add('is-in'); }
    if (typing) { const now = doc.getElementById('rp-find'); if (now) { now.value = typing.text; now.focus({ preventScroll: true }); now.setSelectionRange(typing.at, typing.at); } }
    root.addEventListener('input', (e) => { if (e.target.id === 'rp-find') onReportCustomerSearchInput(e.target.value); });
    root.addEventListener('click', onClick); root.addEventListener('change', onChange);
    root.addEventListener('pointerover', onTip); root.addEventListener('pointerleave', hideTip);
    safeCreateIcons();
  }

  function onClick(e) {
    const el = e.target.closest('[data-rp]'); if (!el) return;
    const { rp, v } = el.dataset;
    if (rp === 'tab') { hideTip(); setReportsTab(v); doc.getElementById('page-container')?.scrollTo?.(0, 0); }
    else if (rp === 'pdf') exportActiveReportPdf();
    else if (rp === 'retry') { reportsInvalidateAll(); loadActiveReportTabLazy(); }
    else if (rp === 'clear') { reportSalesFilters = { regionCode: '', payMethod: '', status: '' }; loadReportSalesLazy(true); }
    else if (rp === 'segment') setReportCustomerSegment(v);
    else if (rp === 'view') setProductView(v);
    else if (rp === 'vip') toggleVipSelectMode();
    else if (rp === 'pick') toggleVipCustomerSelection(v);
    else if (rp === 'vip-go') openVipDiscountForm();
    else if (rp === 'customer') openReportCustomerCard(v);
    else if (rp === 'region') openReportRegion(v);
    else if (rp === 'order') openOrderModal(Number(v) || v);
    else if (rp === 'orders') dashboardGoToOrders('ALL');
    else if (rp === 'goal') openGoal();
    else if (rp === 'carts') openAbandonedCartsPage();
    else if (rp === 'reviews') openPage('REVIEWS');
    else if (rp === 'edit' && hasPermission('products.manage')) window.UGoods.openEditor(v);
  }
  function onChange(e) {
    if (e.target.dataset.rpFilter) return setSalesFilter(e.target.dataset.rpFilter, e.target.value);
    if (!e.target.matches('[data-rp-period]')) return;
    if (e.target.value === 'custom') { e.target.value = reportsPeriod; openReportPeriodSheet(); } else applyReportPeriod(e.target.value);
  }

  // Bitta qora yozuv hamma chizmaga xizmat qiladi.
  function hideTip() { doc.getElementById('rp-tip')?.classList.remove('is-on'); }
  function onTip(e) {
    const el = e.target.closest?.('[data-tip]'); if (!el) return hideTip();
    let box = doc.getElementById('rp-tip'); if (!box) { box = doc.createElement('div'); box.id = 'rp-tip'; doc.body.append(box); }
    const [title, value, note] = JSON.parse(el.dataset.tip), r = el.getBoundingClientRect(), bar = el.querySelector('i')?.getBoundingClientRect() || r;
    box.innerHTML = `<small>${esc(title)}</small><b>${esc(value)}</b>${note ? `<span>${esc(note)}</span>` : ''}`;
    const w = box.offsetWidth;
    box.style.transform = `translate(${Math.round(Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)))}px,${Math.round(Math.max(8, bar.top - box.offsetHeight - 12))}px)`;
    box.classList.add('is-on');
  }

  function openGoal() {
    const el = doc.createElement('dialog'); el.className = 'rp-dialog';
    const now = n0(reportOverviewData?.salesGoal), avg = (reportOverviewData?.months || []).slice(0, -1).filter((m) => m.salesAmount > 0).slice(-3), base = avg.length ? avg.reduce((s, m) => s + m.salesAmount, 0) / avg.length : 0;
    const nice = (v) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
    const ideas = base ? [1.1, 1.25, 1.5].map((k) => nice(base * k)) : [5e6, 1e7, 3e7];
    el.innerHTML = `<form method="dialog"><h3>${say('Oylik savdo rejasi', 'План продаж на месяц')}</h3>${base ? `<p>${say('Oxirgi oylarda o‘rtacha', 'В среднем за последние месяцы')}: <b>${short(base)}</b></p>` : ''}
      <label><input inputmode="numeric" autocomplete="off" value="${now ? spaced(now) : ''}" placeholder="0" aria-label="${say('Reja summasi', 'Сумма плана')}"><span>${say('so‘m', 'сум')}</span></label>
      <div>${ideas.map((v) => `<button type="button" data-v="${v}">${short(v)}</button>`).join('')}</div>
      <footer>${now ? `<button type="button" data-off>${say('O‘chirish', 'Убрать')}</button>` : `<button type="button" data-close>${say('Yopish', 'Закрыть')}</button>`}<button type="submit" class="rp-dark">${say('Saqlash', 'Сохранить')}</button></footer></form>`;
    doc.body.append(el); const input = el.querySelector('input'), read = () => Number(input.value.replace(/\D/g, '')) || 0;
    const save = async (value) => {
      showActionToast(say('Saqlanmoqda…', 'Сохраняется…'), 'saving');
      try { const r = await callApi('set_sales_goal', { goal: value }); if (reportOverviewData) reportOverviewData.salesGoal = r.salesGoal; el.close(); showActionToast(say('Saqlandi', 'Сохранено'), 'success', 1200); globalThis.render(); }
      catch (err) { console.error(err); showActionToast(say('Saqlanmadi. Qayta urining', 'Не сохранено. Попробуйте снова'), 'error', 2800); }
    };
    input.addEventListener('input', () => { const v = read(); input.value = v ? spaced(v) : ''; });
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (e.target === el || b?.hasAttribute('data-close')) el.close(); else if (b?.hasAttribute('data-off')) save(0); else if (b?.dataset.v) { input.value = spaced(Number(b.dataset.v)); input.focus(); } });
    el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (read()) save(read()); else input.focus(); });
    el.addEventListener('close', () => el.remove());
    el.showModal(); input.focus();
  }
  const spaced = (v) => window.UGoods.spaced(v);
  return { render, short };
})();
