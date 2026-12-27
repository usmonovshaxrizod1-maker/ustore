const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const server = read('supabase/functions/shop-api/index.ts'), app = read('ustore-shop-app.js');
const cut = (s, from, to) => { const a = s.indexOf(from), b = s.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return s.slice(a, b); };
const near = (v) => JSON.parse(JSON.stringify(v));

async function demo(seed = {}) {
  const store = new Map(Object.entries(seed)), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const c = { isAdminMode: false, isUserAnAdmin: false, legalDocuments: [], uiLang: 'uz', BOT_ID: '7', CHECKOUT_FLOW_VERSION: 2, cart: { old: 1 }, bundleCart: {}, registeredUser: { phone: 'x' }, checkoutDraft: null, shopStyle: { ui: 'milliy' }, currentUser: {}, checkoutDiscountState: null, checkoutBranches: [{ id: 5, branch_name: 'F', district_or_city: 'T tumani', full_address: 'k' }],
    products: [{ id: 'a', sku: '1', name: 'A', price: 1000, stock: 3 }], productVisibleInCurrentMode: (p) => !!p, productVariants: () => [], variantQty: () => 0, variantPrice: (p) => p.price, TOP_LEVEL_REGION_IDS: ['andijan'], REGION_DEFS: [{ code: 'andijan', nameUz: 'Andijon' }],
    commerce: { deliveryOptions: () => [{ id: 'POST:BTS', kind: 'POST', providerName: 'BTS' }], paymentOptions: (f) => f.payments.methods.filter((m) => m.enabled), calculateTotals: (n) => ({ deliveryFee: 0, payableTotal: n }) },
    sessionStorage: storage, localStorage: { ...storage }, structuredClone, crypto: globalThis.crypto, console };
  c.window = c; vm.createContext(c); vm.runInContext(read('ustore-demo.js'), c);
  const boot = { fulfillmentConfig: { payments: { methods: [{ id: 'CARD', enabled: true, cardNumber: '1', regions: {} }, { id: 'CASH', enabled: false }] } }, profile: { phone: 'real' } }; await c.UDemo.start(boot); c.fulfillmentConfig = boot.fulfillmentConfig;
  return { c, boot, store };
}
const buy = { items: [{ productId: 'a', qty: 2 }], regionKey: 'andijan', deliveryMethodId: 'POST:BTS', paymentMethodId: 'CLICK', branchId: 5, fullname: 'S', phone: '+998901234567', checkoutKey: 'k1' };

test('namuna: har odam boshidagi holatdan boshlaydi, karta o‘rniga faqat Click', async () => {
  const { c, boot } = await demo();
  assert.deepStrictEqual(near(c.cart), {}); assert.strictEqual(c.registeredUser, null); assert.strictEqual(c.shopStyle.ui, undefined); assert.strictEqual(boot.profile, null);
  assert.deepStrictEqual(near(boot.fulfillmentConfig.payments.methods.filter((m) => m.enabled).map((m) => m.id)), ['CLICK']); assert.ok(!JSON.stringify(boot.fulfillmentConfig).includes('cardNumber'));
});
test('namuna: buyurtma shu brauzerda qoladi, boshqa odamga ko‘rinmaydi, ikki marta yozilmaydi', async () => {
  const one = await demo(), two = await demo(), r = await one.c.UDemo.answer('create_order', buy); await one.c.UDemo.answer('create_order', buy);
  assert.strictEqual(r.order.payableTotal, 2000); assert.strictEqual(r.order.paymentStatus, 'PAID');
  assert.strictEqual((await one.c.UDemo.answer('get_my_orders')).orders.length, 1); assert.strictEqual((await two.c.UDemo.answer('get_my_orders')).orders.length, 0);
  await assert.rejects(one.c.UDemo.answer('create_order', { ...buy, checkoutKey: 'k2', items: [{ productId: 'a', qty: 9 }] }), /insufficient_stock/);
});
test('namuna: o‘qish serverga boradi, mijozning hamma yozuvi brauzerda yoki server rad etadigan ro‘yxatda', async () => {
  const { c } = await demo(), blocked = cut(server, 'DEMO_BLOCKED_ACTIONS = new Set([', '])').match(/"([a-z_]+)"/g).map((x) => x.slice(1, -1));
  for (const a of ['boot', 'get_catalog', 'get_delivery_branches', 'discount_preview']) assert.strictEqual(c.UDemo.answer(a, {}), null, a);
  for (const a of blocked) { const p = c.UDemo.answer(a, {}); assert.ok(p, `${a} serverga ketmasligi kerak`); await p.catch(() => {}); }
  const shared = cut(server, 'WEB_SHARED_CUSTOMER_ACTIONS = new Set([', '])').match(/"([a-z_]+)"/g).map((x) => x.slice(1, -1)), reads = /^(boot|get_(?!.*upload_url|review_photo).*|discount_preview|promo_preview|bundle_list|staff_invite_respond)$/;
  assert.deepStrictEqual(shared.filter((a) => !reads.test(a) && !blocked.includes(a)), []);
});
test('namuna rejimi serverdan keladi va ro‘yxatdan o‘tish oynasi chiqmaydi', () => {
  assert.match(server, /demo: designR\.data\?\.demo === true,\n\s+legal/); assert.match(server, /if \(!isAdmin && await demoShopBlocks\(db, shopId, String\(action\)\)\)/);
  assert.match(app, /if \(bootData\.demo && !bootData\.isAdmin\)/); assert.match(app, /shopOpen && !window\.UDemo\?\.on && activePopupModal !== 'REGISTRATION'/);
});

/* ---- Tuman nomlari: sahifa va server bitta qoida ---- */
const page = new Function(`${cut(app, 'const DISTRICT_ALIASES', 'function findMatchingDistrictOption')}\nreturn { districtKind, branchesInDistrict };`)();
const back = new Function(require('esbuild').transformSync(cut(server, 'const DISTRICT_BASE_ALIASES', '// ---- Storage paths'), { loader: 'ts' }).code + '\nreturn { districtParts, districtLabel };')();
test('BTS va EMU ikki xil yozgan tuman bitta bo‘lib chiqadi', () => {
  for (const [a, b] of [['Shahrixon tumani', 'Shaxrixon tuman'], ['Quva tumani', 'Kuva tumani'], ['Oqqo‘rg‘on tuman', 'Akkurgan tumani'], ['Uchko‘prik tumani', 'Uchkuprik tuman'], ['Xazorasp tumani', 'Xozorasp tumani'], ['Xonqa tumani', 'Xonka tuman'], ['Kegeyli tumani', 'Kegeyli district'], ['Yangiyer shahri', 'Yangiyer tumani'], ['Shirin shahri', 'Shirin tuman'], ['Qarshi shahri', 'Qarshi shaxar'], ['M.Ulug‘bek tumani', "Mirzo Ulug'bek tumani"]]) {
    const x = back.districtParts(a), y = back.districtParts(b); assert.strictEqual(back.districtLabel(x), back.districtLabel(y), `${a} / ${b}`);
    for (const [raw, part] of [[a, x], [b, y]]) assert.deepStrictEqual(page.districtKind(raw), { base: part.base, kind: part.kind }, raw);
    assert.strictEqual(page.branchesInDistrict([{ district_or_city: a }, { district_or_city: b }], back.districtLabel(x)).length, 2);
  }
  assert.strictEqual(page.branchesInDistrict([{ district_or_city: 'Urganch shahri' }], 'Urganch tumani').length, 0);
});
test('filiallar: yuklanmasa "topilmadi" deyilmaydi, saqlangan tanlovda ham so‘raladi', () => {
  const list = cut(app, 'function renderBranchListHTML()', 'function renderSelectedBranchSummary');
  assert.match(list, /checkoutBranchesFailed\) return say\(tr\('Filiallar yuklanmadi/); assert.match(list, /checkoutBranchesLoadedFor !== `\$\{regionKey\}::\$\{providerId\}`\) return void loadCheckoutBranches/);
});

/* ---- Boshqaruv nusxasi: hamma bir xil namunani ko'radi, tashqariga hech narsa ketmaydi ---- */
function copy(orders = 300) {
  const c = { crypto: globalThis.crypto, console, structuredClone }; c.window = c; vm.createContext(c); vm.runInContext(read('ustore-demo-store.js'), c);
  const products = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, sku: String(i), name: `Tovar ${i}`, price: 10000 + i * 1000, stock: i === 29 ? 0 : 20, status: 'ACTIVE', is_visible: true, created_at: '2026-01-01T00:00:00Z' }));
  const db = { products, categories: [], promos: [{ id: 'x', code: 'YOZ' }], bundles: [], tierGroups: [], gifts: [], personal: [], banners: [], rewards: [], trash: [], reviews: [], favorites: { admin: [], user: [] }, recent: { admin: [], user: [] }, drafts: {}, tickets: [], messages: {}, orders: [], settings: { low_stock_threshold: 5 }, design: {}, domains: [] };
  const s = c.UDemoStore(db); db.orders = s.sampleOrders(orders); return { db, s, ask: (a, p = {}) => near(s.actions[a](p, 'admin')) };
}
test('namuna boshqaruvi: har kimga bir xil savdo chiqadi', () => {
  const pick = (x) => near(x.db.orders.map((o) => [o.id, o.user, o.payableTotal, o.status, o.delivery.kind])); assert.deepStrictEqual(pick(copy()), pick(copy()));
  assert.ok(copy().db.orders.every((o) => o.sample && /^\+998900000\d+$/.test(o.phone)));
});
test('namuna boshqaruvi: tashqi xizmatga chiqadigan amallar yopiq', () => {
  const outside = new RegExp(read('ustore-demo.js').match(/const OUTSIDE = \/(.*)\/;/)[1]);
  for (const a of ['click_save_config', 'billz_connect', 'domains_add', 'staff_invite', 'role_create', 'transfer_ownership', 'remind_abandoned_cart', 'open_shop']) assert.match(a, outside);
  for (const a of ['staff_list', 'role_list', 'domains_list', 'get_report_insights', 'update_product']) assert.doesNotMatch(a, outside);
});
test('qiziqish hisoboti: namuna sonlari bir-biriga mos', () => {
  const { ask } = copy(), d = ask('get_report_insights', { period: '30d' });
  assert.ok(d.funnel.looked >= d.funnel.carted && d.funnel.carted >= d.funnel.bought && d.funnel.bought > 0);
  assert.strictEqual(d.hours.length, 24); assert.strictEqual(d.hours.reduce((a, b) => a + b, 0), d.delivery.reduce((n, r) => n + r.orders, 0));
  assert.deepStrictEqual(d.waiting.map((x) => x.id), ['p29']); assert.ok(d.discounts.codes[0].code === 'YOZ' && d.discounts.promo > 0); assert.ok(d.deliveryHours > 0);
  const empty = copy(0).ask('get_report_insights', { period: '30d' }); assert.deepStrictEqual([empty.funnel.looked, empty.looked.length, empty.waiting.length, empty.stock.asleep], [0, 0, 0, 0]);
});
