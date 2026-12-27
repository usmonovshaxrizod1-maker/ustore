'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');

function hall({ products, categories }) {
  const box = { document: { addEventListener() {}, body: {} }, uiLang: 'uz', products, categories, isAdminMode: false, isUserAnAdmin: false, escapeHtml: String, addEventListener() {}, removeEventListener() {},
    productVisibleInCurrentMode: (p) => p.isVisible !== false, categoryName: (c) => c.name, Date, Math, Map, Set, Object, String };
  box.window = { WebGLRenderingContext: function gl() {}, UBuyer: { info: (p) => ({ img: p.img, price: p.price }), spaced: String } };
  vm.createContext(box); vm.runInContext(read('ustore-lex.js'), box); vm.runInContext(read('ustore-hall.js'), box); return box.window.UHall;
}
const goods = (n, name, categoryId) => Array.from({ length: n }, (_, i) => ({ id: `${categoryId}-${i}`, name: `${name} ${i}`, categoryId, stock: 3, price: 1000, img: 'a.webp' }));
const soon = () => new Date(Date.now() + 86400000).toISOString(), past = () => new Date(Date.now() - 1000).toISOString();

test('the hall opens only while paid and only with enough photographed goods', () => {
  const h = hall({ products: goods(8, 'Futbolka', 'a'), categories: [{ id: 'a', name: 'Kiyim' }] });
  assert.equal(h.available(), false); h.setAccess(past()); assert.equal(h.available(), false); h.setAccess(soon()); assert.equal(h.available(), true);
  const few = hall({ products: goods(5, 'Futbolka', 'a'), categories: [{ id: 'a', name: 'Kiyim' }] }); few.setAccess(soon()); assert.equal(few.available(), false);
});

const bays = (h) => h.plan().flatMap((z) => Array.from(z.bays)), onShelves = (h) => bays(h).flatMap((b) => Array.from(b.shelves).flatMap((q) => Array.from(q.items).map((p) => p.id)));

test('each kind of goods gets its own fixture', () => {
  const list = [['Futbolka oversize', 'ilgich'], ['Krossovka Nike', 'poyabzal'], ['Sut 1 l', 'sovutgich'], ['Atir Dior', 'vitrina'], ['Whey protein', 'javon']];
  const h = hall({ products: list.flatMap(([n], i) => goods(6, n, `c${i}`)), categories: list.map(([n], i) => ({ id: `c${i}`, name: n })) });
  const seen = new Map(Array.from(h.plan()).map((z) => [z.name, z.bays[0].fixture]));
  for (const [name, fixture] of list) assert.equal(seen.get(name), fixture, name);
});

test('the whole shop stands in one hall: nothing is lost and no shelf is empty or overcrowded', () => {
  const products = Array.from({ length: 20 }, (_, c) => goods(17, 'Protein', `c${c}`)).flat();
  const h = hall({ products, categories: Array.from({ length: 20 }, (_, c) => ({ id: `c${c}`, name: `Bo'lim ${c}` })) });
  assert.equal(new Set(onShelves(h)).size, products.length);
  for (const b of bays(h)) { assert.equal(b.shelves.length, 4); for (const q of b.shelves) assert.ok(q.items.length >= 1 && q.items.length <= 5); }
});

test('a category is a run of racks, its sub-category a rack and the next level a labelled shelf', () => {
  const categories = [{ id: 'k', name: 'Kiyim' }, { id: 'e', name: 'Erkaklar', parentId: 'k' }, { id: 'a', name: 'Ayollar', parentId: 'k' }, { id: 'e1', name: 'Ustki', parentId: 'e' }, { id: 'e2', name: 'Pastki', parentId: 'e' }, { id: 'a1', name: 'Ustki', parentId: 'a' }];
  const plan = hall({ products: [...goods(6, 'Futbolka', 'e1'), ...goods(6, 'Futbolka', 'e2'), ...goods(12, 'Futbolka', 'a1')], categories }).plan();
  assert.equal(plan.length, 1); assert.equal(plan[0].name, 'Kiyim');
  const titles = Array.from(plan[0].bays).map((b) => b.title); assert.ok(titles.includes('Erkaklar') && titles.includes('Ayollar'), titles.join());
  assert.ok(Array.from(plan[0].bays).flatMap((b) => Array.from(b.shelves).map((q) => q.label)).includes('Pastki'));
});

test('sold-out and hidden goods stay off the shelves', () => {
  const products = goods(9, 'Futbolka', 'a'); products[0].stock = 0; products[1].isVisible = false; products[2].img = '';
  assert.equal(new Set(onShelves(hall({ products, categories: [{ id: 'a', name: 'Kiyim' }] }))).size, 6);
});

test('the free trial is off until released, once per shop and settings-only', () => {
  const api = read('supabase/functions/shop-api/index.ts'), body = api.slice(api.indexOf('case "hall_try"'), api.indexOf('case "open_shop"'));
  assert.match(body, /requirePermission\('shop\.settings\.manage'\)/); assert.match(body, /USTORE_HALL_OFFER'\) !== 'on'/);
  assert.match(body, /\.is\("hall_tried_at", null\)/); assert.match(api, /hall_try: 'shop\.settings\.manage'/);
});

test('the 3D engine is never part of the first load', () => {
  const html = read('index.html'); assert.doesNotMatch(html, /ustore-hall-3d/); assert.match(html, /ustore-hall\.js/); assert.doesNotMatch(html, /ustore-zal/);
  assert.ok(fs.statSync(path.join(root, 'ustore-hall-3d.min.js')).size < 700 * 1024);
});

test('product details open over the hall and never leave it', () => {
  const h = read('ustore-hall.js'), b = read('ustore-buyer.js');
  assert.match(h, /B\(\)\.openProduct\(id, \{ aside: true \}\)/); assert.doesNotMatch(h, /openProductDetailModal/);
  assert.match(b, /!el\.classList\.contains\('is-aside'\) && browserBridge/); assert.match(read('hall/hall.js'), /steer\(v\)/);
});

test('minus lowers the last chosen variant instead of opening the size window', () => {
  const b = read('ustore-buyer.js'); assert.match(b, /delta < 0 \? Object\.entries\(cart\)/); assert.match(b, /return last \? setQty\(/);
});

test('the 3D entrance never disappears: closing it only makes it small', () => {
  const h = read('ustore-hall.js'); assert.doesNotMatch(h, /hall-off/); assert.match(h, /if \(!show \|\| !available\(\)\)/); assert.match(h, /classList\.add\('is-small'\)/);
});
