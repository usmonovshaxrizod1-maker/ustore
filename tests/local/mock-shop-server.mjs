// Lokal sinov serveri: do'kon ilovasini FITCORE nusxasi bilan, haqiqiy bazaga
// tegmasdan ochadi. Ma'lumot xotirada turadi, server qayta yonsa boshiga qaytadi.
//   node tests/local/mock-shop-server.mjs [port]
//   http://localhost:4173/?role=admin   http://localhost:4173/?role=user
// Ma'lumot fayli repo'ga kirmaydi: USTORE_LOCAL_DATA yoki Desktop/store bot/lokal-nusxa/fitcore.json
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Namuna do'kon (200 tovar) bo'lsa o'sha ochiladi; eski to'liq nusxa: USTORE_LOCAL_DATA=.../fitcore.json
const copyDir = path.resolve(root, '../store bot/lokal-nusxa'), sampleDir = path.join(copyDir, 'namuna'), sampleFile = path.join(sampleDir, 'namuna.json');
const dataFile = process.env.USTORE_LOCAL_DATA || (fs.existsSync(sampleFile) ? sampleFile : path.join(copyDir, 'fitcore.json'));
const port = Number(process.argv[2] || process.env.PORT || 4173);
const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
const DAY = 86400000;
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

const db = {
  products: raw.products, categories: raw.categories, settings: raw.shop_settings[0],
  design: raw.design_settings[0] || {}, promos: (dataFile === sampleFile ? raw.promotions : []).map((x) => ({ ...x, endsAt: x.endsInDays ? new Date(Date.now() + x.endsInDays * 86400000).toISOString() : x.endsAt || null })), bundles: dataFile === sampleFile ? raw.bundles : [], banners: dataFile === sampleFile ? raw.banners : [], tierGroups: [], gifts: [], personal: [],
  trash: [], reviews: [], favorites: { admin: [], user: [] }, recent: { admin: [], user: [] }, drafts: {}, designDraft: null,
  tickets: [], messages: {}, unknown: {}, profile: { firstName: 'Sinov', lastName: 'Mijoz', phone: '+998901234567' },
};

// ---- Sinov buyurtmalari: takrorlanadigan "tasodif", ismlar o'ylab topilgan.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(rnd() * list.length)];
const NAMES = ['Aziz Karimov', 'Dilnoza Rahimova', 'Jasur Aliyev', 'Malika Yusupova', 'Sardor Toshev', 'Nigora Salimova', 'Bekzod Umarov', 'Kamola Ergasheva', 'Otabek Nazarov', 'Shahnoza Qodirova', 'Rustam Hakimov', 'Zarina Olimova'];
const REGIONS = [['tashkent_city', 'Toshkent shahri'], ['samarkand', 'Samarqand'], ['fergana', 'Farg‘ona'], ['bukhara', 'Buxoro'], ['andijan', 'Andijon']];
const sellable = db.products.filter((p) => Number(p.price) > 0);
db.rewards = [];
db.hallUntil = new Date(Date.now() + 20 * DAY).toISOString(); // mahalliy sinovda 3D zal yoqilgan
db.domains = [{ id: 'dom-1', kind: 'SUBDOMAIN', hostname: dataFile === sampleFile ? 'namuna.ustr.uz' : 'fitcore.ustr.uz', status: 'ACTIVE', dnsStatus: 'VERIFIED', tlsStatus: 'ACTIVE', isPrimary: true, dnsRecords: [] }];
// Namuna do'kon buyurtmasiz ochiladi. Hisobotlarni sinash uchun: USTORE_LOCAL_ORDERS=150
const fakeOrders = Number(process.env.USTORE_LOCAL_ORDERS ?? (dataFile === sampleFile ? 0 : 150));
db.orders = Array.from({ length: fakeOrders }, (_, i) => {
  const ageDays = Math.floor(rnd() ** 1.4 * 75);
  const createdAt = new Date(Date.now() - ageDays * DAY - Math.floor(rnd() * 9) * 3600000);
  const items = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => {
    const p = sellable[Math.floor(rnd() ** 2 * sellable.length)];
    return { productId: p.id, product_id: p.id, id: p.id, sku: p.sku, name: p.name, img: p.thumb_img || p.img, price: Number(p.price), qty: 1 + Math.floor(rnd() * 2) };
  });
  const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0);
  const deliveryFee = pick([0, 0, 25000, 30000]);
  const r = rnd();
  const status = ageDays < 2 ? pick(['NEW', 'NEW', 'PROCESSING']) : ageDays < 5 ? pick(['PROCESSING', 'DELIVERED']) : r < 0.08 ? 'CANCELLED' : 'DELIVERED';
  const who = Math.floor(rnd() * NAMES.length), region = pick(REGIONS);
  return order({
    id: 100000 + i, tgId: String(9000 + who), user: NAMES[who], phone: `+99890${String(1000000 + who * 7919).slice(0, 7)}`,
    region: region[0] === 'tashkent_city' ? 'TASHKENT' : 'PROVINCE', address: 'Sinov ko‘chasi 1', items, subtotal, deliveryFee, status,
    paymentStatus: status === 'DELIVERED' ? 'PAID' : 'PENDING', payMethod: pick(['CASH', 'CASH', 'CARD', 'CLICK']), createdAt: createdAt.toISOString(),
    delivery: { regionKey: region[0], regionLabel: region[1], label: 'Kuryer' },
  });
}).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
function order(o) {
  const total = o.subtotal + (o.deliveryFee || 0);
  return { source: 'TELEGRAM', isGuest: false, guestTrackingCode: null, district: null, payableTotal: total, totalPrice: total, paymentDueAt: null,
    paidAt: o.paymentStatus === 'PAID' ? o.createdAt : null, refundedAt: null, internalNote: null, payment: { methodId: o.payMethod, label: { CASH: 'Naqd pul', CARD: 'Karta', CLICK: 'Click' }[o.payMethod] || o.payMethod },
    shipment: { status: 'READY' }, hasReceipt: false, receiptSentToTelegram: false, deliveredAt: o.status === 'DELIVERED' ? o.createdAt : null, cancelReason: null, cancelledBy: null,
    receiptReviewStatus: 'PENDING', receiptRejectReason: null, promoCode: null, promoDiscount: 0, tierDiscount: 0, vipDiscount: 0, tierId: null, tierSnapshot: null, discountSource: null, giftSnapshot: null, returnRequest: null, ...o };
}

const filialFile = path.join(path.dirname(sampleDir), 'filial.json'), filials = fs.existsSync(filialFile) ? JSON.parse(fs.readFileSync(filialFile, 'utf8')) : [];
// Tuman nomlarini haqiqiy serverdagi kodning o'zi ajratadi.
const shopApi = fs.readFileSync(path.join(root, 'supabase/functions/shop-api/index.ts'), 'utf8'), cut = (from, to) => shopApi.slice(shopApi.indexOf(from), shopApi.indexOf(to, shopApi.indexOf(from)));
const districtLabels = new Function('data', (await import('esbuild')).transformSync(`${cut('const DISTRICT_BASE_ALIASES', '// ---- Storage paths')}\n${cut('const parts = (data || []).map((r: any) => districtParts', 'return json({ districts })')}`, { loader: 'ts' }).code + '\nreturn districts;');
const live = (p) => p && !p.deleted_at && p.status !== 'DELETED';
const product = (id) => db.products.find((p) => p.id === id);
const inRange = (payload = {}) => {
  const days = { TODAY: 1, WEEK: 7, '7D': 7, DAYS_7: 7, MONTH: 30, '30D': 30, DAYS_30: 30, '90D': 90, QUARTER: 90, YEAR: 365, ALL: 3650 }[String(payload.period || 'MONTH').toUpperCase()] || 30;
  const from = payload.dateFrom ? Date.parse(payload.dateFrom) : Date.now() - days * DAY, to = payload.dateTo ? Date.parse(payload.dateTo) : Date.now();
  return { from, to, rows: db.orders.filter((o) => { const t = Date.parse(o.createdAt); return t >= from && t <= to; }) };
};
const sum = (rows) => rows.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + o.payableTotal, 0);
const group = (rows, key) => { const m = new Map(); for (const r of rows) { const [k, label, revenue, qty] = key(r); const x = m.get(k) || { key: k, label, name: label, revenue: 0, orders: 0, count: 0, qty: 0 }; x.revenue += revenue; x.salesAmount = x.revenue; x.regionLabel = label; x.regionCode = k; x.payMethod = k; x.orderCount = x.orders + 1; x.unitsSold = x.qty + (qty || 1); x.orders++; x.count++; x.qty += qty || 1; m.set(k, x); } return [...m.values()].sort((a, b) => b.revenue - a.revenue); };
const timeline = (rows, from, to) => { // server bilan bir xil: 45 kungacha kunlik, 180 gacha haftalik, keyin oylik
  const span = Math.ceil((to - from) / DAY), out = [], put = (key, label, r) => out.push({ key, label, salesAmount: sum(r), orderCount: r.filter((o) => o.status !== 'CANCELLED').length }), two = (n) => String(n).padStart(2, '0');
  if (span > 180) { for (const d = new Date(from); d.getTime() <= to; d.setUTCMonth(d.getUTCMonth() + 1)) { const key = d.toISOString().slice(0, 7); put(key, `${key.slice(5)}.${key.slice(2, 4)}`, rows.filter((o) => o.createdAt.startsWith(key))); } return out; }
  const size = (span > 45 ? 7 : 1) * DAY; for (let t = from; t < to; t += size) { const d = new Date(t); put(d.toISOString().slice(0, 10), `${two(d.getUTCDate())}.${two(d.getUTCMonth() + 1)}`, rows.filter((o) => { const x = Date.parse(o.createdAt); return x >= t && x < t + size; })); } return out; };
const months = () => Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 11 + i); const key = d.toISOString().slice(0, 7), r = db.orders.filter((o) => o.createdAt.startsWith(key) && o.status !== 'CANCELLED'), fake = db.orders.length > 20 && !r.length ? (18 + ((i * 7) % 11) * 3 + i * 2) * 1e6 : 0; return { key, salesAmount: sum(r) + fake, orderCount: r.length || Math.round(fake / 8e5) }; });
const buckets = (rows) => rows.reduce((b, o) => ({ ...b, [o.status]: (b[o.status] || 0) + 1 }), { NEW: 0, PROCESSING: 0, DELIVERED: 0, CANCELLED: 0, REJECTED: 0 });
const lines = (rows) => rows.filter((o) => o.status !== 'CANCELLED').flatMap((o) => o.items);
const topProducts = (rows) => group(lines(rows), (x) => [x.productId, x.name, x.price * x.qty, x.qty]).map((x) => ({ ...x, id: x.key, productId: x.key, img: product(x.key)?.thumb_img || product(x.key)?.img }));
const cash = (rows) => ({ orderedAmount: sum(rows), paidAmount: sum(rows.filter((o) => o.paymentStatus === 'PAID')), refundedAmount: 0, netReceivedAmount: sum(rows.filter((o) => o.paymentStatus === 'PAID')), deliveredOrders: rows.filter((o) => o.status === 'DELIVERED').length, uncollectedCashAmount: 0, uncollectedCashOrders: 0 });
const list = (name, coll) => ({ [`${name}_list`]: () => ({ [coll.key]: db[coll.store] }),
  [`${name}_create`]: (p) => { const row = { isActive: true, createdAt: now(), sortOrder: 0, usedCount: 0, ...p, id: uid() }; db[coll.store].unshift(row); return { ok: true, [coll.one]: row }; },
  [`${name}_update`]: (p) => { const id = p.id || p[`${coll.one}Id`]; const row = db[coll.store].find((x) => x.id === id); Object.assign(row || {}, p, { id }); return { ok: true, [coll.one]: row }; },
  [`${name}_delete`]: (p) => { const id = p.id || p[`${coll.one}Id`]; db[coll.store] = db[coll.store].filter((x) => x.id !== id); return { ok: true }; } });
const subtree = (id) => [id, ...db.categories.filter((c) => c.parent_id === id && !c.deleted_at).flatMap((c) => subtree(c.id))];
const FIELD = { name: 'name', nameRu: 'name_ru', price: 'price', oldPrice: 'old_price', stock: 'stock', desc: 'description', description: 'description', descriptionRu: 'description_ru', categoryId: 'category_id', img: 'img', variants: 'variants', sizes: 'sizes', images: 'images', attrs: 'attributes', thumbImg: 'thumb_img', isVisible: 'is_visible', isFeatured: 'is_featured', badge: 'badge' };
const colorsOf = () => db.design.colors || {};
const homeView = () => ({ layout: db.design.home_layout === 'classic' ? 'classic' : 'vitrina', feed: db.design.home_feed !== false, nav: db.design.nav_style || 'wave' });

const actions = {
  boot(p, role) {
    const s = db.settings, admin = role === 'admin';
    return { tgId: admin ? '1' : '9001', isAdmin: admin, isSuperAdmin: false, staffRole: admin ? 'OWNER' : null, myPermissions: admin ? ['*'] : [], canViewAuditLog: admin, isBlocked: false, isWarned: false,
      logoUrl: s.logo_url, logoSquareUrl: s.logo_square_url, logoType: s.logo_type || 'IMAGE', logoWordmark: s.logo_wordmark, botUsername: 'sinov_bot', billzAccessGranted: true, clickAccessGranted: true, paymeAccessGranted: true, uzumAccessGranted: true,
      mySubscribedProductIds: [], stockSubscriptions: [], ordersPaused: !!s.orders_paused, ordersPausedNote: s.orders_paused_note, activeBanners: db.banners.filter((b) => b.isActive).slice(0, 5),
      featuredCategories: (s.featured_category_ids || []).filter((e) => e?.categoryId), customerCancelCutoff: s.customer_cancel_cutoff || 'BEFORE_SHIPPED', customerCancellationEnabled: s.customer_cancellation_enabled !== false, returnRequestsEnabled: s.return_requests_enabled !== false,
      returnWindowDays: s.return_window_days || 7, returnPolicyText: s.return_policy_text, allowDiscountCombining: !!s.allow_discount_combining, maxCombinedDiscountPercent: s.max_combined_discount_percent, hasActivePromoCodes: db.promos.some((x) => x.isActive), customCategoryIcons: [], pendingStaffInvite: null,
      shopContact: { name: s.name, address: s.address, addressRu: s.address_ru, coordinates: s.coordinates, phone: s.phone, phone2: s.phone_2, phone3: s.phone_3, instagram: s.instagram, telegram: s.telegram, facebook: s.facebook, about: s.about, email: s.email, youtube: s.youtube, tiktok: s.tiktok, startMessage: s.start_message, startImageUrl: s.start_image_url, workHours: s.work_hours },
      hallUntil: db.hallUntil, hallTried: !!db.hallTried, hallOffer: true, lowStockThreshold: s.low_stock_threshold ?? 5, fulfillmentConfig: s.fulfillment_config || {}, designSettings: { themeId: db.design.theme_id || 'minimal', colors: colorsOf(), style: db.design.style || {} }, homeView: homeView(), shopStyle: db.design.style || {}, legalDocuments: [], legalConsentRequired: false, profile: db.profile, shopOpen: db.setup?.open !== false, setup: admin ? db.setup : null, demo: db.design.demo === true };
  },
  get_catalog: (p, role) => ({ products: db.products.filter((x) => live(x) && (role === 'admin' || x.is_visible !== false)), categories: db.categories.filter((c) => !c.deleted_at) }),
  edit_product_field({ productId, field, value, ...rest }) { const row = product(productId); if (!row) throw new Error('product_not_found'); row[FIELD[field] || field] = value; for (const [k, v] of Object.entries(rest)) if (FIELD[k]) row[FIELD[k]] = v; if (field === 'stock') row.status = Number(value) > 0 ? 'ACTIVE' : 'OUT_OF_STOCK'; return { product: row }; },
  update_product({ productId, patch = {} }) { const row = product(productId); if (!row) throw new Error('product_not_found'); for (const [k, v] of Object.entries(patch)) row[FIELD[k] || k] = v; if (Array.isArray(row.variants) && row.variants.length) { row.stock = row.variants.reduce((n, v) => n + (Number(v.qty) || 0), 0); row.price = row.variants[0].price; row.old_price = row.variants[0].oldPrice || null; } row.status = Number(row.stock) > 0 ? 'ACTIVE' : 'OUT_OF_STOCK'; return { product: row }; },
  quick_save_products({ rows = [] }) { return { products: rows.map((r) => { if (r.productId) { const row = product(r.productId); if (r.categoryId) row.category_id = r.categoryId; if (r.desc) row.description = r.desc; row.attributes = r.attrs || {}; return row; } const { product: row } = actions.add_product(r); row.is_visible = Number(r.price) > 0; return row; }) }; },
  bulk_create_categories({ paths = [] }) { const createdCategories = []; for (const path of paths) { let parent = null; for (const name of path) { let c = db.categories.find((x) => !x.deleted_at && (x.parent_id || null) === parent && x.name.toLowerCase() === name.toLowerCase()); if (!c) { c = actions.add_category({ name, parentId: parent }).category; createdCategories.push(c); } parent = c.id; } } return { results: [], createdCategories, summary: { newCategories: createdCategories.length } }; },
  add_product(p) { const row = { id: uid(), sku: String(1000 + db.products.length), status: 'ACTIVE', is_visible: true, is_featured: false, sold_count: 0, sort_order: 0, created_at: now(), sizes: null, variants: null }; for (const [k, v] of Object.entries(p)) if (FIELD[k]) row[FIELD[k]] = v; db.products.unshift(row); return { product: row }; },
  duplicate_product({ productId }) { const row = { ...product(productId), id: uid(), created_at: now() }; db.products.unshift(row); return { product: row }; },
  toggle_featured({ productId, id, isFeatured }) { const r = product(productId || id); r.is_featured = isFeatured ?? !r.is_featured; return { ok: true }; },
  toggle_product_visibility({ productId, value }) { const r = product(productId); r.is_visible = value ?? r.is_visible === false; return { ok: true, productId, isVisible: r.is_visible }; },
  bulk_move_products({ productIds = [], categoryId }) { const rows = productIds.map(product).filter(Boolean); rows.forEach((r) => { r.category_id = categoryId; }); return { products: rows, count: rows.length }; },
  bulk_trash_products({ productIds = [] }) { const batch = { id: uid(), kind: 'products', productIds, createdAt: now(), count: productIds.length }; productIds.forEach((id) => { const r = product(id); if (r) { r.deleted_at = now(); r.status = 'DELETED'; } }); db.trash.unshift(batch); return { ok: true, batchId: batch.id, count: productIds.length }; },
  delete_product: ({ productId, id }) => actions.bulk_trash_products({ productIds: [productId || id] }),
  restore_trash_batch({ batchId }) { const b = db.trash.find((x) => x.id === batchId); (b?.productIds || []).forEach((id) => { const r = product(id); r.deleted_at = null; r.status = Number(r.stock) > 0 ? 'ACTIVE' : 'OUT_OF_STOCK'; }); (b?.categoryIds || []).forEach((id) => { db.categories.find((c) => c.id === id).deleted_at = null; }); db.trash = db.trash.filter((x) => x !== b); return { ok: true }; },
  get_trash: () => ({ batches: db.trash }),
  bulk_apply_discount({ productIds = [], percent, discountPercent }) { const pc = Number(percent ?? discountPercent) || 0; const rows = productIds.map(product).filter(Boolean); rows.forEach((r) => { const base = Number(r.old_price) || Number(r.price); r.old_price = base; r.price = Math.round(base * (100 - pc) / 100 / 1000) * 1000; }); return { products: rows, updatedCount: rows.length, skippedCount: 0 }; },
  bulk_clear_discount({ productIds = [], restorePrice }) { const rows = productIds.map(product).filter((r) => r?.old_price); rows.forEach((r) => { if (restorePrice) r.price = r.old_price; r.old_price = null; }); return { products: rows, updatedCount: rows.length }; },
  bulk_stock_update({ updates = [] }) { const products = []; for (const u of updates) { const row = db.products.find((p) => live(p) && (p.sku === u.sku || (p.variants || []).some((v) => v.sku === u.sku))); if (!row) continue; const v = (row.variants || []).find((x) => x.sku === u.sku); if (v) { v.qty = u.stock; row.stock = row.variants.reduce((n, x) => n + Number(x.qty || 0), 0); } else row.stock = u.stock; row.status = row.stock > 0 ? 'ACTIVE' : 'OUT_OF_STOCK'; products.push(row); } return { products, errors: [] }; },
  customer_discount_create(p) { (db.batches ||= []).unshift({ id: uid(), isActive: true, customerCount: p.tgIds.length, createdAt: now(), ...p }); return { ok: true }; },
  upload_product_image: ({ imageUpload }) => ({ url: `data:${imageUpload.mimeType};base64,${imageUpload.base64}` }),
  get_product_price_history: () => ({ history: [] }),
  add_category(p) { const row = { id: uid(), name: p.name, name_ru: p.nameRu || null, parent_id: p.parentId || null, img: p.img || null, sort_order: 999, created_at: now(), icon_id: p.iconId || null, icon_emoji: p.iconEmoji || null, icon_type: p.iconType || null }; db.categories.push(row); return { category: row }; },
  edit_category({ categoryId, id, ...p }) { const row = db.categories.find((c) => c.id === (categoryId || id)); if (p.name) row.name = p.name; if ('parentId' in p) row.parent_id = p.parentId || null; if ('img' in p) row.img = p.img; return { category: row }; },
  move_category({ categoryId, id, parentId, newParentId }) { const row = db.categories.find((c) => c.id === (categoryId || id)); row.parent_id = newParentId ?? parentId ?? null; return { ok: true, category: row }; },
  get_category_delete_preview({ categoryId, id }) { const ids = subtree(categoryId || id); return { categoryCount: ids.length - 1, productCount: db.products.filter((p) => live(p) && ids.includes(p.category_id)).length }; },
  delete_category({ categoryId, id }) { const ids = subtree(categoryId || id); const productIds = db.products.filter((p) => live(p) && ids.includes(p.category_id)).map((p) => p.id); const r = actions.bulk_trash_products({ productIds }); db.trash[0].categoryIds = ids; ids.forEach((x) => { db.categories.find((c) => c.id === x).deleted_at = now(); }); return r; },
  get_dashboard_lite(p) {
    const since = (d) => db.orders.filter((o) => Date.parse(o.createdAt) >= Date.now() - d * DAY), { from, to, rows } = inRange(p), P = db.products.filter(live);
    const low = P.filter((x) => x.stock > 0 && x.stock <= 5), out = P.filter((x) => !(x.stock > 0)), today = db.orders.filter((o) => o.createdAt.slice(0, 10) === now().slice(0, 10));
    return { subscriptionDaysLeft: 24, sales: { today: sum(today), todayCount: today.length, week: sum(since(7)), weekCount: since(7).length, days30: sum(since(30)), days30Count: since(30).length, month: sum(since(27)), monthCount: since(27).length, allTime: sum(db.orders), allTimeCount: db.orders.length }, orders: buckets(db.orders), activeOrders: db.orders.filter((o) => ['NEW', 'PROCESSING'].includes(o.status)).length,
      products: { total: P.length, lowStock: low.length, lowStockIds: low.map((x) => x.id), outOfStock: out.length, outOfStockIds: out.map((x) => x.id), bestSellers: topProducts(db.orders).slice(0, 5) }, customers: { total: fakeOrders ? NAMES.length : 0, new30d: fakeOrders ? 4 : 0, repeat: fakeOrders ? 8 : 0, top: [], all: [] }, regions: group(db.orders, (o) => [o.delivery.regionKey, o.delivery.regionLabel, o.payableTotal]),
      selectedRange: { period: p.period, dateFrom: new Date(from).toISOString(), dateTo: new Date(to).toISOString(), sales: { amount: sum(rows), count: rows.length }, orders: buckets(rows), products: { revenueByProduct: topProducts(rows) } }, todayOrders: today.length, todayOrderTotal: sum(today), monthOrders: since(27).length, monthOrderTotal: sum(since(27)), outOfStock: out.length, lowStock: low.length, lowStockThreshold: 5, generatedAt: now() };
  },
  get_admin_action_center: () => ({ newOrders: db.orders.filter((o) => o.status === 'NEW').length, pendingReceipts: 0, supportPending: 0, lowStock: 12 }),
  get_report_overview(p) {
    const { from, to, rows } = inRange(p), prev = db.orders.filter((o) => { const t = Date.parse(o.createdAt); return t < from && t >= from - (to - from); }), ok = rows.filter((o) => o.status !== 'CANCELLED'), b = buckets(rows), pct = (a, c) => (c ? Math.round((a - c) / c * 1000) / 10 : null), top = topProducts(rows);
    const pay = group(ok, (o) => [o.payMethod, o.payment.label, o.payableTotal]), reg = group(ok, (o) => [o.delivery.regionKey, o.delivery.regionLabel, o.payableTotal]);
    return { period: p.period, dateFrom: new Date(from).toISOString(), dateTo: new Date(to).toISOString(), totalSales: sum(rows), orderCount: rows.length, completedOrders: b.DELIVERED, newOrders: b.NEW, cashFlow: cash(rows), cancelledOrders: b.CANCELLED, cancellationRate: rows.length ? b.CANCELLED / rows.length * 100 : 0, avgOrderValue: ok.length ? sum(rows) / ok.length : 0, totalUnitsSold: lines(rows).reduce((s, x) => s + x.qty, 0), totalCustomers: new Set(rows.map((o) => o.tgId)).size, newCustomers: 4, repeatCustomers: 8,
      topProduct: top[0] || null, topRegion: reg[0] || null, topPaymentMethod: pay[0] || null, salesTimeline: timeline(rows, from, to), paymentBreakdown: pay, regionBreakdown: reg, topProducts: top.slice(0, 10), orderStatuses: Object.entries(b).map(([status, count]) => ({ status, count })), prevTimeline: timeline(prev, from - (to - from), from), months: months(), salesGoal: db.salesGoal || 0,
      weekdaySales: Array.from({ length: 7 }, (_, i) => { const r = ok.filter((o) => (new Date(o.createdAt).getUTCDay() + 6) % 7 === i); return { salesAmount: sum(r), orderCount: r.length }; }),
      comparison: { totalSalesChangePercent: pct(sum(rows), sum(prev)), orderCountChangePercent: pct(rows.length, prev.length), avgOrderChangePercent: rows.length ? 3.1 : null, customersChangePercent: rows.length ? -8 : null, previousSales: sum(prev) } };
  },
  hall_try() { if (db.hallTried) throw new Error('hall_already_tried'); db.hallTried = true; db.hallUntil = new Date(Date.now() + 3 * DAY).toISOString(); return { ok: true, hallUntil: db.hallUntil }; },
  // Domen: qo'shiladi, ikkinchi tekshiruvda qator topiladi, uchinchisida tayyor bo'ladi.
  domains_list: () => ({ items: db.domains, nameserversReady: db.ns !== false }),
  domains_add: ({ hostname, mode }) => { const domain = { id: uid(), kind: 'CUSTOM', hostname, mode: mode || 'CNAME', status: 'DRAFT', dnsStatus: 'UNKNOWN', tlsStatus: 'UNKNOWN', isPrimary: false, dnsRecords: [] }; db.domains.push(domain); return { domain }; },
  domains_verify({ domainId }) {
    const d = db.domains.find((x) => x.id === domainId), step = (d.step = (d.step || 0) + 1);
    if (step === 1) Object.assign(d, { status: 'PENDING_DNS', dnsStatus: 'PENDING', dnsRecords: d.mode === 'NS' ? ['ada.ns.cloudflare.com', 'rob.ns.cloudflare.com'].map((value) => ({ type: 'NS', name: d.hostname, value, purpose: 'ROUTING' })) : [{ type: 'CNAME', name: d.hostname, value: 'shops.ustr.uz', purpose: 'ROUTING' }] });
    if (step === 3) Object.assign(d, { status: 'PENDING_TLS', dnsStatus: 'VERIFIED' });
    if (step > 3) Object.assign(d, { status: 'ACTIVE', dnsStatus: 'VERIFIED', tlsStatus: 'ACTIVE' });
    return { domain: d };
  },
  domains_set_primary: ({ domainId }) => { db.domains.forEach((d) => { d.isPrimary = d.id === domainId; }); return { domain: db.domains.find((d) => d.id === domainId) }; },
  domains_remove: ({ domainId }) => { db.domains = db.domains.filter((d) => d.id !== domainId); return { removed: true }; },
  domains_change_slug: ({ slug }) => { const d = db.domains.find((x) => x.kind === 'SUBDOMAIN'); d.hostname = `${slug}.ustr.uz`; return { domain: d }; },
  domains_get_mini_app_target: () => ({ target: { mode: 'DEFAULT', domainId: null, customDomainSwitchEnabled: false } }),
  // Fon kesish: haqiqiy xizmat 4175-portda ishlasa (cloud/cutout), shu yerdan chipta oladi.
  cutout_start: ({ count = 1 }) => { const left = Math.max(0, 200 - (db.cuts || 0)); return left ? { mode: 'cloud', url: `http://localhost:${port + 2}/`, tickets: Array.from({ length: Math.min(20, left, count) }, () => uid()), left, quota: 200 } : { mode: 'device', reason: 'quota', left: 0, quota: 200 }; },
  cutout_take: () => ({ ok: true }),
  cutout_accept: ({ tickets }) => { db.cuts = (db.cuts || 0) + tickets.length; return { ok: true, left: 200 - db.cuts, quota: 200 }; },
  set_sales_goal: (p) => { db.salesGoal = p.goal; return { ok: true, salesGoal: p.goal }; },
  get_sales_report(p) { const { from, to, rows } = inRange(p), ok = rows.filter((o) => o.status !== 'CANCELLED'); return { period: p.period, dateFrom: new Date(from).toISOString(), dateTo: new Date(to).toISOString(), totalSales: sum(rows), totalOrders: rows.length, soldOrderCount: ok.length, cashFlow: cash(rows), avgOrderValue: ok.length ? sum(rows) / ok.length : 0, salesTimeline: timeline(rows, from, to), byRegion: group(ok, (o) => [o.delivery.regionKey, o.delivery.regionLabel, o.payableTotal]), byProduct: topProducts(rows), byPaymentMethod: group(ok, (o) => [o.payMethod, o.payment.label, o.payableTotal]), byStatus: Object.entries(buckets(rows)).map(([status, count]) => ({ status, orderCount: count, salesAmount: sum(rows.filter((o) => o.status === status)) })) }; },
  get_customer_report(p) { const { rows } = inRange(p); const c = group(rows, (o) => [o.tgId, o.user, o.payableTotal]).map((x) => ({ tgId: x.key, name: x.name, phone: '+998901112233', totalSpent: x.revenue, successfulOrders: x.orders, orderCount: x.orders, lastOrderAt: now() })); return { piiVisible: true, kpi: { totalCustomers: c.length, newCustomers: Math.min(4, c.length), repeatCustomers: Math.min(8, c.length), oneTimeCustomers: Math.min(2, c.length), avgCustomerSpend: c.length ? 540000 : 0, topSpender: c[0] }, segment: p.segment, page: 1, pageSize: 20, totalCount: c.length, totalPages: 1, customers: c }; },
  get_product_report(p) { const { rows } = inRange(p); const t = topProducts(rows); return { view: p.view, totalSales: sum(rows), page: 1, pageSize: 20, totalCount: t.length, totalPages: 1, products: t.slice(0, 20).map((x, i) => ({ ...x, currentStock: product(x.key)?.stock ?? null, stockState: product(x.key)?.stock > 5 ? 'OK' : product(x.key)?.stock > 0 ? 'LOW' : 'OUT', unitsSoldDelta: (i % 5) - 2 })) }; },
  get_users_summary: () => ({ users: (fakeOrders ? NAMES : []).map((n, i) => ({ tgId: String(9000 + i), tg_id: String(9000 + i), firstName: n.split(' ')[0], lastName: n.split(' ')[1], name: n, phone: '+998901112233', ordersCount: 3 + i, totalSpent: 400000 * (i + 1), isBlocked: false, lastSeenAt: now() })) }),
  get_warehouse_summary: () => { const P = db.products.filter(live), low = P.filter((x) => x.stock > 0 && x.stock <= 5), out = P.filter((x) => !(x.stock > 0)); return { totalProducts: P.length, totalStock: P.reduce((s, x) => s + (Number(x.stock) || 0), 0), lowStock: low.length, lowStockIds: low.map((x) => x.id), outOfStock: out.length, outOfStockIds: out.map((x) => x.id), lowStockThreshold: 5, generatedAt: now() }; },
  marketing_summary: () => { const c = { featured: (db.settings.featured_category_ids || []).length, banners: db.banners.length, bundles: db.bundles.length, promos: db.promos.length, tiers: db.tierGroups.length, gifts: db.gifts.length, personal: db.personal.length }; return { counts: c, activeCounts: c, activeTotal: c.banners + c.bundles + c.promos + c.tiers + c.gifts + c.personal }; },
  get_campaign_detail: ({ kind, id }) => { const b = db.bundles.find((x) => x.id === id), c = db.promos.find((x) => x.id === id); return kind === 'BUNDLE' ? { kind, bundle: b } : { kind, promotion: c && { ...c, previewProducts: db.products.filter((x) => x.old_price).slice(0, 8) } }; },
  get_marketing_campaigns: () => ({ bundles: db.bundles, promotions: db.promos, tiers: [], gifts: [], personal: [] }),
  ...list('promo', { key: 'promotions', one: 'promotion', store: 'promos' }), ...list('bundle', { key: 'bundles', one: 'bundle', store: 'bundles' }), ...list('banner', { key: 'banners', one: 'banner', store: 'banners' }),
  ...list('discount_tier_group', { key: 'groups', one: 'group', store: 'tierGroups' }), ...list('automatic_gift', { key: 'rules', one: 'rule', store: 'gifts' }), ...list('reward_rule', { key: 'rules', one: 'rule', store: 'rewards' }), customer_discount_batch_list: () => ({ batches: [...(db.batches || []), ...db.personal] }), 
  promo_generate_code: () => ({ code: `SINOV${Math.floor(Math.random() * 90 + 10)}` }), banner_reorder: () => ({ ok: true }),
  get_all_orders: () => ({ orders: db.orders }), get_my_orders: () => ({ orders: db.orders.filter((o) => o.tgId === '9001') }),
  update_order_status({ orderId, id, status, newStatus }) { const o = db.orders.find((x) => String(x.id) === String(orderId || id)); o.status = newStatus || status; if (o.status === 'DELIVERED') { o.paymentStatus = 'PAID'; o.deliveredAt = now(); } return { order: o }; },
  cancel_order({ orderId, reason }) { const o = db.orders.find((x) => String(x.id) === String(orderId)); o.status = 'CANCELLED'; o.cancelReason = reason; return { order: o }; },
  create_order(p) { const items = (p.items || []).map((x) => { const r = product(x.productId || x.id); return { ...x, productId: r?.id, name: r?.name, img: r?.img, price: Number(r?.price) || 0, qty: Number(x.qty) || 1 }; }); const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0); const guest = !!p.guest; const o = order({ id: 200000 + db.orders.length, tgId: '9001', user: p.name || 'Sinov Mijoz', phone: p.phone || '+998901234567', region: p.region, address: p.address, items, subtotal, deliveryFee: 0, status: 'NEW', paymentStatus: 'PENDING', payMethod: p.payMethod || 'CASH', createdAt: now(), isGuest: guest, guestTrackingCode: guest ? '1234567890' : null, delivery: { regionKey: 'tashkent_city', regionLabel: 'Toshkent shahri' } }); db.orders.unshift(o); return { order: o }; },
  discount_preview: ({ items = [] }) => ({ source: null, subtotal: items.reduce((s, x) => s + (Number(product(x.productId || x.id)?.price) || 0) * (x.qty || 1), 0), totalDiscount: 0, promoDiscount: 0, tierDiscount: 0, vipDiscount: 0, vipInfo: null, allowCombining: false, nextTier: null, gift: null }),
  get_checkout_draft: (p, role) => ({ draft: db.drafts[role] || null }), save_checkout_draft: (p, role) => { db.drafts[role] = { step: p.step || 1, payload: p.payload || p.draft || {}, cartSignature: p.cartSignature, updatedAt: now() }; return { ok: true }; }, clear_checkout_draft: (p, role) => { delete db.drafts[role]; return { ok: true }; },
  // Haqiqiy filiallar ro'yxati (ochiq ma'lumot) lokal-nusxa/filial.json da turadi.
get_delivery_districts: ({ regionKey }) => ({ districts: districtLabels(filials.filter((b) => b.region === regionKey)) }),
  get_delivery_branches: ({ regionKey, provider }) => ({ branches: filials.filter((b) => b.region === regionKey && b.provider === provider) }),
  get_favorites: (p, role) => ({ productIds: db.favorites[role] }), toggle_favorite: ({ productId }, role) => { const f = db.favorites[role]; const i = f.indexOf(productId); if (i >= 0) f.splice(i, 1); else f.unshift(productId); return { ok: true, isFavorite: i < 0 }; },
  get_recent_views: (p, role) => ({ productIds: db.recent[role] }), record_product_view: ({ productId }, role) => { db.recent[role] = [productId, ...db.recent[role].filter((x) => x !== productId)].slice(0, 30); return { ok: true }; },
  get_design_draft: () => ({ ok: true, live: { themeId: db.design.theme_id || 'minimal', colors: colorsOf(), homeView: homeView(), style: db.design.style || {} }, designDraft: db.designDraft }),
  set_design_draft: (p) => { db.designDraft = p.draft || p; return { ok: true, designDraft: db.designDraft }; }, discard_design_draft: () => { db.designDraft = null; return { ok: true }; },
  publish_design: () => { const d = db.designDraft || {}; if (d.themeId) db.design.theme_id = d.themeId; if (d.colors) db.design.colors = d.colors; if (d.style) db.design.style = d.style; if (d.homeView) Object.assign(db.design, { home_layout: d.homeView.layout, home_feed: d.homeView.feed, nav_style: d.homeView.nav }); db.designDraft = null; return { ok: true, ...actions.get_design_draft() }; },
  set_design_settings: ({ themeId, colors }) => { db.design.theme_id = themeId; db.design.colors = colors; return { ok: true, designSettings: { themeId, colors } }; }, set_home_view: (p) => { Object.assign(db.design, { home_layout: p.layout, home_feed: p.feed, nav_style: p.nav }); return { ok: true, homeView: homeView() }; },
  save_setup: (p) => { if (db.setup && !db.setup.open) db.setup.step = Math.max(db.setup.step, p.step || 0); return { ok: true, setup: db.setup }; },
  open_shop: () => { db.setup = { open: true, step: 7 }; return { ok: true, setup: db.setup, url: 'https://sinov.ustr.uz', botUsername: 'sinov_bot' }; },
  set_shop_contact: (p) => { if ('workHours' in p) db.settings.work_hours = p.workHours; for (const k of ['name', 'address', 'phone', 'instagram', 'telegram', 'facebook', 'about', 'email', 'youtube', 'tiktok', 'coordinates']) if (k in p) db.settings[k] = p[k]; return { ok: true }; }, set_fulfillment_config: (p) => { db.settings.fulfillment_config = p.config || p.fulfillmentConfig; return { ok: true, fulfillmentConfig: db.settings.fulfillment_config }; },
  set_featured_categories: (p) => { db.settings.featured_category_ids = p.featuredCategories || p.categories || p.items || []; return { ok: true, featuredCategories: db.settings.featured_category_ids }; }, set_orders_paused: (p) => { db.settings.orders_paused = !!p.paused; db.settings.orders_paused_note = p.note; return { ok: true, ordersPaused: !!p.paused }; },
  update_profile: (p) => { Object.assign(db.profile, p); return { ok: true, profile: db.profile }; }, get_my_permissions: (p, role) => (role === 'user' ? {} : { staffRole: 'OWNER', myPermissions: ['*'], canViewAuditLog: true }),
  staff_list: () => ({ staff: [{ tgId: '1', telegramUserId: '1', name: 'Do‘kon egasi', role: 'OWNER', roles: [], status: 'ACTIVE' }], invites: [], roles: [] }), role_list: () => ({ permissions: [], roles: raw.roles.map((r) => ({ id: r.id, key: r.key, name: r.name, description: r.description, color: r.color, isSystem: !!r.is_system, permissions: [], usedCount: 0 })) }), get_admins_list: () => ({ admins: [] }),
  get_support_tickets: () => ({ tickets: db.tickets, page: 1, pageSize: 20, totalCount: db.tickets.length, totalPages: 1 }), get_my_support_tickets: () => ({ tickets: db.tickets }), get_support_messages: ({ ticketId }, role) => { const list = db.messages[ticketId] || []; for (const m of list) if (m.sender === (role === 'admin' ? 'USER' : 'ADMIN')) m.readAt ||= now(); return { messages: list }; },
  create_support_ticket: (p) => { const m = { id: uid(), sender: 'USER', body: p.message, createdAt: now() }, t = { id: uid(), tgId: '700001', orderId: p.orderId || null, ticketType: p.ticketType || 'SUPPORT', status: 'OPEN', createdAt: now(), lastMessage: m, customer: { name: db.profile?.firstName || 'Nigora Salimova', phone: '+998901234567' } }; db.tickets.unshift(t); db.messages[t.id] = [m]; return { ticket: t, message: m }; },
  send_support_message: ({ ticketId, body }, role) => { const t = db.tickets.find((x) => String(x.id) === String(ticketId)), m = { id: uid(), sender: role === 'admin' ? 'ADMIN' : 'USER', body, createdAt: now() }; (db.messages[ticketId] ||= []).push(m); if (role === 'admin') t.status = 'ANSWERED'; t.lastMessage = m; return { ticket: t, message: m }; },
  list_abandoned_carts: () => ({ carts: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 1, summary: {} }), list_admin_audit_log: () => ({ entries: [], page: 1, pageSize: 30, totalCount: 0, totalPages: 1 }), get_stock_movements: () => ({ movements: [] }), get_product_price_history: () => ({ history: [] }),
  billz_get_status: () => ({ connected: false }), click_get_status: () => ({ connected: false }), payme_get_status: () => ({ connected: false }), uzum_get_status: () => ({ connected: false }),
};
// Bosqichma-bosqich qo'shiladigan amallar alohida faylda turadi.
const extra = path.join(root, 'tests/local/mock-extra.mjs');
if (fs.existsSync(extra)) Object.assign(actions, (await import('./mock-extra.mjs')).default({ db, product, live, uid, now, sum, inRange, order }));

// Haqiqiy serverdagi DEMO_BLOCKED_ACTIONS ro'yxatining o'zi.
const DEMO_BLOCKED = new Set(fs.readFileSync(path.join(root, 'supabase/functions/shop-api/index.ts'), 'utf8').match(/DEMO_BLOCKED_ACTIONS = new Set\(\[([\s\S]*?)\]\)/)[1].match(/[a-z_]+/g));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', ico: 'image/x-icon', wasm: 'application/wasm', txt: 'text/plain' };
function shopPage(url) {
  const role = url.searchParams.get('role') === 'user' ? 'user' : 'admin';
  const stub = `<script>window.Telegram={WebApp:{initData:'local:${role}:${url.searchParams.get('bot_id') || 1}',initDataUnsafe:{user:{id:${role === 'admin' ? 1 : 9001},first_name:'Sinov'}},version:'8.0',platform:'web',colorScheme:'light',themeParams:{},ready(){},expand(){},close(){},onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){},disableVerticalSwipes(){},enableClosingConfirmation(){},disableClosingConfirmation(){},showAlert(m,c){alert(m);c&&c()},showConfirm(m,c){c&&c(confirm(m))},openLink(u){open(u)},openTelegramLink(u){open(u)},isVersionAtLeast(){return false},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},MainButton:{show(){},hide(){},onClick(){},offClick(){},setText(){}}}};</script>`;
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    .replace(/<head>/i, `<head>${stub}`)
    .replace(/<\/body>/i, '<script defer src="/tests/local/ui-switcher.js"></script></body>')
    .replace(/document\.write\('<script defer src="https:\/\/telegram[^\n]*/, '')
    .replace(/<script defer src="\.\/config\.public\.js[^>]*><\/script>/, `<script>window.APP_CONFIG={SUPABASE_URL:location.origin,SUPABASE_KEY:'local',IMAGES_BUCKET:'images',USTORE_BASE_HOSTNAME:'localhost'};</script>`)
    ;
  // ?min=1: saytga chiqadigan siqilgan, bo'lingan fayllarning o'zi.
  return url.searchParams.get('min') ? page : page.replace(/ustore-shop-app\.min\.js/, 'ustore-shop-app.js').replace(/ustore\.min\.css/, 'ustore.css');
}
// bot_id=2: yangi ochilgan, bo'sh do'kon (qadamba-qadam ochish ustasi). &reset=1 uni boshiga qaytaradi.
const blank = () => ({ products: [], categories: [], settings: { shop_id: 'new', low_stock_threshold: 5 }, design: {}, promos: [], bundles: [], banners: [], tierGroups: [], gifts: [], personal: [], trash: [], reviews: [], orders: [], rewards: [], tickets: [], messages: {}, favorites: { admin: [], user: [] }, recent: { admin: [], user: [] }, drafts: {}, designDraft: null, setup: { open: false, step: 0 } });
const shops = { 1: { ...db, setup: null }, 2: blank() }; let shopNow = '1';
function useShop(id) { const next = id === '2' ? '2' : '1'; if (next === shopNow) return; for (const k of Object.keys(shops[2])) shops[shopNow][k] = db[k]; for (const k of Object.keys(shops[2])) db[k] = shops[next][k]; shopNow = next; }
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }); res.end(body); };
  try {
    if (req.method === 'OPTIONS') return send(204, '');
    // Soxta rasm ombori: izoh rasmlari shu yerda turadi.
    if (url.pathname.startsWith('/__upload/')) { if (req.method === 'PUT') { const parts = []; for await (const c of req) parts.push(c); db.files.set(url.pathname, { type: req.headers['content-type'], body: Buffer.concat(parts) }); return send(200, '{}'); } const f = db.files.get(url.pathname); return f ? send(200, f.body, f.type) : send(404, '{}'); }
    if (url.pathname === '/functions/v1/shop-api') {
      let body = ''; for await (const c of req) body += c;
      const { action, payload = {}, initData = '' } = JSON.parse(body || '{}'); const role = initData.split(':')[1] === 'user' ? 'user' : 'admin';
      useShop(url.searchParams.get('bot_id') || initData.split(':')[2]);
      if (!actions[action]) { db.unknown[action] = (db.unknown[action] || 0) + 1; return send(200, '{"ok":true}'); }
      if (role === 'user' && db.design.demo === true && DEMO_BLOCKED.has(action)) { db.refused = (db.refused || 0) + 1; return send(403, '{"error":"demo_shop"}'); }
      try { return send(200, JSON.stringify(actions[action](payload, role) ?? { ok: true })); } catch (e) { return send(400, JSON.stringify({ error: e.message })); }
    }
    if (url.pathname.startsWith('/__namuna/')) { const f = path.join(sampleDir, 'rasm', path.basename(decodeURIComponent(url.pathname))); if (!fs.existsSync(f)) return send(404, '{}'); res.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'max-age=3600', 'access-control-allow-origin': '*' }); return res.end(fs.readFileSync(f)); }
    if (url.pathname === '/__state') return send(200, JSON.stringify({ unknown: db.unknown, refused: db.refused || 0, favorites: db.favorites.user.length, tickets: db.tickets.length, orders: db.orders.length, products: db.products.filter(live).length }));
    if (url.pathname === '/') { if (!url.searchParams.get('bot_id')) { url.searchParams.set('bot_id', '1'); res.writeHead(302, { location: url.pathname + url.search }); return res.end(); } if (url.searchParams.get('reset')) { useShop('1'); shops[2] = blank(); } return send(200, shopPage(url), TYPES.html); }
    const file = path.join(root, decodeURIComponent(url.pathname)); if (!file.startsWith(root)) return send(403, '{}');
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    if (!fs.existsSync(target)) return send(404, '{}');
    return send(200, fs.readFileSync(target), TYPES[path.extname(target).slice(1)] || 'application/octet-stream');
  } catch (e) { send(500, JSON.stringify({ error: e.message })); }
}).listen(port, () => console.log(`http://localhost:${port}/?role=admin`));
// Fon kesish xizmatining o'zi (Cloudflare rasm mexanizmi bilan). Ishga tushmasa, admin qurilmada kesadi.
if (!process.env.USTORE_NO_CUTOUT) {
  const { spawn } = await import('node:child_process');
  const child = spawn(process.execPath, [path.join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', String(port + 2), '--var', `CHECK_URL:http://127.0.0.1:${port}/functions/v1/shop-api`], { cwd: path.join(root, 'cloud/cutout'), stdio: 'ignore', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  child.on('error', () => {}); for (const sign of ['exit', 'SIGINT', 'SIGTERM']) process.on(sign, () => { child.kill(); if (sign !== 'exit') process.exit(); });
}
if (!process.env.USTORE_NO_PLATFORM) (await import('./mock-platform.mjs')).startPlatform({ root, port: port + 1, types: TYPES });
