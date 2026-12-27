const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const rooms = read('ustore-rooms.js'), app = read('ustore-shop-app.js'), page = read('index.html');

test('sozlama sahifalari: ilova chaqirgan hamma chizuvchi ustore-rooms.js ichida bor', () => {
  const used = [...new Set([...app.matchAll(/window\.URooms\.(\w+)/g)].map((m) => m[1]))], out = rooms.slice(rooms.lastIndexOf('  return {'));
  assert.ok(used.length > 12); for (const name of used) assert.match(out, new RegExp(`\\b${name}\\b`), name);
});
test('sozlama sahifalari: fayllar admin ro‘yxatiga ulangan, har bosqich o‘z ishiga ega', () => {
  assert.ok(page.includes('ustore-rooms.js') && page.includes('ustore-rooms.css'));
  const acts = new Set([...rooms.matchAll(/data-rm="([a-z-]+)[" ]/g)].map((m) => m[1])); assert.ok(acts.size > 15);
  for (const a of acts) assert.match(rooms, new RegExp(`(act|rm|k) === '${a}'|\\b'?${a}'?[:(]|'${a}'`), a);
});
test('o‘chiq turgan eski umumiy narx o‘zidan-o‘zi qayta yonmaydi', () => {
  const VALUES = Function(`return ${rooms.match(/VALUES = (\[[^\]]+\])/)[1]}`)(), code = rooms.match(/const general = (\(\) => \{.*?return g; \});/s)[1];
  const run = (g) => Function('ensureGeneral', 'fulfillmentDeliveryKind', 'VALUES', `return (${code})()`)(() => g, 'FIXED', VALUES);
  assert.strictEqual(run({ enabled: false, fee: 45000 }).fee, null); assert.strictEqual(run({ enabled: true, fee: 45000 }).fee, 45000);
});
