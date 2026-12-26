'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

test('siqilgan Mini App fayllari manbadan eskirib qolmagan (node scripts/build-mini.mjs)', async () => {
  const { MINI_FILES, minifySource, miniSource } = await import('../scripts/build-mini.mjs');
  for (const [from, to, loader, part] of MINI_FILES) {
    assert.equal(read(to).replace(/\r\n/g, '\n'), minifySource(miniSource(from, part), loader), `${to} eskirgan`);
    assert.match(read('index.html'), new RegExp(`\\./${to.replace(/\./g, '\\.')}\\?v=\\d+`), `${to} sahifaga ulanmagan`);
  }
});

test('yangi fayllar ikkala sahifaga ulangan va production build ro‘yxatida bor', () => {
  const build = read('scripts/build-production.mjs');
  for (const name of ['ustore-premium.css', 'ustore-admin.css', 'ustore-chat.css', 'ustore-chat.js', 'ustore.min.css']) assert.ok(build.includes(`'${name}'`), name);
  assert.match(build, /copyTree\(path\.join\(root, 'assets'\)/);
  const shop = read('index.html');
  for (const name of ['ustore-premium.css', 'ustore-premium.js', 'ustore-admin.css', 'ustore-admin.js', 'ustore-cutout.js']) assert.ok(shop.includes(`./${name}?v=`), name);
  const platform = read('platform/index.html');
  assert.match(platform, /\.\.\/ustore-chat\.css\?v=\d+/);
  assert.match(platform, /ustore-chat\.js\?v=\d+"><\/script>\s*<script defer src="\.\/platform-app\.js/);
});
