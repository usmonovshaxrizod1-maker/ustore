/* UStorE admin ish joyi: mijoz do'konidan alohida menyu, bosh sahifa, "Yana"
   bo'limi, dizayn qoralamasi ("Do'konga yuborish") va sinov ko'rinishi.
   Ma'lumot va amallar asosiy ilovadan olinadi. */
window.UAdmin = (() => {
  'use strict';
  const doc = document;
  const art = (name) => `./assets/art/${name}.webp`;
  const isOn = () => !!(typeof isAdminMode !== 'undefined' && isAdminMode && isUserAnAdmin);
  const can = (perm) => typeof hasPermission === 'function' && hasPermission(perm);
  const say = (uz, ru) => tr(uz, ru);
  const esc = (value) => escapeHtml(value);

  let draft = null;
  let draftLoaded = false;
  let draftLoading = false;
  let preview = null; // jonli qiymatlar nusxasi — sinov ko'rinishidan qaytish uchun

  /* ---------- Menyu ---------- */

  const DESIGN_PAGES = ['DESIGN_SETTINGS', 'DESIGN_CUSTOM'];
  function activeKey() {
    if (activePage) return DESIGN_PAGES.includes(activePage) ? 'design' : 'more';
    if (currentTab === 'home') return 'dash';
    if (currentTab === 'orders') return 'orders';
    if (currentTab === 'categories' || currentTab === 'warehouse') return 'products';
    return 'more';
  }

  function newOrderCount() {
    const loaded = (typeof orders !== 'undefined' ? orders : []).filter((o) => o.status === 'NEW').length;
    return Number(adminActionCenter?.newOrders) || loaded;
  }

  function navItems() {
    const items = [
      { key: 'dash', icon: 'layout-dashboard', label: say('Boshqaruv', 'Панель'), run: () => switchTab('home') },
    ];
    if (can('orders.view')) items.push({ key: 'orders', icon: 'package', label: say('Buyurtmalar', 'Заказы'), badge: newOrderCount(), run: () => switchTab('orders') });
    items.push({ key: 'products', icon: 'boxes', label: say('Tovarlar', 'Товары'), run: () => switchTab('categories') });
    if (can('shop.settings.manage')) items.push({ key: 'design', icon: 'palette', label: say('Dizayn', 'Дизайн'), dot: !!draft, run: () => openDesignSettings() });
    items.push({ key: 'more', icon: 'layout-grid', label: say('Yana', 'Ещё'), run: () => switchTab('profile') });
    return items;
  }

  // Keng ekranda yon panelda joy ko'p: ko'p ishlatiladigan bo'limlar ham turadi.
  function sideItems() {
    const items = [];
    if (can('marketing.manage')) items.push({ key: 'mk', icon: 'megaphone', label: say('Marketing', 'Маркетинг'), run: () => openMarketingHubPage(), page: 'MARKETING_HUB' });
    if (can('reports.view')) items.push({ key: 'rp', icon: 'bar-chart-3', label: say('Hisobotlar', 'Отчёты'), run: () => openReportsPage(), page: 'REPORTS' });
    if (can('support.manage')) items.push({ key: 'sp', icon: 'messages-square', label: say('Yordam', 'Помощь'), run: () => openAdminSupportOrUserSupport(), page: 'SUPPORT' });
    if (can('shop.settings.manage')) items.push({ key: 'st', icon: 'settings-2', label: say('Sozlamalar', 'Настройки'), run: () => openShopParams(), page: 'SETTINGS' });
    return items;
  }

  let navSignature = '';
  function syncNav() {
    let nav = doc.getElementById('uc-admin-nav');
    if (!isOn()) { nav?.remove(); navSignature = ''; return; }
    const main = navItems();
    const side = sideItems();
    const active = activeKey();
    const sidePage = side.find((item) => item.page === activePage)?.key;
    const signature = JSON.stringify([uiLang, active, sidePage, main.map((i) => [i.key, i.badge || 0, !!i.dot]), side.map((i) => i.key)]);
    if (nav && signature === navSignature) return;
    navSignature = signature;
    if (!nav) {
      nav = doc.createElement('nav');
      nav.id = 'uc-admin-nav';
      nav.setAttribute('aria-label', say('Admin menyusi', 'Меню администратора'));
      doc.body.appendChild(nav);
    }
    const button = (item, on, extra = '') => `<button type="button" data-admin-nav="${item.key}" class="${extra}${on ? ' is-on' : ''}"${on ? ' aria-current="page"' : ''}><span><i data-lucide="${item.icon}"></i>${item.badge ? `<b>${item.badge > 99 ? '99+' : item.badge}</b>` : ''}${item.dot ? '<em></em>' : ''}</span><small>${esc(item.label)}</small></button>`;
    nav.innerHTML = `<div class="uc-admin-brand"><img src="${esc(squareLogo() || art('store'))}" alt=""><span>${esc(shopDisplayName())}</span></div>
      <div class="uc-admin-main">${main.map((item) => button(item, item.key === active && !(item.key === 'more' && sidePage))).join('')}</div>
      <div class="uc-admin-side">${side.map((item) => button(item, item.key === sidePage)).join('')}</div>
      <button type="button" data-admin-nav="view" class="uc-admin-view"><span><i data-lucide="eye"></i></span><small>${say('Do‘konni ko‘rish', 'Открыть магазин')}</small></button>`;
    safeCreateIcons();
  }

  const squareLogo = () => (typeof shopLogoSquareUrl !== 'undefined' && shopLogoSquareUrl) || '';

  /* ---------- Tovarlar: "Tovarlar | Ombor" ---------- */

  function syncProductsSwitch() {
    const host = doc.getElementById('app-content');
    if (!host) return;
    host.querySelector(':scope > .uc-seg')?.remove();
    if (!isOn() || !(currentTab === 'categories' || currentTab === 'warehouse') || !can('stock.view')) return;
    const seg = doc.createElement('div');
    seg.className = 'uc-seg';
    seg.innerHTML = `<button type="button" data-admin-seg="categories" class="${currentTab === 'categories' ? 'is-on' : ''}"><i data-lucide="boxes"></i>${say('Tovarlar', 'Товары')}</button><button type="button" data-admin-seg="warehouse" class="${currentTab === 'warehouse' ? 'is-on' : ''}"><i data-lucide="warehouse"></i>${say('Ombor', 'Склад')}</button>`;
    host.prepend(seg);
    safeCreateIcons();
  }

  /* ---------- Bosh sahifa (boshqaruv) ---------- */

  function renderHome(container) {
    loadDraft();
    const hour = new Date().getHours();
    const hello = hour < 11 ? say('Xayrli tong', 'Доброе утро') : hour < 18 ? say('Xayrli kun', 'Добрый день') : say('Xayrli kech', 'Добрый вечер');
    container.innerHTML = `<div class="uc-dash-host">
      <section class="uc-hero">
        <div><small>${hello}</small><h2>${esc(shopDisplayName())}</h2></div>
        <button type="button" data-admin-nav="view"><i data-lucide="eye"></i>${say('Do‘konni ko‘rish', 'Открыть магазин')}</button>
      </section>
      ${draftBarHtml()}
      <div id="fc-admin-command-center-root" class="uc-dash-inline"></div>
    </div>`;
    renderAdminCommandCenterOverlay();
    if (!dashboardLiteData) void loadAdminCommandCenterData(false);
  }

  /* ---------- "Yana" ---------- */

  function tile(image, label, action, badge = '') {
    return `<button type="button" onclick="${action}"><img src="${art(image)}" alt="" loading="lazy" width="64" height="64"><b>${esc(label)}</b>${badge ? `<em>${esc(badge)}</em>` : ''}</button>`;
  }

  function renderMore(container) {
    const staff = staffRole === 'OWNER' || can('staff.manage') || can('staff.permissions.manage');
    const tiles = [
      can('marketing.manage') ? tile('gift', say('Marketing', 'Маркетинг'), 'openMarketingHubPage()') : '',
      can('reports.view') ? tile('stats', say('Hisobotlar', 'Отчёты'), 'openReportsPage()') : '',
      can('reports.view') ? tile('heart', say('Mijozlar', 'Клиенты'), "openReportsPage();setReportsTab('CUSTOMERS')") : '',
      can('support.manage') ? tile('chat', say('Yordam', 'Помощь'), 'openAdminSupportOrUserSupport()', profileSupportNeedsBadge() ? '!' : '') : '',
      can('shop.settings.manage') ? tile('store', say('Sozlamalar', 'Настройки'), 'openShopParams()') : '',
      can('marketing.manage') ? tile('bag', say('Tashlab ketilgan savatlar', 'Брошенные корзины'), 'openAbandonedCartsPage()') : '',
      staff ? tile('crown', say('Xodimlar', 'Сотрудники'), 'openStaffPage()') : '',
      canViewAuditLog ? tile('search', say('Amallar jurnali', 'Журнал действий'), 'openAuditLogPage()') : '',
      canManageDomainsPage() ? tile('box', say('Domen', 'Домен'), 'openDomainsSettingsPage()') : '',
      tile('check', say('Web login va parol', 'Логин и пароль'), 'openShopWebCredentials()'),
    ].join('');
    container.innerHTML = `<div class="uc-more space-y-4">
      <section class="fc-profile-card">
        <div class="fc-profile-avatar">${currentProfileAvatarHtml()}</div>
        <div class="fc-profile-copy"><h2>${esc(currentProfileDisplayName())}</h2>${currentUser.phone && currentUser.phone !== '+998' ? `<p class="fc-profile-phone">${esc(currentUser.phone)}</p>` : ''}</div>
        <div class="fc-profile-actions">
          <button type="button" onclick="activePopupModal='REGISTRATION'; render();" class="fc-btn fc-btn-icon" title="${say('Tahrirlash', 'Изменить')}" aria-label="${say('Tahrirlash', 'Изменить')}"><i data-lucide="pencil" class="w-4 h-4"></i></button>
          ${browserBridge?.authenticated ? `<button type="button" onclick="performWebProfileSignOut()" class="fc-btn fc-btn-icon" title="${say('Chiqish', 'Выйти')}" aria-label="${say('Chiqish', 'Выйти')}"><i data-lucide="log-out" class="w-4 h-4"></i></button>` : ''}
        </div>
      </section>
      ${typeof renderPendingInviteBannerHtml === 'function' ? renderPendingInviteBannerHtml() : ''}
      <div class="uc-tiles">${tiles}</div>
    </div>`;
  }

  /* ---------- Dizayn qoralamasi ---------- */

  async function loadDraft(force = false) {
    if (!isOn() || !can('shop.settings.manage') || draftLoading || (draftLoaded && !force)) return;
    draftLoading = true;
    try {
      const result = await callApi('get_design_draft', {});
      draft = result?.designDraft || null;
      draftLoaded = true;
      if (draft) render();
    } catch (e) {
      console.error(e);
      draftLoaded = true; // eski server: qoralamasiz ishlayveradi
    } finally {
      draftLoading = false;
    }
  }

  async function saveDraft(change) {
    const result = await callApi('set_design_draft', change);
    draft = result?.designDraft || draft;
    draftLoaded = true;
    return draft;
  }

  // Dizayn sahifasi ko'rsatadigan joriy holat: qoralama bo'lsa o'sha.
  const designState = () => ({
    themeId: draft?.themeId || designSettings.themeId || 'minimal',
    colors: draft?.colors || designSettings.colors || {},
    homeView: draft?.homeView || shopHomeView,
    style: draft?.style || shopStyle,
  });

  function draftBarHtml() {
    if (!draft || !can('shop.settings.manage')) return '';
    return `<div class="uc-draft" role="status">
      <span><i data-lucide="pencil-ruler"></i><b>${say('Yuborilmagan dizayn bor', 'Есть неопубликованный дизайн')}</b></span>
      <div>
        <button type="button" data-admin-design="preview" class="is-soft"><i data-lucide="eye"></i>${say('Ko‘rish', 'Смотреть')}</button>
        <button type="button" data-admin-design="publish" class="is-main"><i data-lucide="send"></i>${say('Do‘konga yuborish', 'Опубликовать')}</button>
        <button type="button" data-admin-design="discard" class="is-icon" aria-label="${say('Bekor qilish', 'Отменить')}" title="${say('Bekor qilish', 'Отменить')}"><i data-lucide="trash-2"></i></button>
      </div>
    </div>`;
  }

  function applyLive(values) {
    if (!values) return;
    designSettings = { themeId: values.themeId || 'minimal', colors: values.colors || {} };
    if (values.homeView && typeof ShopVitrina !== 'undefined') shopHomeView = ShopVitrina.normalizeView(values.homeView);
    shopStyle = { ...shopStyle, ...(values.style || {}) };
    try {
      localStorage.setItem(scopedKey('design-settings-cache-v1'), JSON.stringify(designSettings));
      localStorage.setItem(scopedKey('homeView'), JSON.stringify(shopHomeView));
      localStorage.setItem(scopedKey('shopStyle'), JSON.stringify(shopStyle));
    } catch (_) {}
    applyDesignColors(designSettings.colors, designSettings.themeId);
  }

  function startPreview() {
    if (!draft) return;
    preview = { designSettings, shopHomeView, shopStyle };
    designSettings = { themeId: draft.themeId, colors: draft.colors };
    shopHomeView = typeof ShopVitrina !== 'undefined' ? ShopVitrina.normalizeView(draft.homeView) : draft.homeView;
    shopStyle = draft.style;
    isAdminMode = false;
    activePage = null;
    closeAdminCommandCenter();
    applyDesignColors(designSettings.colors, designSettings.themeId);
    switchTab('home');
    window.scrollTo(0, 0);
  }

  function restoreLive() {
    if (!preview) return;
    ({ designSettings, shopHomeView, shopStyle } = preview);
    preview = null;
    applyDesignColors(designSettings.colors, designSettings.themeId);
  }

  function backToPanel() {
    restoreLive();
    isAdminMode = true;
    applyDesignColors(designSettings.colors, designSettings.themeId);
    switchTab('home');
  }

  async function publish() {
    try {
      showActionToast(say('Do‘konga yuborilmoqda…', 'Публикуем…'), 'saving');
      const result = await callApi('publish_design', {});
      const wasPreview = !!preview;
      preview = null;
      draft = null;
      applyLive(result?.live);
      render();
      showActionToast(say('Do‘konga yuborildi — mijozlar yangi ko‘rinishni ko‘radi', 'Опубликовано — клиенты видят новый дизайн'), 'success', 2200);
      if (!wasPreview) window.UPremium?.shatter(doc.querySelector('.uc-hero,.fc-design-page-v2')?.getBoundingClientRect());
    } catch (e) {
      console.error(e);
      showActionToast(say('Yuborilmadi', 'Не опубликовано'), 'error', 1800);
    }
  }

  async function discard() {
    const ok = await fcConfirm(say('Qoralamani o‘chirish', 'Удалить черновик'), say('Yuborilmagan dizayn o‘zgarishlari o‘chadi. Mijozlar ko‘rayotgan do‘kon o‘zgarmaydi.', 'Неопубликованные изменения будут удалены. Магазин у клиентов не изменится.'), { confirmLabel: say('O‘chirish', 'Удалить') });
    if (!ok) return;
    try {
      await callApi('discard_design_draft', {});
      draft = null;
      if (preview) backToPanel();
      designDraft = activePage === 'DESIGN_SETTINGS' ? { themeId: designSettings.themeId, colors: { ...designSettings.colors } } : designDraft;
      render();
    } catch (e) {
      console.error(e);
      showActionToast(say('Amalga oshmadi', 'Не удалось'), 'error', 1500);
    }
  }

  // Egasi mijoz ko'rinishini ko'rayotganda pastda turadigan kichik panel.
  function syncPreviewBar() {
    let bar = doc.getElementById('uc-preview-bar');
    const show = typeof isUserAnAdmin !== 'undefined' && isUserAnAdmin && !isAdminMode;
    if (!show) { bar?.remove(); return; }
    if (!bar) {
      bar = doc.createElement('div');
      bar.id = 'uc-preview-bar';
      doc.body.appendChild(bar);
    }
    const signature = `${uiLang}|${!!preview}`;
    if (bar.dataset.signature === signature) return;
    bar.dataset.signature = signature;
    bar.innerHTML = `<span><i data-lucide="eye"></i>${preview ? say('Sinov ko‘rinishi', 'Предпросмотр') : say('Mijoz ko‘rinishi', 'Вид клиента')}</span>
      <button type="button" data-admin-design="back" class="is-soft">${say('Panelga qaytish', 'В панель')}</button>
      ${preview ? `<button type="button" data-admin-design="publish" class="is-main">${say('Do‘konga yuborish', 'Опубликовать')}</button>` : ''}`;
    safeCreateIcons();
  }

  /* ---------- Kvadrat logo (kichik joylar uchun) ---------- */

  function squareLogoHtml() {
    const url = squareLogo();
    return `<div class="uc-square-logo">
      <div class="uc-square-preview">${url ? `<img src="${esc(url)}" alt="">` : '<i data-lucide="image"></i>'}</div>
      <div><b>${say('Kvadrat logo', 'Квадратный логотип')}</b><small>${say('Kichik joylarda ko‘rinadi: ochilish oynasi va menyu', 'Для маленьких мест: заставка и меню')}</small></div>
      <input type="file" accept="image/*" class="hidden" id="uc-square-input">
      <button type="button" class="fc-btn fc-btn-secondary" data-admin-square="pick">${url ? say('Almashtirish', 'Заменить') : say('Rasm tanlash', 'Выбрать фото')}</button>
    </div>`;
  }

  // Istalgan nisbatdagi rasm 512×512 kvadratga sig'diriladi (fon shaffof qoladi).
  async function squareFile(file) {
    const bitmap = await createImageBitmap(file);
    const canvas = doc.createElement('canvas');
    canvas.width = canvas.height = 512;
    const scale = Math.min(512 / bitmap.width, 512 / bitmap.height);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    canvas.getContext('2d').drawImage(bitmap, (512 - w) / 2, (512 - h) / 2, w, h);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.9));
    // Eski iOS webp yoza olmaydi: u holda PNG.
    const usable = blob?.type === 'image/webp' ? blob : await new Promise((done) => canvas.toBlob(done, 'image/png'));
    return new File([usable], usable.type === 'image/webp' ? 'logo.webp' : 'logo.png', { type: usable.type });
  }

  async function saveSquareLogo(input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      showActionToast(say('Logo yuklanmoqda…', 'Загружаем логотип…'), 'saving');
      const prepared = await squareFile(file);
      const url = await uploadImageSnapshot({ file: prepared, preparing: Promise.resolve(prepared), url: null }, null, true);
      await callApi('set_shop_logo_square', { logoUrl: url });
      shopLogoSquareUrl = url;
      const preview = doc.querySelector('.uc-square-preview');
      if (preview) preview.innerHTML = `<img src="${esc(url)}" alt="">`;
      navSignature = '';
      syncNav();
      showActionToast(say('Logo saqlandi', 'Логотип сохранён'), 'success', 1400);
    } catch (e) {
      console.error(e);
      showActionToast(say('Logo saqlanmadi', 'Логотип не сохранён'), 'error', 1800);
    } finally {
      input.value = '';
    }
  }

  doc.addEventListener('change', (event) => { if (event.target?.id === 'uc-square-input') void saveSquareLogo(event.target); });
  doc.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-admin-square="pick"]')) doc.getElementById('uc-square-input')?.click();
  });

  /* ---------- Yangi buyurtma "tushib keladi" ---------- */

  function announceNewOrders() {
    if (!isOn() || typeof orders === 'undefined' || !orders.length) return;
    const top = Math.max(...orders.map((o) => Number(o.id) || 0));
    const key = scopedKey('adminSeenOrder');
    const seen = Number(localStorage.getItem(key)) || 0;
    if (top <= seen) return;
    localStorage.setItem(key, String(top));
    if (!seen) return;
    const order = orders.find((o) => Number(o.id) === top);
    if (!order || order.status !== 'NEW') return;
    const card = doc.createElement('button');
    card.type = 'button';
    card.className = 'uc-drop';
    card.innerHTML = `<img src="${art('box')}" alt=""><span><small>${say('Yangi buyurtma', 'Новый заказ')} #${esc(order.id)}</small><b>${esc(money(order.payableTotal ?? order.totalPrice))}</b></span>`;
    card.addEventListener('click', () => { card.remove(); openOrderModal(order.id); });
    doc.body.appendChild(card);
    setTimeout(() => card.remove(), 6000);
  }

  /* ---------- Ulanish ---------- */

  function applyStyle() {
    const style = typeof shopStyle === 'object' && shopStyle ? shopStyle : {};
    ['preset', 'card', 'category', 'motion'].forEach((key) => {
      const name = `uc${key[0].toUpperCase()}${key.slice(1)}`;
      if (style[key]) doc.body.dataset[name] = style[key];
      else delete doc.body.dataset[name];
    });
  }

  function sync() {
    doc.body.classList.toggle('uc-admin', isOn());
    if (isOn() && preview) restoreLive(); // boshqa yo'l bilan qaytilgan bo'lsa ham jonli qiymat tiklanadi
    applyStyle();
    syncNav();
    syncProductsSwitch();
    syncPreviewBar();
    announceNewOrders();
    if (isOn() && DESIGN_PAGES.includes(activePage)) loadDraft();
  }

  doc.addEventListener('click', (event) => {
    const nav = event.target.closest?.('[data-admin-nav]');
    if (nav) {
      const key = nav.dataset.adminNav;
      if (key === 'view') { if (draft) startPreview(); else toggleAdminRole(); return; }
      [...navItems(), ...sideItems()].find((item) => item.key === key)?.run();
      window.scrollTo(0, 0);
      return;
    }
    const seg = event.target.closest?.('[data-admin-seg]');
    if (seg) { switchTab(seg.dataset.adminSeg); return; }
    const design = event.target.closest?.('[data-admin-design]');
    if (!design) return;
    const action = design.dataset.adminDesign;
    if (action === 'preview') startPreview();
    else if (action === 'publish') void publish();
    else if (action === 'discard') void discard();
    else if (action === 'back') { if (preview) backToPanel(); else toggleAdminRole(); }
  });

  return { isOn, sync, renderHome, renderMore, saveDraft, designState, draftBarHtml, squareLogoHtml, hasDraft: () => !!draft, previewing: () => !!preview };
})();
