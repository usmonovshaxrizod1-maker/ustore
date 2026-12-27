/* UStorE Dashboards — do'kon "Boshqaruv markazi"ning bir nechta ko'rinishi.
 * Faqat chizadi: hamma raqam va bosish amallari ilovadan keladi. */
window.UDashboards = (() => {
  'use strict';

  const STYLES = [
    { id: 'shisha', uz: 'Shisha', ru: 'Стекло' },
    { id: 'tun', uz: 'Tungi markaz', ru: 'Ночной центр' },
    { id: 'oqim', uz: 'Oqim', ru: 'Поток' },
    { id: 'klassik', uz: 'Klassik', ru: 'Классика' },
  ];
  const has = (id) => STYLES.some((s) => s.id === id);

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
  const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
  // 1 250 000 → "1,25 mln": katta raqam kichik kartaga ham sig'sin.
  function short(value, tr) {
    const n = num(value);
    if (n >= 1e9) return `${String(Math.round(n / 1e7) / 100).replace('.', ',')} ${tr('mlrd', 'млрд')}`;
    if (n >= 1e6) return `${String(Math.round(n / 1e4) / 100).replace('.', ',')} ${tr('mln', 'млн')}`;
    if (n >= 1e4) return `${Math.round(n / 1e3)} ${tr('ming', 'тыс')}`;
    return String(n);
  }

  /* ---------- Chizmalar ---------- */

  // Nuqtalardan silliq chiziq (Catmull-Rom → Bezier).
  function smooth(points) {
    if (points.length < 2) return '';
    let d = `M${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const floor = Math.max(p1[1], p2[1]);
      const ceil = Math.min(p1[1], p2[1]);
      const clamp = (y) => Math.min(floor, Math.max(ceil, y));
      d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${clamp(p1[1] + (p2[1] - p0[1]) / 6)},${p2[0] - (p3[0] - p1[0]) / 6} ${clamp(p2[1] - (p3[1] - p1[1]) / 6)},${p2[0]} ${p2[1]}`;
    }
    return d;
  }

  function areaChart(data, uid) {
    const series = data.series;
    if (!series) return `<div class="ud-chart ud-skel"></div>`;
    if (!series.length) return '';
    const max = Math.max(1, ...series.map((x) => num(x.amount)));
    const step = 320 / series.length;
    const points = series.map((x, i) => [Math.round(step * (i + 0.5)), Math.round(96 - (num(x.amount) / max) * 82)]);
    const line = smooth([[0, points[0][1]], ...points, [320, points[points.length - 1][1]]]);
    return `<div class="ud-chart">
      <svg viewBox="0 0 320 104" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="ud-stop-a"/><stop offset="1" class="ud-stop-b"/></linearGradient></defs>
        <path class="ud-area" fill="url(#${uid})" d="${line}L320 104L0 104Z"/>
        <path class="ud-line" d="${line}" vector-effect="non-scaling-stroke"/>
      </svg>
      <div class="ud-points">${series.map((x, i) => `<button type="button" class="ud-point${i === series.length - 1 ? ' is-last' : ''}" style="--y:${Math.round((points[i][1] / 104) * 100)}%" aria-label="${esc(x.label)}: ${esc(data.money(x.amount))}"><em></em><span>${esc(data.money(x.amount))}</span></button>`).join('')}</div>
      <div class="ud-days">${series.map((x) => `<small>${esc(x.label)}</small>`).join('')}</div>
    </div>`;
  }

  function bars(data) {
    const series = data.series;
    if (!series) return `<div class="ud-bars ud-skel"></div>`;
    if (!series.length) return '';
    const max = Math.max(1, ...series.map((x) => num(x.amount)));
    return `<div class="ud-bars">${series.map((x, i) => `<button type="button" class="ud-bar${i === series.length - 1 ? ' is-last' : ''}" style="--h:${Math.max(x.amount ? 10 : 3, Math.round((num(x.amount) / max) * 100))}%;--i:${i}" aria-label="${esc(x.label)}: ${esc(data.money(x.amount))}"><i></i><span>${esc(short(x.amount, data.tr))}</span><small>${esc(x.label)}</small></button>`).join('')}</div>`;
  }

  const STATUS = [
    ['NEW', 'Yangi', 'Новые', '#f5a524'],
    ['PROCESSING', 'Jarayonda', 'В обработке', '#3b82f6'],
    ['DELIVERED', 'Yakunlangan', 'Завершённые', '#17b978'],
    ['CANCELLED', 'Bekor qilingan', 'Отменённые', '#ef476f'],
  ];

  function donut(data) {
    const values = STATUS.map(([key]) => num(data.buckets[key]));
    const total = values.reduce((a, b) => a + b, 0);
    const C = 263.9; // 2πr, r = 42
    let start = 0;
    const arcs = values.map((value, i) => {
      if (!value || !total) return '';
      const len = (value / total) * C;
      const arc = `<circle r="42" cx="50" cy="50" stroke="${STATUS[i][3]}" style="--len:${Math.max(1, len - 2.4)};--c:${C};--i:${i}" stroke-dashoffset="${-start}"/>`;
      start += len;
      return arc;
    }).join('');
    return `<div class="ud-donut-row">
      <div class="ud-donut"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ud-track" r="42" cx="50" cy="50"/>${arcs}</svg><div><b class="ud-count">${total}</b><small>${data.tr('buyurtma', 'заказов')}</small></div></div>
      <div class="ud-legend">${STATUS.map(([key, uz, ru, color], i) => `<button type="button" onclick="adminCommandCenterAction('ORDER_${key}')"><i style="background:${color}"></i><span>${data.tr(uz, ru)}</span><b>${values[i]}</b></button>`).join('')}</div>
    </div>`;
  }

  function funnel(data) {
    const rows = STATUS.slice(0, 3);
    const max = Math.max(1, ...rows.map(([key]) => num(data.buckets[key])));
    return `<div class="ud-funnel">${rows.map(([key, uz, ru, color], i) => `<button type="button" style="--w:${Math.max(34, Math.round((num(data.buckets[key]) / max) * 100))}%;--c:${color};--i:${i}" onclick="adminCommandCenterAction('ORDER_${key}')"><span>${data.tr(uz, ru)}</span><b>${num(data.buckets[key])}</b></button>`).join('')}</div>
    <button type="button" class="ud-link" onclick="adminCommandCenterAction('ORDER_CANCELLED')">${data.tr('Bekor qilingan', 'Отменённые')}: <b>${num(data.buckets.CANCELLED)}</b></button>`;
  }

  function gauge(value, label, color, i) {
    return `<div class="ud-gauge" style="--c:${color};--v:${value};--i:${i}">
      <svg viewBox="0 0 100 58" aria-hidden="true"><path class="ud-track" d="M8 52A42 42 0 0 1 92 52" pathLength="100"/><path class="ud-val" d="M8 52A42 42 0 0 1 92 52" pathLength="100"/></svg>
      <b>${value}<i>%</i></b><small>${esc(label)}</small></div>`;
  }

  /* ---------- Umumiy bo'laklar ---------- */

  const head = (title, extra = '') => `<div class="ud-head"><h3>${title}</h3>${extra}</div>`;
  const link = (label, action) => `<button type="button" class="ud-link" onclick="${action}">${label} →</button>`;

  const actionTiles = (data) => `<div class="ud-actions">${data.actions.map((card, i) => `
    <button type="button" class="ud-action${card.count > 0 ? ' has-work' : ''}" style="--i:${i}" onclick="${card.onclick}">
      <span class="ud-action-icon">${icon(card.icon)}</span><b class="ud-count">${card.count}</b><span class="ud-action-label">${esc(card.label)}</span>
    </button>`).join('')}</div>`;

  const attentionList = (data) => (data.attention.length
    ? `<div class="ud-list">${data.attention.map((row, i) => `<button type="button" class="ud-row is-${row.tone}" style="--i:${i}" onclick="${row.onclick}"><span class="ud-row-icon">${icon(row.icon)}</span><span class="ud-row-text"><b>${esc(row.title)}</b><small>${esc(row.sub)}</small></span>${icon('chevron-right')}</button>`).join('')}</div>`
    : `<div class="ud-empty">${icon('circle-check-big')}<span>${data.tr('Hozircha muammo yo‘q', 'Сейчас всё в порядке')}</span></div>`);

  const latestList = (data) => (data.latest.length
    ? `<div class="ud-list">${data.latest.map((row, i) => `<button type="button" class="ud-row" style="--i:${i}" onclick="${row.onclick}"><span class="ud-row-text"><b>${esc(row.title)}</b><small>${esc(row.sub)}</small></span><strong>${esc(row.value)}</strong></button>`).join('')}</div>`
    : `<div class="ud-empty"><span>${data.tr('Buyurtmalar hali yo‘q', 'Заказов пока нет')}</span></div>`);

  const quickRow = (data) => `<div class="ud-quick">${data.quick.map((q) => `<button type="button" onclick="${q.onclick}">${icon(q.icon)}<span>${esc(q.label)}</span></button>`).join('')}</div>`;

  function bestList(data) {
    if (!data.best.length) return `<div class="ud-empty"><span>${data.tr('Ma’lumot yo‘q', 'Нет данных')}</span></div>`;
    const max = Math.max(1, ...data.best.map((p) => num(p.count)));
    return `<div class="ud-best">${data.best.slice(0, 5).map((p, i) => `<div style="--w:${Math.max(6, Math.round((num(p.count) / max) * 100))}%;--i:${i}"><span>${esc(p.name)}</span><b>${num(p.count)}</b><i></i></div>`).join('')}</div>`;
  }

  function podium(data) {
    const top = data.best.slice(0, 3);
    if (!top.length) return `<div class="ud-empty"><span>${data.tr('Ma’lumot yo‘q', 'Нет данных')}</span></div>`;
    const order = [1, 0, 2].filter((i) => top[i]);
    return `<div class="ud-podium">${order.map((i) => `<div class="ud-step is-${i + 1}" style="--i:${i}"><span>${esc(top[i].name)}</span><em>${num(top[i].count)} ${data.tr('ta', 'шт')}</em><i>${i + 1}</i></div>`).join('')}</div>`;
  }

  const stockBlock = (data) => `<div class="ud-stock">
    <button type="button" onclick="dashboardGoToWarehouseFilter('LOW')" class="is-warn"><b class="ud-count">${data.stock.low}</b><small>${data.tr('Kam qolgan', 'Мало')}</small></button>
    <button type="button" onclick="dashboardGoToWarehouseFilter('OUT')" class="is-danger"><b class="ud-count">${data.stock.out}</b><small>${data.tr('Tugagan', 'Закончились')}</small></button>
    <div><b class="ud-count">${data.stock.total}</b><small>${data.tr('Jami tovar', 'Всего')}</small></div>
  </div>`;

  const regionList = (data) => {
    if (!data.regions.length) return '';
    const max = Math.max(1, ...data.regions.map((r) => num(r.count)));
    return `<section class="ud-tile">${head(data.tr('Hududlar', 'Регионы'))}<div class="ud-best">${data.regions.map((r, i) => `<div style="--w:${Math.max(6, Math.round((num(r.count) / max) * 100))}%;--i:${i}"><span>${esc(reportLabel(r.label))}</span><b>${num(r.count)}</b><i></i></div>`).join('')}</div></section>`;
  };

  const trend = (data) => {
    const series = data.series;
    if (!series || series.length < 2) return '';
    const today = num(series[series.length - 1].amount);
    const before = num(series[series.length - 2].amount);
    if (!before) return '';
    const change = Math.round(((today - before) / before) * 100);
    return `<span class="ud-trend ${change >= 0 ? 'is-up' : 'is-down'}">${change >= 0 ? '▲' : '▼'} ${Math.abs(change)}% <small>${data.tr('kechagiga nisbatan', 'ко вчера')}</small></span>`;
  };

  const todayValue = (data) => (data.loading ? '<span class="ud-skel ud-skel-num"></span>' : `<b class="ud-count">${esc(data.money(data.salesToday))}</b>`);

  // Sozlash ro'yxati panelni egallamasin: bitta qator, bosilsa ochiladi.
  function setup(data) {
    const steps = data.setup || [];
    const left = steps.filter((s) => !s.done);
    if (!left.length) return '';
    const done = steps.length - left.length;
    return `<details class="ud-tile ud-setup"><summary><span>${data.tr('Do‘konni sozlash', 'Настройка магазина')}</span><em><i style="width:${pct(done, steps.length)}%"></i></em><b>${done}/${steps.length}</b>${icon('chevron-down')}</summary>
      <div class="ud-list">${left.map((s, i) => `<button type="button" class="ud-row" style="--i:${i}" onclick="${s.onclick}"><span class="ud-row-text"><b>${esc(s.title)}</b></span>${icon('chevron-right')}</button>`).join('')}</div></details>`;
  }

  /* ---------- Ko'rinishlar ---------- */

  function shisha(data) {
    const { tr } = data;
    return `
      <section class="ud-tile ud-hero">
        <div class="ud-hero-top"><div><small>${tr('Bugungi savdo', 'Продажи сегодня')}</small><div class="ud-big">${todayValue(data)}</div></div>${trend(data)}</div>
        <div class="ud-mini">
          <div><b class="ud-count">${data.ordersToday}</b><small>${tr('buyurtma', 'заказов')}</small></div>
          <div><b>${esc(short(data.avgOrder, tr))}</b><small>${tr('o‘rtacha chek', 'средний чек')}</small></div>
          <div><b class="ud-count">${data.newCustomers}</b><small>${tr('yangi mijoz', 'новых клиентов')}</small></div>
        </div>
        ${areaChart(data, 'udGradA')}
        <div class="ud-week"><span>${tr('7 kunlik savdo', 'За 7 дней')}</span><b>${esc(data.money(data.week))}</b></div>
      </section>
      ${setup(data)}
      ${actionTiles(data)}
      <section class="ud-tile">${head(tr('Buyurtmalar', 'Заказы'), link(tr('Barchasi', 'Все'), "adminCommandCenterAction('ORDERS_ALL')"))}${donut(data)}</section>
      <section class="ud-tile">${head(tr('Ombor', 'Склад'))}${stockBlock(data)}</section>
      <section class="ud-tile">${head(tr('Ko‘p sotilgan', 'Хиты продаж'))}${bestList(data)}</section>
      <section class="ud-tile">${head(tr('Diqqat', 'Внимание'))}${attentionList(data)}</section>
      <section class="ud-tile">${head(tr('Oxirgi buyurtmalar', 'Последние заказы'))}${latestList(data)}</section>
      ${regionList(data)}
      ${quickRow(data)}`;
  }

  function tun(data) {
    const { tr } = data;
    const b = data.buckets;
    const closed = num(b.DELIVERED) + num(b.CANCELLED);
    const stockOk = pct(Math.max(0, data.stock.total - data.stock.out - data.stock.low), data.stock.total);
    return `
      <section class="ud-tile ud-hero">
        <small class="ud-live"><i></i>${tr('Bugun', 'Сегодня')}</small>
        <div class="ud-big">${todayValue(data)}</div>
        <div class="ud-hero-line">${trend(data)}<span>${data.ordersToday} ${tr('buyurtma', 'заказов')} · ${tr('o‘rtacha', 'средний')} ${esc(short(data.avgOrder, tr))}</span></div>
        ${bars(data)}
      </section>
      ${setup(data)}
      ${actionTiles(data)}
      <section class="ud-tile">${head(tr('Ko‘rsatkichlar', 'Показатели'))}<div class="ud-gauges">
        ${gauge(pct(num(b.DELIVERED), closed), tr('yetkazildi', 'доставлено'), '#3df5b0', 0)}
        ${gauge(stockOk, tr('ombor to‘liq', 'склад в норме'), '#38d5ff', 1)}
        ${gauge(pct(data.repeat, data.customers), tr('qayta xarid', 'повторные'), '#b48cff', 2)}
      </div></section>
      <section class="ud-tile">${head(tr('Buyurtmalar holati', 'Статусы заказов'))}${donut(data)}</section>
      <section class="ud-tile">${head(tr('Oxirgi buyurtmalar', 'Последние заказы'), link(tr('Barchasi', 'Все'), "adminCommandCenterAction('ORDERS_ALL')"))}${latestList(data)}</section>
      <section class="ud-tile">${head(tr('Diqqat', 'Внимание'))}${attentionList(data)}</section>
      <section class="ud-tile">${head(tr('Ko‘p sotilgan', 'Хиты продаж'))}${bestList(data)}</section>
      ${quickRow(data)}`;
  }

  function oqim(data) {
    const { tr } = data;
    return `
      <section class="ud-hero">
        <small>${tr('Bugun do‘koningiz', 'Сегодня ваш магазин')}</small>
        <div class="ud-big">${todayValue(data)}</div>
        <p>${data.ordersToday
          ? tr(`${data.ordersToday} ta buyurtmadan savdo qildi`, `продал на ${data.ordersToday} заказ(ов)`)
          : tr('hali savdo qilmadi', 'пока без продаж')}</p>
        ${trend(data)}
        ${areaChart(data, 'udGradC')}
      </section>
      ${setup(data)}
      ${actionTiles(data)}
      <section class="ud-tile">${head(tr('Buyurtma yo‘li', 'Путь заказа'))}${funnel(data)}</section>
      <section class="ud-tile">${head(tr('Eng yaxshi uchlik', 'Тройка лидеров'))}${podium(data)}</section>
      <section class="ud-tile ud-timeline">${head(tr('Navbatdagi ishlar', 'Что сделать'))}${attentionList(data)}</section>
      <section class="ud-tile">${head(tr('Oxirgi buyurtmalar', 'Последние заказы'), link(tr('Barchasi', 'Все'), "adminCommandCenterAction('ORDERS_ALL')"))}${latestList(data)}</section>
      <section class="ud-tile">${head(tr('Ombor', 'Склад'))}${stockBlock(data)}</section>
      ${regionList(data)}
      ${quickRow(data)}`;
  }

  const VIEWS = { shisha, tun, oqim };

  function render(style, data) {
    const view = VIEWS[style] || shisha;
    return `<div class="ud ud-${has(style) ? style : 'shisha'}">${data.errorHtml || ''}${view(data)}</div>`;
  }

  const picker = (style, lang, tr) => `<label class="ud-picker"><span>${tr('Ko‘rinish', 'Вид')}</span><select onchange="setDashboardStyle(this.value)" aria-label="${tr('Ko‘rinish', 'Вид')}">${STYLES.map((s) => `<option value="${s.id}"${s.id === style ? ' selected' : ''}>${lang === 'ru' ? s.ru : s.uz}</option>`).join('')}</select></label>`;

  // Birinchi ochilishda (yoki ko'rinish almashganda) bo'laklar birin-ketin chiqadi;
  // ma'lumot yangilanganda esa jim turadi.
  const shown = new WeakMap();
  function mount(root, style, ready) {
    if (!root) return;
    const view = root.querySelector('.ud');
    if (!view) { shown.delete(root); return; }
    const key = `${style}:${ready}`;
    const before = shown.get(root);
    if (before && before.key === key && Date.now() - before.at > 900) { view.classList.add('ud-still'); return; }
    if (!before || before.key !== key) shown.set(root, { key, at: Date.now() });
    if (ready) window.UMotion?.reveal?.(view, '.ud-none', '.ud-count');
  }

  return { STYLES, has, render, picker, mount };
})();
