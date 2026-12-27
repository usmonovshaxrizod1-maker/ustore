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

db.rewards = [];
db.hallUntil = new Date(Date.now() + 20 * DAY).toISOString(); // mahalliy sinovda 3D zal yoqilgan
db.domains = [{ id: 'dom-1', kind: 'SUBDOMAIN', hostname: dataFile === sampleFile ? 'namuna.ustr.uz' : 'fitcore.ustr.uz', status: 'ACTIVE', dnsStatus: 'VERIFIED', tlsStatus: 'ACTIVE', isPrimary: true, dnsRecords: [] }];

// Amallarning o'zi umumiy faylda: namuna do'konning admin qismi ham shundan foydalanadi.
await import('../../ustore-demo-store.js');
const store = globalThis.UDemoStore(db), { live, product, inRange, sum, order, colorsOf, homeView, sampleOrders } = store;
// Namuna do'kon buyurtmasiz ochiladi. Hisobotlarni sinash uchun: USTORE_LOCAL_ORDERS=150
db.orders = sampleOrders(Number(process.env.USTORE_LOCAL_ORDERS ?? (dataFile === sampleFile ? 0 : 150)));

const filialFile = path.join(path.dirname(sampleDir), 'filial.json'), filials = fs.existsSync(filialFile) ? JSON.parse(fs.readFileSync(filialFile, 'utf8')) : [];
// Tuman nomlarini haqiqiy serverdagi kodning o'zi ajratadi.
const shopApi = fs.readFileSync(path.join(root, 'supabase/functions/shop-api/index.ts'), 'utf8'), cut = (from, to) => shopApi.slice(shopApi.indexOf(from), shopApi.indexOf(to, shopApi.indexOf(from)));
const districtLabels = new Function('data', (await import('esbuild')).transformSync(`${cut('const DISTRICT_BASE_ALIASES', '// ---- Storage paths')}\n${cut('const parts = (data || []).map((r: any) => districtParts', 'return json({ districts })')}`, { loader: 'ts' }).code + '\nreturn districts;');
const actions = {
  ...store.actions,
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
  domains_add: ({ hostname, mode }) => { const domain = { id: uid(), kind: 'CUSTOM', hostname, mode: mode || 'CNAME', status: 'DRAFT', dnsStatus: 'UNKNOWN', tlsStatus: 'UNKNOWN', isPrimary: false, dnsRecords: [] }; db.domains.push(domain); return { domain }; },
  domains_verify({ domainId }) {
    const d = db.domains.find((x) => x.id === domainId), step = (d.step = (d.step || 0) + 1);
    if (step === 1) Object.assign(d, { status: 'PENDING_DNS', dnsStatus: 'PENDING', dnsRecords: d.mode === 'NS' ? ['ada.ns.cloudflare.com', 'rob.ns.cloudflare.com'].map((value) => ({ type: 'NS', name: d.hostname, value, purpose: 'ROUTING' })) : [{ type: 'CNAME', name: d.hostname, value: 'shops.ustr.uz', purpose: 'ROUTING' }] });
    if (step === 3) Object.assign(d, { status: 'PENDING_TLS', dnsStatus: 'VERIFIED' });
    if (step > 3) Object.assign(d, { status: 'ACTIVE', dnsStatus: 'VERIFIED', tlsStatus: 'ACTIVE' });
    return { domain: d };
  },
  cutout_start: ({ count = 1 }) => { const left = Math.max(0, 200 - (db.cuts || 0)); return left ? { mode: 'cloud', url: `http://localhost:${port + 2}/`, tickets: Array.from({ length: Math.min(20, left, count) }, () => uid()), left, quota: 200 } : { mode: 'device', reason: 'quota', left: 0, quota: 200 }; },
  cutout_take: () => ({ ok: true }),
  cutout_accept: ({ tickets }) => { db.cuts = (db.cuts || 0) + tickets.length; return { ok: true, left: 200 - db.cuts, quota: 200 }; },
  // Haqiqiy filiallar ro'yxati (ochiq ma'lumot) lokal-nusxa/filial.json da turadi.
  get_delivery_districts: ({ regionKey }) => ({ districts: districtLabels(filials.filter((b) => b.region === regionKey)) }),
  get_delivery_branches: ({ regionKey, provider }) => ({ branches: filials.filter((b) => b.region === regionKey && b.provider === provider) }),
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
