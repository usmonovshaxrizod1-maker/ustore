const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const load = async (file, names) => {
  const { transform } = await import('esbuild'); let { code } = await transform(read(file), { loader: 'ts' });
  code = code.replace(/^import [^;]+;$/gm, '').replace(/^export \{[^}]*\};?$/gm, '').replace(/^export /gm, '');
  return new Function(`${code}; return { ${names.join(',')} }`)();
};
async function base() {
  const { PGlite } = await import('@electric-sql/pglite'), pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role;
    create table shops(id uuid primary key default gen_random_uuid()); create table shop_settings(shop_id uuid primary key, product_limit int); create table design_settings(shop_id uuid primary key);
    create table subscription_requests(id uuid primary key default gen_random_uuid(), requester_telegram_id bigint, requested_by_user_id bigint, kind text, shop_id uuid, tariff_id uuid, tariff_name_snapshot text, tariff_price_snapshot numeric, tariff_product_limit_snapshot int,
      owner_telegram_id bigint, requested_shop_name text, requested_bot_name text, requested_bot_bio text, total_price_snapshot numeric, billing_period text, duration_days int, upgrade_action text, payment_method text, payment_method_id uuid, web_submission_key text, web_submission_input jsonb,
      updated_at timestamptz, payment_deadline_at timestamptz, payment_claimed_at timestamptz, receipt_storage_path text, status text default 'NEW', archived_shop_id uuid, constraint subscription_requests_shop_kind_check check ((kind='NEW_SHOP' and shop_id is null) or (kind='UPGRADE' and (shop_id is not null or archived_shop_id is not null))));
    create table subscription_request_addons(id uuid primary key default gen_random_uuid(), request_id uuid, code text constraint subscription_request_addons_code_check check (code in ('CATALOG_SETUP','MANAGED_DOMAIN')), quantity int, unit_price numeric, total_price numeric, details jsonb, status text default 'PENDING', started_at timestamptz, completed_at timestamptz, updated_at timestamptz);`);
  const sql = read('supabase/migrations/20261227070000_photo_cuts_and_services.sql'); await pg.exec(sql); await pg.exec(sql);
  const one = async (q, a) => Object.values((await pg.query(q, a)).rows[0] || {})[0];
  const shop = await one('insert into shops default values returning id'); await pg.query('insert into shop_settings(shop_id,product_limit) values($1,2)', [shop]);
  return { pg, one, shop };
}

test('xizmat alohida buyurtma qilinadi va tasdiqlansa paket ham, 3D zal ham o‘zi yoqiladi', async () => {
  const { pg, one, shop } = await base(), { normalizeSubscriptionAddons } = await load('supabase/functions/_shared/subscription-addons.ts', ['normalizeSubscriptionAddons']);
  const picked = [{ code: 'PHOTO_CUTS', details: { quantity: 2 } }, { code: 'HALL_3D', details: { quantity: 1 } }];
  const calc = normalizeSubscriptionAddons(picked, { kind: 'ADDON_SERVICE', tariffPriceSnapshot: 0 }); assert.equal(calc.totalPrice, 9900 * 2 + 29000);
  assert.throws(() => normalizeSubscriptionAddons(picked, { kind: 'NEW_SHOP', tariffPriceSnapshot: 0 }), /addon_existing_shop_only/);
  assert.throws(() => normalizeSubscriptionAddons([{ code: 'HALL_3D', details: { quantity: 0 } }], { kind: 'ADDON_SERVICE', tariffPriceSnapshot: 0 }), /addon_quantity_invalid/);
  const send = (key, patch) => pg.query('select ustore_submit_web_subscription($1,$2,$3,$4)', ['777', key, '[]', JSON.stringify({ kind: 'ADDON_SERVICE', shop_id: shop, tariff_price_snapshot: 0, total_price_snapshot: calc.totalPrice, payment_method: 'CARD', addons: calc.items, ...patch })]);
  await assert.rejects(send('k'.repeat(16), { addons: [], total_price_snapshot: 0 }), /invalid_subscription_addons/); await assert.rejects(send('k'.repeat(16), { kind: 'UPGRADE' }), /invalid_subscription_addons/);
  await send('k'.repeat(16)); await pg.query(`update subscription_requests set status='APPROVED'`); await pg.query(`update subscription_requests set status='APPROVED'`);
  assert.equal(await one('select cut_credits from shop_settings'), 200); assert.ok(await one(`select hall_until between now()+interval '29 days' and now()+interval '31 days' from design_settings`));
  assert.equal(await one(`select count(*)::int from subscription_request_addons where status='COMPLETED'`), 2); await pg.close();
});

test('xizmat buyurtmasi yangi do‘kon ochmaydi va muddatni o‘zgartirmaydi', () => {
  const api = read('supabase/functions/platform-api/index.ts'), body = api.slice(api.indexOf('async function approvePaidRequest('));
  const stop = body.indexOf('reqRow.kind === "ADDON_SERVICE"'); assert.ok(stop > 0 && stop < body.indexOf('openShopForRequest(') && stop < body.indexOf('applyTariffToShop('));
  assert.match(api, /kind !== "UPGRADE" && kind !== "ADDON_SERVICE"\) return json\(\{ error: "invalid_kind"/); assert.match(api, /if \(kind === "UPGRADE" \|\| isService\) \{\n\s+shopId = /);
});

test('chipta bir marta ishlaydi, faqat qabul qilingani hisoblanadi, soni tugasa paketdan yechiladi', async () => {
  const { pg, one, shop } = await base(), open = () => one('insert into photo_cuts(shop_id,tg_id) values($1,1) returning id', [shop]);
  const other = await one('insert into shops default values returning id'), a = await open();
  assert.equal(await one('select ustore_accept_cut($1,$2,2)', [shop, a]), false); assert.equal(await one('select ustore_take_cut($1)', [a]), 1); assert.equal(await one('select ustore_take_cut($1)', [a]), -1);
  assert.equal(await one('select ustore_accept_cut($1,$2,2)', [other, a]), false, 'boshqa do‘kon qabul qila olmaydi');
  const late = await open(); await pg.query(`update photo_cuts set created_at=now()-interval '11 minutes' where id=$1`, [late]); assert.equal(await one('select ustore_take_cut($1)', [late]), -1);
  await pg.query('update shop_settings set cut_credits=1');
  for (const id of [a, await open(), await open()]) { await one('select ustore_take_cut($1)', [id]); assert.equal(await one('select ustore_accept_cut($1,$2,2)', [shop, id]), true); }
  assert.equal(await one('select cut_credits from shop_settings'), 0); assert.deepEqual(await one('select ustore_cut_state($1)', [shop]), { all: 3, taken: 3, accepted: 3, credits: 0 }); await pg.close();
});

test('limit tugasa egasi to‘xtamaydi, 4 000 da super adminga bir marta xabar boradi', async () => {
  const { startCuts, takeCut, cutQuota } = await load('supabase/functions/_shared/photo-cuts.ts', ['startCuts', 'takeCut', 'cutQuota']);
  assert.equal(cutQuota(200), 200); assert.equal(cutQuota(null), 1000); assert.equal(cutQuota(5000), 1000);
  let state, used = 0; const seen = new Set(), saved = [];
  const db = { rpc: async (name) => ({ data: name === 'ustore_take_cut' ? used : state }), from: (t) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { product_limit: 50 } }) }) }),
    insert: (rows) => { if (t === 'platform_notices') { const dup = seen.has(rows.key); seen.add(rows.key); return Promise.resolve({ error: dup ? {} : null }); } saved.push(...rows); return { select: async () => ({ data: rows.map((_, i) => ({ id: i })) }) }; } }) };
  const start = (s, count = 1, url = 'https://x') => { state = { accepted: 0, taken: 0, all: 0, credits: 0, ...s }; return startCuts(db, 's', '1', url, count); };
  assert.equal((await start({}, 99)).tickets.length, 20); assert.equal((await start({ accepted: 47 }, 10)).tickets.length, 3); assert.equal((await start({ accepted: 50, credits: 5 }, 10)).left, 5);
  assert.deepEqual([(await start({ accepted: 50 })).reason, (await start({ all: 5000 })).reason, (await start({}, 1, '')).reason, (await start({ taken: 120 })).reason], ['quota', 'busy', 'busy', 'quota']);
  const id = '11111111-1111-4111-8111-111111111111', sent = [], warn = async (n) => sent.push(n);
  used = 3999; assert.equal(await takeCut(db, id, warn), true); assert.equal(sent.length, 0); used = 4000; await takeCut(db, id, warn); used = 4001; await takeCut(db, id, warn); assert.deepEqual(sent, [4000]);
  used = -1; assert.equal(await takeCut(db, id, warn), false); assert.equal(await takeCut(db, 'x', warn), false);
});

test('kesish xizmati chiptasiz rasmni qabul qilmaydi', async () => {
  const code = read('cloud/cutout/worker.js').replace('export default', 'return'), realFetch = globalThis.fetch;
  const worker = new Function(code)(), id = '11111111-1111-4111-8111-111111111111'; let cuts = 0, ok = true;
  const env = { CHECK_URL: 'https://check', IMAGES: { input: () => ({ transform: (o) => { assert.equal(o.segment, 'foreground'); return { output: async () => { cuts += 1; return { response: () => new Response('img') }; } }; } }) } };
  const post = (q, body = 'photo') => worker.fetch(new Request(`https://cut/${q}`, { method: 'POST', body }), env);
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ ok }));
    assert.equal((await post('')).status, 403); ok = false; assert.equal((await post(`?ticket=${id}`)).status, 403); assert.equal(cuts, 0);
    globalThis.fetch = async () => { throw new Error('x'); }; assert.equal((await post(`?ticket=${id}`)).status, 503); assert.equal(cuts, 0);
    globalThis.fetch = async () => new Response('{"ok":true}'); assert.equal((await post(`?ticket=${id}`)).status, 200); assert.equal(cuts, 1);
  } finally { globalThis.fetch = realFetch; }
});
