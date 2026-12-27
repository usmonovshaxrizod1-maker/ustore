// Egasining uchta rangi: asosiy, qo'shimcha, fon. Har qanday tanlovda yozuv o'qilishi kerak.
const { test } = require('node:test'); const assert = require('node:assert/strict'); const fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const box = { window: {}, document: { documentElement: { dataset: {}, style: {} } }, navigator: {}, matchMedia: () => ({ matches: false }) }; vm.createContext(box); vm.runInContext(`${read('ustore-ui.js')};globalThis.U=window.UUI||UUI`, box); const U = box.U;

test('second colour and background follow the main one until chosen', () => {
  const s = { ui: 'hozirgi', palette: 'p1', tint: '#16a34a' }, auto = U.palette(s), base = U.palette({ ui: 'hozirgi', palette: 'p1' });
  assert.notEqual(auto.a, base.a); assert.notEqual(auto.bg, base.bg);
  const own = U.palette({ ...s, tintA: '#ea580c', tintB: '#fff3dc' }); assert.equal(own.a, '#ea580c'); assert.equal(own.bg, '#fff3dc');
  assert.equal(U.palette({ ui: 'hozirgi', palette: 'p1', tintB: '#000000' }).bg, base.bg);
});

test('text stays readable on every background', () => {
  for (const u of U.list) for (const tint of ['#e11d48', '#2563eb', '#ffee00', '#ffffff', '#1e293b']) for (const tintB of ['', '#ffffff', '#f7f2e8', '#0c0c0f', '#0f1a36', '#16a34a', '#7c3aed', '#e11d48', '#ffee00', '#808080']) {
    const c = U.palette({ ui: u.id, palette: 'p1', tint, tintB }), k = `${u.id} ${tint} ${tintB}`;
    assert.ok(U.ratio(c.text, c.bg) >= 4.5 && U.ratio(c.text, c.card) >= 4.5, `text ${k}`); assert.ok(U.ratio(c.p, c.on) >= 3, `button ${k}`);
  }
});

test('the server keeps only real colours', () => {
  const api = read('supabase/functions/shop-api/index.ts'); assert.match(api, /for \(const key of \["tintA", "tintB"\]\) if \(out\.tint && \/\^#\[0-9a-f\]\{6\}\$\/i/);
});
