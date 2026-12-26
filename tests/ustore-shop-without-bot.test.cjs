const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const load = async (file, names, strip = []) => {
  const { transform } = await import('esbuild'); let { code } = await transform(read(file), { loader: 'ts' });
  code = code.replace(/^import [^;]+;$/gm, '').replace(/^export \{[^}]*\};?$/gm, '').replace(/^export /gm, '');
  return new Function(...strip, `${code}; return { ${names.join(',')} }`);
};

async function base() {
  const { PGlite } = await import('@electric-sql/pglite'), pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role;
    create table shops(id uuid primary key default gen_random_uuid(), public_code text, status text);
    create table accounts(id uuid primary key default gen_random_uuid(), display_name text, status text default 'ACTIVE', updated_at timestamptz);
    create table account_identities(account_id uuid, provider text, provider_subject text, email_hint text, unique(provider,provider_subject));
    create table shop_bots(shop_id uuid references shops(id), telegram_bot_id bigint not null unique, bot_username text, bot_name text, token_ciphertext text not null, token_iv text not null, token_last4 text, status text default 'ACTIVE');
    create table shop_memberships(shop_id uuid, telegram_user_id bigint, role text, status text, created_at timestamptz default now(), account_id uuid, primary key(shop_id,telegram_user_id));
    create unique index m_acc on shop_memberships(shop_id,account_id) where account_id is not null;
    create table shop_settings(shop_id uuid primary key, name text); create table design_settings(shop_id uuid primary key);
    create table app_users(shop_id uuid, tg_id text, phone text, profile_first_name text, profile_last_name text, is_blocked boolean default false, block_reason text, blocked_at timestamptz, account_id uuid, primary key(shop_id,tg_id));
    create unique index u_acc on app_users(shop_id,account_id) where account_id is not null;
    create table orders(id serial primary key, shop_id uuid, tg_id text, foreign key(shop_id,tg_id) references app_users(shop_id,tg_id) on delete restrict);
    create table user_favorites(shop_id uuid, tg_id text, product_id int, unique(shop_id,tg_id,product_id), foreign key(shop_id,tg_id) references app_users(shop_id,tg_id) on delete cascade);
    create table web_carts(shop_id uuid, account_id uuid, tg_id text, items jsonb, primary key(shop_id,account_id));
    create table subscription_requests(id uuid primary key default gen_random_uuid(), kind text, status text, owner_telegram_id bigint, requester_telegram_id bigint, requested_by_user_id bigint, requested_shop_name text, applied_shop_id uuid);
    create table web_google_link_tickets(ticket_hash text primary key, google_subject text, email_hint text, consumed_at timestamptz, expires_at timestamptz);
    create table web_sessions(id uuid primary key default gen_random_uuid(), account_id uuid, revoked_at timestamptz, created_at timestamptz default now());
    create table web_auth_audit(account_id uuid, event_type text, metadata jsonb);
    create function ustore_revoke_all_web_sessions_atomic(a uuid, r text) returns void language sql as $$ update web_sessions set revoked_at=now() where account_id=a $$;
    create table notification_templates(type text primary key, body text, is_active boolean default true, constraint notification_templates_type_check check (type<>''));
    create table platform_lifecycle_settings(id boolean primary key default true, retention_days int default 60); insert into platform_lifecycle_settings default values;`);
  await pg.exec(read('supabase/migrations/009_platform_provisioning.sql').match(/create or replace function public\.ustore_create_shop_provisioning[\s\S]*?\$\$;/)[0]);
  for (const f of ['20261227050000_shop_without_bot', '20261227060000_payment_and_grace']) { const sql = read(`supabase/migrations/${f}.sql`); await pg.exec(sql); await pg.exec(sql); }
  const one = async (sql, args) => Object.values((await pg.query(sql, args)).rows[0] || {})[0];
  return { pg, one };
}

test('to‘lov tasdiqlansa do‘kon botsiz ochiladi, qayta chaqirilsa ikkinchisi ochilmaydi, bot keyin ulanadi', async () => {
  const { pg, one } = await base();
  const req = await one(`insert into subscription_requests(kind,status,owner_telegram_id,requested_shop_name) values('NEW_SHOP','NEW',12345,'  Gul  ') returning id`);
  await assert.rejects(pg.query('select ustore_open_shop_for_request($1)', [req]), /payment_not_approved/);
  await pg.query(`update subscription_requests set status='APPROVED'`);
  const shop = await one('select ustore_open_shop_for_request($1)', [req]);
  assert.equal(await one('select ustore_open_shop_for_request($1)', [req]), shop); assert.equal(Number(await one('select count(*) from shops')), 1);
  assert.equal(await one('select name from shop_settings'), 'Gul'); assert.equal(Number(await one('select telegram_user_id from shop_memberships')), 12345);
  assert.ok(Number(await one('select telegram_bot_id from shop_bots')) > 9e14);
  const attach = (bot, ct = 'x') => pg.query('select ustore_attach_shop_bot($1,$2,$3,$4,$5,$6,$7)', [shop, bot, 'gul_bot', 'Gul', ct, 'iv', '1234']);
  await assert.rejects(attach(777, ''), /invalid_bot/); await attach(777); await attach(777);
  await assert.rejects(attach(888), /shop_has_bot/); assert.equal(Number(await one('select telegram_bot_id from shop_bots')), 777);
  await pg.query(`insert into subscription_requests(kind,status,owner_telegram_id,requested_shop_name) values('NEW_SHOP','APPROVED',1,'B')`);
  const other = await one(`select ustore_open_shop_for_request(id) from subscription_requests where requested_shop_name='B'`);
  await assert.rejects(pg.query(`select ustore_attach_shop_bot($1,777,'a','a','x','y','z')`, [other]), /bot_already_connected/); await pg.close();
});

test('Google bilan ishlagan odam Telegram ulasa: do‘koni, buyurtmasi, sevimlisi va savati ko‘chadi', async () => {
  const { pg, one } = await base();
  const G = await one(`insert into accounts(display_name) values('G') returning id`), T = await one(`insert into accounts(display_name) values('T') returning id`);
  await pg.query(`insert into account_identities values($1,'GOOGLE','g1','x'),($2,'TELEGRAM','5550001','')`, [G, T]);
  const local = Number(await one('select ustore_local_person($1)', [G])); assert.equal(Number(await one('select ustore_local_person($1)', [G])), local); assert.ok(local > 8e14 && local < 9e14);
  await pg.query(`insert into subscription_requests(kind,status,owner_telegram_id,requester_telegram_id,requested_by_user_id,requested_shop_name) values('NEW_SHOP','APPROVED',$1,$1,$1,'Gul')`, [local]);
  const own = await one('select ustore_open_shop_for_request(id) from subscription_requests'); await pg.query(`update shop_memberships set account_id=$1`, [G]);
  const S1 = await one(`insert into shops(status) values('ACTIVE') returning id`), S2 = await one(`insert into shops(status) values('ACTIVE') returning id`);
  // S1: Telegram hisobi ham mijoz; S2: faqat Google hisobi
  await pg.query(`insert into app_users(shop_id,tg_id,phone,account_id,is_blocked) values($1,$3,'+998',$4,true),($2,$3,'+997',$4,false),($1,'5550001',null,$5,false)`, [S1, S2, String(local), G, T]);
  await pg.query(`insert into orders(shop_id,tg_id) values($1,$3),($2,$3)`, [S1, S2, String(local)]);
  await pg.query(`insert into user_favorites values($1,$3,1),($1,$3,2),($1,'5550001',1),($2,$3,9)`, [S1, S2, String(local)]);
  await pg.query(`insert into web_carts values($1,$3,$5,'[1]'),($2,$3,$5,'[2]'),($1,$4,'5550001','[3]')`, [S1, S2, G, T, String(local)]);
  const ses = await one('insert into web_sessions(account_id) values($1) returning id', [T]);
  await pg.query(`insert into web_google_link_tickets values('h','g1','x',null,now()+interval '5 minutes')`);
  assert.equal(await one(`select ustore_link_google_identity($1,$2,'h')`, [T, ses]), 'OK');
  const q = async (sql, a) => (await pg.query(sql, a)).rows;
  assert.deepEqual(await q('select telegram_user_id::text t,role,account_id from shop_memberships where shop_id=$1', [own]), [{ t: '5550001', role: 'OWNER', account_id: T }]);
  assert.equal(Number(await one(`select count(*) from orders where tg_id='5550001'`)), 2);
  assert.deepEqual((await q(`select product_id p from user_favorites where tg_id='5550001' order by 1`)).map((r) => r.p), [1, 2, 9]);
  assert.deepEqual(await q('select tg_id,phone,is_blocked,account_id from app_users where shop_id=$1', [S1]), [{ tg_id: '5550001', phone: '+998', is_blocked: true, account_id: T }], 'bloklangan mijoz Telegram ulab blokdan chiqib ketmaydi');
  assert.deepEqual((await q('select items from web_carts where account_id=$1 order by shop_id=$2 desc', [T, S1])).map((r) => r.items), [[3], [2]]);
  assert.equal(Number(await one('select requested_by_user_id from subscription_requests')), 5550001);
  assert.equal(Number(await one('select count(*) from app_users where tg_id=$1', [String(local)])), 0);
  assert.equal(await one('select status from accounts where id=$1', [G]), 'DISABLED');
  await assert.rejects(pg.query('select ustore_move_person(5550001,1,$1,$2)', [G, T]), /invalid_person/, 'haqiqiy Telegram raqamidan hech narsa ko‘chirilmaydi'); await pg.close();
});

test('bo‘sh bot kaliti bilan soxta Telegram kirishi o‘tmaydi', async () => {
  const mk = await load('supabase/functions/_shared/telegram.ts', ['verifyTelegramInitData', 'telegramWebhookSecret', 'telegramApi']), t = mk();
  const { createHmac } = require('node:crypto'), p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: '{"id":1}' });
  const forge = (token) => { const key = createHmac('sha256', 'WebAppData').update(token).digest(), q = new URLSearchParams(p); q.set('hash', createHmac('sha256', key).update([...p.keys()].sort().map((k) => `${k}=${p.get(k)}`).join('\n')).digest('hex')); return String(q); };
  assert.equal((await t.verifyTelegramInitData(forge('1:abc'), '1:abc')).ok, true);
  assert.deepEqual(await t.verifyTelegramInitData(forge(''), ''), { ok: false, reason: 'bot_not_connected' });
  await assert.rejects(t.telegramWebhookSecret(''), /bot_not_connected/); await assert.rejects(t.telegramApi('', 'x', {}), /bot_not_connected/);
});

test('7 kunlik qoida: tekin ishlagan kunlar yangi muddatdan olinadi, 7 kundan ko‘p emas', async () => {
  const { usedGraceMs } = (await load('supabase/functions/_shared/lifecycle-constants.ts', ['usedGraceMs']))(), day = 864e5, now = Date.now(), at = (d) => new Date(now + d * day).toISOString();
  assert.equal(usedGraceMs(at(3), now), 0); assert.equal(usedGraceMs(null, now), 0); assert.equal(Math.round(usedGraceMs(at(-3), now) / day), 3); assert.equal(Math.round(usedGraceMs(at(-40), now) / day), 7);
  const api = read('supabase/functions/platform-api/index.ts'); assert.equal(api.split('now - usedGraceMs(oldExpiresAt, now)').length, 3, 'hisob ko‘rinishda ham, to‘lovda ham bir xil');
  assert.match(read('supabase/functions/platform-subscription-cron/index.ts'), /\.lt\("subscription_expires_at", daysFromNowIso\(-PAYMENT_GRACE_DAYS\)\)/);
});

test('Click: imzosiz yoki boshqa summadagi to‘lov o‘tmaydi, to‘langani bir marta yoziladi', async () => {
  const click = (await load('supabase/functions/_shared/click-client.ts', ['computeClickPrepareSign', 'computeClickCompleteSign']))();
  const id = '11111111-2222-3333-4444-555555555555', db = { requests: [{ id, status: 'NEW', payment_claimed_at: null, total_price_snapshot: 99000 }], payments: [] }; let opened = 0, handler;
  const table = (name) => { const rows = name === 'platform_payments' ? db.payments : db.requests; let f = [], patch = null, row = null; const hit = () => rows.filter((r) => f.every(([k, v]) => String(r[k]) === String(v)));
    const run = () => { if (row) { rows.push(row); return [row]; } const h = hit(); if (patch) h.forEach((r) => Object.assign(r, patch)); return h; };
    const q = { select: () => q, eq: (k, v) => (f.push([k, v]), q), is: (k, v) => (f.push([k, v]), q), insert: (v) => (row = { id: rows.length + 1, state: 'PREPARED', provider: 'CLICK', ...v }, q), update: (v) => (patch = v, q), maybeSingle: async () => ({ data: run()[0] || null }), single: async () => ({ data: run()[0] }), then: (ok) => ok({ data: run(), error: null }) }; return q; };
  const env = { SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 'k', USTORE_CLICK_SERVICE_ID: '77', USTORE_CLICK_SECRET_KEY: 'sir' };
  (await load('supabase/functions/click-webhook/index.ts', ['platformPayment'], ['Deno', 'createClient', 'corsHeaders', 'json', 'computeClickPrepareSign', 'computeClickCompleteSign', 'decryptBotToken', 'EdgeRuntime', 'fetch']))(
    { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } }, () => ({ from: table }), {}, (b, s = 200) => new Response(JSON.stringify(b), { status: s }), click.computeClickPrepareSign, click.computeClickCompleteSign, null, { waitUntil() {} }, async (u, o) => { opened++; assert.equal(o.headers['x-ustore-internal'], 'k'); return { ok: true }; });
  const call = async (action, over = {}, secret = 'sir') => { const f = { click_trans_id: '9', service_id: '77', merchant_trans_id: `UST-${id}`, amount: '99000', action, error: '0', sign_time: 't', merchant_prepare_id: action === '1' ? '1' : '', ...over };
    const a = { clickTransId: f.click_trans_id, serviceId: f.service_id, merchantTransId: f.merchant_trans_id, merchantPrepareId: f.merchant_prepare_id, amount: f.amount, action, signTime: 't' };
    f.sign_string = action === '0' ? click.computeClickPrepareSign(secret, a) : click.computeClickCompleteSign(secret, a);
    const body = new FormData(); for (const [k, v] of Object.entries(f)) body.set(k, v); return (await (await handler(new Request('http://x', { method: 'POST', body }))).json()).error; };
  assert.equal(await call('0', {}, 'boshqa'), -1); assert.equal(await call('0', { amount: '1000' }), -2); assert.equal(await call('0', { service_id: '78' }), -8); assert.equal(await call('1'), -6);
  assert.equal(await call('0'), 0); assert.equal(await call('0'), 0); assert.equal(db.payments.length, 1);
  assert.equal(await call('1', {}, 'boshqa'), -1); assert.equal(opened, 0); assert.equal(db.requests[0].payment_claimed_at, null);
  assert.equal(await call('1'), 0); assert.equal(opened, 1); assert.ok(db.requests[0].payment_claimed_at); assert.equal(await call('1'), -4); assert.equal(opened, 1);
});
