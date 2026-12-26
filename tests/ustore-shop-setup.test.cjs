const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const load = async () => { const { transform } = await import('esbuild'); const { code } = await transform(read('supabase/functions/_shared/shop-setup.ts'), { loader: 'ts', format: 'cjs' }); const m = { exports: {} }; new Function('module', 'exports', code)(m, m.exports); return m.exports; };

test('migratsiya: eski do‘konlar ochiq qoladi, yangisi yopiq boshlanadi', async () => {
  const { PGlite } = await import('@electric-sql/pglite'), pg = new PGlite(), m = await load();
  await pg.exec(`create table shops(id int primary key); create table design_settings(shop_id int primary key, theme_id text); insert into shops values (1),(2); insert into design_settings values (1,'x');`);
  const sql = read('supabase/migrations/20261227030000_shop_setup.sql'); await pg.exec(sql); await pg.exec(sql);
  await pg.exec('insert into shops values (3); insert into design_settings(shop_id) values (3)');
  const { rows } = await pg.query('select * from design_settings order by shop_id');
  assert.deepEqual(rows.map(m.isShopOpen), [true, true, false]); assert.deepEqual(m.readShopSetup(rows[2]), { open: false, step: 0 });
  await assert.rejects(pg.exec(`update design_settings set setup='{"open":"ha"}'`)); await pg.close();
});
test('ochish uchun beshta narsa kerak', async () => {
  const m = await load(), r = { tashkent_city: { enabled: true } };
  assert.deepEqual(m.setupMissing(null, 0), ['name', 'phone', 'product', 'delivery', 'payment']);
  const ok = { name: 'A', phone: '+998901234567', fulfillment_config: { delivery: { free: { enabled: true, regions: r } }, payments: { methods: [{ id: 'CASH', enabled: true, regions: r }] } } };
  assert.deepEqual(m.setupMissing(ok, 1), []);
  assert.deepEqual(m.setupMissing({ ...ok, fulfillment_config: { delivery: { free: { enabled: true, regions: {} }, post: { enabled: true, providers: [{ enabled: true, regions: r }] } }, payments: { methods: [{ enabled: false, regions: r }] } } }, 1), ['payment']);
});
test('usta: fayllar ulangan, amallar ruxsat bilan', () => {
  const api = read('supabase/functions/shop-api/index.ts'), page = read('index.html');
  for (const a of ['save_setup', 'open_shop']) assert.match(api.slice(api.indexOf(`case "${a}"`), api.indexOf(`case "${a}"`) + 160), /requirePermission\('shop\.settings\.manage'\)/);
  assert.match(page, /ustore-setup\.css/); assert.match(page, /ustore-setup\.js/); assert.match(read('scripts/build-production.mjs'), /ustore-setup\.css/);
});
