const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const server = read('supabase/functions/shop-api/index.ts');
const block = (from, to) => server.slice(server.indexOf(from), server.indexOf(to, server.indexOf(from)));

test('migratsiya: ustunlar, cheklov va qayta ishga tushirish', async () => {
  const { PGlite } = await import('@electric-sql/pglite'); const db = new PGlite();
  await db.exec("create table public.products (id int primary key); insert into public.products values (1);");
  const sql = read('supabase/migrations/20261227010000_product_images_attributes.sql');
  await db.exec(sql); await db.exec(sql);
  assert.deepEqual((await db.query('select images, attributes from products')).rows[0], { images: [], attributes: {} });
  await db.exec(`update products set images='["a","b"]', attributes='{"Mato":"Paxta"}'`);
  await assert.rejects(db.exec(`update products set images='["a","b","c"]'`));
  await assert.rejects(db.exec(`update products set attributes='[]'`));
  await db.close();
});
test('rasm va xususiyatlarni tozalash', async () => {
  const { transform } = await import('esbuild');
  const src = `function nullableText(v: unknown, max = 200) { const s = String(v ?? "").trim(); return s ? s.slice(0, max) : null; }\n${block('function normalizeProductImageUrl', 'function categoryVisualKind')}\nreturn { cleanProductImages, cleanProductAttributes };`;
  const { code } = await transform(`function make(){${src}}`, { loader: 'ts' });
  const f = new Function(`${code}; return make();`)();
  assert.deepEqual(f.cleanProductImages(['https://a.uz/1.jpg', 'https://a.uz/1.jpg', '', 'https://a.uz/2.jpg', 'https://a.uz/3.jpg']), ['https://a.uz/1.jpg', 'https://a.uz/2.jpg']);
  assert.throws(() => f.cleanProductImages(['javascript:alert(1)']));
  assert.deepEqual(f.cleanProductAttributes({ Mato: ' Paxta ', bosh: '', ['x'.repeat(60)]: 'y' }), { Mato: 'Paxta', ['x'.repeat(40)]: 'y' });
  assert.deepEqual(f.cleanProductAttributes([1]), {});
});
test('server fayli o‘qiladi, yangi amallar ruxsat va do‘kon bilan cheklangan', async () => {
  const { transform } = await import('esbuild'); await transform(server, { loader: 'ts' });
  const edit = block('case "update_product":', 'case "get_product_price_history"'), quick = block('case "quick_save_products"', 'case "edit_product_field"');
  for (const part of [edit, block('case "quick_save_products"', '\n      // "update_product"')]) { assert.match(part, /requirePermission\('products\.manage'\)/); for (const q of part.match(/db\.from\("(?:products|categories)"\)\.(?:select|update)[^;]*/g)) assert.match(q, /shop_id/); }
  assert.match(quick, /is_visible: price > 0/);
  assert.equal((server.match(/img,thumb_img,images,attributes,description/g) || []).length, 2);
});
