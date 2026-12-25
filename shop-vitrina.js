/* UStorE "Vitrina" — jonli bosh sahifa: hikoyalar, sahna, sanoqli chegirma,
 * katalog mozaikasi, savatga uchish va "Lenta" rejimi.
 * ustore-shop-app.js holatidan (products, categories, cart ...) faqat o'qiydi;
 * savat, sevimli va sahifa ochish uchun o'sha yerdagi funksiyalarni chaqiradi. */
const ShopVitrina = (() => {
  'use strict';

  // Ranglar do'kon mavzusidan olinadi; har slayd/plitka shu rangdan biroz buriladi.
  const HUES = [0, 34, -26, 58, -44, 18];
  const STAGE_MS = 4500;
  const STORY_MS = 4500;

  let slide = 0;
  let stageTimer = null;
  let clockTimer = null;
  let entered = false;
  let campaignsAsked = false;
  let stories = [];
  let story = null;
  let storyTimer = null;
  const seenStories = new Set();
  let feedEl = null;
  let lastTap = { id: '', at: 0 };
  let swipeFrom = null;
  let swiped = false;

  const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const normalizeView = raw => ({ layout: raw?.layout === 'classic' ? 'classic' : 'vitrina', feed: raw?.feed !== false });
  // Admin rejimida eski (boshqaruv tugmalari bor) bosh sahifa qoladi.
  const isActive = () => shopHomeView.layout === 'vitrina' && !(isAdminMode && isUserAnAdmin);
  const hue = i => `--sv-hue:${HUES[i % HUES.length]}deg`;
  const newestFirst = (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  const shownProducts = () => products.filter(productVisibleInCurrentMode).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  // Muddati o'tgan yoki limiti tugagan aksiya bosh sahifaga chiqmaydi.
  const campaigns = () => (marketingCampaigns || []).filter(c => (c.kind === 'PROMOTION' || c.kind === 'BUNDLE')
    && c.isActive !== false
    && (!c.endsAt || Date.parse(c.endsAt) > Date.now())
    && !(c.usageLimit && Number(c.usedCount) >= Number(c.usageLimit)));

  // Hikoya doirasiga sig'adigan qisqa belgi: -20%, -50k yoki to'plam belgisi.
  function ringBadge(c) {
    if (c.kind === 'BUNDLE') return '<i data-lucide="package" class="sv-ring-icon"></i>';
    const value = Number(c.discountValue) || 0;
    if (c.discountType === 'PERCENT') return `<b>-${value}%</b>`;
    return `<b>-${value >= 1000 ? `${Math.round(value / 1000)}k` : value}</b>`;
  }

  // Kartochkadagi bilan bir xil manba: rasm va narx har doim bitta variantdan.
  function info(p) {
    const vars = productVariants(p);
    const variant = vars.length ? (defaultVariantSelection(p)?.variant || canonicalFallbackVariant(p)) : null;
    const img = variant ? variantDisplayImage(p, variant.size, variant.color) : (p.img || p.thumbImg || '');
    const price = variant ? variantPrice(p, variant.size, variant.color) : p.price;
    const oldPrice = variant ? (variant.oldPrice ?? null) : p.oldPrice;
    const off = oldPrice && Number(oldPrice) > Number(price) ? Math.round((1 - Number(price) / Number(oldPrice)) * 100) : 0;
    return { img: img || FALLBACK_IMG, hasImg: !!img, price, oldPrice, off, variants: vars.length > 0 };
  }

  const picture = (src, attrs = '') => `<img src="${escapeHtml(src)}" alt="" referrerpolicy="no-referrer" draggable="false" ${attrs}>`;

  /* ---------- Bosh sahifa bloklari ---------- */

  function switchHtml(list) {
    if (list.length < 3) return '';
    return `<div class="sv-switch fc-home-default-block">
      <span class="is-on">${tr('Vitrina', 'Витрина')}</span>
      ${window.UZal ? `<button type="button" data-sv="zal">${tr('Zal', 'Зал')} <sup>3D</sup></button>` : ''}
      ${shopHomeView.feed ? `<button type="button" data-sv="feed">${tr('Lenta', 'Лента')}</button>` : ''}
    </div>`;
  }

  // Doira rasmi: rasmi bor birinchi mahsulot (eng yangisida rasm bo'lmasligi mumkin).
  const coverImage = items => info(items.find(p => info(p).hasImg) || items[0]).img;

  function buildStories(list) {
    const out = [];
    const inStock = list.filter(p => p.stock > 0);
    const fresh = inStock.filter(p => p.createdAt).sort(newestFirst).slice(0, 6);
    if (fresh.length) out.push({ key: 'new', label: tr('Yangi', 'Новинки'), image: coverImage(fresh), pages: fresh.map(p => ({ product: p.id })) });
    const sale = inStock.filter(p => info(p).off > 0).slice(0, 6);
    if (sale.length) out.push({ key: 'sale', label: tr('Chegirma', 'Скидки'), image: coverImage(sale), pages: sale.map(p => ({ product: p.id })) });
    campaigns().slice(0, 6).forEach(c => out.push({ key: `c-${c.id}`, label: c.name || '', image: c.coverImageUrl || '', badge: ringBadge(c), pages: [{ campaign: c }] }));
    return out;
  }

  function storiesHtml(list) {
    stories = buildStories(list);
    if (!stories.length) return '';
    return `<div class="sv-stories fc-home-default-block">${stories.map((s, i) => `
      <button type="button" class="sv-story-dot ${seenStories.has(s.key) ? 'is-seen' : ''}" data-sv="story" data-i="${i}" data-key="${escapeHtml(s.key)}" style="${hue(i)}">
        <span class="sv-ring"><span>${s.image ? picture(s.image) : s.badge || '<b>%</b>'}</span></span>
        <small>${escapeHtml(s.label)}</small>
      </button>`).join('')}</div>`;
  }

  function stageItems(list) {
    const banners = activeBanners.slice(0, 5).map(banner => ({ banner }));
    const inStock = list.filter(p => p.stock > 0 && info(p).hasImg);
    const featured = inStock.filter(p => p.isFeatured === true);
    const pool = featured.length ? featured : inStock.slice().sort(newestFirst);
    return [...banners, ...pool.slice(0, banners.length ? 3 : 5).map(product => ({ product }))];
  }

  function slideHtml(item, i) {
    const on = i === slide ? ' is-on' : '';
    if (item.banner) {
      const b = item.banner;
      const copy = b.mode === 'TEMPLATE' && (b.title || b.subtitle || b.ctaText)
        ? `<span class="sv-banner-copy">${b.title ? `<b>${escapeHtml(b.title)}</b>` : ''}${b.subtitle ? `<span>${escapeHtml(b.subtitle)}</span>` : ''}${b.ctaText ? `<em>${escapeHtml(b.ctaText)}</em>` : ''}</span>`
        : '';
      return `<article class="sv-slide is-banner${on}" data-sv="banner" data-id="${escapeHtml(b.id)}" style="${hue(i)}">
        ${picture(b.imageUrl, 'class="sv-banner-blur" aria-hidden="true"')}
        ${picture(b.imageUrl, 'class="sv-banner-img"')}
        ${copy}
      </article>`;
    }
    const p = item.product;
    const d = info(p);
    const category = categories.find(c => c.id === p.categoryId);
    return `<article class="sv-slide${on}" data-sv="open" data-sv-item data-id="${escapeHtml(p.id)}" style="${hue(i)}">
      <span class="sv-bg"></span>
      <span class="sv-water" aria-hidden="true">${escapeHtml(category ? categoryName(category) : productName(p))}</span>
      <span class="sv-float">${picture(d.img)}</span>
      ${d.off ? `<em class="sv-off">-${d.off}%</em>` : ''}
      <span class="sv-copy"><b>${escapeHtml(productName(p))}</b><span>${money(d.price)}</span></span>
      <button type="button" class="sv-cta" data-sv="add" data-id="${escapeHtml(p.id)}">${d.variants ? tr('Tanlash', 'Выбрать') : tr('Savatga +', 'В корзину +')}</button>
    </article>`;
  }

  function stageHtml(list) {
    const items = stageItems(list);
    if (!items.length) return '';
    if (slide >= items.length) slide = 0;
    const dots = items.length > 1
      ? `<div class="sv-dots">${items.map((_, i) => `<button type="button" class="${i === slide ? 'is-on' : ''}" data-sv="dot" data-i="${i}" aria-label="${i + 1}"></button>`).join('')}</div>`
      : '';
    return `<section class="sv-stage fc-home-default-block">${items.map(slideHtml).join('')}${dots}</section>`;
  }

  function clockCells(iso) {
    const total = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000));
    const pad = n => String(n).padStart(2, '0');
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const cells = days ? [`${days} ${tr('kun', 'дн')}`, pad(hours), pad(minutes)] : [pad(hours), pad(minutes), pad(total % 60)];
    return cells.map(value => `<i>${value}</i>`).join('');
  }

  function dealHtml() {
    const now = Date.now();
    const next = campaigns()
      .filter(c => c.endsAt && Date.parse(c.endsAt) > now)
      .sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))[0];
    if (!next) return '';
    return `<button type="button" class="sv-deal fc-home-default-block" data-sv="campaign" data-kind="${escapeHtml(next.kind)}" data-id="${escapeHtml(next.id)}">
      <span class="sv-deal-copy"><b>${escapeHtml(next.name || '')}</b><small>${escapeHtml(next.discountLabel || '')}</small></span>
      <span class="sv-clock" data-ends="${escapeHtml(next.endsAt)}">${clockCells(next.endsAt)}</span>
    </button>`;
  }

  function mosaicHtml() {
    const top = categories.filter(c => !c.parentId).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    if (!top.length) return '';
    const cut = top.length > 4 ? 3 : top.length;
    const tile = (label, icon, attrs, i, extra = '') => `<button type="button" class="sv-cat ${extra}" ${attrs} style="${hue(i)}"><span class="sv-cat-name">${escapeHtml(label)}</span>${icon}</button>`;
    const lucideIcon = name => `<span class="sv-cat-icon"><i data-lucide="${name}"></i></span>`;
    const tiles = [tile(tr('Hamma tovarlar', 'Все товары'), lucideIcon('shopping-bag'), 'data-sv="catalog"', 0, 'is-all')];
    top.slice(0, cut).forEach((c, i) => tiles.push(tile(
      categoryName(c),
      `<span class="sv-cat-icon${c.iconType === 'image' ? ' is-image' : ''}">${categoryIconMarkup(c)}</span>`,
      `data-sv="category" data-id="${escapeHtml(c.id)}"`,
      i + 1,
    )));
    if (top.length > cut) tiles.push(tile(`${tr('Yana', 'Ещё')} ${top.length - cut}`, lucideIcon('layout-grid'), 'data-sv="catalog"', cut + 1));
    return `<div class="sv-mosaic fc-home-default-block">
      <h3 class="sv-h">${tr('Kataloglar', 'Каталоги')}</h3>
      <div class="sv-bento" data-n="${tiles.length - 1}">${tiles.join('')}</div>
    </div>`;
  }

  function topHtml() {
    const list = shownProducts();
    if (!list.length) return '';
    return [switchHtml(list), storiesHtml(list), stageHtml(list), dealHtml(), mosaicHtml()].join('');
  }

  function shelfTitleHtml() {
    const list = shownProducts();
    if (!list.length) return '';
    const featured = list.some(p => p.isFeatured === true);
    return `<h3 class="sv-h fc-home-default-block">${featured ? tr('Tavsiya etilgan', 'Рекомендуем') : tr('Hamma tovarlar', 'Все товары')}</h3>`;
  }

  // Kirish animatsiyasi faqat birinchi chizishda — har savat bosilganda takrorlanmaydi.
  const homeClass = () => (entered ? 'sv-home' : 'sv-home sv-enter');

  /* ---------- Sahna ---------- */

  function go(next) {
    const stage = document.querySelector('.sv-stage');
    const slides = stage ? [...stage.querySelectorAll('.sv-slide')] : [];
    if (!slides.length) return;
    slide = (next + slides.length) % slides.length;
    stage.classList.add('sv-animate');
    slides.forEach((el, i) => el.classList.toggle('is-on', i === slide));
    stage.querySelectorAll('.sv-dots button').forEach((el, i) => el.classList.toggle('is-on', i === slide));
  }

  function startStage() {
    clearInterval(stageTimer);
    stageTimer = null;
    if (reduceMotion() || document.querySelectorAll('.sv-stage .sv-slide').length < 2) return;
    stageTimer = setInterval(() => { if (!document.hidden && !feedEl && !story) go(slide + 1); }, STAGE_MS);
  }

  function bindStage(stage) {
    stage.addEventListener('pointerdown', event => { swipeFrom = event.clientX; swiped = false; });
    stage.addEventListener('pointerup', event => {
      const delta = swipeFrom === null ? 0 : event.clientX - swipeFrom;
      swipeFrom = null;
      if (Math.abs(delta) < 40) return;
      swiped = true;
      go(slide + (delta < 0 ? 1 : -1));
      startStage();
    });
    stage.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || reduceMotion()) return;
      const box = stage.getBoundingClientRect();
      stage.style.setProperty('--sv-ry', `${((event.clientX - box.left) / box.width - .5) * 18}deg`);
      stage.style.setProperty('--sv-rx', `${(.5 - (event.clientY - box.top) / box.height) * 12}deg`);
    });
    stage.addEventListener('pointerleave', () => {
      stage.style.setProperty('--sv-ry', '0deg');
      stage.style.setProperty('--sv-rx', '0deg');
    });
  }

  function mount() {
    const stage = document.querySelector('.sv-stage');
    if (stage) { bindStage(stage); startStage(); }
    const clock = document.querySelector('.sv-clock');
    if (clock) clockTimer = setInterval(() => { clock.innerHTML = clockCells(clock.dataset.ends); }, 1000);
    if (products.length) entered = true;
    // Aksiyalar ro'yxati sessiyada bir marta so'raladi (xato bo'lsa qayta urinilmaydi).
    if (!campaignsAsked && authReady && (!browserBridge || browserBridge.authenticated)) {
      campaignsAsked = true;
      ensureMarketingCampaignsLoaded(() => {
        if (campaigns().length && currentTab === 'home' && !activePage && document.activeElement?.id !== 'search-input') render();
      });
    }
  }

  function stop() {
    clearInterval(stageTimer);
    clearInterval(clockTimer);
    stageTimer = null;
    clockTimer = null;
  }

  /* ---------- Hikoyalar ---------- */

  function paintStory() {
    let el = document.getElementById('sv-story');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sv-story';
      el.className = 'sv-story';
      document.body.appendChild(el);
    }
    const current = story.list[story.i];
    const page = current.pages[story.page];
    let body = '';
    if (page.product) {
      const p = products.find(item => item.id === page.product);
      if (!p) return nextStory();
      const d = info(p);
      body = `<div class="sv-story-media">${picture(d.img)}</div>
        <div class="sv-story-copy"><b>${escapeHtml(productName(p))}</b><span>${money(d.price)}</span></div>
        <button type="button" class="sv-story-cta" data-sv="story-open" data-id="${escapeHtml(p.id)}">${tr('Ko‘rish', 'Смотреть')}</button>`;
    } else {
      const c = page.campaign;
      body = `<div class="sv-story-media">${c.coverImageUrl ? picture(c.coverImageUrl) : `<strong>${escapeHtml(c.discountLabel || '%')}</strong>`}</div>
        <div class="sv-story-copy"><b>${escapeHtml(c.name || '')}</b><span>${escapeHtml(c.discountLabel || '')}</span></div>
        <button type="button" class="sv-story-cta" data-sv="story-campaign" data-kind="${escapeHtml(c.kind)}" data-id="${escapeHtml(c.id)}">${tr('Ochish', 'Открыть')}</button>`;
    }
    el.setAttribute('style', hue(story.i));
    el.innerHTML = `<span class="sv-bg"></span>
      <div class="sv-story-inner">
        <div class="sv-bars">${current.pages.map((_, k) => `<i class="${k < story.page ? 'is-done' : k === story.page ? 'is-live' : ''}"><b style="animation-duration:${STORY_MS}ms"></b></i>`).join('')}</div>
        <button type="button" class="sv-close" data-sv="story-close" aria-label="${tr('Yopish', 'Закрыть')}">✕</button>
        <button type="button" class="sv-tap is-prev" data-sv="story-prev" aria-label="${tr('Oldingi', 'Назад')}"></button>
        <button type="button" class="sv-tap is-next" data-sv="story-next" aria-label="${tr('Keyingi', 'Далее')}"></button>
        ${body}
      </div>`;
    seenStories.add(current.key);
    document.querySelector(`.sv-story-dot[data-key="${CSS.escape(current.key)}"]`)?.classList.add('is-seen');
    clearTimeout(storyTimer);
    storyTimer = setTimeout(nextStory, STORY_MS);
  }

  function openStory(i) {
    if (!stories[i]) return;
    story = { list: stories.slice(), i, page: 0 };
    document.body.classList.add('sv-lock');
    paintStory();
  }

  function nextStory() {
    if (!story) return;
    if (story.page < story.list[story.i].pages.length - 1) story.page += 1;
    else if (story.i < story.list.length - 1) { story.i += 1; story.page = 0; }
    else return closeStory();
    paintStory();
  }

  function prevStory() {
    if (!story) return;
    if (story.page > 0) story.page -= 1;
    else if (story.i > 0) { story.i -= 1; story.page = 0; }
    paintStory();
  }

  function closeStory() {
    clearTimeout(storyTimer);
    story = null;
    document.getElementById('sv-story')?.remove();
    if (!feedEl) document.body.classList.remove('sv-lock');
  }

  /* ---------- Lenta ---------- */

  function navHeight() {
    const box = document.querySelector('.ustore-bottom-nav')?.getBoundingClientRect();
    return box?.height ? Math.max(0, window.innerHeight - box.top) : 0;
  }

  function feedSlideHtml(p, i) {
    const d = info(p);
    const id = escapeHtml(p.id);
    return `<section class="sv-feed-slide" data-sv-item data-id="${id}" style="${hue(i)}">
      <span class="sv-bg"></span>
      <button type="button" class="sv-heart" data-sv="feed-fav" data-id="${id}" aria-label="${tr('Sevimli', 'Избранное')}">♥</button>
      <div class="sv-feed-media" data-sv="feed-media" data-id="${id}">${picture(d.img, 'loading="lazy"')}</div>
      <div class="sv-feed-info">
        <b>${escapeHtml(productName(p))}</b>
        <span>${money(d.price)}${d.off ? ` <s>${money(d.oldPrice)}</s>` : ''}</span>
        <div class="sv-feed-actions">
          <button type="button" class="sv-feed-add" data-sv="feed-add" data-id="${id}"></button>
          <button type="button" class="sv-feed-more" data-sv="open" data-id="${id}">${tr('Batafsil', 'Подробнее')}</button>
        </div>
      </div>
    </section>`;
  }

  function syncFeed() {
    feedEl?.querySelectorAll('.sv-feed-slide').forEach(section => {
      const p = products.find(item => item.id === section.dataset.id);
      if (!p) return;
      section.querySelector('.sv-heart').classList.toggle('is-on', favoriteProductIds.has(p.id));
      const qty = Number(cart[cartKey(p.id, null, null)]?.qty) || 0;
      section.querySelector('.sv-feed-add').textContent = info(p).variants
        ? tr('Variant tanlash', 'Выбрать вариант')
        : qty ? `${tr('Savatda', 'В корзине')}: ${qty} ${tr('ta', 'шт.')}  +` : tr('Savatga qo‘shish', 'Добавить в корзину');
    });
  }

  function openFeed() {
    closeFeed();
    const list = shownProducts().filter(p => p.stock > 0);
    const ordered = [...list.filter(p => p.isFeatured === true), ...list.filter(p => p.isFeatured !== true)].slice(0, 60);
    if (!ordered.length) return;
    feedEl = document.createElement('div');
    feedEl.id = 'sv-feed';
    feedEl.className = 'sv-feed';
    feedEl.innerHTML = `<button type="button" class="sv-feed-close" data-sv="feed-close">✕ ${tr('Vitrina', 'Витрина')}</button>
      <div class="sv-feed-scroll">${ordered.map(feedSlideHtml).join('')}</div>`;
    const header = document.querySelector('.ustore-topbar')?.getBoundingClientRect();
    feedEl.style.top = `${header ? Math.max(0, header.bottom) : 0}px`;
    // Muallaq menyu ortida sahifa ko'rinmasin: lenta ekran tubigacha, matn menyudan yuqorida.
    const floating = document.body.classList.contains('um-floating-nav');
    feedEl.style.bottom = floating ? '0px' : `${navHeight()}px`;
    feedEl.style.setProperty('--sv-feed-pad', `${floating ? navHeight() + 12 : 18}px`);
    document.body.appendChild(feedEl);
    document.body.classList.add('sv-lock');
    syncFeed();
    syncCart();
    if (!favoritesLoaded) loadFavorites();
  }

  function closeFeed() {
    if (!feedEl) return;
    feedEl.remove();
    feedEl = null;
    document.body.classList.remove('sv-lock');
  }

  function burstHeart(section) {
    const heart = document.createElement('i');
    heart.className = 'sv-burst';
    heart.textContent = '♥';
    section.appendChild(heart);
    setTimeout(() => heart.remove(), 800);
  }

  /* ---------- Savat ---------- */

  function syncCart() {
    let el = document.getElementById('sv-cart');
    const count = [...Object.values(cart), ...Object.values(bundleCart)].reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    const show = count > 0 && isActive() && (currentTab === 'home' || currentTab === 'categories')
      && !activePage && !selectedProductModal && !activePopupModal && !feedEl;
    document.body.classList.toggle('sv-has-cart', show);
    if (!show) { if (el) el.hidden = true; return; }
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.id = 'sv-cart';
      el.className = 'sv-cart';
      el.dataset.sv = 'cart';
      document.body.appendChild(el);
    }
    el.hidden = false;
    el.style.bottom = `${navHeight() + 8}px`;
    el.innerHTML = `<span>${tr('Savat', 'Корзина')} · ${count} ${tr('ta', 'шт.')}</span><b>${money(checkoutSubtotal())} →</b>`;
  }

  const cartCount = () => [...Object.values(cart), ...Object.values(bundleCart)].reduce((sum, item) => sum + (Number(item.qty) || 0), 0);

  // Savatga qo'shilgan tovar rasmi pastdagi savat tugmasiga uchib boradi.
  function fly(src, from) {
    if (reduceMotion()) return;
    const target = document.querySelector('.zl-cart') || document.getElementById('nav-cart');
    if (!src || !from?.width || !target?.animate) return;
    const to = target.getBoundingClientRect();
    if (!to.width) return;
    const size = Math.min(from.width, 150);
    const ghost = document.createElement('img');
    ghost.src = src;
    ghost.alt = '';
    ghost.className = 'sv-fly';
    Object.assign(ghost.style, {
      left: `${from.left + from.width / 2 - size / 2}px`, top: `${from.top + from.height / 2 - size / 2}px`,
      width: `${size}px`, height: `${size}px`,
    });
    document.body.appendChild(ghost);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const flight = ghost.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * .45}px,${dy * .45 - 90}px) scale(.6) rotate(8deg)`, opacity: 1, offset: .45 },
      { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: .3 },
    ], { duration: 650, easing: 'cubic-bezier(.45,.05,.35,1)' });
    flight.onfinish = () => ghost.remove();
    flight.oncancel = () => ghost.remove();
    target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 320, delay: 600 });
  }

  // Qo'shilgandan keyin yuqoridan kichik savat tushadi: nima qo'shildi va jami qancha.
  let miniTimer = 0;
  function hideMini() {
    const el = document.getElementById('sv-mini');
    if (!el || el.classList.contains('is-leaving')) return;
    el.classList.add('is-leaving');
    setTimeout(() => { if (el.classList.contains('is-leaving')) el.remove(); }, 320);
  }
  function miniCart(src, name) {
    clearTimeout(miniTimer);
    document.getElementById('sv-mini')?.remove();
    const el = document.createElement('div');
    el.id = 'sv-mini';
    el.className = 'sv-mini';
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="sv-mini-row">
        <span class="sv-mini-pic">${src ? `<img src="${escapeHtml(src)}" alt="">` : ''}<i><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg></i></span>
        <span class="sv-mini-text"><small>${tr('Savatga qo‘shildi', 'Добавлено в корзину')}</small><b>${escapeHtml(name)}</b></span>
        <button type="button" class="sv-mini-x" aria-label="${tr('Yopish', 'Закрыть')}">×</button>
      </div>
      <button type="button" class="sv-mini-go"><span>${tr('Savatga o‘tish', 'В корзину')} · ${cartCount()} ${tr('ta', 'шт.')}</span><b>${money(checkoutSubtotal())}</b></button>
      <i class="sv-mini-time"></i>`;
    el.addEventListener('click', (event) => {
      if (event.target.closest('.sv-mini-go')) { hideMini(); switchTab('cart'); }
      else if (event.target.closest('.sv-mini-x')) hideMini();
    });
    // Barmoq yoki sichqoncha ustida turganda yopilib ketmaydi.
    el.addEventListener('pointerenter', () => clearTimeout(miniTimer));
    el.addEventListener('pointerleave', () => { miniTimer = setTimeout(hideMini, 1800); });
    document.body.appendChild(el);
    miniTimer = setTimeout(hideMini, 3600);
  }

  const cartByProduct = () => {
    const totals = new Map();
    Object.values(cart).forEach((item) => totals.set(String(item.productId), (totals.get(String(item.productId)) || 0) + (Number(item.qty) || 0)));
    return totals;
  };

  // Barcha "savatga" tugmalari uchun: bosishdan oldin joyini eslab qolamiz
  // (tugma qayta chiziladi), savat haqiqatan ko'paysagina animatsiya bo'ladi.
  const ADD_BUTTONS = '[onclick*="addToCart("],[onclick*="addVariantToCart("],[onclick*="addBundleToCart("],[data-sv="add"],[data-sv="feed-add"]';
  function onAddPress(event) {
    const button = event.target.closest?.(ADD_BUTTONS);
    if (!button || (isAdminMode && isUserAnAdmin)) return;
    const before = cartCount();
    const beforeByProduct = cartByProduct();
    const rect = button.getBoundingClientRect();
    const radius = getComputedStyle(button).borderRadius;
    const source = button.closest('[data-product-card-id],[data-sv-item],.fc-product-detail-page')?.querySelector('img:not([aria-hidden])');
    const src = source?.currentSrc || source?.src || '';
    const from = source?.getBoundingClientRect();
    setTimeout(() => {
      if (cartCount() <= before) return;
      if (typeof UMotion !== 'undefined') UMotion.flash(rect, radius);
      fly(src, from);
      const added = [...cartByProduct()].find(([key, qty]) => qty > (beforeByProduct.get(key) || 0));
      const product = added && products.find((p) => String(p.id) === added[0]);
      miniCart(src, product ? productName(product) : tr('To‘plam', 'Набор'));
    }, 0);
  }
  document.addEventListener('click', onAddPress, true);

  function afterRender() {
    // Mahsulot sahifasi app-content ichida chiziladi — Lenta uni to'sib qolmasin.
    if (feedEl && (currentTab !== 'home' || activePage || selectedProductModal || !isActive())) closeFeed();
    syncFeed();
    syncCart();
    if (window.UZal?.isOpen()) {
      if (currentTab !== 'home' || activePage || selectedProductModal || !isActive()) window.UZal.close(true);
      else window.UZal.sync();
    }
  }

  /* ---------- Bosishlar ---------- */

  function onClick(event) {
    const el = event.target.closest?.('[data-sv]');
    if (!el) return;
    if (swiped && el.closest('.sv-stage')) { swiped = false; return; }
    const { sv, id, kind, i } = el.dataset;
    switch (sv) {
      case 'open': openProductDetailModal(id); break;
      case 'add': addToCart(id, event); break;
      case 'banner': openBannerTarget(id); break;
      case 'campaign': openCampaignDetail(kind, id); break;
      case 'category': adminCatParentId = id; categoryPage = 1; switchTab('categories'); break;
      case 'catalog': adminCatParentId = null; categoryPage = 1; switchTab('categories'); break;
      case 'dot': go(Number(i)); startStage(); break;
      case 'cart': switchTab('cart'); break;
      case 'story': openStory(Number(i)); break;
      case 'story-next': nextStory(); break;
      case 'story-prev': prevStory(); break;
      case 'story-close': closeStory(); break;
      case 'story-open': closeStory(); openProductDetailModal(id); break;
      case 'story-campaign': closeStory(); openCampaignDetail(kind, id); break;
      case 'zal': window.UZal?.open(); break;
      case 'feed': openFeed(); break;
      case 'feed-close': closeFeed(); render(); break;
      case 'feed-add': addToCart(id, event); break;
      case 'feed-fav': toggleFavorite(id); syncFeed(); break;
      case 'feed-media': {
        const now = Date.now();
        if (lastTap.id === id && now - lastTap.at < 350) {
          burstHeart(el.closest('.sv-feed-slide'));
          if (!favoriteProductIds.has(id)) { toggleFavorite(id); syncFeed(); }
          lastTap = { id: '', at: 0 };
        } else lastTap = { id, at: now };
        break;
      }
      default: break;
    }
  }

  document.addEventListener('click', onClick);

  return { normalizeView, isActive, topHtml, shelfTitleHtml, homeClass, mount, stop, afterRender, closeFeed, info };
})();
