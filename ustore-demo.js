/* Namuna do'kon: har bir odam o'z nusxasini ko'radi.
   Tovarlar va narxlar serverdan o'qiladi. Savat, buyurtma, yoqqanlar, profil va yozishma esa faqat shu
   brauzerda, shu oynada turadi: serverga yozilmaydi, xabar ketmaydi, pul olinmaydi. Yangi kirgan odam
   do'konni boshidagi holatda ko'radi. Fayl faqat server boot'da `demo: true` deganda yuklanadi. */
window.UDemo = (() => {
  'use strict';
  const say = (uz, ru) => (uiLang === 'ru' ? ru : uz), now = () => new Date().toISOString(), KEY = `ustore:demo:${BOT_ID}`;
  const blank = () => ({ orders: [], likes: [], seen: [], draft: null, profile: null, tickets: [], messages: {}, waits: [], n: 0 });
  let on = false, fresh = false, state = blank();
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* xotirada qoladi */ } };
  const id = () => globalThis.crypto?.randomUUID?.() || `d-${Date.now()}-${++state.n}`;
  const refuse = (code = 'demo_readonly') => { throw new Error(code); };

  /* ================= Boshlash ================= */

  function forget() {
    // Shu brauzerdagi eski savat va shaxsiy ma'lumot tozalanadi; til va tezlik keshi qoladi.
    const mine = /:(cart|bundleCart|checkoutDraft|checkoutRequestKey|registeredUser|guestTrackingCode|guest-likes|shopStyle|homeView)$/;
    try { Object.keys(localStorage).filter((k) => k.startsWith(`ustore:${BOT_ID}:`) && mine.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (_) { /* yopiq xotira */ }
    cart = {}; bundleCart = {}; registeredUser = null; checkoutDraft = { step: 1, flowVersion: CHECKOUT_FLOW_VERSION, fullname: '', phone: '', regionKey: 'tashkent_city', district: '', address: '' };
    shopStyle = { preset: 'general', card: 'classic', category: 'mosaic', motion: 'full' }; // oldin tanlab ko'rilgan dizayn ham qaytadi
    currentUser.firstName = ''; currentUser.lastName = ''; currentUser.phone = '';
  }
  function start(boot) {
    if (!on) {
      let saved = null; try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (_) { /* yangi */ }
      fresh = !saved; state = { ...blank(), ...saved }; if (fresh) { forget(); keep(); }
    }
    on = true;
    // To'lov: karta raqami ko'rsatilmaydi, hamma hududda "Click orqali" turadi. Haqiqiy Click ochilmaydi.
    const pay = boot.fulfillmentConfig?.payments || {}, regions = Object.fromEntries(TOP_LEVEL_REGION_IDS.map((r) => [r, { enabled: true }]));
    boot.fulfillmentConfig = { ...boot.fulfillmentConfig, payments: { ...pay, methods: [...(pay.methods || []).filter((m) => m.id === 'CASH'), { id: 'CLICK', name: say('Click orqali', 'Через Click'), enabled: true, regions }] } };
    return Object.assign(boot, { profile: state.profile, profileHint: null, isBlocked: false, isWarned: false, pendingStaffInvite: null, legalConsentRequired: false, ordersPaused: false, mySubscribedProductIds: [], stockSubscriptions: state.waits });
  }
  // "Dizayn" oynasi va eslatma do'kon chizilgach qo'shiladi.
  function ready() {
    document.body.classList.add('is-demo');
    if (document.getElementById('ustore-try') || window.UTry) return;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = './ustore-try.css?v=1'; document.head.append(css);
    ensureScript('./ustore-try.js?v=1').then(() => UTry.start(null, { fresh })).catch(() => {});
  }
  function reset() { try { sessionStorage.removeItem(KEY); } catch (_) { /* yopiq xotira */ } forget(); location.reload(); }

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
    create_order(p) { const again = state.orders.find((o) => p.checkoutKey && o.key === p.checkoutKey); if (again) return { order: again }; const o = { ...order(p), key: p.checkoutKey }; state.orders.unshift(o); keep(); return { order: o }; },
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
    create_support_ticket(p) { const t = { id: id(), orderId: p.orderId || null, ticketType: p.ticketType || 'SUPPORT', status: 'OPEN', createdAt: now() }; state.tickets.unshift(t); return talk(t, p.message); },
    send_support_message({ ticketId, body }) { return talk(state.tickets.find((t) => t.id === ticketId) || refuse('not_found'), body); },
    close_support_ticket({ ticketId }) { const t = state.tickets.find((x) => x.id === ticketId) || refuse('not_found'); t.status = 'CLOSED'; keep(); return { ticket: t }; },
  };
  // null qaytsa so'rov odatdagidek serverga boradi (faqat o'qish).
  function answer(action, payload) {
    if (!on || READ.has(action)) return null;
    return (async () => { if (!Object.hasOwn(local, action)) refuse(); return structuredClone(await local[action](payload || {})); })();
  }

  const payNote = () => `<p class="fc-demo-note">${say('Bu namuna do‘kon, pul yechilmaydi.', 'Это пример магазина, деньги не спишутся.')}</p>`;
  const doneNote = () => `<p class="fc-demo-note">${say('Bu namuna buyurtma, uni faqat siz ko‘rasiz.', 'Это пробный заказ, его видите только вы.')}</p>`;
  const site = () => `<a class="fc-btn-secondary" href="https://ustr.uz/" target="_blank" rel="noopener">${say('O‘zimga do‘kon ochish', 'Открыть свой магазин')}</a>`;
  return { get on() { return on; }, start, ready, reset, answer, payNote, doneNote, site };
})();
