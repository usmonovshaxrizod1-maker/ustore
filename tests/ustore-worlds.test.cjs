'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const worlds = read('ustore-worlds.js'), ui = read('ustore-ui.js'), welcome = read('shop-welcome.js'), api = read('supabase/functions/shop-api/index.ts');
const five = ['suring', 'davomi', 'devor', 'avtomat', 'shaharcha'];

test('every unusual home page is drawn, listed, has a loading shape and is accepted by the server', () => {
  const made = worlds.match(/const make = \{([^}]+)\}/)[1].split(',').map((x) => x.trim());
  assert.deepStrictEqual(made, five);
  for (const id of five) {
    assert.ok(ui.includes(`{ id: '${id}'`), `${id}: list`);
    assert.match(welcome, new RegExp(`${id}: ?'`), `${id}: loading shape`);
    assert.ok(api.includes(`"${id}"`), `${id}: server`);
  }
});

test('the cube look is known to the shop, the loading screen, the header, the admin and the server', () => {
  assert.match(ui, /id: 'kubik', uz: 'Kubik'/);
  assert.match(welcome, /'milliy','kubik'\]/);
  assert.match(api, /"milliy", "kubik"\]/);
  assert.match(read('ustore-head.js'), /kubik: \(\) =>/);
  for (const f of ['ustore-skins.css', 'ustore-head.css']) assert.ok(read(f).includes('[data-ui=kubik]'), f);
  assert.ok(read('ustore-admin-ui.css').includes('html[data-aui=kubik]'));
});

test('the cube look draws its own pixels: no outside picture and no game name in the shop', () => {
  const css = read('ustore-skins.css'), at = css.indexOf('/* 11. Kubik');
  assert.ok(at > 0);
  assert.doesNotMatch(css.slice(at), /url\((?!"data:)/);
  for (const f of ['ustore-ui.js', 'ustore-worlds.js', 'ustore-skins.css', 'ustore-head.css']) assert.doesNotMatch(read(f), /minecraft|mojang/i, f);
});

test('nothing keeps running when the page is left: the wall, the swipe page and flying goods are stopped', () => {
  assert.match(worlds, /function stop\(\) \{ off\.forEach/);
  assert.match(read('ustore-homes.js'), /window\.UWorlds\?\.stop\(\)/);
  assert.match(worlds, /IntersectionObserver/);
});
