const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const server = read('supabase/functions/shop-api/index.ts'), sql = read('supabase/migrations/20261227020000_product_reviews.sql');
const S1 = '11111111-1111-4111-8111-111111111111', S2 = '22222222-2222-4222-8222-222222222222';
const P1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', P2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const PUB = 'https://db.test/storage/v1/object/public/images/';

// Supabase so'rovlarining shu faylga kerak qismi, haqiqiy Postgres (PGlite) ustida.
function client(pg) {
  const from = (table) => {
    const q = { where: [], args: [], order: '', range: '', op: 'select', cols: '*', body: null };
    const arg = (v) => { q.args.push(v); return `$${q.args.length}`; };
    const run = async () => {
      const cond = () => (q.where.length ? ` where ${q.where.map((f) => f()).join(' and ')}` : '');
      let text;
      if (q.op === 'select') text = `select ${q.count ? 'count(*)::int as n' : q.cols} from ${table}${cond()}${q.count ? '' : q.order + q.range}`;
      else if (q.op === 'update') { const set = Object.entries(q.body).map(([k, v]) => `${k}=${arg(v)}`).join(','); text = `update ${table} set ${set}${cond()} returning *`; }
      else { const keys = Object.keys(q.body); const vals = keys.map((k) => arg(k === 'images' ? JSON.stringify(q.body[k]) : q.body[k])); text = `insert into ${table} (${keys}) values (${vals}) on conflict (${q.conflict}) do update set ${keys.map((k) => `${k}=excluded.${k}`)} returning *`; }
      try { const { rows } = await pg.query(text, q.args); return q.count ? { count: rows[0].n, error: null } : { data: q.one ? rows[0] ?? null : rows, error: null }; } catch (error) { return { data: null, error }; }
    };
    const api = {
      select(cols, o) { if (q.op === 'select') { q.cols = cols; q.count = !!o?.head; } return api; },
      eq(k, v) { q.where.push(() => `${k}=${arg(v)}`); return api; }, lte(k, v) { q.where.push(() => `${k}<=${arg(v)}`); return api; },
      is(k) { q.where.push(() => `${k} is null`); return api; }, contains(k, v) { q.where.push(() => `${k} @> ${arg(v)}::jsonb`); return api; },
      order(k, o) { q.order = ` order by ${k}${o.ascending ? '' : ' desc'}`; return api; }, limit(n) { q.range = ` limit ${n}`; return api; },
      range(a, b) { q.range = ` limit ${b - a + 1} offset ${a}`; return api; }, update(b) { q.op = 'update'; q.body = b; return api; },
      upsert(b, o) { q.op = 'upsert'; q.body = b; q.conflict = o.onConflict; return api; },
      maybeSingle() { q.one = true; return run(); }, single() { q.one = true; return run(); }, then(a, b) { return run().then(a, b); },
    };
    return api;
  };
  return { from, rpc: async (name, a) => ({ data: (await pg.query(`select * from public.${name}($1)`, [a.p_shop_id])).rows, error: null }),
    storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: PUB + p } }), createSignedUploadUrl: async (p) => ({ data: { token: 't', signedUrl: 'https://db.test/' + p }, error: null }) }) } };
}
async function setup() {
  const { PGlite } = await import('@electric-sql/pglite'), { transform } = await import('esbuild');
  const { code } = await transform(read('supabase/functions/_shared/reviews.ts'), { loader: 'ts', format: 'cjs' });
  const mod = { exports: {} }; new Function('module', 'exports', code)(mod, mod.exports);
  const pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create role service_role;
    create table public.shops(id uuid primary key); create table public.products(id uuid primary key);
    create table public.orders(id bigint primary key, shop_id uuid, tg_id text, user_name text, status text, items jsonb);
    insert into shops values ('${S1}'),('${S2}'); insert into products values ('${P1}'),('${P2}');
    insert into orders values (1,'${S1}','7','Dilnoza Rahimova','DELIVERED','[{"product_id":"${P1}","qty":1}]'),(2,'${S1}','7','Dilnoza Rahimova','NEW','[{"product_id":"${P2}"}]'),(3,'${S1}','8','Jasur','DELIVERED','[{"product_id":"${P1}"}]');`);
  await pg.exec(sql); await pg.exec(sql);
  return { pg, db: client(pg), m: mod.exports };
}

test('faqat tovarni olgan mijoz, faqat o‘z do‘konida izoh yozadi', async () => {
  const { pg, db, m } = await setup();
  assert.equal((await m.saveReview(db, S1, '7', { productId: P2, rating: 5 })).__status, 403); // hali yetkazilmagan
  assert.equal((await m.saveReview(db, S2, '7', { productId: P1, rating: 5 })).__status, 403); // boshqa do'kon
  assert.equal((await m.saveReview(db, S1, '9', { productId: P1, rating: 5 })).__status, 403); // olmagan
  for (const rating of [0, 6, 2.5, 'x']) assert.equal((await m.saveReview(db, S1, '7', { productId: P1, rating })).__error, 'invalid_rating');
  for (const url of ['https://begona.uz/a.jpg', `${PUB}shops/${S2}/reviews/a.jpg`, `${PUB}shops/${S1}/reviews/../x.jpg`, `${PUB}shops/${S1}/reviews/a.svg`]) assert.equal((await m.saveReview(db, S1, '7', { productId: P1, rating: 5, images: [url] })).__error, 'invalid_image_path');
  const ok = await m.saveReview(db, S1, '7', { productId: P1, rating: 5, body: '  Zo‘r ', images: [`${PUB}shops/${S1}/reviews/abc-1.jpg`] });
  assert.equal(ok.review.author, 'Dilnoza R.'); assert.equal(ok.review.body, 'Zo‘r'); assert.equal(ok.review.isMine, true);
  await pg.close();
});
test('qayta yozish yangilaydi, o‘rtacha baho, javob va yashirish', async () => {
  const { pg, db, m } = await setup();
  await m.saveReview(db, S1, '7', { productId: P1, rating: 5 }); await m.saveReview(db, S1, '8', { productId: P1, rating: 2, body: 'Yomon' });
  let all = await m.readReviews(db, S1, '7', {}); assert.deepEqual(all, { stats: { [P1]: [3.5, 2] }, mine: [P1] });
  assert.deepEqual((await m.readReviews(db, S2, null, {})).stats, {});
  const low = await m.listShopReviews(db, S1, { filter: 'low' }); assert.equal(low.reviews.length, 1); assert.equal(low.waiting, 2);
  const id = low.reviews[0].id;
  assert.equal((await m.manageReview(db, S2, { reviewId: id, isHidden: true })).__status, 404); // begona do'kon tegolmaydi
  assert.equal((await m.manageReview(db, S1, { reviewId: id, reply: 'Uzr' })).review.reply, 'Uzr');
  let page = await m.readReviews(db, S1, '8', { productId: P1 }); assert.equal(page.reviews.find((r) => r.isMine).reply, 'Uzr'); assert.equal(page.canReview, false);
  assert.ok(!JSON.stringify(page).includes('Rahimova'), 'familiya ochiq chiqmaydi'); assert.ok(!JSON.stringify(page).includes('order'), 'buyurtma raqami chiqmaydi');
  await m.saveReview(db, S1, '8', { productId: P1, rating: 4 }); assert.equal((await m.listShopReviews(db, S1, { filter: 'waiting' })).waiting, 2);
  await m.manageReview(db, S1, { reviewId: id, isHidden: true }); await m.saveReview(db, S1, '8', { productId: P1, rating: 1 });
  page = await m.readReviews(db, S1, null, { productId: P1 }); assert.equal(page.reviews.length, 1); assert.deepEqual(page.counts, { 5: 1 });
  await pg.close();
});
test('rasm joyi faqat xaridorga, faqat rasm va 3 MB gacha', async () => {
  const { pg, db, m } = await setup(), file = { mimeType: 'image/jpeg', size: 1000 };
  assert.ok((await m.reviewPhotoUpload(db, S1, '7', file)).path.startsWith(`shops/${S1}/reviews/`));
  assert.equal((await m.reviewPhotoUpload(db, S1, '9', file)).__status, 403);
  assert.equal((await m.reviewPhotoUpload(db, S1, '7', { mimeType: 'image/svg+xml', size: 10 })).__status, 400);
  assert.equal((await m.reviewPhotoUpload(db, S1, '7', { ...file, size: 4e6 })).__status, 400);
  await pg.close();
});
test('shop-api: izoh boshqaruvi ruxsat bilan, ochiq o‘qish web qobiqda bor', async () => {
  const { transform } = await import('esbuild'); await transform(server, { loader: 'ts' });
  for (const a of ['list_reviews', 'manage_review']) assert.match(server.slice(server.indexOf(`case "${a}"`), server.indexOf(`case "${a}"`) + 260), /products\.manage/);
  assert.match(read('web/shared/frame-host.js'), /get_reviews/);
});
