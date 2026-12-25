/* UStorE premium harakatlar: savat zarralari va "Qaytarish", raqam aylanishi,
   yurakchalar, rasm egilishi, kartadan sahifaga o'sish, yuk mashinasi,
   buyurtma qutisi va cheki. Hammasi 1 soniyadan qisqa (buyurtma — 3 s);
   kuchsiz telefonda soddalashadi. Asosiy kodga faqat hodisalar orqali ulanadi. */
(() => {
  'use strict';
  const doc = document;
  const root = doc.documentElement;
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const lite = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 4 || !!navigator.connection?.saveData;
  if (lite) root.classList.add('uc-lite');
  // "Sokin" rejim: egasi tanlasa harakatlar o'chadi.
  const canAnimate = () => !reduced() && doc.body.dataset.ucMotion !== 'calm' && typeof Element.prototype.animate === 'function';

  const theme = (name, fallback) => getComputedStyle(doc.body).getPropertyValue(name).trim() || fallback;
  const state = () => (typeof cart === 'object' && typeof bundleCart === 'object' ? { cart, bundleCart } : null);
  const copy = (map) => Object.fromEntries(Object.entries(map).map(([key, value]) => [key, { ...value }]));
  const escapeText = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const say = (uz, ru) => (typeof tr === 'function' ? tr(uz, ru) : uz);

  /* ---------- Zarrachalar ---------- */
  function shatter(rect) {
    if (!canAnimate() || !rect?.width) return;
    const colors = [theme('--ustore-primary', '#2563eb'), theme('--ustore-accent', '#0ea5e9'), '#cbd5e1', '#94a3b8', '#e2e8f0'];
    const count = lite ? 12 : 34;
    const bits = doc.createDocumentFragment();
    const moves = [];
    for (let i = 0; i < count; i += 1) {
      const bit = doc.createElement('i');
      bit.className = 'uc-shard';
      const x = rect.left + Math.random() * rect.width;
      const y = rect.top + Math.random() * rect.height;
      const size = 4 + Math.random() * 7;
      bit.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${colors[i % colors.length]}`;
      bits.appendChild(bit);
      moves.push([bit, (Math.random() - .5) * 150, 30 + Math.random() * 110, (Math.random() - .5) * 540]);
    }
    doc.body.appendChild(bits);
    moves.forEach(([bit, dx, dy, turn]) => {
      const run = bit.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx * .7}px,${-18 - Math.random() * 22}px) rotate(${turn * .4}deg)`, opacity: 1, offset: .3 },
        { transform: `translate(${dx}px,${dy}px) rotate(${turn}deg) scale(.2)`, opacity: 0 },
      ], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.3,.1,.6,1)' });
      run.onfinish = run.oncancel = () => bit.remove();
    });
  }

  /* ---------- "Qaytarish" (5 soniya) ---------- */
  let undoTimer = 0;
  function hideUndo() {
    clearTimeout(undoTimer);
    doc.getElementById('uc-undo')?.remove();
  }
  function offerUndo(removed) {
    hideUndo();
    const bar = doc.createElement('div');
    bar.id = 'uc-undo';
    bar.className = 'uc-undo';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `<span>${escapeText(say('Savatdan olindi', 'Удалено из корзины'))}</span><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" pathLength="1"/></svg>${escapeText(say('Qaytarish', 'Вернуть'))}</button>`;
    bar.querySelector('button').addEventListener('click', () => {
      removed.forEach(({ kind, key, value }) => {
        const target = kind === 'bundle' ? bundleCart : cart;
        if (!target[key]) target[key] = value;
      });
      try {
        localStorage.setItem(scopedKey('cart'), JSON.stringify(cart));
        saveBundleCart();
      } catch (_) { /* xotira yopiq bo'lsa ham savat ekranda qoladi */ }
      hideUndo();
      updateCartBadge();
      render();
    });
    doc.body.appendChild(bar);
    undoTimer = setTimeout(hideUndo, 5000);
  }

  /* ---------- Savat soni o'zgarishi ---------- */
  const CART_HANDLER = /(?:change\w*CartQty|removeBundleCartItem|addToCart|addVariantToCart|addBundleToCart)\s*\(/;
  const rowFor = (kind, key) => [...doc.querySelectorAll('.uc-cart-row')]
    .find((row) => (kind === 'bundle' ? row.dataset.bundleKey : row.dataset.cartKey) === key);

  function roll(el, down) {
    if (!el || !canAnimate()) return;
    el.classList.remove('uc-roll', 'is-down');
    void el.offsetWidth;
    el.classList.add('uc-roll');
    if (down) el.classList.add('is-down');
  }
  // Plus bosilganda rasm orqasida yana bitta nusxa paydo bo'lib taxlanadi.
  function stack(img) {
    if (!img || !canAnimate() || lite) return;
    const rect = img.getBoundingClientRect();
    if (!rect.width) return;
    const ghost = img.cloneNode();
    ghost.removeAttribute('loading');
    ghost.className = 'uc-ghost';
    Object.assign(ghost.style, {
      left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
      objectFit: 'contain', borderRadius: getComputedStyle(img).borderRadius, background: '#fff',
      boxShadow: '0 8px 18px rgba(15,23,42,.22)',
    });
    doc.body.appendChild(ghost);
    const run = ghost.animate([
      { transform: 'translate(34px,-22px) rotate(12deg)', opacity: 0 },
      { transform: 'translate(12px,-10px) rotate(7deg)', opacity: 1, offset: .45 },
      { transform: 'translate(5px,-4px) rotate(3deg)', opacity: .9, offset: .75 },
      { transform: 'translate(0,0) rotate(0)', opacity: 0 },
    ], { duration: 680, easing: 'cubic-bezier(.2,.9,.25,1)' });
    run.onfinish = run.oncancel = () => ghost.remove();
  }

  function onCartPress(event) {
    const button = event.target.closest?.('[onclick]');
    if (!button || !CART_HANDLER.test(button.getAttribute('onclick'))) return;
    const now = state();
    if (!now) return;
    const before = { cart: copy(now.cart), bundle: copy(now.bundleCart) };
    const row = button.closest('.uc-cart-row');
    const holder = row || button.closest('.fc-product-detail-stepper,.fc-variant-cart-inline,[data-product-card-id]') || button;
    const rect = holder.getBoundingClientRect();
    setTimeout(() => {
      const after = state();
      const removed = [];
      let changed = null;
      [['cart', before.cart, after.cart], ['bundle', before.bundle, after.bundleCart]].forEach(([kind, was, is]) => {
        Object.keys(was).forEach((key) => {
          if (!is[key]) removed.push({ kind, key, value: was[key] });
          else if (is[key].qty !== was[key].qty) changed = { kind, key, down: is[key].qty < was[key].qty };
        });
      });
      if (removed.length) { shatter(rect); offerUndo(removed); return; }
      if (!changed) return;
      const next = rowFor(changed.kind, changed.key);
      if (next) {
        const buttons = next.querySelectorAll('button');
        roll(buttons[buttons.length - 1]?.previousElementSibling, changed.down);
        roll(next.querySelector('p b'), changed.down);
        if (!changed.down) stack(next.querySelector('img'));
      } else {
        const stepper = doc.querySelector('.fc-product-detail-stepper span,.fc-customer-variant-stepper b');
        roll(stepper, changed.down);
        if (!changed.down) stack(doc.querySelector('.fc-product-gallery-slide img'));
      }
    }, 0);
  }

  /* ---------- Yurakcha sochilishi ---------- */
  function onFavoritePress(event) {
    const button = event.target.closest?.('[onclick*="toggleFavorite("],[data-sv="feed-fav"]');
    if (!button || !canAnimate()) return;
    const id = button.dataset.favId || button.dataset.id || /toggleFavorite\('([^']+)'/.exec(button.getAttribute('onclick') || '')?.[1];
    const rect = button.getBoundingClientRect();
    setTimeout(() => {
      if (!id || typeof favoriteProductIds === 'undefined' || !favoriteProductIds.has(id)) return;
      const count = lite ? 5 : 11;
      for (let i = 0; i < count; i += 1) {
        const heart = doc.createElement('i');
        heart.className = 'uc-mini-heart';
        heart.textContent = '♥';
        heart.style.cssText = `left:${rect.left + rect.width / 2 - 7}px;top:${rect.top + rect.height / 2 - 9}px;font-size:${9 + Math.random() * 12}px`;
        doc.body.appendChild(heart);
        const angle = (Math.PI * 2 * i) / count + Math.random() * .5;
        const far = 30 + Math.random() * 40;
        const run = heart.animate([
          { transform: 'translate(0,0) scale(.3)', opacity: 1 },
          { transform: `translate(${Math.cos(angle) * far}px,${Math.sin(angle) * far}px) scale(1.1)`, opacity: 1, offset: .55 },
          { transform: `translate(${Math.cos(angle) * far * 1.25}px,${Math.sin(angle) * far * 1.25 + 26}px) scale(.4)`, opacity: 0 },
        ], { duration: 640 + Math.random() * 200, easing: 'cubic-bezier(.2,.8,.3,1)' });
        run.onfinish = run.oncancel = () => heart.remove();
      }
    }, 0);
  }

  /* ---------- Rasm barmoq/sichqonchaga qarab egiladi ---------- */
  let tilted = null;
  function release() {
    if (!tilted) return;
    tilted.style.transform = '';
    tilted.style.removeProperty('--uc-sheen-on');
    tilted = null;
  }
  function onTilt(event) {
    if (lite || reduced()) return;
    const el = event.target.closest?.('.fc-product-gallery-slide');
    if (el !== tilted) release();
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    tilted = el;
    el.classList.add('uc-tilt');
    el.style.transform = `perspective(800px) rotateY(${(x - .5) * 11}deg) rotateX(${(.5 - y) * 11}deg)`;
    el.style.setProperty('--uc-sheen', `${120 - x * 140}%`);
    el.style.setProperty('--uc-sheen-on', '1');
  }

  /* ---------- Kartadagi rasm mahsulot sahifasiga o'sib o'tadi ---------- */
  function onCardOpen(event) {
    if (!canAnimate() || lite) return;
    if (event.target.closest?.('button:not([data-sv="open"]),input,a')) return;
    const card = event.target.closest?.('[onclick*="handleProductCardClick("],[data-sv="open"]');
    const image = card?.querySelector('img:not([aria-hidden])');
    if (!image) return;
    const from = image.getBoundingClientRect();
    const src = image.currentSrc || image.src;
    if (!from.width || !src) return;
    setTimeout(() => {
      const target = doc.querySelector('.fc-product-detail-page .fc-product-gallery-slide img');
      if (!target) return;
      requestAnimationFrame(() => {
        const to = target.getBoundingClientRect();
        if (!to.width) return;
        const ghost = doc.createElement('img');
        ghost.src = src;
        ghost.alt = '';
        ghost.className = 'uc-ghost';
        Object.assign(ghost.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, objectFit: 'contain', transformOrigin: '0 0' });
        doc.body.appendChild(ghost);
        target.style.visibility = 'hidden';
        const run = ghost.animate([
          { transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`, borderRadius: '18px' },
          { transform: 'none', borderRadius: '0' },
        ], { duration: 380, easing: 'cubic-bezier(.2,.85,.25,1)' });
        run.onfinish = run.oncancel = () => { target.style.visibility = ''; ghost.remove(); };
      });
    }, 0);
  }

  /* ---------- Bepul yetkazishgacha yuk mashinasi ---------- */
  let truckAt = 0;
  function driveTruck() {
    const truck = doc.querySelector('.uc-truck[data-percent]');
    if (!truck || truck.dataset.driven) return;
    truck.dataset.driven = '1';
    const percent = Math.max(0, Math.min(100, Number(truck.dataset.percent) || 0));
    const fill = truck.querySelector('.uc-truck-fill');
    const car = truck.querySelector('.uc-truck-car');
    const place = (value) => {
      fill.style.width = `${value}%`;
      car.style.left = `${Math.max(5, Math.min(95, value))}%`;
    };
    place(truckAt);
    requestAnimationFrame(() => requestAnimationFrame(() => place(percent)));
    truckAt = percent;
  }

  /* ---------- Buyurtma: quti jo'naydi, chek chiqadi ---------- */
  function orderPlaced(order) {
    if (!canAnimate()) return;
    const stage = doc.createElement('div');
    stage.className = 'uc-order-stage';
    stage.setAttribute('aria-hidden', 'true');
    const sum = Number(order?.payableTotal ?? order?.totalPrice) || 0;
    const total = sum > 0 && typeof money === 'function' ? money(sum) : '';
    const number = order?.orderNumber || order?.id || '';
    stage.innerHTML = `<img class="uc-order-box" src="./assets/art/box.webp" alt="">
      <div class="uc-receipt"><b>${escapeText(typeof shopDisplayName === 'function' ? shopDisplayName() : 'UStorE')}</b>
      ${number ? `<p><span>${escapeText(say('Buyurtma', 'Заказ'))}</span><span>#${escapeText(number)}</span></p>` : ''}
      ${total ? `<p><span>${escapeText(say('Jami', 'Итого'))}</span><span>${escapeText(total)}</span></p>` : ''}
      <em>✓ ${escapeText(say('Qabul qilindi', 'Принят'))}</em></div>`;
    const close = () => {
      if (stage.classList.contains('is-leaving')) return;
      stage.classList.add('is-leaving');
      setTimeout(() => stage.remove(), 320);
    };
    stage.addEventListener('click', close);
    doc.body.appendChild(stage);
    setTimeout(close, 3300);
  }

  /* ---------- Do'kon turiga mos ko'rsatuv: sport, kiyim, gul, bolalar ---------- */
  const PRESETS = {
    sport: { art: 'prop-dumbbell', title: ['Eng ko‘p olinadi', 'Хиты продаж'] },
    fashion: { art: 'prop-tshirt', title: ['Ilgich', 'Вешалка'] },
    flowers: { art: 'prop-bouquet', title: ['Bugungi tanlov', 'Выбор дня'] },
    kids: { art: 'prop-teddy', title: ['Quvnoq tanlov', 'Весёлый выбор'] },
  };
  function showcaseProducts(preset) {
    const list = products.filter((p) => productVisibleInCurrentMode(p) && p.stock > 0 && (p.img || p.thumbImg));
    const rank = preset === 'sport'
      ? (a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0)
      : (a, b) => Number(!!b.isFeatured) - Number(!!a.isFeatured) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    return list.sort(rank).slice(0, preset === 'fashion' ? 9 : 8);
  }
  function showcaseItem(p, preset, index) {
    const info = typeof ShopVitrina !== 'undefined' ? ShopVitrina.info(p) : { img: p.thumbImg || p.img, price: p.price };
    const image = `<img src="${escapeText(info.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" draggable="false">`;
    const label = `<small><b>${escapeText(productName(p))}</b><i>${escapeText(money(info.price))}</i></small>`;
    const attrs = `type="button" data-uc-item="${escapeText(p.id)}" style="--i:${index}"`;
    if (preset === 'fashion') {
      return `<button ${attrs} class="uc-hanger${index === 1 ? ' is-turned' : ''}"><svg viewBox="0 0 64 34" aria-hidden="true"><path d="M32 13c0-4 6-3 6-8a6 6 0 0 0-11-2M32 13 6 27c-3 2-2 5 2 5h48c4 0 5-3 2-5z"/></svg><span>${image}</span>${label}</button>`;
    }
    return `<button ${attrs} class="uc-show-card">${preset === 'sport' ? `<em>${index + 1}</em>` : ''}<span>${image}</span>${label}</button>`;
  }
  let showcaseSignature = '';
  function showcase() {
    const preset = doc.body.dataset.ucPreset;
    const grid = doc.getElementById('products-grid');
    const old = doc.getElementById('uc-showcase');
    if (!PRESETS[preset] || !grid || typeof currentTab === 'undefined' || currentTab !== 'home' || activePage || (isAdminMode && isUserAnAdmin)) { old?.remove(); return; }
    const list = showcaseProducts(preset);
    if (list.length < 2) { old?.remove(); return; }
    const signature = `${preset}|${uiLang}|${list.map((p) => p.id).join()}`;
    if (old && signature === showcaseSignature) return;
    showcaseSignature = signature;
    old?.remove();
    const { art, title } = PRESETS[preset];
    const section = doc.createElement('section');
    section.id = 'uc-showcase';
    section.className = `uc-showcase is-${preset} fc-home-default-block`;
    const petals = preset === 'flowers' && !lite && canAnimate() ? `<span class="uc-petals" aria-hidden="true">${'<i></i>'.repeat(9)}</span>` : '';
    section.innerHTML = `${petals}<header><img src="./assets/art/${art}.webp" alt="" width="56" height="56"><h3>${escapeText(say(title[0], title[1]))}</h3></header>
      <div class="uc-rail">${list.map((p, i) => showcaseItem(p, preset, i)).join('')}</div>`;
    const shelfTitle = grid.previousElementSibling?.matches('.sv-h') ? grid.previousElementSibling : grid;
    shelfTitle.before(section);
  }
  // Ilgichda: birinchi bosishda kiyim oldiga buriladi, ikkinchisida sahifasi ochiladi.
  function onShowcasePress(event) {
    const item = event.target.closest?.('[data-uc-item]');
    if (!item) return;
    if (item.classList.contains('uc-hanger') && !item.classList.contains('is-turned')) {
      item.parentElement.querySelectorAll('.is-turned').forEach((el) => el.classList.remove('is-turned'));
      item.classList.add('is-turned');
      const rail = item.parentElement;
      rail.scrollTo({ left: item.offsetLeft - (rail.clientWidth - 150) / 2, behavior: 'smooth' });
      return;
    }
    openProductDetailModal(item.dataset.ucItem);
  }
  doc.addEventListener('click', onShowcasePress);
  doc.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    const item = event.target.closest?.('.uc-hanger');
    if (!item || item.classList.contains('is-turned')) return;
    item.parentElement.querySelectorAll('.is-turned').forEach((el) => el.classList.remove('is-turned'));
    item.classList.add('is-turned');
  });

  doc.addEventListener('click', onCartPress, true);
  doc.addEventListener('click', onFavoritePress, true);
  doc.addEventListener('click', onCardOpen, true);
  doc.addEventListener('pointermove', onTilt, { passive: true });
  doc.addEventListener('pointercancel', release, { passive: true });
  doc.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') release(); }, { passive: true });

  window.UPremium = { afterRender: () => { showcase(); driveTruck(); }, orderPlaced, shatter };
})();
