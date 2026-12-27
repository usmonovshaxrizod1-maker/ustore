const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const api = read('supabase/functions/shop-api/index.ts');
const cut = (from, to) => api.slice(api.indexOf(from), api.indexOf(to, api.indexOf(from)));

test('oylar: 12 qator, faqat to‘langan savdo, Toshkent oyi, boshqa do‘kon aralashmaydi', async () => {
  const { PGlite } = await import('@electric-sql/pglite'), pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role; create table shop_settings(shop_id uuid primary key);
    create table orders(id serial, shop_id uuid, payable_total numeric, total_price numeric, status text, payment_status text, receipt_review_status text, created_at timestamptz);`);
  const sql = read('supabase/migrations/20261227040000_report_goal_months.sql'); await pg.exec(sql); await pg.exec(sql);
  const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
  const start = `(date_trunc('month', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent')`;
  const add = (shop, sum, at, st = 'NEW', pay = 'PAID', rev = null) => pg.query(`insert into orders(shop_id,payable_total,total_price,status,payment_status,receipt_review_status,created_at) values ($1,$2,1,$3,$4,$5,${at})`, [shop, sum, st, pay, rev]);
  await add(A, 100, start); await add(A, 50, `${start} - interval '1 minute'`); await add(B, 999, start);
  await add(A, 7, start, 'CANCELLED'); await add(A, 7, start, 'NEW', 'PENDING'); await add(A, 7, start, 'NEW', 'PAID', 'REJECTED'); await add(A, 7, `now() - interval '3 years'`);
  const { rows } = await pg.query('select * from ustore_report_months($1)', [A]);
  assert.equal(rows.length, 12); assert.equal(Number(rows[11].sales), 100); assert.equal(Number(rows[10].sales), 50); assert.equal(rows.reduce((s, r) => s + Number(r.sales), 0), 150);
  await pg.query('insert into shop_settings values ($1, 5000000)', [A]); await assert.rejects(pg.exec('update shop_settings set sales_goal = -1')); await pg.close();
});
test('1000 dan ko‘p buyurtma ham to‘liq olinadi', async () => {
  const { transform } = await import('esbuild'); const { code } = await transform(cut('async function pagedRows', 'function buildReportSalesTimeline'), { loader: 'ts' });
  const pagedRows = new Function(`${code}; return pagedRows`)(), all = Array.from({ length: 2300 }, (_, id) => ({ id })); let calls = 0;
  const make = () => ({ order: () => ({ range: async (a, b) => { calls++; return { data: all.slice(a, b + 1), error: null }; } }) });
  assert.equal((await pagedRows(make)).data.length, 2300); assert.equal(calls, 3);
  assert.equal((await pagedRows(() => ({ order: () => ({ range: async () => ({ data: null, error: 'x' }) }) }))).error, 'x');
});
test('"Bu oy" o‘tgan oyning shu kunigacha solishtiriladi', async () => {
  const { transform } = await import('esbuild'); const { code } = await transform(cut('function resolveReportDateRange', '// orders.pay_method'), { loader: 'ts' });
  const R = new Function('nullableText', `${code}; return resolveReportDateRange`)((v) => v || null), r = R({ period: 'month' }), t = (x) => new Date(x).getTime();
  assert.ok(t(r.prevToIso) <= t(r.fromIso)); assert.ok(t(r.prevToIso) - t(r.prevFromIso) <= Date.now() + 864e5 - t(r.fromIso)); assert.equal(new Date(t(r.prevFromIso) + 18e6).getUTCDate(), 1);
});
test('reja faqat sozlash huquqi bilan; fayllar ulangan', () => {
  assert.match(cut('case "set_sales_goal"', 'case "get_sales_report"'), /requirePermission\('shop\.settings\.manage'\)/);
  const page = read('index.html'), build = read('scripts/build-production.mjs');
  for (const f of ['ustore-report.css', 'ustore-report.js', 'ustore-talk.css', 'ustore-talk.js', 'ustore-chat.js']) assert.ok(page.includes(f), f);
  for (const f of ['ustore-report.css', 'ustore-talk.css']) assert.ok(build.includes(f), f);
});

/* ---- Qiziqish hisoboti: do'kon yig'gan, lekin oldin chiqmagan ma'lumot ---- */
test('qiziqish hisoboti: bo‘sh do‘konda yiqilmaydi, boshqa do‘kon aralashmaydi, faqat server o‘qiydi', async () => {
  const { PGlite } = await import('@electric-sql/pglite'), pg = new PGlite(), A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', P = (n) => `22222222-2222-2222-2222-22222222222${n}`;
  await pg.exec(`create role anon; create role authenticated; create role service_role;
    create table orders(id serial, shop_id uuid, tg_id text, items jsonb default '[]', status text default 'NEW', payment_status text default 'PENDING', receipt_review_status text default 'PENDING', cancel_reason text, created_at timestamptz default now(), delivered_at timestamptz, payable_total numeric, total_price numeric default 0, delivery_snapshot jsonb, promo_code text, promo_discount numeric default 0, tier_discount numeric default 0, vip_discount numeric default 0);
    create table products(id uuid, shop_id uuid, name text, img text, thumb_img text, price numeric, stock int, status text default 'ACTIVE', deleted_at timestamptz, created_at timestamptz default now());
    create table user_recent_views(shop_id uuid, tg_id text, product_id uuid, viewed_at timestamptz default now()); create table user_favorites(shop_id uuid, tg_id text, product_id uuid);
    create table stock_notifications(shop_id uuid, tg_id text, product_id uuid, notified_at timestamptz); create table cart_logs(shop_id uuid, tg_id text, items jsonb, item_count int, updated_at timestamptz);
    create table bundles(id uuid, shop_id uuid, bundle_price numeric, is_active boolean); create table product_reviews(shop_id uuid, rating smallint, reply text, body text, is_hidden boolean default false, created_at timestamptz default now());
    create table order_returns(shop_id uuid, reason text, refund_amount numeric default 0, status text, requested_at timestamptz default now());`);
  const sql = read('supabase/migrations/20261227110000_report_insights.sql'); await pg.exec(sql); await pg.exec(sql);
  const ask = async (shop) => (await pg.query(`select ustore_report_insights($1, now() - interval '30 days', now() + interval '1 day') r`, [shop])).rows[0].r;
  const none = await ask(A); assert.deepEqual(none.funnel, { looked: 0, carted: 0, bought: 0 }); assert.equal(none.hours.length, 24); assert.equal(none.deliveryHours, null);
  for (const shop of [A, B]) await pg.exec(`insert into products(id,shop_id,name,price,stock) values('${P(1)}','${shop}','Futbolka',100,5)`).catch(() => {});
  await pg.exec(`insert into products(id,shop_id,name,price,stock,created_at) values('${P(2)}','${A}','Kurtka',500,2,now()-interval '90 days'),('${P(3)}','${A}','Shim',300,0,now());
    insert into user_recent_views(shop_id,tg_id,product_id) select '${A}','u'||n,'${P(1)}' from generate_series(1,10) n; insert into user_recent_views(shop_id,tg_id,product_id) select '${B}','b'||n,'${P(1)}' from generate_series(1,50) n;
    insert into orders(shop_id,tg_id,items,status,payment_status,payable_total,delivery_snapshot,promo_code,promo_discount,created_at,delivered_at) values('${A}','u1','[{"product_id":"${P(1)}"}]','DELIVERED','PAID',90,'{"kind":"POST","providerName":"BTS"}','YOZ',10,now()-interval '30 hours',now()-interval '6 hours');
    insert into orders(shop_id,tg_id,status,cancel_reason) values('${A}','u2','CANCELLED','Fikrim'),('${B}','b1','CANCELLED','Begona');
    insert into cart_logs values('${A}','u4','[{"productId":"${P(1)}","qty":2}]',1,now()-interval '2 hours'),('${A}','u5','[{"productId":"${P(1)}","qty":2}]',1,now());
    insert into stock_notifications values('${A}','u1','${P(3)}',null),('${A}','u2','${P(3)}',null),('${A}','u3','${P(3)}',now()),('${B}','b1','${P(3)}',null);`);
  const d = await ask(A); assert.deepEqual(d.funnel, { looked: 10, carted: 3, bought: 1 }); assert.deepEqual(d.left, { people: 1, total: 200 });
  assert.deepEqual([d.waiting.length, d.waiting[0].people, d.deliveryHours, d.discounts.promo, d.stock.asleep, d.stock.asleepValue], [1, 2, 24, 10, 1, 1000]); assert.deepEqual(d.cancelReasons, [{ reason: 'Fikrim', orders: 1 }]);
  await assert.rejects(pg.exec(`set role anon; select ustore_report_insights('${A}', now(), now())`)); await pg.close();
});
test('qiziqish hisoboti faqat hisobot huquqi bilan; tovar nomi sahifani buzmaydi', () => {
  assert.match(cut('case "get_report_insights"', 'case "get_sales_report"'), /requirePermission\('reports\.view'\)/); assert.match(api, /get_report_insights: 'reports\.view'/);
  const ui = read('ustore-report.js'); assert.match(ui, /goodsRows = [\s\S]{0,400}\$\{esc\(p\.name\)\}/); assert.match(ui, /label: r\.reason/); assert.match(ui.slice(ui.indexOf('const lines =') >= 0 ? ui.indexOf('const lines =') : ui.indexOf('function lines')).slice(0, 700), /esc\(r\.label\)/);
});
