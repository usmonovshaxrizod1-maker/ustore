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
