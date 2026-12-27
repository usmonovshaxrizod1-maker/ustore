/* UStorE: mijoz tomoni (hamma ko'rinish uchun bitta asos).
   Bosh sahifa ustore-homes.js'da, tashqi ko'rinish ustore-ui.css va ustore-skins.css'da.
   Savat, buyurtma va hisob ustore-shop-app.js'dagi mavjud funksiyalar bilan ishlaydi. */
window.UBuyer = (() => {
  'use strict';
  const doc = document, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const say = (uz, ru) => tr(uz, ru), esc = (v) => escapeHtml(v ?? '');
  const PATHS = {
    menu: 'M4 7h16M4 12h16M4 17h10', pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z', truck: 'M3 6h11v10H3zM14 9.5h4l3 3.4V16h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
    up: 'M12 19V5M5.5 11.5 12 5l6.5 6.5', home: 'M3 10.6 12 3l9 7.6V20a1 1 0 0 1-1 1h-5v-6.5H9V21H4a1 1 0 0 1-1-1z', grid: 'M4 4h6.4v6.4H4zM13.6 4H20v6.4h-6.4zM4 13.6h6.4V20H4zM13.6 13.6H20V20h-6.4z', bag: 'M5.2 8h13.6l1 12a1 1 0 0 1-1 1H5.2a1 1 0 0 1-1-1zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5', box: 'M12 3 4 7.2v9.6L12 21l8-4.2V7.2zM4 7.2l8 4.2 8-4.2M12 11.4V21', user: 'M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4M4 20.6a8 8 0 0 1 16 0', search: 'M11 18.2a7.2 7.2 0 1 0 0-14.4 7.2 7.2 0 0 0 0 14.4M20.5 20.5l-4.3-4.3', heart: 'M12 20.6 4.2 13a5.1 5.1 0 0 1 7.1-7.3l.7.7.7-.7A5.1 5.1 0 0 1 19.8 13z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6 6 18', back: 'M19 12H5M11.5 5.5 5 12l6.5 6.5', next: 'M9 5l7 7-7 7', share: 'M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5', bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4', check: 'M5 12.5l4.5 4.5L19 7.5', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M9 19.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7.5V12l3 2', star: 'm12 3.4 2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.9l-5.3 2.9 1.1-6L3.4 9.7l6-.8z', gift: 'M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM3 7.5h18V11H3zM12 7.5V21M12 7.5S11 3 8.2 3a2.2 2.2 0 0 0 0 4.5zM12 7.5S13 3 15.8 3a2.2 2.2 0 0 1 0 4.5z', trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 14h9l1-14', phone: 'M5 3.5h4l1.6 4.6-2.3 1.7a12 12 0 0 0 5.9 5.9l1.7-2.3 4.6 1.6v4a1.5 1.5 0 0 1-1.6 1.5A17 17 0 0 1 3.5 5 1.5 1.5 0 0 1 5 3.5', swipe: 'M8 9 5 12l3 3M16 9l3 3-3 3M5 12h14', repeat: 'M4 11a7 7 0 0 1 12-4.5L19 9M19 4v5h-5M20 13a7 7 0 0 1-12 4.5L5 15M5 20v-5h5' };
  const ico = (n, cls = '') => `<svg class="u-i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n] || PATHS.box}"/></svg>`;
  const admin = () => isAdminMode && isUserAnAdmin;
  const isOn = () => !admin() && typeof UUI !== 'undefined';
  const style = () => { const s = shopStyle || {}; return { ...s, ui: s.ui || 'hozirgi', home: s.home || 'klassik' }; };
  // Eski do'kon hali ko'rinish tanlamagan bo'lsa, o'zining hozirgi ranglari saqlanadi.
  const ownColors = () => { if (shopStyle?.palette) return null; const c = designColorsWithDefaults(designSettings.colors, designSettings.themeId); return { id: 'saved', p: c.primary, on: c.buttonText || UUI.onColor(c.primary), a: c.accent, bg: c.pageBg, card: c.cardBg, text: c.text, mute: c.mutedText && UUI.ratio(c.mutedText, c.cardBg) >= 4 ? c.mutedText : c.secondaryText, line: c.border }; };

  /* ================= Ma'lumot ================= */

  function info(p) {
    const vars = productVariants(p), v = vars.length ? (defaultVariantSelection(p)?.variant || canonicalFallbackVariant(p)) : null;
    const price = v ? variantPrice(p, v.size, v.color) : p.price, old = v ? Number(v.oldPrice ?? v.old_price) || null : p.oldPrice;
    const full = v ? variantDisplayImage(p, v.size, v.color) : (p.img || p.thumbImg || ''), hasImg = !!full && full !== FALLBACK_IMG;
    const range = vars.length ? productPriceRange(p) : null;
    return { img: hasImg ? (full === p.img && p.thumbImg ? p.thumbImg : full) : '', full: hasImg ? full : '', price: Number(price) || 0, old: old > price ? old : 0, off: old > price ? Math.round((1 - price / old) * 100) : 0, from: !!range && range.max > range.min, kinds: vars.length };
  }
  const visible = () => products.filter((p) => p.status !== 'DELETED' && p.isVisible !== false);
  const cash = (v) => `${spaced(v)} <small>${say('so‘m', 'сум')}</small>`;
  const spaced = (v) => String(Math.round(Number(v) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const kids = (id) => categories.filter((c) => String(c.parentId || '') === String(id || '')).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const subtree = (id) => { const out = new Set([String(id)]); let grew = true; while (grew) { grew = false; for (const c of categories) if (c.parentId && out.has(String(c.parentId)) && !out.has(String(c.id))) { out.add(String(c.id)); grew = true; } } return out; };
  // Katalogning surati: o'z rasmi, bo'lmasa ichidagi birinchi tovar rasmi. Bo'sh kataloglar ko'rsatilmaydi.
  // Hali ochilmagan do'kon: nomi, "tez orada" va aloqa.
  function closed(host) {
    const c = shopContact || {}, tg = commerce.guestSocialUrl(c.telegram, 'telegram'), ig = commerce.guestSocialUrl(c.instagram, 'instagram'), phone = String(c.phone || '').replace(/[^\d+]/g, '');
    host.innerHTML = `<section class="u-soon">${shopLogoSquareUrl || shopLogoUrl ? `<img src="${esc(shopLogoSquareUrl || shopLogoUrl)}" alt="">` : ''}<h1>${esc(c.name || say('Do‘kon', 'Магазин'))}</h1><p>${say('Tez orada ochiladi', 'Скоро открытие')}</p><div>${phone.length > 4 ? `<a href="tel:${esc(phone)}">${esc(c.phone)}</a>` : ''}${tg ? `<a href="${esc(tg)}" target="_blank" rel="noopener">Telegram</a>` : ''}${ig ? `<a href="${esc(ig)}" target="_blank" rel="noopener">Instagram</a>` : ''}</div></section>`;
  }
  let catCache = { key: '', list: [] };
  function cats(parent = null) {
    const list = visible(), key = `${rev()}|${parent || ''}|${uiLang}`;
    if (catCache.key === key) return catCache.list;
    const out = kids(parent).map((c) => { const ids = subtree(c.id), inside = list.filter((p) => ids.has(String(p.categoryId))); const best = inside.filter((p) => p.stock > 0 && info(p).img); return { c, id: c.id, name: categoryName(c), count: inside.length, img: c.iconType === 'image' && c.iconUrl ? c.iconUrl : best.length ? info(best[0]).img : '', items: inside }; }).filter((x) => x.count);
    catCache = { key, list: out }; return out;
  }
  const rev = () => { let h = products.length * 31 + categories.length; for (const p of products) h = (h * 33 + (p.price | 0) + (p.stock | 0) * 7 + (p.isVisible === false ? 1 : 0) + (p.isFeatured ? 3 : 0)) | 0; return h; };
  const byNew = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  // Bosh sahifalar uchun tayyor ro'yxatlar.
  function data() {
    const all = visible().sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)), ready = all.filter((p) => p.stock > 0), pic = ready.filter((p) => info(p).img);
    const featured = pic.filter((p) => p.isFeatured), sale = pic.filter((p) => info(p).off).sort((a, b) => info(b).off - info(a).off), fresh = pic.slice().sort(byNew), top = pic.slice().sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    const now = Date.now(), deals = (marketingCampaigns || []).filter((c) => ['PROMOTION', 'BUNDLE'].includes(c.kind) && c.isActive !== false && (!c.endsAt || Date.parse(c.endsAt) > now) && (!c.startsAt || Date.parse(c.startsAt) <= now) && !(c.usageLimit && Number(c.usedCount) >= Number(c.usageLimit)));
    // Egasi tanlaganlari birinchi; kam bo'lsa ko'p sotilganlar bilan to'ldiriladi.
    const pickList = (n, ...lists) => { const seen = new Set(), out = []; for (const l of lists) for (const p of l) if (!seen.has(p.id) && out.length < n) { seen.add(p.id); out.push(p); } return out; };
    return { all, ready, pic, featured, sale, fresh, top, deals, cats: cats(), banners: activeBanners || [], pickList, best: (n) => pickList(n, featured, top, fresh, ready, all) };
  }

  /* ================= Umumiy bo'laklar ================= */

  const pic = (src, size = 300, eager = false) => (src ? `<img src="${esc(src)}" alt="" width="${size}" height="${size}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false" referrerpolicy="no-referrer" onerror="this.closest('.u-pic,.u-shot')?.classList.add('is-none');this.remove()">` : `<span class="u-none">${ico('box')}</span>`);
  const inCart = (id) => totalCartQtyForProduct(id);
  const buyHtml = (p, wide = false) => {
    if (!(p.stock > 0)) return `<button type="button" class="u-add is-wait" data-u="notify" data-id="${esc(p.id)}" aria-label="${say('Kelganda xabar bering', 'Сообщить о поступлении')}">${ico('bell')}${wide ? `<span>${say('Kelganda xabar bering', 'Сообщить о поступлении')}</span>` : ''}</button>`;
    const n = inCart(p.id);
    return n ? `<div class="u-step" role="group" aria-label="${say('Savatdagi soni', 'Количество в корзине')}"><button type="button" data-u="less" data-id="${esc(p.id)}" aria-label="−1">${ico('minus')}</button><b>${n}</b><button type="button" data-u="more" data-id="${esc(p.id)}" aria-label="+1">${ico('plus')}</button></div>`
      : `<button type="button" class="u-add" data-u="more" data-id="${esc(p.id)}" aria-label="${say('Savatga', 'В корзину')}">${ico('plus')}${wide ? `<span>${say('Savatga', 'В корзину')}</span>` : `<span class="u-add-word">${say('Savatga', 'В корзину')}</span>`}</button>`;
  };
  const priceHtml = (d) => `<span class="u-price"><b>${d.from ? `<i>${say('', 'от')}</i>` : ''}${cash(d.price)}${d.from ? `<i>${say('dan', '')}</i>` : ''}</b>${d.old ? `<s>${spaced(d.old)}</s>` : ''}</span>`;
  const liked = (id) => (guest() ? guestLikes().includes(String(id)) : favoriteProductIds.has(id));
  const likeHtml = (p) => `<button type="button" class="u-like${liked(p.id) ? ' is-on' : ''}" data-u="like" data-id="${esc(p.id)}" aria-pressed="${liked(p.id)}" aria-label="${say('Yoqdi', 'Нравится')}">${ico('heart')}</button>`;
  function card(p, { eager = false, n = 0, cls = '' } = {}) {
    const d = info(p);
    const tag = d.off ? `<em class="u-tag is-off">−${d.off}%</em>` : p.badge ? `<em class="u-tag">${esc(productBadgeLabel(p.badge))}</em>` : '';
    return `<article class="u-card ${cls}${p.stock > 0 ? '' : ' is-out'}" data-id="${esc(p.id)}">${n ? `<span class="u-num">${n}</span>` : ''}<button type="button" class="u-pic" data-u="open" data-id="${esc(p.id)}" aria-label="${esc(productName(p))}">${pic(d.img, 300, eager)}</button>${tag}${likeHtml(p)}<div class="u-info" data-u="open" data-id="${esc(p.id)}"><b class="u-name">${esc(productName(p))}</b>${window.UReviews?.star(p.id) || ''}${priceHtml(d)}</div><div class="u-buy" data-buy="${esc(p.id)}">${buyHtml(p)}</div></article>`;
  }
  const grid = (list, opt) => `<div class="u-grid">${list.map((p, i) => card(p, { ...opt, eager: opt?.eager && i < 4 })).join('')}</div>`;
  const rail = (list) => `<div class="u-rail">${list.map((p) => card(p)).join('')}</div>`;
  const head = (title, act = '', word = say('Hammasi', 'Все')) => `<div class="u-h"><h2>${title}</h2>${act ? `<button type="button" ${act}>${word}${ico('next')}</button>` : ''}</div>`;
  const catTile = (x) => `<button type="button" class="u-cat" data-u="cat" data-id="${esc(x.id)}"><span class="u-shot">${x.img ? pic(x.img, 120) : `<span class="u-cat-ico">${categoryIconMarkup(x.c)}</span>`}</span><b>${esc(x.name)}</b><small>${x.count}</small></button>`;

  /* ================= Qobiq: tepa va pastki menyu ================= */

  const TABS = () => [['home', 'home', say('Bosh sahifa', 'Главная')], ['categories', 'grid', say('Katalog', 'Каталог')], ['cart', 'bag', say('Savat', 'Корзина')], ['orders', 'box', say('Buyurtma', 'Заказы')], ['profile', 'user', say('Profil', 'Профиль')]];
  const cartCount = () => Object.values(cart).reduce((n, x) => n + (Number(x.qty) || 0), 0) + Object.values(bundleCart).reduce((n, x) => n + (Number(x.qty) || 0), 0);
  // Header har ko'rinishda har xil: ustore-head.js
  const navHtml = () => `<span class="u-nav-spot" aria-hidden="true"></span>${TABS().map(([k, i, l]) => `<button type="button" data-u="tab" data-tab="${k}"><span>${ico(i)}${k === 'cart' ? '<i class="u-count" hidden></i>' : ''}</span><b>${l}</b></button>`).join('')}`;
  // Admin tanlash oynasi uchun: do'konning haqiqiy tovarlari bilan to'liq ekran. Tovar bo'lmasa namuna.
  const DEMO = [['Quloqchin', 'Наушники', 'prop-headphones', 349000, 429000], ['Atir', 'Духи', 'prop-perfume', 280000], ['Futbolka', 'Футболка', 'prop-tshirt', 119000], ['Ayiqcha', 'Мишка', 'prop-teddy', 95000, 120000], ['Guldasta', 'Букет', 'prop-bouquet', 210000], ['Gantel', 'Гантель', 'prop-dumbbell', 160000]];
  function sample(st, { full = true } = {}) {
    const keep = [products, categories]; if (visible().filter((p) => info(p).img).length < 4) {
      categories = DEMO.slice(0, 4).map((d, i) => ({ id: `demo-c${i}`, name: d[0], nameUz: d[0], nameRu: d[1], parentId: null, sortOrder: i, isVisible: true }));
      products = DEMO.map((d, i) => ({ id: `demo-${i}`, name: d[0], nameUz: d[0], nameRu: d[1], img: `./assets/art/${d[2]}.webp`, thumbImg: `./assets/art/${d[2]}.webp`, images: [], price: d[3], oldPrice: d[4] || null, stock: 9, soldCount: 9 - i, categoryId: `demo-c${i % 4}`, isVisible: true, isFeatured: true, status: 'ACTIVE', variants: [], sizes: [], colors: [], sortOrder: i }));
    }
    try {
      const id = UUI.homeFor(st), html = window.UHomes.html(id, data(), st);
      return `<header id="u-top" class="t-${UUI.get(st?.ui).id}">${window.UHead.html(UUI.get(st?.ui).id)}</header><div class="u-page u-home is-${id}">${full ? html : html.split('</section>').slice(0, 2).join('</section>') + '</section>'}</div><nav id="u-nav" style="--at:0">${navHtml().replace('data-tab="home"', 'data-tab="home" class="is-on"')}</nav>`;
    } finally { [products, categories] = keep; }
  }
  function shell() {
    const on = isOn(); doc.body.classList.toggle('u-on', on);
    if (!on) { if (typeof UUI !== 'undefined') { if (admin()) UUI.admin(style(), ownColors()); else UUI.clear(); } $('#u-top')?.remove(); $('#u-nav')?.remove(); $('#u-product')?.remove(); window.UHall?.float?.(false); return; }
    UUI.apply(style(), ownColors());
    const skin = UUI.get(style()?.ui).id, sig = [skin, uiLang, shopLogoUrl, shopDisplayName(), isUserAnAdmin, window.UHead.sign()].join('|');
    let top = $('#u-top');
    if (!top || top.dataset.sig !== sig) {
      const fresh = doc.createElement('header'); fresh.id = 'u-top'; fresh.dataset.sig = sig;
      fresh.className = `t-${skin}`; fresh.innerHTML = window.UHead.html(skin);
      if (top) top.replaceWith(fresh); else doc.body.prepend(fresh); top = fresh;
      $('#u-nav')?.remove();
    }
    let nav = $('#u-nav');
    if (!nav) { nav = doc.createElement('nav'); nav.id = 'u-nav'; nav.setAttribute('aria-label', say('Pastki menyu', 'Нижнее меню')); nav.innerHTML = navHtml(); doc.body.append(nav); }
    const at = TABS().findIndex((t) => t[0] === currentTab);
    $$('#u-top .t-row [data-id]').forEach((b) => b.classList.toggle('is-on', currentTab === 'categories' && !activePage && String(cata.id) === b.dataset.id));
    $$('#u-nav [data-tab], #u-top [data-tab]:not(.u-brand,.t-hi)').forEach((b) => { const is = b.dataset.tab === currentTab; b.classList.toggle('is-on', is); if (is) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    nav.style.setProperty('--at', at < 0 ? 0 : at);
    count(); window.UHead.start(); window.UHall?.float?.(currentTab === 'home' && !activePage && products.length > 0);
    if (authReady && window.UReviews) (window.requestIdleCallback || setTimeout)(() => window.UReviews.load());
  }
  let lastCount = 0;
  function count() {
    const n = cartCount();
    $$('.u-count').forEach((el) => { el.hidden = !n; el.textContent = n > 99 ? '99+' : n; if (n > lastCount && !UUI.lite) { el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop'); } });
    lastCount = n; window.UHead?.sum();
  }
  // Savat o'zgarganda sahifa qayta chizilmaydi: faqat tugmalar almashadi.
  function syncBuys(root = doc) {
    $$('[data-buy]', root).forEach((el) => { const p = products.find((x) => String(x.id) === el.dataset.buy); if (!p) return; const n = p.stock > 0 ? inCart(p.id) : -1; if (el.dataset.n === String(n)) return; const first = el.dataset.n === undefined; el.dataset.n = n; if (first && !n && $('.u-add:not(.is-wait)', el)) return; el.innerHTML = buyHtml(p, el.classList.contains('is-wide')); });
    $$('.u-like[data-id]', root).forEach((b) => { const is = liked(products.find((x) => String(x.id) === b.dataset.id)?.id ?? b.dataset.id); b.classList.toggle('is-on', is); b.setAttribute('aria-pressed', is); });
    count();
  }

  /* ================= Yoqqanlar (mehmon uchun shu telefonda) ================= */

  const guest = () => !authReady || !!(browserBridge && !browserBridge.authenticated);
  const guestLikes = () => { try { return JSON.parse(localStorage.getItem(scopedKey('guest-likes')) || '[]'); } catch (_) { return []; } };
  function like(id) {
    const p = products.find((x) => String(x.id) === String(id)); if (!p) return;
    if (guest()) { const l = guestLikes(), at = l.indexOf(String(id)); if (at < 0) l.unshift(String(id)); else l.splice(at, 1); localStorage.setItem(scopedKey('guest-likes'), JSON.stringify(l.slice(0, 200))); syncBuys(); return; }
    const was = favoriteProductIds.has(p.id); if (was) favoriteProductIds.delete(p.id); else favoriteProductIds.add(p.id); syncBuys();
    callApi('toggle_favorite', { productId: p.id }).catch(() => { if (was) favoriteProductIds.add(p.id); else favoriteProductIds.delete(p.id); syncBuys(); note(say('Saqlanmadi', 'Не сохранено')); });
  }
  // Mehmon hisobiga kirsa, shu telefonda yoqtirganlari hisobiga o'tadi.
  let moved = false;
  function moveLikes() {
    if (moved || guest() || !favoritesLoaded) return; moved = true;
    const l = guestLikes().filter((id) => products.some((p) => String(p.id) === id) && ![...favoriteProductIds].some((x) => String(x) === id));
    localStorage.removeItem(scopedKey('guest-likes'));
    for (const id of l) { const p = products.find((x) => String(x.id) === id); favoriteProductIds.add(p.id); callApi('toggle_favorite', { productId: p.id }).catch(() => {}); }
  }

  /* ================= Savatga qo'shish ================= */

  let noteTimer;
  function note(text, act = '') { let el = $('#u-note'); if (!el) { el = doc.createElement('div'); el.id = 'u-note'; el.setAttribute('role', 'status'); doc.body.append(el); } el.innerHTML = `<span>${esc(text)}</span>${act}`; el.classList.add('is-on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => el.classList.remove('is-on'), 2600); }
  const saveCart = () => { localStorage.setItem(scopedKey('cart'), JSON.stringify(cart)); updateCartBadge(); syncBuys(); if (currentTab === 'cart' && !activePage) render(); };
  function setQty(p, size, color, qty) {
    const key = cartKey(p.id, size, color), max = productVariants(p).length ? variantQty(p, size, color) : p.stock;
    if (qty > max) { note(say(`Omborda ${max} ta bor`, `На складе ${max} шт.`)); return false; }
    if (qty <= 0) delete cart[key]; else if (cart[key]) cart[key].qty = qty; else cart[key] = { productId: p.id, size: size || null, color: color || null, qty, addedAt: new Date().toLocaleString() };
    saveCart(); return true;
  }
  function change(id, delta) {
    const p = products.find((x) => String(x.id) === String(id)); if (!p) return;
    if (productVariants(p).length) {
      // Minus oyna ochmaydi: oxirgi qo'shilgan rang/o'lchamdan bittasini kamaytiradi. Plyusda qaysi o'lcham kerakligi so'raladi.
      const last = delta < 0 ? Object.entries(cart).filter(([k, x]) => String(cartEntryProductId(k, x)) === String(p.id)).pop()?.[1] : null;
      return last ? setQty(p, last.size || null, last.color || null, (Number(last.qty) || 0) + delta) : pick(p);
    }
    setQty(p, null, null, (Number(cart[cartKey(p.id, null, null)]?.qty) || 0) + delta);
  }
  async function notify(id) {
    const p = products.find((x) => String(x.id) === String(id)); if (!p) return;
    if (guest()) return note(say('Xabar olish uchun kiring', 'Войдите, чтобы получить уведомление'), `<button type="button" data-u="tab" data-tab="profile">${say('Kirish', 'Войти')}</button>`);
    try { await callApi('subscribe_stock_notification', { productId: String(p.id), variantSku: null }); mySubscribedProductIds.add(String(p.id)); note(say('Kelishi bilan xabar beramiz', 'Сообщим, когда появится')); } catch (_) { note(say('Amalga oshmadi', 'Не удалось')); }
  }

  /* ================= Pastdan chiqadigan oyna ================= */

  function sheet(title, html, cls = '') {
    closeSheet(true);
    const el = doc.createElement('div'); el.id = 'u-sheet'; el.className = cls;
    el.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button type="button" class="u-round" data-u="sheet-x" aria-label="${say('Yopish', 'Закрыть')}">${ico('x')}</button></header><div class="u-sheet-body">${html}</div></section>`;
    el.addEventListener('click', (e) => { if (e.target === el) closeSheet(); });
    doc.body.append(el); requestAnimationFrame(() => el.classList.add('is-on')); return el;
  }
  function closeSheet(now) { const el = $('#u-sheet'); if (!el) return; if (now === true) return el.remove(); el.classList.remove('is-on'); setTimeout(() => el.remove(), 220); }

  // Rang va o'lcham tanlash: kartadan ham, tovar sahifasidan ham bir xil ishlaydi.
  const sel = { id: null, color: null, size: null };
  function choose(p) { let d = defaultVariantSelection(p) || {}; const vars = productVariants(p), now = vars.find((v) => (v.color || null) === ((d.color ?? d.variant?.color) || null) && (v.size || null) === ((d.size ?? d.variant?.size) || null)); if (!(Number(now?.qty) > 0)) { const v = vars.find((x) => Number(x.qty) > 0); if (v) d = { color: v.color ?? null, size: v.size ?? null }; } if (String(sel.id) !== String(p.id)) Object.assign(sel, { id: p.id, color: d.color ?? d.variant?.color ?? null, size: d.size ?? d.variant?.size ?? null }); }
  function kindsHtml(p) {
    const vars = productVariants(p), colorsList = [...new Set(vars.map((v) => v.color).filter(Boolean))], sizes = [...new Set(vars.filter((v) => !colorsList.length || v.color === sel.color).map((v) => v.size).filter(Boolean))];
    const left = (c, s) => vars.filter((v) => (c === undefined || (v.color || null) === c) && (s === undefined || (v.size || null) === s)).reduce((n, v) => n + (Number(v.qty) || 0), 0);
    return `${colorsList.length ? `<div class="u-kind"><small>${say('Rang', 'Цвет')}: <b>${esc(localizedVariantColor(sel.color))}</b></small><div>${colorsList.map((c) => { const img = variantColorImage(p, c); return `<button type="button" class="${sel.color === c ? 'is-on' : ''}${left(c) ? '' : ' is-out'}${img ? ' has-img' : ''}" data-u="color" data-v="${esc(c)}" aria-label="${esc(localizedVariantColor(c))}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : esc(localizedVariantColor(c))}</button>`; }).join('')}</div></div>` : ''}${sizes.length ? `<div class="u-kind"><small>${say('O‘lcham', 'Размер')}</small><div>${sizes.map((s) => `<button type="button" class="${sel.size === s ? 'is-on' : ''}${left(colorsList.length ? sel.color : undefined, s) ? '' : ' is-out'}" data-u="size" data-v="${esc(s)}">${esc(localizedVariantSize(s))}</button>`).join('')}</div></div>` : ''}`;
  }
  const chosen = (p) => productVariants(p).find((v) => (v.color || null) === (sel.color || null) && (v.size || null) === (sel.size || null));
  function buyBar(p) {
    const vars = productVariants(p).length, v = vars ? chosen(p) : null, left = vars ? Number(v?.qty) || 0 : p.stock, n = Number(cart[cartKey(p.id, vars ? sel.size : null, vars ? sel.color : null)]?.qty) || 0;
    const price = vars ? variantPrice(p, sel.size, sel.color) : p.price, oldP = vars ? variantOldPrice(p, sel.size, sel.color) : p.oldPrice;
    return `<span class="u-price"><b>${cash(price)}</b>${oldP > price ? `<s>${spaced(oldP)}</s>` : ''}</span>${left > 0 ? (n ? `<div class="u-step is-big"><button type="button" data-u="sel" data-d="-1" aria-label="−1">${ico('minus')}</button><b>${n}</b><button type="button" data-u="sel" data-d="1" aria-label="+1">${ico('plus')}</button></div><button type="button" class="u-btn" data-u="tab" data-tab="cart">${say('Savatga o‘tish', 'В корзину')}</button>` : `<button type="button" class="u-btn is-main" data-u="sel" data-d="1">${ico('bag')}${say('Savatga', 'В корзину')}</button>`) : `<button type="button" class="u-btn is-main" data-u="notify" data-id="${esc(p.id)}">${ico('bell')}${say('Kelganda xabar bering', 'Сообщить о поступлении')}</button>`}`;
  }
  function pick(p) {
    choose(p); const d = info(p);
    sheet(productName(p), `<div class="u-pick" data-pick="${esc(p.id)}"><div class="u-shot">${pic(d.full, 180)}</div><div class="u-kinds">${kindsHtml(p)}</div><div class="u-bar">${buyBar(p)}</div></div>`, 'is-pick');
  }
  function repaintKinds() {
    const p = products.find((x) => String(x.id) === String(sel.id)); if (!p) return;
    const mine = (el) => { const f = el.closest('[data-for]'); return !f || f.dataset.for === String(p.id); };
    $$('.u-kinds').filter(mine).forEach((el) => { el.innerHTML = kindsHtml(p); }); $$('.u-bar').filter(mine).forEach((el) => { el.innerHTML = buyBar(p); });
    const img = variantDisplayImage(p, sel.size, sel.color); window.URail?.sync(p, img); const shot = $('.u-pick .u-shot img'); if (shot && img && shot.src !== img) shot.src = img;
    const strip = $('#u-product .u-gallery'); if (strip) { const at = $$('img', strip).findIndex((i) => i.getAttribute('src') === img); if (at >= 0) strip.scrollTo({ left: at * strip.clientWidth, behavior: 'smooth' }); }
  }

  /* ================= Tovar sahifasi ================= */

  function attrRows(p) { const a = p.attrs || {}; return Object.entries(a).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => [window.UAttrNames?.(k) || k, Array.isArray(v) ? v.join(', ') : v]); }
  function openProduct(id, { silent = false, aside = false } = {}) {
    const p = products.find((x) => String(x.id) === String(id)); if (!p) return; window.UWorlds?.saw(p.id);
    closeSheet(true); closeFind(); sel.id = null; choose(p);
    const main = info(p), shots = [...new Set([main.full, ...(p.images || []), ...productVariants(p).map((v) => v.colorImg || v.img)].filter(Boolean))].slice(0, 8);
    const rows = attrRows(p), text = productDesc(p), cat = categories.find((c) => c.id === p.categoryId);
    const near = subtree(p.categoryId || '-'), like2 = visible().filter((x) => x.id !== p.id && x.stock > 0 && near.has(String(x.categoryId))).sort((a, b) => (info(b).img ? 1 : 0) - (info(a).img ? 1 : 0) || Math.abs(a.price - p.price) - Math.abs(b.price - p.price)).slice(0, 10);
    let el = $('#u-product'); const again = !!el; if (!el) { el = doc.createElement('div'); el.id = 'u-product'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); doc.body.append(el); }
    el.dataset.id = p.id; el.classList.toggle('is-aside', aside); // is-aside: 3D zal ustida yon panel, manzil o'zgarmaydi
    el.innerHTML = `<div class="u-p-top"><button type="button" class="u-round" data-u="p-x" aria-label="${aside ? say('Yopish', 'Закрыть') : say('Orqaga', 'Назад')}">${ico(aside ? 'x' : 'back')}</button><span></span><button type="button" class="u-round" data-u="share" data-id="${esc(p.id)}" aria-label="${say('Ulashish', 'Поделиться')}">${ico('share')}</button>${likeHtml(p)}</div>
      <div class="u-p-body"><div class="u-p-left"><div class="u-gallery">${shots.length ? shots.map((s, i) => `<div class="u-shot">${pic(s, 640, i === 0)}</div>`).join('') : `<div class="u-shot is-none">${pic('')}</div>`}</div>${shots.length > 1 ? `<div class="u-dots">${shots.map((s, i) => `<button type="button" class="${i ? '' : 'is-on'}" data-u="shot" data-i="${i}" aria-label="${i + 1}"><img src="${esc(s)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>
      <div class="u-p-right">${cat ? `<button type="button" class="u-crumb" data-u="cat" data-id="${esc(cat.id)}">${esc(categoryName(cat))}</button>` : ''}<h1>${esc(productName(p))}</h1><div class="u-p-meta">${main.off ? `<em class="u-tag is-off">−${main.off}%</em>` : ''}${p.stock > 0 ? (p.stock <= 3 ? `<span class="is-few">${say(`Oxirgi ${p.stock} ta`, `Осталось ${p.stock}`)}</span>` : `<span class="is-have">${ico('check')}${say('Bor', 'В наличии')}</span>`) : `<span>${say('Hozir yo‘q', 'Нет в наличии')}</span>`}<span class="u-stars-mini" data-stars="${esc(p.id)}"></span></div>
      <div class="u-kinds">${kindsHtml(p)}</div><div class="u-bar u-p-bar">${buyBar(p)}</div>${rows.length ? `<section class="u-spec"><h3>${say('Xususiyatlari', 'Характеристики')}</h3><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}${text ? `<section class="u-text"><h3>${say('Tavsif', 'Описание')}</h3><p>${esc(text)}</p></section>` : ''}<section class="u-reviews" data-reviews="${esc(p.id)}"></section></div>
      ${like2.length ? `<section class="u-p-more">${head(say('O‘xshashlari', 'Похожие'))}${rail(like2)}</section>` : ''}</div>`;
    el.scrollTop = 0; if (!again) requestAnimationFrame(() => el.classList.add('is-on')); doc.body.classList.add('u-lock');
    const strip = $('.u-gallery', el); strip.addEventListener('scroll', () => { const at = Math.round(strip.scrollLeft / strip.clientWidth); $$('.u-dots button', el).forEach((b, i) => b.classList.toggle('is-on', i === at)); }, { passive: true });
    window.UReviews?.mount(el, p);
    if (aside) recordProductView(p.id); else if (!silent) { if (browserBridge && !applyingWebRoute) browserBridge.navigate(`/product/${encodeURIComponent(p.id)}`); recordProductView(p.id); }
  }
  function closeProduct(silent) {
    const el = $('#u-product'); if (!el) return; doc.body.classList.remove('u-lock'); el.classList.remove('is-on'); setTimeout(() => el.remove(), 220);
    if (silent !== true && !el.classList.contains('is-aside') && browserBridge && !applyingWebRoute) browserBridge.navigate(currentTab === 'categories' ? '/catalog' : '/');
  }
  /* ================= Aksiya va to'plam sahifasi ================= */

  function offer(container, c) {
    if (!c) { container.innerHTML = `<div class="u-page u-offer"><div class="u-offer-top"><button type="button" class="u-round" data-u="offer-x" aria-label="${say('Orqaga', 'Назад')}">${ico('back')}</button></div><div class="u-offer-wait"></div></div>`; return; }
    const set = c.kind === 'BUNDLE', list = (c.previewProducts || []).map((x) => ({ x, p: products.find((p) => String(p.id) === String(x.id)) })), n = set ? Number(bundleCart[c.id]?.qty) || 0 : 0;
    const day = (v) => { const d = new Date(v); return `${d.getDate()}-${say(['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'])[d.getMonth()]}`.replace('-', say('-', ' ')); };
    const facts = [c.endsAt && [say('Tugaydi', 'До'), day(c.endsAt)], c.minOrderAmount && [say('Xarid kamida', 'Заказ от'), `${spaced(c.minOrderAmount)} ${say('so‘m', 'сум')}`], c.maxOrderAmount && [say('Xarid ko‘pi bilan', 'Заказ до'), `${spaced(c.maxOrderAmount)} ${say('so‘m', 'сум')}`], c.usageLimit && [say('Qoldi', 'Осталось'), `${Math.max(0, c.usageLimit - c.usedCount)} ${say('ta', 'раз')}`], c.newCustomerOnly && [say('Kimga', 'Кому'), say('Yangi mijozga', 'Новым клиентам')]].filter(Boolean);
    const row = ({ x, p }) => { const d = p ? info(p) : null; return `<div class="u-line"><button type="button" data-u="open" data-id="${esc(x.id)}"><span class="u-shot">${pic(d?.img || x.imageUrl || '', 64)}</span><span><b>${esc(p ? productName(p) : x.name)}${x.qty > 1 ? ` × ${x.qty}` : ''}</b>${d ? priceHtml(d) : x.price ? `<span class="u-price"><b>${cash(x.price)}</b></span>` : ''}</span></button></div>`; };
    const goods = list.map((i) => i.p).filter(Boolean);
    container.innerHTML = `<div class="u-page u-offer"><div class="u-offer-top"><button type="button" class="u-round" data-u="offer-x" aria-label="${say('Orqaga', 'Назад')}">${ico('back')}</button></div>
      <div class="u-offer-b"><section class="u-offer-h">${c.coverImageUrl ? `<img src="${esc(c.coverImageUrl)}" alt="">` : ''}<div><small>${set ? say('To‘plam', 'Набор') : say('Aksiya', 'Акция')}</small><h1>${esc(c.name || '')}</h1>${c.description ? `<p>${esc(c.description)}</p>` : ''}${set ? '' : `<strong>${esc(c.discountLabel || '')}</strong>`}</div></section>
      ${facts.length ? `<dl class="u-offer-f">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${c.code ? `<button type="button" class="u-btn is-wide" data-u="offer-code" data-v="${esc(c.code)}">${ico('copy')}<span>${esc(c.code)}</span></button>` : ''}
      ${set ? `<div class="u-lines">${list.map(row).join('')}</div><div class="u-bar u-offer-bar"><span class="u-price"><b>${cash(c.bundlePrice)}</b>${c.savings > 0 ? `<s>${spaced(c.regularTotal)}</s>` : ''}</span>${n ? `<div class="u-step is-big"><button type="button" data-u="offer-n" data-id="${esc(c.id)}" data-d="-1" aria-label="−1">${ico('minus')}</button><b>${n}</b><button type="button" data-u="offer-n" data-id="${esc(c.id)}" data-d="1" aria-label="+1">${ico('plus')}</button></div><button type="button" class="u-btn" data-u="tab" data-tab="cart">${say('Savatga o‘tish', 'В корзину')}</button>` : `<button type="button" class="u-btn is-main" data-u="offer-add" data-id="${esc(c.id)}">${ico('bag')}${say('Savatga', 'В корзину')}</button>`}</div>` : `${goods.length ? `<div class="u-offer-g">${grid(goods)}</div>` : ''}<button type="button" class="u-btn is-main is-wide" data-u="tab" data-tab="categories">${say('Katalogga o‘tish', 'В каталог')}</button>`}</div></div>`;
  }
  async function share(id) {
    const p = products.find((x) => String(x.id) === String(id)); if (!p) return;
    const url = browserBridge?.publicUrl?.(`/product/${encodeURIComponent(p.id)}`) || (typeof productShareUrl === 'function' ? productShareUrl(p) : location.href.split('#')[0]);
    try { if (navigator.share) await navigator.share({ title: productName(p), url }); else { await navigator.clipboard.writeText(url); note(say('Havola nusxalandi', 'Ссылка скопирована')); } } catch (_) { /* foydalanuvchi bekor qildi */ }
  }

  /* ================= Qidiruv ================= */

  const plain = (v) => normalizeText(String(v || '')).latin.toLowerCase().replace(/[‘’ʻʼ'`]/g, '').replace(/[^a-z0-9а-яё%.,]+/gi, ' ').trim();
  let index = { rev: null, rows: [] };
  function rows() { const r = `${rev()}|${uiLang}`; if (index.rev !== r) { const names = new Map(categories.map((c) => [c.id, plain(`${c.name || ''} ${c.nameRu || ''}`)])); index = { rev: r, rows: visible().map((p) => ({ p, name: plain(`${p.name} ${p.nameRu || ''}`), rest: `${names.get(p.categoryId) || ''} ${plain(p.sku)} ${plain(productVariants(p).map((v) => `${v.color || ''} ${v.size || ''} ${v.sku || ''}`).join(' '))} ${plain(Object.values(p.attrs || {}).join(' '))}` })) }; } return index.rows; }
  // Bitta harf xatosi ham topiladi ("protien" → "protein").
  function near(word, text) { if (word.length < 4) return false; for (const w of text.split(' ')) { if (Math.abs(w.length - word.length) > 1 && w.length < word.length) continue; const t = w.slice(0, word.length + (w.length > word.length ? 1 : 0)); let i = 0, j = 0, miss = 0; while (i < word.length && j < t.length && miss < 2) { if (word[i] === t[j]) { i++; j++; } else if (word[i] === t[j + 1] && word[i + 1] === t[j]) { miss++; i += 2; j += 2; } else { miss++; if (word[i + 1] === t[j]) i++; else if (word[i] === t[j + 1]) j++; else { i++; j++; } } } if (miss + Math.max(0, word.length - i) <= 1) return true; } return false; }
  function find(q, limit = 400) {
    const words = plain(q).split(' ').filter(Boolean); if (!words.length) return [];
    const out = [];
    for (const r of rows()) { let score = 0; for (const w of words) { const at = r.name.indexOf(w); if (at === 0) score += 12; else if (at > 0 && r.name[at - 1] === ' ') score += 9; else if (at > 0) score += 5; else if (r.rest.includes(w)) score += 4; else if (near(w, r.name)) score += 2; else { score = -1; break; } } if (score > 0) out.push([score + (r.p.stock > 0 ? 3 : 0) + Math.min(2, (r.p.soldCount || 0) / 10), r.p]); }
    return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map((x) => x[1]);
  }
  const past = () => { try { return JSON.parse(localStorage.getItem(scopedKey('finds')) || '[]'); } catch (_) { return []; } };
  const remember = (q) => { q = q.trim(); if (q.length < 2) return; localStorage.setItem(scopedKey('finds'), JSON.stringify([q, ...past().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6))); };
  function openFind(q = '') {
    closeFind(); const el = doc.createElement('div'); el.id = 'u-find';
    el.innerHTML = `<div class="u-find-top"><button type="button" class="u-round" data-u="find-x" aria-label="${say('Orqaga', 'Назад')}">${ico('back')}</button><label>${ico('search')}<input type="search" value="${esc(q)}" placeholder="${say('Nima qidiryapsiz?', 'Что ищете?')}" autocomplete="off" enterkeyhint="search"></label></div><div class="u-find-body" aria-live="polite"></div>`;
    doc.body.append(el); doc.body.classList.add('u-lock'); requestAnimationFrame(() => el.classList.add('is-on'));
    const input = $('input', el); let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => paintFind(input.value), 60); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { remember(input.value); showFound(input.value); } if (e.key === 'Escape') closeFind(); });
    paintFind(q); input.focus();
  }
  const line = (p) => { const d = info(p); return `<div class="u-line"><button type="button" data-u="open" data-id="${esc(p.id)}"><span class="u-shot">${pic(d.img, 64)}</span><span><b>${esc(productName(p))}</b>${priceHtml(d)}</span></button><div class="u-buy" data-buy="${esc(p.id)}">${buyHtml(p)}</div></div>`; };
  function paintFind(q) {
    const box = $('#u-find .u-find-body'); if (!box) return;
    if (!q.trim()) { const old = past(); box.innerHTML = `${old.length ? `${head(say('Oxirgi qidiruvlar', 'Недавние'))}<div class="u-words">${old.map((x) => `<button type="button" data-u="word" data-v="${esc(x)}">${ico('clock')}${esc(x)}</button>`).join('')}</div>` : ''}${head(say('Kataloglar', 'Каталоги'))}<div class="u-cats">${cats().slice(0, 9).map(catTile).join('')}</div>`; return; }
    const hit = find(q), words = plain(q).split(' '), inCats = categories.filter((c) => words.every((w) => plain(`${c.name} ${c.nameRu || ''}`).includes(w))).slice(0, 4);
    box.innerHTML = `${inCats.length ? `<div class="u-words">${inCats.map((c) => `<button type="button" data-u="cat" data-id="${esc(c.id)}">${ico('grid')}${esc(categoryName(c))}</button>`).join('')}</div>` : ''}${hit.length ? `<div class="u-lines">${hit.slice(0, 12).map(line).join('')}</div>${hit.length > 12 ? `<button type="button" class="u-btn is-wide" data-u="found">${say(`Hammasini ko‘rish: ${hit.length}`, `Показать все: ${hit.length}`)}</button>` : ''}` : `<div class="u-empty">${ico('search')}<b>${say('Topilmadi', 'Ничего не найдено')}</b><span>${say('Qisqaroq yozib ko‘ring', 'Попробуйте короче')}</span></div>${head(say('Balki shular kerakdir', 'Возможно, подойдёт'))}${rail(data().best(8))}`}`;
  }
  function closeFind() { const el = $('#u-find'); if (!el) return; if (!$('#u-product')) doc.body.classList.remove('u-lock'); el.remove(); }
  function showFound(q) { Object.assign(cata, { id: null, q, shown: STEP }); closeFind(); closeProduct(true); switchTab('categories'); scrollTo(0, 0); }

  /* ================= Katalog ================= */

  const STEP = 24, cata = { id: null, q: '', sort: 'best', min: 0, max: 0, sale: false, have: false, likes: false, shown: STEP };
  const SORTS = () => [['best', say('Mashhur', 'Популярные')], ['new', say('Yangi', 'Новые')], ['low', say('Arzon', 'Дешевле')], ['high', say('Qimmat', 'Дороже')]];
  function cataList() {
    let l = cata.q ? find(cata.q) : visible().sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    if (cata.likes) l = l.filter((p) => liked(p.id));
    if (cata.id) { const ids = subtree(cata.id); l = l.filter((p) => ids.has(String(p.categoryId))); }
    if (cata.sale) l = l.filter((p) => info(p).off); if (cata.have) l = l.filter((p) => p.stock > 0);
    if (cata.min) l = l.filter((p) => info(p).price >= cata.min); if (cata.max) l = l.filter((p) => info(p).price <= cata.max);
    if (cata.sort === 'new') l = l.slice().sort(byNew); else if (cata.sort === 'low') l = l.slice().sort((a, b) => info(a).price - info(b).price); else if (cata.sort === 'high') l = l.slice().sort((a, b) => info(b).price - info(a).price); else if (!cata.q) l = l.slice().sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.soldCount || 0) - (a.soldCount || 0));
    // Tugagan tovarlar doim oxirida.
    return [...l.filter((p) => p.stock > 0), ...l.filter((p) => !(p.stock > 0))];
  }
  let watch = null;
  function catalog(container) {
    const sig = ['c', uiLang, rev(), JSON.stringify({ ...cata, shown: 0 }), style().ui, window.UReviews?.version].join('|');
    if (container.firstElementChild?.dataset.sig === sig) return syncBuys(container);
    const list = cataList(), here = categories.find((c) => String(c.id) === String(cata.id)), up = here?.parentId, below = cats(cata.id), filters = (cata.min || cata.max ? 1 : 0) + (cata.sale ? 1 : 0) + (cata.have ? 1 : 0);
    const title = cata.q ? `«${esc(cata.q)}»` : cata.likes ? say('Yoqqanlar', 'Избранное') : here ? esc(categoryName(here)) : say('Katalog', 'Каталог');
    container.innerHTML = `<div class="u-page u-catalog" data-sig="${esc(sig)}"><div class="u-c-head">${here || cata.q || cata.likes ? `<button type="button" class="u-round" data-u="cat" data-id="${esc(up || '')}" aria-label="${say('Orqaga', 'Назад')}">${ico('back')}</button>` : ''}<h1>${title}</h1><small>${list.length}</small></div>
      ${below.length && !cata.q && !cata.likes ? `<div class="${cata.id ? 'u-chips' : 'u-cats'}">${below.map((x) => (cata.id ? `<button type="button" data-u="cat" data-id="${esc(x.id)}">${esc(x.name)}</button>` : catTile(x))).join('')}</div>` : ''}
      <div class="u-tools"><button type="button" class="u-chip${filters ? ' is-on' : ''}" data-u="filter">${ico('tune')}${say('Filtr', 'Фильтр')}${filters ? ` · ${filters}` : ''}</button>${SORTS().map(([k, l]) => `<button type="button" class="u-chip${cata.sort === k ? ' is-on' : ''}" data-u="sort" data-v="${k}">${l}</button>`).join('')}</div>
      ${list.length ? `${grid(list.slice(0, cata.shown), { eager: true })}<div class="u-end"></div>` : `<div class="u-empty">${ico(cata.likes ? 'heart' : 'search')}<b>${cata.likes ? say('Hali yoqtirganingiz yo‘q', 'Пока ничего нет') : say('Topilmadi', 'Ничего не найдено')}</b><button type="button" class="u-btn" data-u="clear">${say('Hamma tovarlar', 'Все товары')}</button></div>`}</div>`;
    watch?.disconnect(); const end = $('.u-end', container);
    if (end && list.length > cata.shown) { watch = new IntersectionObserver((e) => { if (!e[0].isIntersecting) return; const more = list.slice(cata.shown, cata.shown + STEP); cata.shown += STEP; $('.u-grid', container)?.insertAdjacentHTML('beforeend', more.map((p) => card(p)).join('')); if (cata.shown >= list.length) watch.disconnect(); }, { rootMargin: '700px' }); watch.observe(end); }
  }
  // Bosh sahifadan kelganda eski filtr qolib ketmaydi.
  const go = (change2) => { if (currentTab !== 'categories') Object.assign(cata, { min: 0, max: 0, have: false, sale: false, sort: 'best' }); Object.assign(cata, { q: '', likes: false, shown: STEP }, change2); closeSheet(true); closeFind(); closeProduct(true); if (currentTab !== 'categories' || activePage) switchTab('categories'); else render(); scrollTo(0, 0); };
  function filterSheet() {
    const prices = visible().map((p) => info(p).price).filter(Boolean), lo = Math.min(...prices), hi = Math.max(...prices), nice = (v) => { const k = 10 ** Math.max(3, String(Math.round(v)).length - 2); return Math.round(v / k) * k; }, s = prices.slice().sort((a, b) => a - b), mid = [nice(s[Math.floor(s.length / 3)] || 0), nice(s[Math.floor(s.length * 2 / 3)] || 0)];
    const el = sheet(say('Filtr', 'Фильтр'), `<div class="u-filter"><small>${say('Narx', 'Цена')}</small><div class="u-chips">${[[0, mid[0]], [mid[0], mid[1]], [mid[1], 0]].map(([a, b]) => `<button type="button" data-u="range" data-a="${a}" data-b="${b}">${a ? (b ? `${spaced(a)} – ${spaced(b)}` : say(`${spaced(a)} dan`, `от ${spaced(a)}`)) : say(`${spaced(b)} gacha`, `до ${spaced(b)}`)}</button>`).join('')}</div><div class="u-two"><input inputmode="numeric" name="u-min" placeholder="${spaced(lo)}" value="${cata.min ? spaced(cata.min) : ''}" aria-label="${say('Dan', 'От')}"><input inputmode="numeric" name="u-max" placeholder="${spaced(hi)}" value="${cata.max ? spaced(cata.max) : ''}" aria-label="${say('Gacha', 'До')}"></div><label class="u-tick"><input type="checkbox" name="u-sale" ${cata.sale ? 'checked' : ''}>${say('Faqat chegirmada', 'Только со скидкой')}</label><label class="u-tick"><input type="checkbox" name="u-have" ${cata.have ? 'checked' : ''}>${say('Faqat borlari', 'Только в наличии')}</label><div class="u-two"><button type="button" class="u-btn" data-u="filter-clear">${say('Tozalash', 'Сбросить')}</button><button type="button" class="u-btn is-main" data-u="filter-go">${say('Ko‘rsatish', 'Показать')}</button></div></div>`);
    return el;
  }

  /* ================= Bosh sahifa ================= */

  function home(container) {
    const s = style(), id = UUI.homeFor(s), sig = ['h', id, s.ui, uiLang, rev(), (marketingCampaigns || []).length, (activeBanners || []).map((b) => b.id).join(), window.UReviews?.version, window.UHall?.available(), id === 'yordamchi' ? JSON.stringify(s.helper || 0) : '', catalogLoading && !products.length].join('|');
    if (container.firstElementChild?.dataset.sig === sig) return syncBuys(container);
    window.UHomes.stop();
    if (!products.length) { container.innerHTML = `<div class="u-page" data-sig="${esc(sig)}">${catalogLoading && !catalogLoadError ? wait() : `<div class="u-empty">${ico('box')}<b>${say('Tez kunda ochiladi', 'Скоро откроемся')}</b></div>`}</div>`; return; }
    container.innerHTML = `<div class="u-page u-home is-${id}" data-sig="${esc(sig)}">${window.UHomes.html(id, data(), s)}<div class="u-foot">${storefrontFooterHtml()}</div></div>`;
    window.UHomes.mount(id, container.firstElementChild); syncBuys(container); safeCreateIcons();
  }
  const wait = () => `<div class="u-wait" role="status" aria-busy="true"><i class="is-hero"></i><i></i><i></i><i></i><i></i></div>`;

  /* ================= Bosishlar ================= */

  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-u]'); if (!b || !isOn()) return;
    const act = b.dataset.u, id = b.dataset.id, v = b.dataset.v, own = b.closest('[data-for]')?.dataset.for;
    // Ilgichdagi tanlov boshqa tovar sahifasi ochilib yopilgandan keyin ham o'z tovariniki bo'lib qoladi.
    if (own && String(sel.id) !== own && ['color', 'size', 'sel'].includes(act)) choose(products.find((x) => String(x.id) === own) || {});
    if (act === 'tab') { closeSheet(true); closeFind(); closeProduct(true); if (b.dataset.tab === 'categories' && currentTab === 'categories') Object.assign(cata, { id: null, q: '', likes: false, shown: STEP }); const same = currentTab === b.dataset.tab && !activePage; switchTab(b.dataset.tab); scrollTo({ top: 0, behavior: same ? 'smooth' : 'auto' }); }
    else if (act === 'menu') window.UHead.openMenu();
    else if (act === 'offer-x') closePage();
    else if (act === 'offer-add') addBundleToCart(b.dataset.id);
    else if (act === 'offer-n') changeBundleCartQty(b.dataset.id, Number(b.dataset.d));
    else if (act === 'offer-code') { navigator.clipboard?.writeText(b.dataset.v).then(() => note(say('Nusxalandi', 'Скопировано')), () => {}); }
    else if (act === 'open') { const q = $('#u-find input')?.value; if (q) remember(q); openProduct(id); }
    else if (act === 'more') change(id, 1); else if (act === 'less') change(id, -1); else if (act === 'like') like(id); else if (act === 'notify') void notify(id);
    else if (act === 'cat') go({ id: id || null }); else if (act === 'all') go({ id: null, sale: false }); else if (act === 'sale') go({ id: null, sale: true }); else if (act === 'new') go({ id: null, sort: 'new' }); else if (act === 'likes') go({ id: null, likes: true });
    else if (act === 'clear') go({ id: null, min: 0, max: 0, sale: false, have: false });
    else if (act === 'sort') { cata.sort = v; cata.shown = STEP; render(); } else if (act === 'filter') filterSheet();
    else if (act === 'range') { $('[name="u-min"]').value = num(b.dataset.a) ? spaced(b.dataset.a) : ''; $('[name="u-max"]').value = num(b.dataset.b) ? spaced(b.dataset.b) : ''; $$('[data-u="range"]').forEach((x) => x.classList.toggle('is-on', x === b)); }
    else if (act === 'filter-go') { Object.assign(cata, { min: num($('[name="u-min"]').value), max: num($('[name="u-max"]').value), sale: $('[name="u-sale"]').checked, have: $('[name="u-have"]').checked, shown: STEP }); closeSheet(); render(); }
    else if (act === 'filter-clear') { Object.assign(cata, { min: 0, max: 0, sale: false, have: false, shown: STEP }); closeSheet(); render(); }
    else if (act === 'find') openFind(); else if (act === 'find-x') closeFind(); else if (act === 'word') { $('#u-find input').value = v; paintFind(v); } else if (act === 'found') { const q = $('#u-find input').value; remember(q); showFound(q); }
    else if (act === 'sheet-x') closeSheet(); else if (act === 'p-x') closeProduct(); else if (act === 'share') void share(id);
    else if (act === 'color') { sel.color = v; const p = products.find((x) => String(x.id) === String(sel.id)); const vs = productVariants(p).filter((x) => x.color === v); if (!vs.some((x) => (x.size || null) === sel.size && Number(x.qty) > 0)) sel.size = (vs.find((x) => Number(x.qty) > 0) || vs[0])?.size || null; repaintKinds(); }
    else if (act === 'size') { sel.size = v; repaintKinds(); }
    else if (act === 'sel') { const p = products.find((x) => String(x.id) === String(sel.id)), k = productVariants(p).length; const now = Number(cart[cartKey(p.id, k ? sel.size : null, k ? sel.color : null)]?.qty) || 0; if (setQty(p, k ? sel.size : null, k ? sel.color : null, now + Number(b.dataset.d))) repaintKinds(); }
    else if (act === 'shot') { const strip = $('#u-product .u-gallery'); strip.scrollTo({ left: Number(b.dataset.i) * strip.clientWidth, behavior: 'smooth' }); }
    else if (act === 'deal') openCampaignDetail(b.dataset.kind, id); else if (act === 'banner') openBannerTarget(id);
    else if (act === 'home') window.UHomes.act(b, e);
  });
  const num = (v) => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0;
  doc.addEventListener('input', (e) => { if (/^u-(min|max)$/.test(e.target.name || '')) e.target.value = num(e.target.value) ? spaced(num(e.target.value)) : ''; });
  doc.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !isOn()) return; if ($('#u-sheet')) closeSheet(); else if ($('#u-product')) closeProduct(); });

  return { closed, icons: PATHS, isOn, sample, shell, home, catalog, offer, syncBuys, moveLikes, openProduct, closeProduct, openFind, find, sheet, closeSheet, note, card, grid, rail, head, catTile, pic, ico, info, cash, spaced, say, esc, buyHtml, priceHtml, likeHtml, line, data, style, ownColors, choose, pick, kindsHtml, buyBar, shotOf: (p) => { choose(p); return variantDisplayImage(p, sel.size, sel.color) || info(p).full; }, go, guest, liked, wait, cats, subtree, setQty };
})();
