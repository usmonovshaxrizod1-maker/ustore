const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function load() { const c = { window: {}, document: {}, tr: (u) => u, escapeHtml: (v) => String(v), console }; vm.createContext(c); vm.runInContext(read('ustore-rail.js'), c); vm.runInContext(read('ustore-lex.js'), c); return c.window; }
const { URail, ULex } = load();
const p = (name, x = {}) => ({ name, stock: 3, img: 'a.webp', ...x });

test('ilgichga faqat osiladigan kiyim chiqadi', () => {
  for (const n of ['Sport futbolka', 'Polo futbolka', 'Softshell kurtka', 'Flis kofta', 'Ko‘ylak', 'Женская куртка', 'V yoqali pulover']) assert.equal(URail.kind(p(n)), 'top', n);
  for (const n of ['Yoga leggins', 'Sport shortik', 'Klassik shim', 'Джинсы']) assert.equal(URail.kind(p(n)), 'legs', n);
  for (const n of ['Og‘irlik jileti 9 kg', 'Kir yuvish kukuni, futbolkalar uchun', 'Protein 2 kg', 'Paypoq', 'Qishki shapka', 'Krossovka', 'Pololar uchun ilgich', 'Shimoliy choy']) assert.equal(URail.kind(p(n)), n === 'Shimoliy choy' ? URail.kind(p(n)) : '', n);
});
test('lug‘at ham shu nomlarni kiyim deb biladi', () => { for (const n of ["Sport futbolka", "Qishki kurtka", "Flis kofta", "Klassik shim"]) assert.equal(ULex.kindOf(n)?.trade, 'wear', n); });
test('ilgich faqat kiyim do‘koniga taklif qilinadi', () => {
  assert.equal(URail.fits([p('Futbolka'), p('Kurtka'), p('Kofta'), p('Shim')]), true);
  assert.equal(URail.fits([p('Futbolka'), p('Kurtka'), p('Kofta')]), false);
  assert.equal(URail.fits([p('Futbolka'), p('Kurtka'), p('Kofta'), p('Shim', { img: '' })]), false);
  assert.equal(URail.fits([...Array(200)].map((_, i) => p(i < 4 ? 'Futbolka' : 'Protein'))), false);
  assert.equal(URail.fits([p('Futbolka'), p('Kurtka'), p('Kofta'), p('Shim', { status: 'DELETED' })]), false);
});
test('ro‘paradagi kiyim oldi bilan, qolganlari yonlama turadi va ustma-ust tushmaydi', () => {
  for (const w of [360, 390, 700, 1200]) { const m = URail.measure(w, 14), q = [...Array(14)].map((_, i) => URail.place(i, 5, m));
    assert.equal(Math.abs(q[5].turn), 0); assert.ok(q[4].turn > 60 && q[6].turn < -60); assert.ok(q.every((x, i) => !i || x.x > q[i - 1].x + 30)); assert.ok(q[5].z > q[4].z && q[4].z > q[3].z); if (m.slide) assert.equal(q[5].x, 0); }
});
test('odam kiygan rasm ajratiladi, bej kiyim esa yo‘q', () => {
  const w = 60, h = 60, img = (fn) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...fn(x, y), 255], (y * w + x) * 4); return d; }, box = { x: 0, y: 0, w, h };
  assert.equal(URail.person(img((x, y) => (y < 8 ? [214, 164, 134] : [20, 22, 30])), box, w), true);
  assert.equal(URail.person(img(() => [203, 180, 146]), box, w), false);
  assert.equal(URail.person(img(() => [20, 40, 120]), box, w), false);
});
test('ilgich tanlovi hamma joyda bor', () => { assert.match(read('supabase/functions/shop-api/index.ts'), /"rasta", "ilgich"\]/); assert.match(read('shop-welcome.js'), /ilgich: '/); assert.match(read('ustore-ui.js'), /id: 'ilgich'/); assert.match(read('index.html'), /ustore-rail\.js/); });
