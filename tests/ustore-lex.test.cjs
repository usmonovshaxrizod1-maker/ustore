const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ustore-lex.js'), 'utf8'), ctx);
const L = ctx.window.ULex, plain = (v) => JSON.parse(JSON.stringify(v));
const kind = (n) => L.kindOf(n)?.id || null;

test('turini nomidan topadi, brend nomi chalg‘itmaydi', () => {
  for (const [name, id] of [['MyProtein Creatine 500g', 'creatine'], ['Applied Nutrition Critical Whey 2kg', 'protein'], ['Mutant Mass 6.8 kg', 'gainer'], ['Omega 3 vitamin 90 caps', 'omega'], ['Erkaklar ko‘ylagi oq', 'shirt'], ['Кроссовки Nike черные', 'sneakers'], ['iPhone 15 Pro 256GB', 'smartphone'], ['Чехол iPhone 15', 'case'], ['101 ta atirgul guldasta', 'bouquet'], ['Shokolad ta’mli protein', 'protein'], ['Elektr choynak 1500W', 'kitchenTech'], ['Divan burchakli', 'sofa']]) assert.equal(kind(name), id, name);
});
test('noaniq yoki notanish nomda jim turadi', () => {
  for (const name of ['', 'Sovg‘a to‘plami', 'Model X200', 'Creatine + BCAA + Glutamine', 'Futbolka va shim']) assert.equal(kind(name), null, name);
});
test('nomdagi o‘lchamlarni to‘g‘ri maydonga yozadi: mg dozadir, og‘irlik emas', () => {
  assert.deepEqual(plain(L.valuesIn('Omega 3 450 mg 90 caps')), { Dozasi: '450 mg', Soni: '90 ta' });
  assert.deepEqual(plain(L.valuesIn('MuscleTech Whey 2,27 kg Chocolate')), { "Og'irligi": '2.27 kg', "Ta'mi": 'Shokolad', Brend: 'MuscleTech' });
  assert.deepEqual(plain(L.valuesIn('Redmi Note 13 8/256 GB qora')), { Xotira: '256 GB', 'Operativ xotira': '8 GB', Rangi: 'Qora', Brend: 'Redmi' });
  assert.deepEqual(plain(L.valuesIn('Notanish narsa 5 kg')), {});
});
test('katalog: do‘kon egasi qayerda saqlasa o‘sha yerdan o‘rganadi, bo‘lmasa nomidan', () => {
  const cats = [{ id: 'a', name: 'Kuch' }, { id: 'b', name: 'Protein', parentId: null }];
  const goods = [1, 2, 3].map((n) => ({ id: n, name: `Creatine ${n}00 g`, categoryId: 'a' }));
  assert.equal(L.categoryFor('Kreatin monohidrat', cats, goods).id, 'a');
  assert.equal(L.categoryFor('Whey isolate 1kg', cats, goods).id, 'b');
  assert.equal(L.categoryFor('Atirgul 25 ta', cats, goods).sure, false);
  assert.equal(L.categoryFor('Sovg‘a', cats, goods), null);
});
