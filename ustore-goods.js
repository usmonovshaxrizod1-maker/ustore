/* UStorE admin: Tovarlar. Boshqarish uchun ro'yxat, bitta tahrir oynasi,
   belgilab ko'chirish / chegirma / yashirish / o'chirish (24 soat ichida qaytadi).
   Ma'lumot va amallar asosiy ilovadan (ustore-shop-app.js) olinadi. */
window.UGoods = (() => {
  'use strict';
  const doc = document;
  const say = (uz, ru) => tr(uz, ru);
  const esc = (v) => escapeHtml(v ?? '');
  const isOn = () => !!(isAdminMode && isUserAnAdmin);
  const can = () => canManageProducts();
  const icon = (name) => `<i data-lucide="${name}"></i>`;
  const byId = (id) => products.find((p) => String(p.id) === String(id));
  const num = (v) => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
  const spaced = (v) => String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const PAGE = 60;

  const state = { q: '', cat: null, filter: 'ALL', sort: 'ORDER', picked: new Set(), limit: PAGE };

  /* ---------- Ro'yxat ---------- */

  const FILTERS = () => [
    ['ALL', say('Hammasi', 'Все'), () => true],
    ['LOW', say('Kam qoldi', 'Мало'), (p) => p.stock > 0 && p.stock <= shopLowStockThreshold],
    ['OUT', say('Tugagan', 'Закончились'), (p) => !(p.stock > 0)],
    ['NOPIC', say('Rasmsiz', 'Без фото'), (p) => !p.img && !productVariants(p).some((v) => v.img || v.colorImg)],
    ['NOPRICE', say('Narxsiz', 'Без цены'), (p) => !(p.price > 0)],
    ['SALE', say('Chegirmada', 'Со скидкой'), (p) => productHasDiscount(p)],
    ['HIDDEN', say('Yashirilgan', 'Скрытые'), (p) => p.isVisible === false],
    ['HOME', say('Bosh sahifada', 'На главной'), (p) => p.isFeatured],
  ];
  const kids = (id) => categories.filter((c) => (c.parentId || null) === (id || null)).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  function subtree(id) {
    const out = new Set([String(id)]);
    let grew = true;
    while (grew) { grew = false; for (const c of categories) if (c.parentId && out.has(String(c.parentId)) && !out.has(String(c.id))) { out.add(String(c.id)); grew = true; } }
    return out;
  }
  const pathOf = (id) => { const names = []; let c = categories.find((x) => x.id === id), guard = 0; while (c && guard++ < 8) { names.unshift(categoryName(c)); c = categories.find((x) => x.id === c.parentId); } return names; };

  function inScope() {
    if (state.cat === 'NONE') return products.filter((p) => !p.categoryId || !categories.some((c) => c.id === p.categoryId));
    if (!state.cat) return products;
    const ids = subtree(state.cat);
    return products.filter((p) => ids.has(String(p.categoryId)));
  }
  function rows() {
    let list = inScope();
    if (state.q.trim()) { const hit = new Map(searchProducts(state.q).map((p, i) => [String(p.id), i])); list = list.filter((p) => hit.has(String(p.id))).sort((a, b) => hit.get(String(a.id)) - hit.get(String(b.id))); }
    const test = FILTERS().find((f) => f[0] === state.filter)?.[2];
    if (test) list = list.filter(test);
    if (state.sort === 'NEW') list = [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    if (state.sort === 'CHEAP') list = [...list].sort((a, b) => a.price - b.price);
    if (state.sort === 'DEAR') list = [...list].sort((a, b) => b.price - a.price);
    if (state.sort === 'STOCK') list = [...list].sort((a, b) => a.stock - b.stock);
    return list;
  }

  const picOf = (p) => p.thumbImg || p.img || productVariants(p).map((v) => v.colorImg || v.img).find(Boolean) || '';
  const thumb = (url) => (url ? `<img src="${esc(url)}" alt="" width="52" height="52" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="gd-nopic">${icon('image')}</span>`);
  const offOf = (p) => (p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

  function rowHtml(p) {
    const vars = productVariants(p).length, off = offOf(p), low = p.stock <= 0 ? 'is-out' : p.stock <= shopLowStockThreshold ? 'is-low' : '';
    return `<div class="gd-row${p.isVisible === false ? ' is-hidden' : ''}${state.picked.has(String(p.id)) ? ' is-picked' : ''}" data-id="${p.id}" draggable="${can()}">
      ${can() ? `<label class="gd-tick"><input type="checkbox" ${state.picked.has(String(p.id)) ? 'checked' : ''} aria-label="${esc(p.name)}"><i></i></label>` : ''}
      <button type="button" class="gd-main" data-gd="edit">${thumb(picOf(p))}
        <span class="gd-name"><b>${esc(uiLang === 'ru' && p.nameRu ? p.nameRu : p.name)}</b><small>${esc(pathOf(p.categoryId).at(-1) || say('Katalogsiz', 'Без каталога'))}${vars ? ` · ${vars} ${say('xil', 'вида')}` : ''}${p.isFeatured ? ` · ${say('bosh sahifada', 'на главной')}` : ''}</small></span>
        <span class="gd-price"><b>${p.price > 0 ? spaced(p.price) : say('Narxsiz', 'Без цены')}</b>${off ? `<small><s>${spaced(p.oldPrice)}</s> <em>−${off}%</em></small>` : ''}</span>
        <span class="gd-stock ${low}">${p.stock > 0 ? `${spaced(p.stock)} ${say('dona', 'шт')}` : say('Tugagan', 'Нет')}</span>
      </button>
      ${can() ? `<label class="gd-switch" title="${say('Do‘konda ko‘rinishi', 'Показ в магазине')}"><input type="checkbox" data-gd="visible" ${p.isVisible === false ? '' : 'checked'} aria-label="${say('Do‘konda ko‘rinsin', 'Показывать в магазине')}"><i></i></label>` : ''}
    </div>`;
  }

  function treeHtml(parent = null, depth = 0) {
    const counts = treeHtml.counts;
    return kids(parent).map((c) => {
      const open = state.cat && (String(c.id) === String(state.cat) || subtree(c.id).has(String(state.cat)));
      return `<button type="button" class="gd-cat${String(state.cat) === String(c.id) ? ' is-on' : ''}" data-gd="cat" data-cat="${c.id}" style="--d:${depth}"><span>${esc(categoryName(c))}</span><small>${counts.get(String(c.id)) || 0}</small></button>${open || depth < 0 ? treeHtml(c.id, depth + 1) : ''}`;
    }).join('');
  }

  function catsHtml() {
    treeHtml.counts = buildRecursiveProductCountMap();
    const loose = products.some((p) => !p.categoryId);
    return `<button type="button" class="gd-cat${state.cat ? '' : ' is-on'}" data-gd="cat" data-cat=""><span>${say('Hammasi', 'Все')}</span><small>${products.length}</small></button>${treeHtml()}
      ${loose ? `<button type="button" class="gd-cat${state.cat === 'NONE' ? ' is-on' : ''}" data-gd="cat" data-cat="NONE"><span>${say('Katalogsiz', 'Без каталога')}</span><small>${products.filter((p) => !p.categoryId).length}</small></button>` : ''}
      ${canManageCatalog() ? `<button type="button" class="gd-cat is-add" data-gd="newcat">${icon('plus')}<span>${say('Katalog', 'Каталог')}</span></button>` : ''}`;
  }

  // Telefonda daraxt o'rniga: yo'l + shu katalogning ichkilari.
  function crumbsHtml() {
    const here = state.cat && state.cat !== 'NONE' ? state.cat : null, chain = here ? [...categoryAncestorChain(here)] : [];
    const chips = kids(here);
    const cat = here && categories.find((c) => c.id === here);
    return `<div class="gd-crumbs">
        <button type="button" data-gd="cat" data-cat="">${say('Kataloglar', 'Каталоги')}</button>
        ${chain.map((c) => `${icon('chevron-right')}<button type="button" data-gd="cat" data-cat="${c.id}">${esc(categoryName(c))}</button>`).join('')}
        ${cat && canManageCatalog() ? `<span class="gd-cat-tools"><button type="button" data-gd="cat-edit" aria-label="${say('Katalogni tahrirlash', 'Изменить каталог')}">${icon('pencil')}</button><button type="button" data-gd="cat-move" aria-label="${say('Katalogni ko‘chirish', 'Переместить каталог')}">${icon('folder-input')}</button><button type="button" data-gd="cat-del" aria-label="${say('Katalogni o‘chirish', 'Удалить каталог')}">${icon('trash-2')}</button></span>` : ''}
      </div>
      <div class="gd-chips">${chips.map((c) => `<button type="button" data-gd="cat" data-cat="${c.id}">${esc(categoryName(c))}</button>`).join('')}${canManageCatalog() ? `<button type="button" class="is-add" data-gd="newcat">${icon('plus')}${say('Katalog', 'Каталог')}</button>` : ''}</div>`;
  }

  let root = null;
  function render(container) {
    const key = `${uiLang}|${can()}|${canManageCatalog()}`;
    root = container.querySelector(':scope > .gd');
    if (!root || root.dataset.key !== key) {
      container.innerHTML = `<div class="gd" data-key="${key}">
        <div class="gd-top">
          <label class="gd-search">${icon('search')}<input type="search" id="gd-search" value="${esc(state.q)}" placeholder="${say('Tovar yoki kod', 'Товар или код')}" autocomplete="off"></label>
          ${can() ? `<button type="button" class="gd-add" data-gd="new">${icon('plus')}<span>${say('Tovar', 'Товар')}</span></button>` : ''}
          <button type="button" class="gd-more" data-gd="menu" aria-label="${say('Boshqa amallar', 'Другие действия')}">${icon('ellipsis-vertical')}</button>
        </div>
        <div class="gd-body"><aside class="gd-tree"></aside><div class="gd-right"><div class="gd-here"></div>
          <div class="gd-bar"><select data-gd="filter" aria-label="${say('Saralash', 'Фильтр')}"></select><select data-gd="sort" aria-label="${say('Tartib', 'Порядок')}">
            ${[['ORDER', say('Do‘kon tartibi', 'Порядок магазина')], ['NEW', say('Yangilari', 'Новые')], ['STOCK', say('Kam qolgani', 'Меньше остаток')], ['CHEAP', say('Arzoni', 'Дешевле')], ['DEAR', say('Qimmati', 'Дороже')]].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
            ${can() ? `<button type="button" data-gd="all">${say('Belgilash', 'Выбрать')}</button>` : ''}</div>
          <div class="gd-list"></div></div></div>
      </div>`;
      root = container.querySelector('.gd');
      root.querySelector('[data-gd="sort"]').value = state.sort;
    }
    if (state.cat && state.cat !== 'NONE' && !categories.some((c) => c.id === state.cat)) state.cat = null;
    paint();
  }

  function paint() {
    if (!root?.isConnected) return;
    const list = rows(), scope = inScope();
    adminCatParentId = state.cat && state.cat !== 'NONE' ? state.cat : null; // eski oynalar (Excel, Billz, katalog) shu katalogga ishlaydi
    root.querySelector('.gd-tree').innerHTML = catsHtml();
    root.querySelector('.gd-here').innerHTML = crumbsHtml();
    root.querySelector('[data-gd="filter"]').innerHTML = FILTERS().map(([v, l, test]) => { const n = scope.filter(test).length; return v === 'ALL' || n ? `<option value="${v}" ${state.filter === v ? 'selected' : ''}>${l} · ${n}</option>` : ''; }).join('');
    const all = root.querySelector('[data-gd="all"]');
    if (all) all.textContent = state.picked.size ? say('Bekor qilish', 'Отменить') : say('Belgilash', 'Выбрать');
    root.classList.toggle('is-picking', state.picked.size > 0 || !!state.picking);
    const host = root.querySelector('.gd-list');
    host.innerHTML = list.length
      ? `${list.slice(0, state.limit).map(rowHtml).join('')}${list.length > state.limit ? '<div class="gd-end"></div>' : ''}`
      : `<div class="gd-empty"><img src="./assets/art/box.webp" alt="" width="84" height="84"><b>${state.q || state.filter !== 'ALL' ? say('Topilmadi', 'Не найдено') : say('Tovar yo‘q', 'Товаров нет')}</b>${can() && !state.q ? `<button type="button" class="gd-add" data-gd="new">${icon('plus')}<span>${say('Tovar qo‘shish', 'Добавить товар')}</span></button>` : ''}</div>`;
    const end = host.querySelector('.gd-end');
    if (end) new IntersectionObserver((seen, watch) => { if (!seen[0].isIntersecting) return; watch.disconnect(); const from = state.limit; state.limit += PAGE; end.outerHTML = `${list.slice(from, state.limit).map(rowHtml).join('')}`; if (list.length > state.limit) paint(); else safeCreateIcons(); }, { rootMargin: '600px' }).observe(end);
    paintBar();
    safeCreateIcons();
  }

  /* ---------- Belgilanganlar bilan ishlash ---------- */

  function paintBar() {
    let bar = doc.getElementById('gd-pick');
    if (!isOn() || currentTab !== 'categories' || activePage || !state.picked.size) { bar?.remove(); doc.body.classList.remove('gd-picking'); return; }
    if (!bar) { bar = doc.createElement('div'); bar.id = 'gd-pick'; doc.body.appendChild(bar); }
    doc.body.classList.add('gd-picking');
    const some = [...state.picked].map(byId).filter(Boolean), anyShown = some.some((p) => p.isVisible !== false);
    bar.innerHTML = `<b>${state.picked.size}</b>
      <button type="button" data-gd="p-move">${icon('folder-input')}<span>${say('Ko‘chirish', 'Перенести')}</span></button>
      <button type="button" data-gd="p-sale">${icon('percent')}<span>${say('Chegirma', 'Скидка')}</span></button>
      ${some.some((p) => p.img) ? `<button type="button" data-gd="p-cut">${icon('scissors')}<span>${say('Fon', 'Фон')}</span></button>` : ''}
      <button type="button" data-gd="p-show">${icon(anyShown ? 'eye-off' : 'eye')}<span>${anyShown ? say('Yashirish', 'Скрыть') : say('Ko‘rsatish', 'Показать')}</span></button>
      <button type="button" data-gd="p-del" class="is-red">${icon('trash-2')}<span>${say('O‘chirish', 'Удалить')}</span></button>
      <button type="button" data-gd="p-none" aria-label="${say('Bekor qilish', 'Отменить')}">${icon('x')}</button>`;
    safeCreateIcons();
  }

  async function run(work, done) {
    showActionToast(say('Saqlanmoqda…', 'Сохраняется…'), 'saving');
    try {
      const result = await work();
      (result?.products || []).forEach(upsertLocalProduct);
      saveCatalogCache();
      showActionToast(done, 'success', 1500);
      return result;
    } catch (e) {
      console.error(e);
      showActionToast(friendlyFail(e), 'error', 2600);
      return null;
    } finally { paint(); }
  }
  function friendlyFail(e) {
    const m = String(e?.message || '');
    if (m.startsWith('product_limit_reached')) return `${say('Tarif chegarasi', 'Лимит тарифа')}: ${m.split(':')[1]} ${say('ta tovar', 'товаров')}`;
    if (m.startsWith('duplicate_variant')) return say('Bir xil rang va o‘lcham ikki marta yozilgan', 'Цвет и размер повторяются');
    if (m === 'product_not_found') return say('Tovar topilmadi', 'Товар не найден');
    return say('Saqlanmadi. Internetni tekshiring.', 'Не сохранено. Проверьте интернет.');
  }
  const inChunks = async (ids, call) => { const out = { products: [] }; for (let i = 0; i < ids.length; i += 400) { const r = await call(ids.slice(i, i + 400)); out.products.push(...(r?.products || [])); out.last = r; } return out; };

  async function moveTo(ids, categoryId) {
    const before = ids.map((id) => [id, byId(id)?.categoryId || null]);
    const ok = await run(() => inChunks(ids, (part) => callApi('bulk_move_products', { productIds: part, categoryId })), `${ids.length} ${say('ta ko‘chirildi', 'перенесено')}`);
    if (!ok) return;
    state.picked.clear(); paint();
    undoBar(`${ids.length} ${say('ta', 'шт')} → ${pathOf(categoryId).at(-1) || say('Katalogsiz', 'Без каталога')}`, async () => {
      const groups = new Map(); before.forEach(([id, cat]) => groups.set(cat, [...(groups.get(cat) || []), id]));
      for (const [cat, part] of groups) await run(() => callApi('bulk_move_products', { productIds: part, categoryId: cat }), say('Qaytarildi', 'Возвращено'));
    });
  }
  async function trash(ids) {
    const batches = [];
    showActionToast(say('O‘chirilmoqda…', 'Удаляется…'), 'saving');
    try {
      for (let i = 0; i < ids.length; i += 400) { const r = await callApi('bulk_trash_products', { productIds: ids.slice(i, i + 400) }); batches.push(r?.batchId); }
      const gone = new Set(ids.map(String));
      products = products.filter((p) => !gone.has(String(p.id)));
      state.picked.clear(); saveCatalogCache(); hideActionToast(); paint();
      undoBar(`${ids.length} ${say('ta o‘chirildi', 'удалено')}`, async () => {
        for (const batchId of batches) await callApi('restore_trash_batch', { batchId });
        await loadCatalog(); showActionToast(say('Qaytarildi', 'Возвращено'), 'success', 1400); paint();
      });
    } catch (e) { console.error(e); showActionToast(friendlyFail(e), 'error', 2400); }
  }
  let undoTimer = null;
  function undoBar(text, undo) {
    doc.getElementById('gd-undo')?.remove(); clearTimeout(undoTimer);
    const bar = doc.createElement('div');
    bar.id = 'gd-undo'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${esc(text)}</span><button type="button">${icon('undo-2')}${say('Qaytarish', 'Вернуть')}</button>`;
    bar.querySelector('button').addEventListener('click', () => { bar.remove(); void undo(); });
    doc.body.appendChild(bar); safeCreateIcons();
    undoTimer = setTimeout(() => bar.remove(), 9000);
  }

  /* ---------- Kichik oyna (ko'chirish, chegirma, menyu) ---------- */

  function sheet(title, html, cls = '') {
    closeSheet();
    const el = doc.createElement('div');
    el.id = 'gd-sheet'; el.className = cls;
    el.innerHTML = `<div class="gd-scrim" data-gd="close"></div><section role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button type="button" data-gd="close" aria-label="${say('Yopish', 'Закрыть')}">${icon('x')}</button></header><div class="gd-sheet-body">${html}</div></section>`;
    doc.body.appendChild(el); safeCreateIcons();
    requestAnimationFrame(() => el.classList.add('is-open'));
    return el;
  }
  function closeSheet() { doc.getElementById('gd-sheet')?.remove(); }

  // Katalog tanlash: qidiruv + daraxt. Bitta bosishda tanlanadi.
  function pickCategory(title, current, done) {
    const line = (c, depth) => `<button type="button" class="gd-cat${String(current) === String(c.id) ? ' is-on' : ''}" data-pick="${c.id}" style="--d:${depth}"><span>${esc(categoryName(c))}</span></button>${kids(c.id).map((k) => line(k, depth + 1)).join('')}`;
    const el = sheet(title, `<label class="gd-search">${icon('search')}<input type="search" placeholder="${say('Katalog', 'Каталог')}" autocomplete="off"></label><div class="gd-picks">${kids(null).map((c) => line(c, 0)).join('')}<button type="button" class="gd-cat" data-pick=""><span>${say('Katalogsiz', 'Без каталога')}</span></button></div>`);
    el.querySelector('input').addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); el.querySelectorAll('[data-pick]').forEach((b) => { b.hidden = !!q && !pathOf(b.dataset.pick).join(' ').toLowerCase().includes(q); }); });
    el.querySelector('.gd-picks').addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (!b) return; closeSheet(); done(b.dataset.pick || null); });
  }

  function saleSheet(ids) {
    const some = ids.map(byId).filter(Boolean), first = some.find((p) => p.price > 0), hasSale = some.some(productHasDiscount);
    let pct = 10;
    const el = sheet(`${say('Chegirma', 'Скидка')} · ${ids.length} ${say('ta', 'шт')}`, `
      <div class="gd-pct">${[5, 10, 15, 20, 30, 50].map((n) => `<button type="button" data-pct="${n}" class="${n === pct ? 'is-on' : ''}">${n}%</button>`).join('')}</div>
      <label class="gd-field"><span>${say('Boshqa foiz', 'Другой процент')}</span><input type="number" inputmode="numeric" min="1" max="95" value="${pct}"></label>
      <p class="gd-sample"></p>
      <button type="button" class="gd-save" data-ok>${say('Qo‘yish', 'Применить')}</button>
      ${hasSale ? `<button type="button" class="gd-quiet" data-clear>${say('Chegirmani olib tashlash', 'Убрать скидку')}</button>` : ''}`);
    const input = el.querySelector('input'), sample = el.querySelector('.gd-sample');
    const show = () => { el.querySelectorAll('[data-pct]').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.pct) === pct)); if (first) sample.innerHTML = `${esc(first.name)}: <s>${spaced(first.oldPrice > first.price ? first.oldPrice : first.price)}</s> <b>${money(Math.round((first.oldPrice > first.price ? first.oldPrice : first.price) * (1 - pct / 100)))}</b>`; };
    input.addEventListener('input', () => { pct = Math.max(1, Math.min(95, num(input.value) || 1)); show(); });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pct]'); if (b) { pct = Number(b.dataset.pct); input.value = pct; show(); return; }
      if (e.target.closest('[data-clear]')) { closeSheet(); await run(() => inChunks(ids, (part) => callApi('bulk_clear_discount', { productIds: part, restorePrice: true })), say('Chegirma olindi', 'Скидка убрана')); state.picked.clear(); paint(); return; }
      if (!e.target.closest('[data-ok]')) return;
      closeSheet();
      // Chegirma ustiga chegirma qo'yilmaydi: avval asl narx tiklanadi.
      const discounted = ids.filter((id) => productHasDiscount(byId(id) || {}));
      if (discounted.length) (await inChunks(discounted, (part) => callApi('bulk_clear_discount', { productIds: part, restorePrice: true }))).products.forEach(upsertLocalProduct);
      await run(() => inChunks(ids, (part) => callApi('bulk_apply_discount', { productIds: part, percent: pct, mode: 'REDUCE_PRICE' })), `−${pct}%`);
      state.picked.clear(); paint();
    });
    show();
  }

  // Belgilangan tovarlarning asosiy rasmi. Eski rasmlar o'chmaydi: "Qaytarish" ularni joyiga qo'yadi.
  function cutMany(ids) {
    const some = ids.map(byId).filter((p) => p?.img).slice(0, 60);
    if (!some.length || !window.UCutout) return;
    if (ids.length > 60) showActionToast(say('Birdaniga 60 tagacha', 'За раз не больше 60'), 'info', 1800);
    window.UCutout.bulk(some.map((p) => ({ id: p.id, url: p.img })), async (chosen) => {
      const old = chosen.map(({ id }) => { const p = byId(id); return { id, img: p.img, thumbImg: p.thumbImg || null }; });
      const put = async (rows) => { const out = []; for (const { id, ...patch } of rows) out.push((await callApi('update_product', { productId: id, patch })).product); return { products: out }; };
      const ok = await run(async () => {
        const rows = [];
        for (const { id, file } of chosen) {
          const done = await productImagePayloadFromSnapshot({ file, preparing: captureAndPrepareImageV2(file, TARGET_PRODUCT_IMAGE_BYTES, 1200, 0.8), url: null }, true);
          rows.push({ id, img: done.img, thumbImg: done.thumbImg });
        }
        return put(rows);
      }, `${chosen.length} ${say('ta rasm almashdi', 'фото обновлено')}`);
      state.picked.clear(); paint();
      if (ok) undoBar(`${chosen.length} ${say('ta rasm almashdi', 'фото обновлено')}`, async () => { await run(() => put(old), say('Qaytarildi', 'Возвращено')); paint(); });
    });
  }

  function menuSheet() {
    const item = (ic, label, fn, note = '') => `<button type="button" class="gd-item" onclick="UGoods.closeSheet();${fn}">${icon(ic)}<span>${label}</span>${note ? `<small>${note}</small>` : ''}</button>`;
    const noPic = getMissingImageQueueItems().length;
    sheet(say('Boshqa amallar', 'Другие действия'), [
      can() ? item('sparkles', say('Ko‘p tovarni birdan kiritish', 'Добавить много товаров'), 'UGoods.openPaste()') : '',
      can() ? item('image-plus', say('Rasmsizlarga rasm qo‘yish', 'Добавить фото'), 'openMissingImageQueue()', noPic || '') : '',
      hasPermission('products.import_export') ? item('file-spreadsheet', 'Excel', 'openExcelImportModal()') : '',
      billzAccessGranted && can() ? item('refresh-cw', 'Billz', `openBillzBrowse('${adminCatParentId || ''}')`) : '',
      can() ? item('percent', say('Chegirmadagilar', 'Со скидкой'), "UGoods.show('SALE')") : '',
      can() ? item('copy', say('Bir xil tovarlar', 'Дубликаты'), 'openDuplicateProductsModal()') : '',
      can() ? item('trash-2', say('Savatcha · 24 soat', 'Корзина · 24 часа'), 'openTrashModal()') : '',
    ].join(''));
  }

  /* ---------- Bitta tahrir oynasi ---------- */

  let ed = null; // { id, pics:[{url,thumb,busy}], colors, sizes, rows:Map, attrs, dirty }
  const vKey = (color, size) => `${color || ''}\u0001${size || ''}`;

  function openEditor(id, preset = {}) {
    if (!can()) return;
    const p = id ? byId(id) : null;
    if (id && !p) return;
    const vars = p ? productVariants(p) : [];
    ed = {
      id: p?.id || null,
      pics: [p?.img, ...(p?.images || [])].filter(Boolean).slice(0, 3).map((url, i) => ({ url, thumb: i === 0 ? p.thumbImg : null })),
      categoryId: p ? p.categoryId : (state.cat && state.cat !== 'NONE' ? state.cat : null), catTouched: !!p,
      base: p ? (p.oldPrice > p.price ? p.oldPrice : p.price) : '', sale: p && p.oldPrice > p.price ? p.price : '',
      colors: [...new Set(vars.map((v) => v.color).filter(Boolean))].map((name) => ({ name, ru: vars.find((v) => v.color === name)?.colorRu || null, img: vars.find((v) => v.color === name && (v.colorImg || v.img))?.colorImg || vars.find((v) => v.color === name)?.img || null })),
      sizes: [...new Set(vars.map((v) => v.size).filter(Boolean))],
      rows: new Map(vars.map((v) => [vKey(v.color, v.size), { ...v, base: Number(v.oldPrice) > Number(v.price) ? Number(v.oldPrice) : Number(v.price ?? p.price), sale: Number(v.oldPrice) > Number(v.price) ? Number(v.price) : '' }])),
      attrs: { ...(p?.attrs || {}) }, src: p, ...preset,
    };
    doc.getElementById('gd-edit')?.remove();
    const el = doc.createElement('div');
    el.id = 'gd-edit';
    el.innerHTML = `<div class="gd-scrim" data-ed="close"></div><form class="gd-panel" autocomplete="off" novalidate>
      <header><button type="button" data-ed="close" aria-label="${say('Yopish', 'Закрыть')}">${icon('x')}</button><h3>${p ? say('Tovar', 'Товар') : say('Yangi tovar', 'Новый товар')}</h3>${p ? `<button type="button" data-ed="more" aria-label="${say('Boshqa amallar', 'Другие действия')}">${icon('ellipsis')}</button>` : '<span></span>'}</header>
      <div class="gd-fields">
        <div class="gd-pics"></div>
        <label class="gd-field"><span>${say('Nomi', 'Название')}</span><input name="name" maxlength="250" value="${esc(p?.name || preset.name || '')}" placeholder="${say('Masalan: Ko‘ylak', 'Например: Рубашка')}"></label>
        <div class="gd-field"><span>${say('Katalog', 'Каталог')}</span><button type="button" class="gd-select" data-ed="cat"></button><div class="gd-hint" hidden></div></div>
        <div class="gd-money">
          <label class="gd-field"><span>${say('Narx', 'Цена')}</span><input name="base" inputmode="numeric" value="${ed.base === '' ? '' : spaced(ed.base)}" placeholder="0"></label>
          <label class="gd-field is-pct"><span>${say('Chegirma', 'Скидка')}</span><input name="pct" inputmode="numeric" placeholder="0"><em>%</em></label>
          <label class="gd-field"><span>${say('Sotuv narxi', 'Со скидкой')}</span><input name="sale" inputmode="numeric" value="${ed.sale === '' ? '' : spaced(ed.sale)}" placeholder="—"></label>
        </div>
        <label class="gd-field gd-one-stock"><span>${say('Qoldiq', 'Остаток')}</span><div class="gd-step"><button type="button" data-ed="minus" aria-label="−">${icon('minus')}</button><input name="stock" inputmode="numeric" value="${p ? p.stock : ''}" placeholder="0"><button type="button" data-ed="plus" aria-label="+">${icon('plus')}</button></div></label>
        <details class="gd-fold gd-vars" ${vars.length ? 'open' : ''}><summary>${say('Rang va o‘lcham', 'Цвет и размер')}<small></small></summary><div class="gd-vars-body"></div></details>
        <details class="gd-fold gd-attrs"><summary>${say('Xususiyatlar', 'Характеристики')}<small></small></summary><div class="gd-attrs-body"></div></details>
        <label class="gd-field"><span>${say('Tavsif', 'Описание')}</span><textarea name="desc" rows="3" maxlength="5000">${esc(p?.desc && p.desc !== p.name ? stripHtmlTags(p.desc) : preset.desc || '')}</textarea></label>
        <div class="gd-toggles">
          <label>${say('Do‘konda ko‘rinsin', 'Показывать в магазине')}<span class="gd-switch"><input type="checkbox" name="visible" ${p?.isVisible === false ? '' : 'checked'}><i></i></span></label>
          <label>${say('Bosh sahifada', 'На главной')}<span class="gd-switch"><input type="checkbox" name="featured" ${p?.isFeatured ? 'checked' : ''}><i></i></span></label>
          <label>${say('Belgi', 'Метка')}<select name="badge"><option value="">${say('Yo‘q', 'Нет')}</option>${Object.entries(PRODUCT_BADGE_LABELS).map(([k, l]) => `<option value="${k}" ${p?.badge === k ? 'selected' : ''}>${tr(l.uz, l.ru)}</option>`).join('')}</select></label>
        </div>
        ${p?.sku ? `<p class="gd-sku">${say('Kod', 'Код')}: ${esc(p.sku)}</p>` : ''}
      </div>
      <footer>${p ? '' : `<button type="button" class="gd-quiet" data-ed="save-next">${say('Saqlash va yana', 'Сохранить и ещё')}</button>`}<button type="submit" class="gd-save">${say('Saqlash', 'Сохранить')}</button></footer>
      <input type="file" id="gd-file" accept="image/*" hidden>
    </form>`;
    doc.body.appendChild(el);
    doc.documentElement.classList.add('gd-lock');
    wireEditor(el);
    paintPics(); paintCat(); paintPct(); paintVars(); paintAttrs();
    safeCreateIcons();
    requestAnimationFrame(() => el.classList.add('is-open'));
    if (!p && matchMedia('(pointer:fine)').matches) el.querySelector('[name="name"]').focus();
    ed.start = snapshot();
  }
  const form = () => doc.querySelector('#gd-edit form');
  const field = (name) => form()?.elements[name];
  const snapshot = () => JSON.stringify([['name', 'base', 'sale', 'stock', 'desc', 'badge'].map((n) => field(n)?.value), field('visible')?.checked, field('featured')?.checked, ed.categoryId, ed.pics.map((x) => x.url || x.preview), ed.colors, ed.sizes, [...ed.rows], ed.attrs]);

  async function closeEditor(force = false) {
    const el = doc.getElementById('gd-edit');
    if (!el) return;
    if (!force && ed.start !== snapshot() && !(await fcConfirm(say('Saqlanmagan', 'Не сохранено'), say('O‘zgarishlar yo‘qoladi. Yopilsinmi?', 'Изменения пропадут. Закрыть?')))) return;
    el.remove(); doc.documentElement.classList.remove('gd-lock'); ed = null;
  }

  function paintPics() {
    const host = form()?.querySelector('.gd-pics'); if (!host) return;
    host.innerHTML = ed.pics.map((x, i) => `<div class="gd-pic${x.busy ? ' is-busy' : ''}${x.failed ? ' is-failed' : ''}"><img src="${esc(x.preview || x.url)}" alt="">${i === 0 ? `<b>${say('Asosiy', 'Главное')}</b>` : `<button type="button" data-ed="pic-main" data-i="${i}" aria-label="${say('Asosiy qilish', 'Сделать главным')}">${icon('star')}</button>`}${x.busy ? '' : `<button type="button" class="is-cut" data-ed="${x.before ? 'pic-uncut' : 'pic-cut'}" data-i="${i}" aria-label="${x.before ? say('Asl rasmni qaytarish', 'Вернуть исходное фото') : say('Fonni kesish', 'Убрать фон')}">${icon(x.before ? 'undo-2' : 'scissors')}</button>`}<button type="button" class="is-x" data-ed="pic-del" data-i="${i}" aria-label="${say('Rasmni olib tashlash', 'Убрать фото')}">${icon('x')}</button></div>`).join('')
      + (ed.pics.length < 3 ? `<button type="button" class="gd-pic is-new" data-ed="pic-add">${icon('image-plus')}<span>${ed.pics.length ? `${ed.pics.length}/3` : say('Rasm', 'Фото')}</span></button>` : '');
    safeCreateIcons();
  }
  // Rasm tanlanishi bilan fonda yuklanadi: "Saqlash" bosilganda kutish deyarli yo'q.
  // before: fon kesilgan rasm o'rniga qo'yiladi, asl rasm "Qaytarish" uchun turadi.
  function addPic(file, target, before) {
    if (!target && !before && ed.pics.length >= 3) return;
    const pic = { preview: URL.createObjectURL(file), busy: true, file, before };
    if (before) { ed.pics.splice(ed.pics.indexOf(before), 1, pic); paintPics(); } else if (!target) { ed.pics.push(pic); paintPics(); }
    const owner = ed;
    pic.ready = (async () => {
      const preparing = captureAndPrepareImageV2(file, TARGET_PRODUCT_IMAGE_BYTES, 1200, 0.8);
      const done = await productImagePayloadFromSnapshot({ file, preparing, url: null }, true);
      pic.url = done.img; pic.thumb = done.thumbImg;
      if (target) target.img = done.img;
    })().catch((e) => { console.error(e); pic.failed = true; showActionToast(say('Rasm yuklanmadi', 'Фото не загружено'), 'error', 2000); }).finally(() => { pic.busy = false; hideActionToast(); if (ed === owner) { if (target) paintVars(); else paintPics(); } });
    if (target) { target.pic = pic; paintVars(); }
    return pic;
  }

  function paintCat() {
    const btn = form()?.querySelector('[data-ed="cat"]'); if (!btn) return;
    btn.innerHTML = `<span>${esc(pathOf(ed.categoryId).join(' › ') || say('Tanlang', 'Выберите'))}</span>${icon('chevron-down')}`;
    const guess = window.ULex?.categoryFor(field('name').value, categories, products), hint = form().querySelector('.gd-hint');
    // Yangi tovarda ishonchli topilsa katalog o'zi tanlanadi; eskisida faqat bitta qatorli taklif.
    if (guess?.sure && !ed.catTouched && guess.id !== ed.categoryId) { ed.categoryId = guess.id; return paintCat(); }
    const show = guess?.sure && (!ed.src || !ed.categoryId) && guess.id !== ed.categoryId && !subtree(guess.id).has(String(ed.categoryId)) && ed.hintOff !== guess.id;
    hint.hidden = !show;
    if (show) hint.innerHTML = `<span>${say('Mos katalog', 'Подходит')}: <b>${esc(pathOf(guess.id).at(-1))}</b></span><button type="button" data-ed="take-cat" data-cat="${guess.id}">${say('Shunga', 'Туда')}</button><button type="button" data-ed="skip-cat" data-cat="${guess.id}" aria-label="${say('Kerak emas', 'Не нужно')}">${icon('x')}</button>`;
    safeCreateIcons();
  }

  function paintPct() {
    const base = num(field('base').value), sale = num(field('sale').value);
    if (doc.activeElement !== field('pct')) field('pct').value = base && sale && sale < base ? Math.round((1 - sale / base) * 100) : '';
  }

  function paintVars() {
    const f = form(); if (!f) return;
    const has = ed.colors.length || ed.sizes.length;
    f.querySelector('.gd-one-stock').hidden = !!has;
    const combos = [];
    for (const c of ed.colors.length ? ed.colors : [{ name: null }]) for (const s of ed.sizes.length ? ed.sizes : [null]) if (c.name || s) combos.push([c, s]);
    const base = num(field('base').value), sale = num(field('sale').value);
    combos.forEach(([c, s]) => { const k = vKey(c.name, s); if (!ed.rows.has(k)) ed.rows.set(k, { color: c.name, size: s, qty: 0, base, sale: sale && sale < base ? sale : '' }); });
    f.querySelector('.gd-vars summary small').textContent = combos.length ? `${combos.length}` : '';
    f.querySelector('.gd-vars-body').innerHTML = `
      <div class="gd-tags"><span>${say('Ranglar', 'Цвета')}</span>${ed.colors.map((c, i) => `<em>${c.pic?.preview || c.img ? `<img src="${esc(c.pic?.preview || c.img)}" alt="">` : ''}${esc(c.name)}<button type="button" data-ed="color-pic" data-i="${i}" aria-label="${say('Rang rasmi', 'Фото цвета')}">${icon('camera')}</button><button type="button" data-ed="color-del" data-i="${i}" aria-label="${say('O‘chirish', 'Удалить')}">${icon('x')}</button></em>`).join('')}<input data-tag="colors" placeholder="${say('Qora', 'Чёрный')} +" maxlength="60" enterkeyhint="done"></div>
      <div class="gd-tags"><span>${say('O‘lchamlar', 'Размеры')}</span>${ed.sizes.map((s, i) => `<em>${esc(s)}<button type="button" data-ed="size-del" data-i="${i}" aria-label="${say('O‘chirish', 'Удалить')}">${icon('x')}</button></em>`).join('')}<input data-tag="sizes" placeholder="M +" maxlength="60" enterkeyhint="done"></div>
      ${combos.length ? `<div class="gd-combos"><div class="is-head"><span></span><small>${say('Narx', 'Цена')}</small><small>${say('Soni', 'Кол-во')}</small></div>${combos.map(([c, s]) => { const r = ed.rows.get(vKey(c.name, s)); return `<div data-key="${esc(vKey(c.name, s))}"><span>${esc([c.name, s].filter(Boolean).join(' · '))}</span><input data-v="price" inputmode="numeric" value="${spaced(r.sale || r.base)}" aria-label="${say('Narx', 'Цена')}"><input data-v="qty" inputmode="numeric" value="${r.qty || 0}" aria-label="${say('Soni', 'Кол-во')}"></div>`; }).join('')}</div>` : ''}`;
    safeCreateIcons();
  }
  function addTag(input) {
    const values = input.value.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean), kind = input.dataset.tag;
    if (!values.length) return;
    for (const v of values) {
      if (kind === 'sizes') { if (!ed.sizes.some((x) => x.toLowerCase() === v.toLowerCase())) ed.sizes.push(v); }
      else if (!ed.colors.some((x) => x.name.toLowerCase() === v.toLowerCase())) ed.colors.push({ name: v, img: null });
    }
    paintVars();
    form().querySelector(`[data-tag="${kind}"]`).focus();
  }

  function paintAttrs() {
    const f = form(); if (!f) return;
    const box = f.querySelector('.gd-attrs'), fields = window.ULex?.fieldsFor(field('name').value, pathOf(ed.categoryId)) || [];
    const own = Object.keys(ed.attrs).filter((k) => !fields.some((x) => x.key === k)).map((key) => ({ key, label: key }));
    const all = [...fields, ...own], filled = all.filter((x) => ed.attrs[x.key]).length;
    box.querySelector('summary small').textContent = filled ? String(filled) : '';
    box.querySelector('.gd-attrs-body').innerHTML = `${all.map((x) => `<label><span>${esc(x.label)}</span><input data-attr="${esc(x.key)}" value="${esc(ed.attrs[x.key] || '')}" maxlength="120" placeholder="${esc(x.sample || '')}" ${x.options ? `list="gd-o-${esc(x.key)}"` : ''}>${x.options ? `<datalist id="gd-o-${esc(x.key)}">${x.options.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}</label>`).join('')}
      <button type="button" class="gd-quiet" data-ed="attr-new">${icon('plus')}${say('O‘z xususiyatim', 'Своя характеристика')}</button>`;
    safeCreateIcons();
  }

  function variantsOut() {
    const out = [];
    for (const c of ed.colors.length ? ed.colors : [{ name: null }]) for (const s of ed.sizes.length ? ed.sizes : [null]) {
      if (!c.name && !s) continue;
      const r = ed.rows.get(vKey(c.name, s)) || {};
      out.push({ size: s, color: c.name, colorRu: c.ru || r.colorRu || null, qty: num(r.qty), sku: r.sku || null, billzProductId: r.billzProductId || null, img: r.img && r.img !== c.img ? r.img : null, colorImg: c.img || null, price: r.sale || r.base, oldPrice: r.sale && r.sale < r.base ? r.base : null });
    }
    return out;
  }

  async function save(next = false) {
    if (ed.saving) return;
    const f = form(), name = field('name').value.trim(), base = num(field('base').value), sale = num(field('sale').value);
    const bad = (el, text) => { el.closest('.gd-field').classList.add('is-bad'); el.focus(); showActionToast(text, 'error', 1800); };
    f.querySelectorAll('.is-bad').forEach((x) => x.classList.remove('is-bad'));
    if (!name) return bad(field('name'), say('Nomini yozing', 'Введите название'));
    if (!base) return bad(field('base'), say('Narxini yozing', 'Введите цену'));
    f.querySelectorAll('[data-tag]').forEach((x) => { if (x.value.trim()) addTag(x); });
    ed.saving = true;
    const btns = f.querySelectorAll('footer button'); btns.forEach((b) => { b.disabled = true; });
    showActionToast(say('Saqlanmoqda…', 'Сохраняется…'), 'saving');
    try {
      await Promise.all([...ed.pics, ...ed.colors.map((c) => c.pic)].map((x) => x?.ready));
      const pics = ed.pics.filter((x) => x.url), variants = variantsOut(), onSale = sale && sale < base;
      const patch = {
        name, desc: field('desc').value.trim() || name, categoryId: ed.categoryId, badge: field('badge').value || null,
        price: onSale ? sale : base, oldPrice: onSale ? base : null,
        img: pics[0]?.url || null, thumbImg: pics[0]?.thumb || null, images: pics.slice(1).map((x) => x.url),
        variants: variants.length ? variants : null, attrs: Object.fromEntries(Object.entries(ed.attrs).filter(([, v]) => String(v || '').trim())),
        isVisible: field('visible').checked, isFeatured: field('featured').checked,
      };
      if (!variants.length) patch.stock = Math.round(num(field('stock').value));
      // Billz'dan kelgan tavsif HTML bo'ladi: oynada toza matn turadi, tegilmasa asli saqlanib qoladi.
      if (ed.src && (ed.src.desc === patch.desc || stripHtmlTags(ed.src.desc || '') === patch.desc)) delete patch.desc;
      const result = await callApi(ed.id ? 'update_product' : 'add_product', ed.id ? { productId: ed.id, patch } : { ...patch });
      upsertLocalProduct(result.product); saveCatalogCache();
      showActionToast(say('Saqlandi', 'Сохранено'), 'success', 1200);
      const keepCat = ed.catTouched ? ed.categoryId : null;
      await closeEditor(true);
      paint();
      if (activePage || currentTab !== 'categories') globalThis.render();
      if (next) openEditor(null, keepCat ? { categoryId: keepCat } : {});
    } catch (e) {
      console.error(e);
      showActionToast(friendlyFail(e), 'error', 2800);
      if (ed) { ed.saving = false; btns.forEach((b) => { b.disabled = false; }); }
    }
  }

  function wireEditor(el) {
    const f = el.querySelector('form');
    f.addEventListener('submit', (e) => { e.preventDefault(); void save(); });
    f.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA') return;
      e.preventDefault();
      if (e.target.dataset.tag) addTag(e.target); else if (matchMedia('(pointer:fine)').matches) void save(); else e.target.blur();
    });
    f.addEventListener('focusout', (e) => { if (e.target.dataset?.tag && e.target.value.trim()) addTag(e.target); });
    let nameTimer = null;
    f.addEventListener('input', (e) => {
      const t = e.target;
      t.closest('.gd-field')?.classList.remove('is-bad');
      if (t.name === 'name') { clearTimeout(nameTimer); nameTimer = setTimeout(() => { if (!ed) return; const found = window.ULex?.valuesIn(t.value) || {}; for (const [k, v] of Object.entries(found)) if (!ed.attrs[k]) ed.attrs[k] = v; paintCat(); paintAttrs(); }, 260); }
      if (['base', 'sale'].includes(t.name)) { const at = t.value.length - t.selectionEnd; t.value = t.value.trim() ? spaced(num(t.value)) : ''; const pos = Math.max(0, t.value.length - at); t.setSelectionRange(pos, pos); }
      if (t.name === 'pct') { const base = num(field('base').value), pct = Math.min(95, num(t.value)); field('sale').value = base && pct ? spaced(Math.round(base * (1 - pct / 100))) : ''; }
      if (t.name === 'base' && num(field('pct').value)) field('sale').value = spaced(Math.round(num(t.value) * (1 - num(field('pct').value) / 100)));
      if (t.name === 'sale') paintPct();
      if (['base', 'pct', 'sale'].includes(t.name) && ed.rows.size) {
        const base = num(field('base').value), sale = num(field('sale').value), prev = ed.lastBase ?? num(ed.base);
        ed.rows.forEach((r) => { if (Number(r.base) === prev || !r.base) r.base = base; r.sale = sale && sale < base ? Math.round(r.base * sale / base) : ''; });
        ed.lastBase = base; paintVars();
      }
      if (t.dataset.v) { const r = ed.rows.get(t.closest('[data-key]').dataset.key); if (t.dataset.v === 'qty') r.qty = num(t.value); else { const v = num(t.value); if (r.sale && v < r.base) r.sale = v; else { r.base = v; r.sale = ''; } } }
      if (t.dataset.attr) ed.attrs[t.dataset.attr] = t.value;
    });
    const file = el.querySelector('#gd-file');
    let target = null;
    file.addEventListener('change', () => { const x = file.files?.[0]; if (x) addPic(x, target); file.value = ''; });
    el.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
    el.addEventListener('drop', (e) => { const files = [...(e.dataTransfer?.files || [])].filter((x) => x.type.startsWith('image/')); if (!files.length) return; e.preventDefault(); files.slice(0, 3 - ed.pics.length).forEach((x) => addPic(x)); });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ed]'); if (!b) return;
      const act = b.dataset.ed, i = Number(b.dataset.i);
      if (act === 'close') void closeEditor();
      else if (act === 'save-next') void save(true);
      else if (act === 'pic-add') { target = null; file.click(); }
      else if (act === 'pic-del') { ed.pics.splice(i, 1); paintPics(); }
      else if (act === 'pic-uncut') { ed.pics.splice(i, 1, ed.pics[i].before); paintPics(); }
      else if (act === 'pic-cut' && window.UCutout) {
        const pic = ed.pics[i], owner = ed, use = (cutFile) => { if (ed === owner && ed.pics.includes(pic)) addPic(cutFile, null, pic); };
        if (pic.file) window.UCutout.open(pic.file, use, true); else void window.UCutout.openUrl(pic.url, use);
      }
      else if (act === 'pic-main') { ed.pics.unshift(ed.pics.splice(i, 1)[0]); paintPics(); }
      else if (act === 'color-pic') { target = ed.colors[i]; file.click(); }
      else if (act === 'color-del') { ed.colors.splice(i, 1); paintVars(); }
      else if (act === 'size-del') { ed.sizes.splice(i, 1); paintVars(); }
      else if (act === 'cat') pickCategory(say('Katalog', 'Каталог'), ed.categoryId, (id) => { ed.categoryId = id; ed.catTouched = true; ed.hintOff = window.ULex?.categoryFor(field('name').value, categories, products)?.id; paintCat(); paintAttrs(); });
      else if (act === 'take-cat') { ed.categoryId = b.dataset.cat; ed.catTouched = true; paintCat(); paintAttrs(); }
      else if (act === 'skip-cat') { ed.hintOff = b.dataset.cat; paintCat(); }
      else if (act === 'plus' || act === 'minus') { const s = field('stock'); s.value = Math.max(0, num(s.value) + (act === 'plus' ? 1 : -1)); }
      else if (act === 'attr-new') { const el2 = sheet(say('Xususiyat nomi', 'Название'), `<label class="gd-field"><input maxlength="40" placeholder="${say('Masalan: Mato', 'Например: Ткань')}"></label><button type="button" class="gd-save">${say('Qo‘shish', 'Добавить')}</button>`); el2.querySelector('.gd-save').addEventListener('click', () => { const k = el2.querySelector('input').value.trim(); closeSheet(); if (k) { ed.attrs[k] = ed.attrs[k] || ''; paintAttrs(); form().querySelector(`[data-attr="${CSS.escape(k)}"]`)?.focus(); } }); }
      else if (act === 'more') {
        const id = ed.id;
        const el2 = sheet(ed.src.name, `<button type="button" class="gd-item" data-m="copy">${icon('copy')}<span>${say('Nusxa olish', 'Дублировать')}</span></button><button type="button" class="gd-item" data-m="history">${icon('history')}<span>${say('Narx tarixi', 'История цен')}</span></button><button type="button" class="gd-item is-red" data-m="del">${icon('trash-2')}<span>${say('O‘chirish', 'Удалить')}</span></button>`);
        el2.addEventListener('click', async (ev) => {
          const m = ev.target.closest('[data-m]')?.dataset.m; if (!m) return;
          closeSheet();
          if (m === 'history') { await closeEditor(true); void openPriceHistoryModal(id); return; }
          if (m === 'del') { await closeEditor(true); void trash([id]); return; }
          const r = await run(() => callApi('duplicate_product', { productId: id }).then((x) => ({ products: [x.product] })), say('Nusxa olindi', 'Скопировано'));
          if (r) { await closeEditor(true); openEditor(r.products[0].id); }
        });
      }
    });
  }

  /* ---------- Bosishlar ---------- */

  let lastPick = null;
  doc.addEventListener('click', (e) => {
    const tick = e.target.closest?.('.gd-tick input');
    if (tick) {
      const id = tick.closest('.gd-row').dataset.id, on = tick.checked;
      // Shift: oraliqdagi hammasi.
      const ids = e.shiftKey && lastPick ? (() => { const all = [...root.querySelectorAll('.gd-row')].map((r) => r.dataset.id), a = all.indexOf(lastPick), b = all.indexOf(id); return all.slice(Math.min(a, b), Math.max(a, b) + 1); })() : [id];
      ids.forEach((x) => { if (on) state.picked.add(x); else state.picked.delete(x); });
      lastPick = id;
      ids.forEach((x) => { const row = root.querySelector(`.gd-row[data-id="${x}"]`); row?.classList.toggle('is-picked', on); const box = row?.querySelector('.gd-tick input'); if (box) box.checked = on; });
      root.classList.toggle('is-picking', state.picked.size > 0);
      const all = root.querySelector('[data-gd="all"]'); if (all) all.textContent = state.picked.size ? say('Bekor qilish', 'Отменить') : say('Belgilash', 'Выбрать');
      paintBar();
      return;
    }
    const b = e.target.closest?.('[data-gd]'); if (!b || b.tagName === 'SELECT') return;
    const act = b.dataset.gd, ids = [...state.picked];
    if (act === 'close') closeSheet();
    else if (act === 'new') openEditor(null);
    else if (act === 'edit') { const id = b.closest('.gd-row').dataset.id; if (state.picking) { b.closest('.gd-row').querySelector('.gd-tick input').click(); return; } openEditor(id); }
    else if (act === 'menu') menuSheet();
    else if (act === 'cat') { state.cat = b.dataset.cat || null; state.limit = PAGE; state.filter = 'ALL'; paint(); }
    else if (act === 'newcat') openAddCategoryChooser();
    else if (act === 'cat-edit') openEditCategoryModal(state.cat, e);
    else if (act === 'cat-move') openMoveCategoryModal(state.cat, e);
    else if (act === 'cat-del') { const parent = categories.find((c) => c.id === state.cat)?.parentId || null, id = state.cat; void deleteCategory(id).then(() => { if (!categories.some((c) => c.id === id)) state.cat = parent; paint(); }); }
    else if (act === 'all') { if (state.picked.size || state.picking) { state.picked.clear(); state.picking = false; } else { state.picking = true; root.classList.add('is-picking'); rows().forEach((p) => state.picked.add(String(p.id))); } paint(); }
    else if (act === 'p-none') { state.picked.clear(); state.picking = false; paint(); }
    else if (act === 'p-move') pickCategory(`${say('Qayerga', 'Куда')} · ${ids.length}`, null, (id) => void moveTo(ids, id));
    else if (act === 'p-sale') saleSheet(ids);
    else if (act === 'p-cut') cutMany(ids);
    else if (act === 'p-show') { const hide = ids.map(byId).some((p) => p && p.isVisible !== false); void run(async () => { const out = []; for (const id of ids) { const p = byId(id); if (!p || (p.isVisible !== false) === !hide) continue; await callApi('toggle_product_visibility', { productId: id, value: !hide }); p.isVisible = !hide; out.push(p); } return {}; }, hide ? say('Yashirildi', 'Скрыто') : say('Ko‘rsatildi', 'Показано')).then(() => { state.picked.clear(); state.picking = false; paint(); }); }
    else if (act === 'p-del') void trash(ids);
  });
  doc.addEventListener('change', async (e) => {
    const t = e.target; if (!t.dataset?.gd) return;
    if (t.dataset.gd === 'filter') { state.filter = t.value; state.limit = PAGE; paint(); }
    if (t.dataset.gd === 'sort') { state.sort = t.value; paint(); }
    if (t.dataset.gd === 'visible') {
      const p = byId(t.closest('.gd-row').dataset.id), value = t.checked;
      p.isVisible = value; t.closest('.gd-row').classList.toggle('is-hidden', !value);
      try { await callApi('toggle_product_visibility', { productId: p.id, value }); saveCatalogCache(); }
      catch (err) { console.error(err); p.isVisible = !value; t.checked = !value; showActionToast(friendlyFail(err), 'error', 1800); paint(); }
    }
  });
  let searchTimer = null;
  doc.addEventListener('input', (e) => { if (e.target.id !== 'gd-search') return; state.q = e.target.value; clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.limit = PAGE; paint(); }, 160); });
  doc.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (doc.getElementById('gd-sheet')) closeSheet(); else if (doc.getElementById('gd-edit')) void closeEditor(); });

  // Kompyuterda qatorni katalog ustiga sudrab tashlash.
  doc.addEventListener('dragstart', (e) => { const row = e.target.closest?.('.gd-row'); if (!row) return; const ids = state.picked.has(row.dataset.id) ? [...state.picked] : [row.dataset.id]; e.dataTransfer.setData('text/x-goods', JSON.stringify(ids)); e.dataTransfer.effectAllowed = 'move'; root.classList.add('is-dragging'); });
  doc.addEventListener('dragend', () => root?.classList.remove('is-dragging'));
  doc.addEventListener('dragover', (e) => { const c = e.target.closest?.('.gd-tree .gd-cat[data-cat]'); root?.querySelectorAll('.is-over').forEach((x) => x !== c && x.classList.remove('is-over')); if (c && c.dataset.cat && e.dataTransfer.types.includes('text/x-goods')) { e.preventDefault(); c.classList.add('is-over'); } });
  doc.addEventListener('drop', (e) => { const c = e.target.closest?.('.gd-tree .gd-cat[data-cat]'), raw = e.dataTransfer?.getData('text/x-goods'); if (!c || !raw) return; e.preventDefault(); void moveTo(JSON.parse(raw), c.dataset.cat === 'NONE' ? null : c.dataset.cat); });

  function sync() { paintBar(); }
  function show(filter) { state.filter = filter; state.cat = null; state.q = ''; if (activePage || currentTab !== 'categories') switchTab('categories'); const s = doc.getElementById('gd-search'); if (s) s.value = ''; paint(); }
  return { render, paint, sync, show, openEditor, openPaste: () => window.UPaste?.open(), closeSheet, sheet, pickCategory, run, pathOf, spaced, inside: (cat, parent) => subtree(parent).has(String(cat)), isOn: can };
})();
