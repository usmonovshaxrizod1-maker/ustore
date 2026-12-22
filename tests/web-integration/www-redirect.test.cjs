const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const dir = path.resolve(__dirname, '../../cloudflare/www-redirect');

test('www.ustr.uz forwards every address to ustr.uz and claims no other host', async () => {
  const { default: worker } = await import(pathToFileURL(path.join(dir, 'worker.mjs')).href);
  for (const [from, to] of [
    ['https://www.ustr.uz/', 'https://ustr.uz/'],
    ['https://www.ustr.uz/platform/login?next=%2Fplatform%2Fapp', 'https://ustr.uz/platform/login?next=%2Fplatform%2Fapp'],
    ['http://www.ustr.uz/maxfiylik', 'https://ustr.uz/maxfiylik'],
  ]) {
    const response = worker.fetch(new Request(from));
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('location'), to);
  }
  const config = JSON.parse(fs.readFileSync(path.join(dir, 'wrangler.jsonc'), 'utf8'));
  assert.deepEqual(config.routes.map((route) => route.pattern), ['www.ustr.uz/*']);
  assert.notEqual(config.name, 'ustore-web');
});
