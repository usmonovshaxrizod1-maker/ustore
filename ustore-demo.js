/* Namuna do'kon: har bir odam o'z nusxasini ko'radi.
   Tovarlar va narxlar serverdan o'qiladi. Savat, buyurtma, yoqqanlar, profil va yozishma esa faqat shu
   brauzerda, shu oynada turadi: serverga yozilmaydi, xabar ketmaydi, pul olinmaydi. Yangi kirgan odam
   do'konni boshidagi holatda ko'radi. Fayl faqat server boot'da `demo: true` deganda yuklanadi.
   "Admin" bosilsa boshqaruv ham shu brauzerdagi nusxada ochiladi (ustore-demo-store.js): serverda hech kimga
   admin huquqi berilmaydi, savdo raqamlari o'ylab topilgan. */
window.UDemo = (() => {
  'use strict';
  const say = (uz, ru) => (uiLang === 'ru' ? ru : uz), now = () => new Date().toISOString(), KEY = `ustore:demo:${BOT_ID}`;
  const blank = () => ({ orders: [], likes: [], seen: [], draft: null, profile: null, tickets: [], messages: {}, waits: [], n: 0, role: 'user' });
  const STORE = `${KEY}:store`, SAMPLE_ORDERS = 300;
  let store = null, busy = false, saving = 0; // boshqaruv nusxasi: birinchi marta "Admin" bosilganda ochiladi
  let on = false, fresh = false, state = blank();
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* xotirada qoladi */ } };
  const id = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now()}-${++state.n}`;
  const refuse = (code = 'demo_readonly') => { throw new Error(code); };

  /* ================= Boshlash ================= */

  function forget() {
    // Shu brauzerdagi eski savat va shaxsiy ma'lumot tozalanadi; til va tezlik keshi qoladi.
    const mine = /:(cart|bundleCart|checkoutDraft|checkoutRequestKey|registeredUser|guestTrackingCode|guest-likes|shopStyle|homeView|adminHint|adminSeenOrder)$/;
    try { Object.keys(localStorage).filter((k) => k.startsWith(`ustore:${BOT_ID}:`) && mine.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (_) { /* yopiq xotira */ }
    cart = {}; bundleCart = {}; registeredUser = null; checkoutDraft = { step: 1, flowVersion: CHECKOUT_FLOW_VERSION, fullname: '', phone: '', regionKey: 'tashkent_city', district: '', address: '' };
    shopStyle = { preset: 'general', card: 'classic', category: 'mosaic', motion: 'full' }; // oldin tanlab ko'rilgan dizayn ham qaytadi
    currentUser.firstName = ''; currentUser.lastName = ''; currentUser.phone = '';
  }
  async function start(boot) {
    if (!on) {
      let saved = null; try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (_) { /* yangi */ }
      fresh = !saved; state = { ...blank(), ...saved }; if (fresh) { forget(); keep(); }
    }
    on = true;
    // To'lov: karta raqami ko'rsatilmaydi, hamma hududda "Click orqali" turadi. Haqiqiy Click ochilmaydi.
    const pay = boot.fulfillmentConfig?.payments || {}, regions = Object.fromEntries(TOP_LEVEL_REGION_IDS.map((r) => [r, { enabled: true }]));
    boot.fulfillmentConfig = { ...boot.fulfillmentConfig, payments: { ...pay, methods: [...(pay.methods || []).filter((m) => m.id === 'CASH'), { id: 'CLICK', name: say('Click orqali', 'Через Click'), enabled: true, regions }] } };
    if (!store && sessionStorage.getItem(STORE)) await openStore(boot).catch(() => { state.role = 'user'; });
    if (store) live(boot);
    return Object.assign(boot, state.role === 'admin' && store ? { isAdmin: true, ...RIGHTS, legalDocuments: store.legalDocs() } : null, { profile: state.profile, profileHint: null, isBlocked: false, isWarned: false, pendingStaffInvite: null, legalConsentRequired: false, ordersPaused: false, mySubscribedProductIds: [], stockSubscriptions: state.waits });
  }
  // "Dizayn" oynasi va eslatma do'kon chizilgach qo'shiladi.
  function ready() {
    document.body.classList.add('is-demo'); drawRole();
    if (document.getElementById('ustore-try') || window.UTry) return;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = './ustore-try.css?v=1'; document.head.append(css);
    ensureScript('./ustore-try.js?v=1').then(() => UTry.start(null, { fresh })).catch(() => {});
  }
  function reset() { clearTimeout(saving); store = null; try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(STORE); } catch (_) { /* yopiq xotira */ } forget(); location.reload(); }

  /* ================= Boshqaruv ================= */

  const RIGHTS = { myPermissions: ['*'], staffRole: 'OWNER', canViewAuditLog: true };
  const saveStore = () => { clearTimeout(saving); saving = setTimeout(() => { if (!store) return; try { sessionStorage.setItem(STORE, JSON.stringify({ ...store.db, orders: store.db.orders.filter((o) => o.sample), tickets: store.db.tickets.filter((t) => t.sample) })); } catch (_) { /* katta rasm sig'masa, xotirada turaveradi */ } }, 250); };
  async function openStore(boot) {
    if (store) return store;
    await ensureScript('./ustore-demo-store.js?v=1');
    let db = null; try { db = JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (_) { /* yangidan */ }
    const old = !!db;
    if (!old) {
      const [goods, deals] = await Promise.all([callApi('get_catalog', {}), callApi('get_marketing_campaigns', {}).catch(() => ({}))]), c = boot?.shopContact || shopContact || {};
      const row = (list) => (Array.isArray(list) ? list : []).map((x) => ({ ...x }));
      db = { products: goods.products || [], categories: goods.categories || [], promos: row(deals.promotions), bundles: row(deals.bundles), tierGroups: row(deals.tiers), gifts: row(deals.gifts), personal: [], banners: row(activeBanners), rewards: [], trash: [], reviews: [], favorites: { admin: [], user: [] }, recent: { admin: [], user: [] }, drafts: {}, designDraft: null, tickets: [], messages: {}, orders: [],
        settings: { ...c, orders_paused: false, low_stock_threshold: shopLowStockThreshold, featured_category_ids: featuredCategories, fulfillment_config: fulfillmentConfig }, design: {}, domains: [{ id: 'd1', kind: 'SUBDOMAIN', hostname: 'namuna.ustr.uz', status: 'ACTIVE', dnsStatus: 'VERIFIED', tlsStatus: 'ACTIVE', isPrimary: true, dnsRecords: [] }] };
    }
    const s = window.UDemoStore(db);
    if (!old) {
      db.orders = s.sampleOrders(SAMPLE_ORDERS);
      // Uchta tovar ataylab kam: "Diqqat" va ombor qanday ishlashi ko'rinsin.
      db.products.filter((p) => !p.deleted_at && !(p.variants || []).length && p.stock > 5).slice(12, 17).forEach((p, i) => { p.stock = [1, 2, 1, 0, 0][i]; if (!p.stock) p.status = 'OUT_OF_STOCK'; });
      const ask = (n, name, body, mins) => { const m = { id: `q${n}`, sender: 'USER', body, createdAt: new Date(Date.now() - mins * 60000).toISOString() }, t = { id: `t${n}`, sample: true, tgId: String(9100 + n), ticketType: 'SUPPORT', status: 'OPEN', createdAt: m.createdAt, lastMessage: m, customer: { name, phone: '+998900000000' } }; db.tickets.push(t); db.messages[t.id] = [m]; };
      ask(1, 'Malika Yusupova', say('Salom, bugun yetkazib berasizmi?', 'Здравствуйте, доставите сегодня?'), 18); ask(2, 'Jasur Aliyev', say('L o‘lchami bormi?', 'Есть размер L?'), 95);
    }
    // Shu odamning o'z buyurtmasi va savoli ham adminda ko'rinadi: bitta nusxa ustida ishlanadi.
    db.orders = [...state.orders, ...db.orders]; db.tickets = [...state.tickets, ...db.tickets]; Object.assign(db.messages, state.messages); state.messages = db.messages;
    store = s; saveStore(); return s;
  }
  // Adminda o'zgartirilgan nom, banner va sozlamalar xaridor tomonda ham turadi.
  function live(boot) {
    const { settings: s, banners, design } = store.db; if (s.touched) boot.shopContact = { ...boot.shopContact, ...Object.fromEntries(Object.keys(boot.shopContact || {}).filter((k) => k in s).map((k) => [k, s[k]])) };
    Object.assign(boot, { activeBanners: banners.filter((b) => b.isActive !== false).slice(0, 5), featuredCategories: s.featured_category_ids || [], lowStockThreshold: s.low_stock_threshold }); if (design.style) boot.shopStyle = { ...boot.shopStyle, ...design.style };
    if (design.colors) boot.designSettings = { themeId: design.theme_id || 'custom', colors: design.colors };
  }
  // Haqiqiy xizmatga ulanadigan yoki odam taklif qiladigan amallar namunada ishlamaydi.
  const OUTSIDE = /^(click|payme|uzum|billz)_(?!get_status$)|^domains_(?!list$|get_)|^staff_(?!list$)|^role_(?!list$)|^shop_web_credentials|_admin$|^(transfer_ownership|setup_bot_webhook|hall_try|open_shop|save_setup|remind_abandoned_cart|create_abandoned_cart_campaign)$/;
  const QUIET = /^(get_|list_|marketing_summary)|_(list|status|detail|preview|take|accept|start)$/;
  function manage(action, p) {
    const { db, actions } = store;
    if (action === 'get_my_permissions') return RIGHTS;
    if (action === 'cutout_start') return { mode: 'device', reason: 'demo', left: 0, quota: 0 };
    if (OUTSIDE.test(action)) { setTimeout(() => showActionToast(say('Bu amal o‘z do‘koningizda ishlaydi', 'Это работает в вашем магазине'), 'info', 2400), 60); refuse(); }
    if (/design/.test(action)) db.design = { ...db.design, theme_id: designSettings.themeId, colors: designSettings.colors, style: { ...shopStyle } };
    const out = Object.hasOwn(actions, action) ? actions[action](p, 'admin') : { ok: true };
    if (!QUIET.test(action)) { if (action === 'set_shop_contact') db.settings.touched = true; saveStore(); keep(); }
    return out ?? { ok: true };
  }

  const isAdmin = () => isAdminMode && isUserAnAdmin;
  // Rol almashganda sahifa qayta yuklanmaydi: huquq va ro'yxatlar shu yerda yangilanadi.
  let shopDocs = null;
  async function role(next) {
    if (busy || (next === 'admin') === isAdmin()) return; busy = true; drawRole(next);
    try {
      if (next === 'admin') await Promise.all([openStore(), ensureAdminBundle()]);
      else if (window.UAdmin?.previewing()) { isAdminMode = true; UAdmin.sync(); }
      state.role = next; keep(); const yes = next === 'admin';
      isUserAnAdmin = isAdminMode = yes; myPermissions = yes ? ['*'] : []; staffRole = yes ? 'OWNER' : null; canViewAuditLog = yes; shopDocs ||= legalDocuments; legalDocuments = yes ? store.legalDocs() : store.db.legal || shopDocs;
      orders = []; ordersLoaded = false; ordersLoading = false; usersLoaded = false; supportTicketsLoaded = false; adminSupportTicketsLoaded = false; dashboardLiteData = null; adminActionCenter = null; adminActionCenterLoaded = false; marketingCampaignsLoaded = false; selectedOrderModal = null; warehouseSummaryLoaded = false;
      activeBanners = store.db.banners.filter((b) => b.isActive !== false).slice(0, 5); closeAdminCommandCenter();
      await loadCatalog(); applyDesignColors(designSettings.colors, designSettings.themeId); switchTab('home'); if (!yes) loadOrdersLazy(); scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) { console.error(e); showActionToast(say('Ochilmadi, yana bosib ko‘ring', 'Не открылось, нажмите ещё раз'), 'error', 2200); }
    finally { busy = false; drawRole(); }
  }
  // "Xaridor | Admin": do'konning ikki tomoni bitta bosishda almashadi.
  function drawRole(next) {
    let box = document.getElementById('ud-role');
    if (!box) { box = document.createElement('div'); box.id = 'ud-role'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', say('Kim sifatida ko‘rasiz', 'Чьими глазами смотреть')); box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) role(b.dataset.v); }); document.body.append(box); }
    const now = next || (isAdmin() ? 'admin' : 'user'); box.classList.toggle('is-busy', busy); box.dataset.v = now;
    box.innerHTML = [['user', say('Xaridor', 'Покупатель')], ['admin', say('Admin', 'Админ')]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === now}">${l}</button>`).join('');
  }

  /* ================= Buyurtma ================= */

  function order(p) {
    const lines = (p.items || []).map((x) => {
      const g = products.find((y) => String(y.id) === String(x.productId)); if (!productVisibleInCurrentMode(g)) refuse('product_unavailable');
      const qty = Math.max(1, Math.floor(Number(x.qty) || 1)), size = x.size || null, color = x.color || null, left = productVariants(g).length ? variantQty(g, size, color) : Number(g.stock) || 0;
      if (qty > left) refuse('insufficient_stock');
      return { productId: g.id, product_id: g.id, id: g.id, sku: g.sku, name: g.name, nameRu: g.nameRu, img: g.thumbImg || g.img, size, color, price: variantPrice(g, size, color), qty };
    });
    for (const x of p.bundleItems || []) { const b = bundleCart[x.bundleId]; if (!b) refuse('bundle_unavailable'); lines.push({ id: x.bundleId, bundleId: x.bundleId, name: b.name, img: b.coverImageUrl || null, price: Number(b.bundlePrice) || 0, qty: Number(x.qty) || 1 }); }
    if (!lines.length) refuse('invalid_order_fields');
    const subtotal = lines.reduce((n, x) => n + x.price * x.qty, 0), off = checkoutDiscountState || {}, cut = (v) => Math.max(0, Number(v) || 0);
    const promoDiscount = cut(off.promoDiscount), tierDiscount = cut(off.tierDiscount), pay = Math.max(0, subtotal - promoDiscount - tierDiscount);
    const way = commerce.deliveryOptions(fulfillmentConfig, p.regionKey, p.district, pay).find((d) => d.id === p.deliveryMethodId); if (!way || way.eligible === false) refuse('delivery_method_not_available');
    const method = commerce.paymentOptions(fulfillmentConfig, p.regionKey, p.district).find((m) => m.id === p.paymentMethodId); if (!method) refuse('payment_method_not_available');
    const branch = way.kind === 'POST' ? checkoutBranches.find((b) => b.id === p.branchId) : null; if (way.kind === 'POST' && !branch) refuse('branch_required');
    const { deliveryFee, payableTotal } = commerce.calculateTotals(pay, way), region = REGION_DEFS.find((r) => r.code === p.regionKey);
    return {
      id: 1001 + state.orders.length, demo: true, isGuest: false, source: 'WEB', user: p.fullname, phone: p.phone, region: p.regionKey, district: branch?.district_or_city || p.district, address: branch?.full_address || p.address,
      items: lines, subtotal, deliveryFee, promoDiscount, tierDiscount, vipDiscount: 0, promoCode: promoDiscount ? p.promoCode : null, payableTotal, totalPrice: payableTotal, giftSnapshot: off.gift || null,
      status: 'NEW', paymentStatus: method.id === 'CLICK' ? 'PAID' : 'PENDING', paidAt: method.id === 'CLICK' ? now() : null, payMethod: method.id, payment: { methodId: method.id, label: method.name, receiptRequired: false },
      delivery: { methodId: way.id, kind: way.kind, label: way.providerName || '', providerName: way.providerName || null, regionKey: p.regionKey, regionLabel: region?.nameUz || p.regionKey, fee: deliveryFee, payer: way.payer || null, exactFee: way.exactFee ?? null, minFee: way.minFee ?? null, maxFee: way.maxFee ?? null, ...(branch ? { branchId: branch.id, branchName: branch.branch_name, branchDistrict: branch.district_or_city, branchAddress: branch.full_address } : {}) },
      shipment: { status: 'READY' }, hasReceipt: false, receiptReviewStatus: null, createdAt: now(),
    };
  }
  const find = (n) => state.orders.find((o) => String(o.id) === String(n)) || refuse('not_found');

  /* ================= Savol-javob ================= */

  const message = (sender, body) => ({ id: id(), sender, body: String(body || '').slice(0, 2000), createdAt: now(), readAt: sender === 'USER' ? now() : null });
  function talk(t, body) {
    const mine = message('USER', body); (state.messages[t.id] ||= []).push(mine);
    const reply = message('ADMIN', say('Salom! Bu namuna do‘kon. Haqiqiy do‘konda javob shu yerga keladi.', 'Здравствуйте! Это пример магазина. В настоящем магазине ответ придёт сюда.'));
    state.messages[t.id].push(reply); t.lastMessage = reply; t.status = 'ANSWERED'; keep(); return { ticket: t, message: mine };
  }
  const list = (key, value) => { state[key] = [value, ...state[key].filter((x) => x !== value)].slice(0, 60); keep(); };

  /* ================= Serverga bormaydigan amallar ================= */

  const READ = new Set(['boot', 'get_catalog', 'get_reviews', 'discount_preview', 'get_delivery_districts', 'get_delivery_branches', 'get_marketing_campaigns', 'get_campaign_detail', 'bundle_list']);
  const local = {
    create_order(p) { const again = state.orders.find((o) => p.checkoutKey && o.key === p.checkoutKey); if (again) return { order: again }; const o = { ...order(p), key: p.checkoutKey }; state.orders.unshift(o); store?.db.orders.unshift(o); keep(); return { order: o }; },
    get_my_orders: () => ({ orders: state.orders }),
    cancel_order({ orderId, reason }) { const o = find(orderId); Object.assign(o, { status: 'CANCELLED', cancelReason: reason || null, cancelledBy: 'CUSTOMER' }); keep(); return { order: o }; },
    confirm_order_received({ orderId }) { const o = find(orderId); Object.assign(o, { status: 'DELIVERED', deliveredAt: now() }); keep(); return { order: o }; },
    guest_track_order: () => refuse('guest_order_not_found'),
    async promo_preview({ code, items }) { const r = await callApi('discount_preview', { items, promoCode: code }); return r?.promo ? { valid: true, name: r.promo.name, discountAmount: r.promoDiscount, subtotal: r.subtotal } : { valid: false, error: 'not_found' }; },
    get_favorites: () => ({ productIds: state.likes }),
    toggle_favorite({ productId }) { const had = state.likes.includes(productId); if (had) { state.likes = state.likes.filter((x) => x !== productId); keep(); } else list('likes', productId); return { ok: true, isFavorite: !had }; },
    get_recent_views: () => ({ productIds: state.seen }), record_product_view({ productId }) { list('seen', productId); return { ok: true }; },
    get_checkout_draft: () => ({ draft: state.draft }), save_checkout_draft(p) { state.draft = { step: p.step || 1, payload: p.draft || {}, cartSignature: p.cartSignature || null, updatedAt: now() }; keep(); return { ok: true }; }, clear_checkout_draft() { state.draft = null; keep(); return { ok: true }; },
    save_cart_snapshot: () => ({ ok: true }), get_my_permissions: () => ({}),
    update_profile(p) { state.profile = { firstName: p.firstName || '', lastName: p.lastName || '', phone: p.phone || '' }; keep(); return { ok: true, profile: state.profile }; },
    subscribe_stock_notification({ productId, variantSku }) { state.waits.push({ productId, variantSku: variantSku || null }); keep(); return { ok: true }; },
    unsubscribe_stock_notification({ productId }) { state.waits = state.waits.filter((x) => x.productId !== productId); keep(); return { ok: true }; },
    get_my_support_tickets: () => ({ tickets: state.tickets }), get_support_messages: ({ ticketId }) => ({ messages: state.messages[ticketId] || [] }),
    create_support_ticket(p) { const t = { id: id(), orderId: p.orderId || null, ticketType: p.ticketType || 'SUPPORT', status: 'OPEN', createdAt: now(), tgId: 'me', customer: { name: state.profile?.firstName || say('Siz', 'Вы'), phone: state.profile?.phone || '' } }; state.tickets.unshift(t); store?.db.tickets.unshift(t); return talk(t, p.message); },
    send_support_message({ ticketId, body }) { return talk(state.tickets.find((t) => t.id === ticketId) || refuse('not_found'), body); },
    close_support_ticket({ ticketId }) { const t = state.tickets.find((x) => x.id === ticketId) || refuse('not_found'); t.status = 'CLOSED'; keep(); return { ticket: t }; },
  };
  const SHARED = new Set(['get_catalog', 'get_marketing_campaigns', 'get_campaign_detail', 'discount_preview']);
  // null qaytsa so'rov odatdagidek serverga boradi (faqat o'qish).
  function answer(action, payload) {
    if (!on) return null;
    // Boshqaruv ochilgan bo'lsa tovar, aksiya va narx ham shu nusxadan olinadi.
    if (store && SHARED.has(action)) return (async () => structuredClone(store.actions[action](payload || {}, isAdmin() ? 'admin' : 'user')))();
    if (READ.has(action) && !(isAdmin() && action === 'bundle_list')) return null;
    if (isAdmin()) return (async () => structuredClone(manage(action, payload || {})))();
    return (async () => { if (!Object.hasOwn(local, action)) refuse(); return structuredClone(await local[action](payload || {})); })();
  }

  const payNote = () => `<p class="fc-demo-note">${say('Bu namuna do‘kon, pul yechilmaydi.', 'Это пример магазина, деньги не спишутся.')}</p>`;
  const doneNote = () => `<p class="fc-demo-note">${say('Bu namuna buyurtma, uni faqat siz ko‘rasiz.', 'Это пробный заказ, его видите только вы.')}</p>`;
  const site = () => `<a class="fc-btn-secondary" href="https://ustr.uz/" target="_blank" rel="noopener">${say('O‘zimga do‘kon ochish', 'Открыть свой магазин')}</a>`;
  const adminNote = () => `<p class="fc-demo-note">${say('Savdo raqamlari namuna uchun. Bemalol bosing, hech narsa buzilmaydi.', 'Цифры продаж для примера. Нажимайте смело, ничего не сломается.')}</p>`;
  return { get on() { return on; }, get own() { return !!store; }, start, ready, reset, answer, role, payNote, doneNote, adminNote, site };
})();
