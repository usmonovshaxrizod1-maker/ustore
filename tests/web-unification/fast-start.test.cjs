const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '../..');
const load = (file) => import(pathToFileURL(path.join(root, file)).href);
const viewerKey = '123e4567-e89b-42d3-a456-426614174000';

function browser() {
  const listeners = new Map();
  const sent = [];
  const frameWindow = { postMessage(message) { sent.push(message); } };
  const create = (tag) => ({
    tagName: tag, children: [], className: '', contentWindow: tag === 'iframe' ? frameWindow : null,
    append(...nodes) { this.children.push(...nodes); }, remove() {}, setAttribute() {}, addEventListener() {},
  });
  return {
    sent,
    globals: {
      window: { addEventListener(name, fn) { listeners.set(name, fn); }, removeEventListener() {} },
      document: { createElement: create, documentElement: { lang: 'uz' } },
      location: { hostname: 'ustr.uz', origin: 'https://ustr.uz' },
      USTORE_SHOP_WELCOME: { create: () => create('section'), dismiss() {}, failure() {} },
    },
    async ask(origin, kind, action) {
      const message = (data) => listeners.get('message')({ origin, source: frameWindow, data: { bridge: 'ustore-miniapp-v1', kind, ...data } });
      await message({ type: 'HELLO' });
      await message({ type: 'REQUEST', nonce: sent.at(-1).nonce, id: action, action, payload: {} });
      return sent.at(-1);
    },
  };
}

async function withBrowser(run) {
  const view = browser();
  const saved = Object.keys(view.globals).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const [key, value] of Object.entries(view.globals)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  try { return await run(view); }
  finally { for (const [key, old] of saved) { if (old) Object.defineProperty(globalThis, key, old); else delete globalThis[key]; } }
}

const reply = (data) => ({ ok: true, status: 200, json: async () => data });

test('server functions run beside the database when a region is configured', async () => {
  const { productionEndpoints } = await load('web/runtime/production.js');
  const SUPABASE_URL = 'https://db.example';
  const near = productionEndpoints({ SUPABASE_URL, SUPABASE_REGION: 'ap-southeast-1' });
  for (const [key, name] of [['shop', 'shop-api'], ['auth', 'web-auth'], ['platform', 'platform-api']]) {
    assert.equal(near[key], `https://db.example/functions/v1/${name}?forceFunctionRegion=ap-southeast-1`);
  }
  assert.equal(productionEndpoints({ SUPABASE_URL }).shop, 'https://db.example/functions/v1/shop-api');
  assert.equal(productionEndpoints({ SUPABASE_URL, SUPABASE_REGION: 'x&y=1' }).shop, 'https://db.example/functions/v1/shop-api');
});

test('shop address asked by the first script is reused once, with a fallback', async () => {
  const { createLiveTenantResolver } = await load('web/services/live/tenant.js');
  const hostname = 'fitcore.ustr.uz', tenant = { botId: '123456', shopId: 's1', hostname };
  const savedFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return reply({ tenant }); };
  try {
    const resolve = () => createLiveTenantResolver({ endpoint: 'https://db.example/s' }).resolve({ locationRef: { hostname } });
    const early = (name, response) => { globalThis.__USTORE_TENANT_REQUEST__ = { hostname: name, at: Date.now(), response: Promise.resolve(response) }; };
    early(hostname, reply({ tenant }));
    assert.equal((await resolve()).data.botId, '123456');
    assert.equal(calls, 0);
    assert.equal((await resolve()).ok, true);
    assert.equal(calls, 1); // used once
    early(hostname, null);
    assert.equal((await resolve()).ok, true);
    assert.equal(calls, 2); // the early request failed
    early('other.ustr.uz', reply({ tenant: { ...tenant, botId: '999' } }));
    assert.equal((await resolve()).data.botId, '123456');
    assert.equal(calls, 3); // another shop's answer is never used
  } finally { globalThis.fetch = savedFetch; delete globalThis.__USTORE_TENANT_REQUEST__; }
});

test('platform frame asks for its first data before the inner app is loaded, once', async () => withBrowser(async (view) => {
  const { createMiniAppFrameHost } = await load('web/shared/frame-host.js');
  const actions = [];
  const host = createMiniAppFrameHost({
    kind: 'platform', route: '/platform/app', viewerKey,
    runtime: { endpoints: { platform: 'https://db.example/p' }, tokenStore: { get: () => 'token' } },
    fetchImpl: async (_url, request) => { actions.push(JSON.parse(request.body).action); return reply({ myShops: [1] }); },
  });
  assert.deepEqual(actions, ['platform_boot']);
  assert.deepEqual((await view.ask('https://ustr.uz', 'platform', 'platform_boot')).data, { myShops: [1] });
  assert.deepEqual(actions, ['platform_boot']);
  await view.ask('https://ustr.uz', 'platform', 'platform_boot'); // a later refresh is a real request
  assert.deepEqual(actions, ['platform_boot', 'platform_boot']);
  host.destroy();
}));

test('admin page hands its permission answer to the inner app instead of asking again', async () => withBrowser(async (view) => {
  const { createMiniAppFrameHost } = await load('web/shared/frame-host.js');
  let calls = 0;
  const host = createMiniAppFrameHost({
    kind: 'platform', route: '/platform/admin', viewerKey, platformBoot: { isSuperAdmin: true },
    runtime: { endpoints: { platform: 'https://db.example/p' }, tokenStore: { get: () => 'token' } },
    fetchImpl: async () => { calls += 1; return reply({}); },
  });
  assert.equal((await view.ask('https://ustr.uz', 'platform', 'platform_boot')).data.isSuperAdmin, true);
  assert.equal(calls, 0);
  host.destroy();
}));

test('guest shop frame waits for the page read in flight and reuses it', async () => withBrowser(async (view) => {
  const { createMiniAppFrameHost } = await load('web/shared/frame-host.js');
  const actions = [];
  let guestBoot = null, finish;
  const bootAfter = new Promise((resolve) => { finish = resolve; });
  const host = createMiniAppFrameHost({
    kind: 'shop', route: '/', tenant: { botId: '123456' }, viewerKey, bootAfter,
    runtime: { endpoints: { shop: 'https://db.example/s' }, tokenStore: { get: () => '' }, takeGuestBoot: () => guestBoot },
    fetchImpl: async (_url, request) => { actions.push(JSON.parse(request.body).action); return reply({ products: [] }); },
  });
  const answer = view.ask('https://usmonovshaxrizod1-maker.github.io', 'shop', 'boot');
  guestBoot = { shopName: 'Fitcore' };
  finish();
  assert.equal((await answer).data.shopName, 'Fitcore');
  assert.equal(actions.includes('boot'), false);
  host.destroy();
}));
