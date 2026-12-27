const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('helper settings are trimmed, limited and stripped of markup on the server', () => {
  const src = read('supabase/functions/shop-api/index.ts'), from = src.indexOf('function readHelper('), js = src.slice(from, src.indexOf('\n}\n', from) + 3).replace(/\(raw: any\)|\(x: any\)/g, (m) => m.replace(': any', '')).replace(/v: unknown/g, 'v').replace(/max: number/g, 'max');
  const readHelper = vm.runInNewContext(`${js};readHelper`);
  assert.equal(readHelper(null), null); assert.equal(readHelper({ t: '  ', tips: [] }), null);
  const out = readHelper({ t: '<b>Sardor</b>', n: 9, cats: ['a1', '"><x', 7], tips: Array.from({ length: 9 }, () => ({ t: 'Sovg‘a', c: 'c1', max: '-5' })) });
  assert.doesNotMatch(out.t, /[<>]/); assert.equal(out.n, 3); assert.deepEqual([...out.cats], ['a1', '7']); assert.equal(out.tips.length, 6); assert.equal(out.tips[0].max, 0);
});

test('free text is understood: price limits in Uzbek and Russian, sizes are not prices', () => {
  const src = read('ustore-homes.js'), from = src.indexOf('  function wish(q) {'), code = src.slice(from, src.indexOf('\n  const autoTips', from));
  const P = [['Krossovka qora', 390000], ['Krossovka oq', 690000], ['Sumka', 90000], ['Protein 2,27 kg', 940000]].map(([name, price], id) => ({ id, name, price, categoryId: 'x' }));
  const wish = vm.runInNewContext(`(()=>{const info=(p)=>p, between=(l,lo,hi)=>l.filter((p)=>p.price>=(lo||0)&&(!hi||p.price<=hi)), categories=[], B=()=>({find:(w)=>P.filter((p)=>p.name.toLowerCase().includes(w)),data:()=>({ready:P}),subtree:()=>new Set()});${code};return wish})()`, { P });
  const names = (q) => Array.from(wish(q).list).map((p) => p.name);
  assert.deepEqual(names('krossovka 400 ming gacha'), ['Krossovka qora']);
  assert.deepEqual(names('krossovkani 500 000 dan qimmat'), ['Krossovka oq']);
  assert.deepEqual(names('krossovka 300-500 ming'), ['Krossovka qora']);
  assert.equal(wish('кроссовки до 400 тысяч').hi, 400000);
  assert.equal(wish('protein 2,27 kg').hi, 0);
  assert.equal(wish('arzon sumka').low, true);
  assert.deepEqual(names('mutlaqo yoq narsa'), []);
});
