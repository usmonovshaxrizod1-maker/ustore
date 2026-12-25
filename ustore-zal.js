/* UStorE "Zal" — do'kon ichiga kirish: tovarlar 3D xonaning javonlarida turadi.
 * Chapga-o'ngga surilsa keyingi devor (katalog) buriladi. Holatni faqat o'qiydi;
 * savatga qo'shish va mahsulot sahifasi ilovaning o'z funksiyalari orqali. */
window.UZal = (() => {
  'use strict';

  // Devorda 3 javon ko'rinadi; qolgani pastdan aylanib chiqadi.
  const PER_WALL = 60;
  let root = null;
  let walls = [];
  let current = 0;
  let from = null;
  let moved = false;

  const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const inStock = () => products.filter((p) => productVisibleInCurrentMode(p) && p.stock > 0);
  const esc = (v) => escapeHtml(v ?? '');

  function buildWalls() {
    const list = inStock().sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const out = [];
    const add = (title, items, limit = PER_WALL) => { if (items.length) out.push({ title, items: items.slice(0, limit) }); };
    add(tr('Saralangan', 'Избранное'), [...list.filter((p) => p.isFeatured), ...list.filter((p) => !p.isFeatured)], 18);
    add(tr('Chegirmada', 'Скидки'), list.filter((p) => ShopVitrina.info(p).off > 0));
    const childrenOf = (id) => categories.filter((c) => c.parentId === id).flatMap((c) => [c.id, ...childrenOf(c.id)]);
    categories.filter((c) => !c.parentId)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .forEach((c) => {
        const ids = new Set([c.id, ...childrenOf(c.id)]);
        add(categoryName(c), list.filter((p) => ids.has(p.categoryId)));
      });
    return out.slice(0, 12);
  }

  function itemHtml(p, order) {
    const d = ShopVitrina.info(p);
    return `<button type="button" class="zl-item" data-zl="zoom" data-id="${esc(p.id)}" style="--i:${order}" aria-label="${esc(productName(p))}, ${esc(money(d.price))}">
      <span class="zl-obj"><img src="${esc(d.img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable="false">${d.off ? `<em>-${d.off}%</em>` : ''}</span>
      <span class="zl-tag">${esc(money(d.price))}</span>
    </button>`;
  }

  function wallHtml(wall, index, all) {
    const shelves = [];
    for (let row = 0; row * 3 < wall.items.length; row += 1) {
      const items = wall.items.slice(row * 3, row * 3 + 3);
      shelves.push(`<div class="zl-shelf">${items.map((p, i) => itemHtml(p, Math.min(row * 3 + i, 9))).join('')}<i class="zl-plank" aria-hidden="true"></i></div>`);
    }
    const next = all[index + 1];
    const onward = shelves.length > 3 && next ? `<button type="button" class="zl-onward" data-zl="next">${esc(next.title)} ›</button>` : '';
    return `<section class="zl-wall" data-wall="${index}" aria-label="${esc(wall.title)}"><h3 class="zl-sign">${esc(wall.title)}</h3>
      <div class="zl-scroll${shelves.length < 3 ? ' is-short' : ''}">${shelves.join('')}${onward}</div>
      ${shelves.length > 3 ? '<button type="button" class="zl-more" data-zl="down" aria-label="↓"><i data-lucide="chevrons-down"></i></button>' : ''}</section>`;
  }

  // Tepaga chiqayotgan javon orqaga egilib yo'qoladi, pastdan kelayotgani ko'tariladi.
  function tilt(scroller) {
    const height = scroller.clientHeight;
    const top = scroller.scrollTop;
    scroller.querySelectorAll('.zl-shelf').forEach((shelf) => {
      const size = shelf.offsetHeight || 1;
      const middle = shelf.offsetTop - top + size / 2;
      let k = 0;
      if (middle < size / 2 - 4) k = Math.max(-1, (middle - size / 2) / size);
      else if (middle > height - size / 2 + 4) k = Math.min(1, (middle - (height - size / 2)) / size);
      if (still()) k = 0;
      shelf.style.transform = k ? `perspective(700px) rotateX(${-k * 55}deg) scale(${1 - Math.abs(k) * 0.16})` : '';
      shelf.style.transformOrigin = k < 0 ? '50% 100%' : '50% 0';
      shelf.style.opacity = k ? String(Math.max(0, 1 - Math.abs(k) * 1.1)) : '';
    });
    const more = scroller.parentElement.querySelector('.zl-more');
    if (more) more.classList.toggle('is-end', top + height >= scroller.scrollHeight - 8);
  }
  const activeScroller = () => root?.querySelector(`.zl-wall[data-wall="${current}"] .zl-scroll`);
  const stepDown = (direction = 1) => {
    const scroller = activeScroller();
    scroller?.scrollBy({ top: direction * (scroller.querySelector('.zl-shelf')?.offsetHeight || 160), behavior: still() ? 'auto' : 'smooth' });
  };

  // Har bir devor joriy devorga nisbatan qayerda turishi: kub aylanayotgandek.
  function place(drag = 0) {
    root.querySelectorAll('.zl-wall').forEach((wall) => {
      const d = Number(wall.dataset.wall) - current - drag;
      const far = Math.abs(d);
      wall.style.visibility = far > 1.4 ? 'hidden' : 'visible';
      wall.style.opacity = String(Math.max(0, 1 - far * 0.7));
      wall.style.transform = `translate3d(${d * 96}%,0,${-far * 240}px) rotateY(${-d * 50}deg)`;
      wall.inert = far > 0.5;
    });
  }

  function go(index) {
    current = Math.max(0, Math.min(walls.length - 1, index));
    root.classList.remove('is-dragging');
    place();
    root.querySelectorAll('.zl-chip').forEach((chip, i) => {
      chip.classList.toggle('is-on', i === current);
      if (i === current) chip.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
    });
    root.querySelector('[data-zl="prev"]').disabled = current === 0;
    root.querySelector('[data-zl="next"]').disabled = current === walls.length - 1;
  }

  const cartTotal = () => [...Object.values(cart), ...Object.values(bundleCart)].reduce((sum, item) => sum + (Number(item.qty) || 0), 0);

  function sync() {
    if (!root) return;
    const count = cartTotal();
    const badge = root.querySelector('.zl-cart em');
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  function closeZoom() {
    const zoom = root?.querySelector('.zl-zoom');
    if (!zoom) return;
    zoom.classList.add('is-leaving');
    setTimeout(() => zoom.remove(), still() ? 0 : 240);
  }

  // Tovar javondan olinib, oldinga "uchib" keladi.
  function zoom(button) {
    const p = products.find((item) => String(item.id) === button.dataset.id);
    if (!p) return;
    root.querySelector('.zl-zoom')?.remove();
    const d = ShopVitrina.info(p);
    const el = document.createElement('div');
    el.className = 'zl-zoom';
    el.innerHTML = `<button type="button" class="zl-dim" data-zl="unzoom" aria-label="${tr('Yopish', 'Закрыть')}"></button>
      <article class="zl-card" data-sv-item role="dialog" aria-label="${esc(productName(p))}">
        <button type="button" class="zl-x" data-zl="unzoom" aria-label="${tr('Yopish', 'Закрыть')}">×</button>
        <div class="zl-card-pic"><img src="${esc(d.img)}" alt="" referrerpolicy="no-referrer"></div>
        <h4>${esc(productName(p))}</h4>
        <p><b>${esc(money(d.price))}</b>${d.off ? `<s>${esc(money(d.oldPrice))}</s><em>-${d.off}%</em>` : ''}</p>
        <div class="zl-card-actions">
          ${d.variants
    ? `<button type="button" class="zl-primary" data-zl="detail" data-id="${esc(p.id)}">${tr('Tanlash', 'Выбрать')}</button>`
    : `<button type="button" class="zl-primary" data-sv="add" data-id="${esc(p.id)}">${tr('Savatga', 'В корзину')}</button>`}
          <button type="button" class="zl-ghost" data-zl="detail" data-id="${esc(p.id)}">${tr('Batafsil', 'Подробнее')}</button>
        </div>
      </article>`;
    root.appendChild(el);
    const card = el.querySelector('.zl-card');
    const source = button.querySelector('.zl-obj').getBoundingClientRect();
    const target = card.querySelector('.zl-card-pic').getBoundingClientRect();
    if (!still() && card.animate && target.width) {
      const dx = source.left + source.width / 2 - (target.left + target.width / 2);
      const dy = source.top + source.height / 2 - (target.top + target.height / 2);
      card.animate([
        { transform: `translate(${dx}px,${dy}px) scale(${source.width / target.width}) rotateY(-24deg)`, opacity: 0.4 },
        { transform: 'none', opacity: 1 },
      ], { duration: 520, easing: 'cubic-bezier(.2,1.15,.3,1)' });
    }
    el.querySelector('.zl-primary').focus({ preventScroll: true });
  }

  function onClick(event) {
    const el = event.target.closest('[data-zl],[data-sv="add"]');
    if (!el) return;
    // Surib bo'lgandan keyingi "bosish" tovarni ochib yubormasin.
    if (moved) { moved = false; return; }
    if (el.dataset.sv === 'add') { setTimeout(() => { closeZoom(); sync(); }, 450); return; }
    const { zl, id } = el.dataset;
    if (zl === 'close') close();
    else if (zl === 'prev') go(current - 1);
    else if (zl === 'next') go(current + 1);
    else if (zl === 'down') stepDown();
    else if (zl === 'wall') go(Number(el.dataset.i));
    else if (zl === 'cart') { close(); switchTab('cart'); }
    else if (zl === 'zoom') zoom(el);
    else if (zl === 'unzoom') closeZoom();
    else if (zl === 'detail') { close(); openProductDetailModal(id); }
  }

  function onDown(event) {
    if (event.target.closest('.zl-zoom,.zl-chips,.zl-bar')) return;
    from = { x: event.clientX, y: event.clientY, id: event.pointerId };
    moved = false;
  }
  function onMove(event) {
    if (!from || event.pointerId !== from.id) return;
    const dx = event.clientX - from.x;
    if (!moved && (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(event.clientY - from.y))) return;
    moved = true;
    root.classList.add('is-dragging');
    let drag = -dx / root.clientWidth;
    // Chekkada qarshilik: xona cho'zilib, qaytadi.
    if ((current === 0 && drag < 0) || (current === walls.length - 1 && drag > 0)) drag *= 0.25;
    place(drag);
  }
  function onUp(event) {
    if (!from || event.pointerId !== from.id) return;
    const dx = event.clientX - from.x;
    from = null;
    if (!moved) return;
    go(current + (dx < -50 ? 1 : dx > 50 ? -1 : 0));
    setTimeout(() => { moved = false; }, 60);
  }

  function onKey(event) {
    if (event.key === 'Escape') { if (root.querySelector('.zl-zoom')) closeZoom(); else close(); }
    else if (event.key === 'ArrowLeft') go(current - 1);
    else if (event.key === 'ArrowRight') go(current + 1);
    else if (event.key === 'ArrowDown') stepDown(1);
    else if (event.key === 'ArrowUp') stepDown(-1);
  }

  function open() {
    close(true);
    walls = buildWalls();
    if (!walls.length) return false;
    current = 0;
    root = document.createElement('div');
    root.className = 'zl';
    root.innerHTML = `
      <div class="zl-light" aria-hidden="true"></div>
      <header class="zl-bar">
        <button type="button" class="zl-round" data-zl="close" aria-label="${tr('Yopish', 'Закрыть')}">×</button>
        <span><small>${esc(shopDisplayName())}</small><b>${tr('Zal', 'Зал')}</b></span>
        <button type="button" class="zl-round zl-cart" data-zl="cart" aria-label="${tr('Savatcha', 'Корзина')}"><i data-lucide="shopping-bag"></i><em hidden></em></button>
      </header>
      <div class="zl-stage">
        <div class="zl-floor" aria-hidden="true"></div>
        <div class="zl-room">${walls.map(wallHtml).join('')}</div>
        <button type="button" class="zl-arrow is-prev" data-zl="prev" aria-label="${tr('Oldingi', 'Назад')}">‹</button>
        <button type="button" class="zl-arrow is-next" data-zl="next" aria-label="${tr('Keyingi', 'Вперёд')}">›</button>
      </div>
      <nav class="zl-chips">${walls.map((w, i) => `<button type="button" class="zl-chip" data-zl="wall" data-i="${i}">${esc(w.title)}</button>`).join('')}</nav>`;
    root.addEventListener('click', onClick);
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(root);
    document.body.classList.add('zl-open');
    root.querySelectorAll('.zl-scroll').forEach((scroller) => {
      let frame = 0;
      scroller.addEventListener('scroll', () => {
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; tilt(scroller); });
      }, { passive: true });
      tilt(scroller);
    });
    go(0);
    sync();
    window.safeCreateIcons?.();
    return true;
  }

  function close(instant) {
    if (!root) return;
    const el = root;
    root = null;
    from = null;
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('zl-open');
    if (instant === true || still()) { el.remove(); return; }
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 260);
  }

  return { open, close, sync, isOpen: () => !!root };
})();
