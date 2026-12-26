const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = vm.createContext({ window: {}, document: {}, tr: (a) => a, categories: [], products: [], console });
for (const f of ['ustore-lex.js', 'ustore-paste.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx);
ctx.window.UGoods = { pathOf: (id) => { const c = ctx.categories.find((x) => x.id === id); return c ? [c.name] : []; } };
const P = ctx.window.UPaste, plain = (v) => JSON.parse(JSON.stringify(v));

test('narx yozuvlari; dollar o‘girilmaydi', () => {
  for (const [t, n] of [['120 000 so‘m', 120000], ['120,000', 120000], ['1.250.000', 1250000], ['120k', 120000], ['1.2 mln', 1200000], ['85 ming', 85000], ['$20', 0], ['20 y.e', 20], ['20 у.е.', 0], ['kelishiladi', 0]]) assert.equal(P.moneyIn(t), n, t);
});
test('oddiy ro‘yxat: nom ichidagi raqam narx emas', () => {
  assert.deepEqual(plain(P.parse('1. Oq futbolka - 120 000 so‘m\n• Whey 2 kg 640000\niPhone 15 256 GB\nShim')).map((r) => [r.name, r.price]), [['Oq futbolka', 120000], ['Whey 2 kg', 640000], ['iPhone 15 256 GB', 0], ['Shim', 0]]);
});
test('Telegram postlari: nom, narx, tavsif; telefon va havolalar olinmaydi', () => {
  const rows = plain(P.parse('🌹 Qizil atirgul guldasta\nJuda chiroyli\n💰 Narxi: 350 000 so‘m\n📞 +998 90 123 45 67\n@gul_dokon\n\nOq lolalar\nNarx 200 000'));
  assert.deepEqual(rows.map((r) => [r.name, r.price, r.desc]), [['Qizil atirgul guldasta', 350000, 'Juda chiroyli'], ['Oq lolalar', 200000, '']]);
});
test('AI jadvali: sarlavha va chiziqlar tashlanadi, takror nom bir marta', () => {
  const rows = plain(P.parse('| Katalog | Nomi | Narx | Soni | Tavsif | Xususiyatlar |\n|---|---|---|---|---|---|\n| Sport > Protein | Whey | 500 000 | 3 | Yaxshi | Og‘irligi: 2 kg; Ta’mi: Vanil |\n| Sport > Protein | Whey | | | | |'));
  assert.equal(rows.length, 1); assert.deepEqual(rows[0].path, ['Sport', 'Protein']); assert.equal(rows[0].stock, 3); assert.equal(Object.keys(rows[0].attrs).length, 2);
});
test('1–2 ta tovarli yangi ichki katalog yuqorisiga qo‘shiladi, 3 tasi qoladi', () => {
  const mk = (n, p) => ({ path: p, name: `x${n}`, attrs: { a: 'b' } });
  const rows = plain(P.place([mk(1, ['Kiyim', 'Sharf']), ...[2, 3, 4].map((n) => mk(n, ['Kiyim', 'Shim'])), mk(5, ['Kiyim', 'Shim', 'Klassik'])]));
  assert.deepEqual(rows.map((r) => r.path.join('>')), ['Kiyim', 'Kiyim>Shim', 'Kiyim>Shim', 'Kiyim>Shim', 'Kiyim>Shim']);
});
