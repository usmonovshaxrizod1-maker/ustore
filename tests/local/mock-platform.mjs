// Lokal sinov: ustr.uz bosh sahifasi (4174 port) va platforma (/platform-ui/?role=new|owner|admin|muddat).
// Haqiqiy bazaga ulanmaydi; karta raqami ham, havolalar ham sinov uchun.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DAY = 86400000, uid = () => crypto.randomUUID(), now = () => new Date().toISOString();
const FEATURES = ['Web sayt va Telegram Mini App', 'Katalog va mahsulotlar', 'Buyurtmalarni boshqarish', 'Ombor nazorati', 'Marketing va hisobotlar'];
const tariffs = [['Start', 39000, 50, false], ['Standart', 79000, 200, true], ['Business', 149000, 500, false], ['Premium', 249000, null, false]]
  .map(([name, price, productLimit, isPopular], i) => ({ id: `00000000-0000-4000-8000-00000000000${i + 1}`, name, price, productLimit, isPopular, features: FEATURES }));
const shop = { id: uid(), publicCode: 'fitcore', status: 'ACTIVE', shopName: 'FITCORE', logoUrl: null, siteUrl: 'https://fitcore.ustr.uz', botConnected: true, botUsername: 'sinov_bot', tariffId: tariffs[1].id, tariffName: 'Standart', productLimit: 200, usedProductCount: 142, usedOrderCount: 150, ordersToday: 7,
  subscriptionExpiresAt: new Date(Date.now() + 5 * DAY).toISOString(), lifecycleReason: null, lifecycleChangedAt: null, frozenAt: null };
const state = { shops: [], requests: [], tickets: [], unknown: {} };
const lifecycle = { retentionDays: 180, graceDays: 7 };
const methods = [{ id: 'm1', methodType: 'CLICK', displayName: 'Click', paymentUrl: 'https://example.com/click', isActive: true }, { id: 'm2', methodType: 'PAYME', displayName: 'Payme', paymentUrl: 'https://example.com/payme', isActive: true }];

// Server qoidasi: tekshiruvda turgan ariza bo'lsa ikkinchisi olinmaydi.
function refuseSecond(p) { if (state.requests.some((x) => x.status === 'NEW' && x.submitted && x.id !== p.requestId && x.kind === (p.kind || 'NEW_SHOP'))) throw new Error('request_already_pending'); }
function saveRequest(p) {
  let r = state.requests.find((x) => x.id === p.requestId);
  const t = tariffs.find((x) => x.id === p.tariffId);
  if (!r) { r = { id: p.requestId || uid(), status: 'NEW', createdAt: now(), requestNumber: 1000 + state.requests.length }; state.requests.unshift(r); }
  Object.assign(r, { kind: p.kind || p.requestKind || 'NEW_SHOP', requestKind: p.kind || 'NEW_SHOP', requestedShopName: p.shopName, ownerTelegramId: p.ownerTelegramId, tariffId: p.tariffId, tariffName: t?.name || null, tariffPrice: t?.price || 0,
    totalPrice: p.totalPrice || t?.price || 0, billingPeriod: String(p.billingPeriod || 'monthly').toUpperCase() === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY', paymentMethod: p.paymentMethod || null, paymentMethodId: p.paymentMethodId || null, serviceAddons: [], updatedAt: now(), lastPayload: p });
  return r;
}
function approve(r) {
  Object.assign(r, { status: 'APPROVED', reviewedAt: now() });
  if (r.kind !== 'NEW_SHOP') return;
  const slug = String(r.requestedShopName || 'dokon').toLowerCase().replace(/[^a-z0-9]+/g, '-'), t = tariffs.find((x) => x.id === r.tariffId);
  const s = { ...shop, id: uid(), publicCode: slug, shopName: r.requestedShopName, botUsername: null, botConnected: false, siteUrl: `https://${slug}.ustr.uz`, tariffId: t?.id, tariffName: t?.name, productLimit: t?.productLimit, usedProductCount: 0, usedOrderCount: 0, ordersToday: 0, subscriptionExpiresAt: new Date(Date.now() + 37 * DAY).toISOString() };
  state.shops.push(s); Object.assign(r, { shopCreated: true, appliedShopId: s.id, appliedAt: now(), siteUrl: s.siteUrl, botConnected: false });
}
const actions = {
  platform_boot: (p, role) => ({ landingSlides: [], isSuperAdmin: role === 'admin', authMode: 'telegram', platformActor: { accountId: 'a1', displayName: 'Sinov Ega', telegramUserId: '100200300', telegramLinked: true, platformRole: role === 'admin' ? 'SUPER_ADMIN' : 'USER' },
    myShops: role === 'new' ? [...state.shops] : [role === 'muddat' ? { ...shop, subscriptionExpiresAt: new Date(Date.now() - 2 * DAY).toISOString() } : shop, ...state.shops], myRequests: state.requests, lifecycleSettings: lifecycle, ownerNotifications: [], tariffs }),
  platform_start_auto_payment: ({ requestId }) => { setTimeout(() => { const r = state.requests.find((x) => x.id === requestId); if (r) { r.paymentClaimedAt = now(); approve(r); } }, 9000); return { ok: true, url: 'https://example.com/click' }; },
  platform_approve_subscription_request: ({ requestId }) => { const r = state.requests.find((x) => x.id === requestId); if (!r || r.status !== 'NEW') throw new Error('request_not_pending'); approve(r); return { ok: true }; },
  platform_provision_shop_from_request: ({ requestId, botToken }) => { const r = state.requests.find((x) => x.id === requestId); if (!r.shopCreated) approve(r); if (botToken) { r.botConnected = true; const s = state.shops.find((x) => x.id === r.appliedShopId); if (s) { s.botUsername = 'yangi_dokon_bot'; s.botConnected = true; } } return { ok: true }; },
  platform_get_payment_info: () => ({ cardNumber: '0000 0000 0000 0000', cardHolder: 'SINOV KARTA', isActive: true, autoClick: true }),
  platform_list_payment_methods: () => ({ methods }), platform_admin_list_payment_methods: () => ({ methods }),
  platform_get_lifecycle_settings: () => lifecycle,
  platform_prepare_subscription_request: (p) => { refuseSecond(p); return { ok: true, requestId: saveRequest(p).id }; },
  platform_submit_subscription_request: (p) => { refuseSecond(p); const r = saveRequest(p); r.submitted = true; return { ok: true, requestId: r.id, status: r.status }; },
  platform_confirm_payment_claim: ({ requestId }) => { const r = state.requests.find((x) => x.id === requestId); if (r) r.paymentClaimedAt = now(); return { ok: true }; },
  platform_attach_request_receipt: ({ requestId }) => { const r = state.requests.find((x) => x.id === requestId); if (r) { r.hasReceipt = true; r.paymentClaimedAt = now(); } return { ok: true }; },
  platform_list_my_subscription_requests: () => ({ requests: state.requests }), platform_list_subscription_requests: () => ({ requests: state.requests }),
  platform_list_my_subscription_history: () => ({ history: [] }), platform_list_owner_notifications: () => ({ notifications: [] }),
  platform_get_my_support_tickets: () => ({ tickets: state.tickets }), platform_admin_list_support_tickets: () => ({ tickets: state.tickets }),
  platform_create_support_ticket: (p) => { const t = { id: uid(), subject: p.subject || 'Savol', status: 'OPEN', createdAt: now(), updatedAt: now(), lastMessage: p.message }; state.tickets.unshift(t); return { ticket: t, ticketId: t.id }; },
  platform_get_support_messages: () => ({ messages: [] }), platform_admin_list_tariffs: () => ({ tariffs: tariffs.map((t) => ({ ...t, isActive: true })) }),
  platform_list_shops: () => ({ shops: [shop, ...state.shops].map((x) => ({ ...x, ownerName: 'Sinov Ega' })) }), platform_web_credentials_status: () => ({ hasCredentials: false }), platform_google_status: () => ({ linked: false }),
  platform_shop_domains: () => ({ domains: [] }),
  platform_admin_dashboard_summary: () => ({ activeShopsCount: 1 + state.shops.length, newRequestsCount: state.requests.filter((r) => r.status === 'NEW').length, expiringSoonCount: 1, expiredCount: 0, supportOpenCount: 0, awaitingBotConnectCount: 0, freezeExpiredCount: 0, totalUsersCount: 3, recentShops: [], attentionItems: [] }),
};

const CONFIG = (extra = '') => `window.APP_CONFIG={SUPABASE_URL:location.origin,SUPABASE_KEY:'local',IMAGES_BUCKET:'images',USTORE_BASE_HOSTNAME:'localhost'${extra}};`;
function platformPage(root, url) {
  const role = ['new', 'owner', 'admin', 'muddat'].includes(url.searchParams.get('role')) ? url.searchParams.get('role') : 'new';
  const stub = `<script>window.Telegram={WebApp:{initData:'local:${role}',initDataUnsafe:{user:{id:100200300,first_name:'Sinov'}},version:'8.0',platform:'web',colorScheme:'light',themeParams:{},ready(){},expand(){},close(){},onEvent(){},offEvent(){},openLink(u){window.open(u,'_blank')},BackButton:{show(){},hide(){},onClick(){},offClick(){}},MainButton:{show(){},hide(){},onClick(){},offClick(){},setText(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}};${CONFIG()}</script>`;
  return fs.readFileSync(path.join(root, 'platform/index.html'), 'utf8').replace(/<head>/i, `<head>${stub}`).replace(/<script defer src="https:\/\/telegram[^\n]*/, '').replace(/<script defer src="\.\.\/config\.public\.js[^>]*><\/script>/, '');
}

export function startPlatform({ root, port, types }) {
  http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }); res.end(body); };
    try {
      if (req.method === 'OPTIONS') return send(204, '');
      if (url.pathname.startsWith('/functions/v1/')) {
        let body = ''; for await (const c of req) body += c;
        const { action, payload = {}, initData = '' } = JSON.parse(body || '{}'), role = initData.split(':')[1] || 'new';
        if (!url.pathname.endsWith('/platform-api')) return send(401, '{"error":"auth_required"}');
        if (!actions[action]) { state.unknown[action] = (state.unknown[action] || 0) + 1; return send(200, '{"ok":true}'); }
        try { return send(200, JSON.stringify(actions[action](payload, role))); } catch (e) { return send(400, JSON.stringify({ error: e.message })); }
      }
      if (url.pathname === '/__state') return send(200, JSON.stringify(state));
      if (url.pathname === '/config.public.js') return send(200, CONFIG(), types.js);
      if (url.pathname === '/platform-ui/') return send(200, platformPage(root, url), types.html);
      const rel = decodeURIComponent(url.pathname);
      const files = rel.startsWith('/platform-ui/') ? [path.join(root, 'platform', rel.slice(13))] : [path.join(root, 'web', rel), path.join(root, rel)];
      for (const file of files) if (file.startsWith(root) && fs.existsSync(file) && fs.statSync(file).isFile()) return send(200, fs.readFileSync(file), types[path.extname(file).slice(1)] || 'application/octet-stream');
      // Bosh sahifa yo'llari (/, /login ...) bitta index.html dan ochiladi.
      if (!path.extname(rel)) return send(200, fs.readFileSync(path.join(root, 'web/index.html')), types.html);
      return send(404, '{}');
    } catch (e) { send(500, JSON.stringify({ error: e.message })); }
  }).listen(port, () => console.log(`http://localhost:${port}/`));
}
