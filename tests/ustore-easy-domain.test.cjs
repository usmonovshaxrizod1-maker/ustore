// Domenni oson ulash: bitta CNAME yoki ikkita NS qatori, qolgani o'zi.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..'), read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const shared = () => import(pathToFileURL(path.join(root, 'supabase/functions/_shared/shop-domains.ts')).href);
const ENV = { CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ZONE_ID: 'z', CLOUDFLARE_SAAS_CNAME_TARGET: 'shops.ustr.uz', CLOUDFLARE_ZONES_TOKEN: 'zt', CLOUDFLARE_ACCOUNT_ID: 'acc' };
const env = (over = {}) => { global.Deno = { env: { get: (k) => ({ ...ENV, ...over })[k] } }; };
const reply = (result, status = 200) => ({ ok: status < 400, status, json: async () => ({ success: status < 400, result }) });
const zone = (status) => ({ id: 'z1', name: 'dokonim.uz', status, name_servers: ['ada.ns.cloudflare.com', 'rob.ns.cloudflare.com'] });

test('CNAME way asks the owner for exactly one record', async () => {
  env(); const { createCloudflareDomainProvider } = await shared(); let sent;
  const p = createCloudflareDomainProvider(async (_u, i) => { if (i.method !== 'POST') return reply([]); sent = JSON.parse(i.body); return reply({ id: 'h', hostname: 'www.dokonim.uz', status: 'pending', ownership_verification: { type: 'txt', name: '_x', value: 'y' }, ssl: { method: 'http', status: 'pending_validation', validation_records: [{ http_url: 'http://a', http_body: 'b' }] } }); });
  const snap = await p.createHostname('www.dokonim.uz', 'k');
  assert.equal(sent.ssl.method, 'http');
  assert.deepEqual(snap.records.map((r) => [r.type, r.value]), [['CNAME', 'shops.ustr.uz']]);
  assert.equal(snap.ownershipVerified, false);
});

test('NS way copies the existing records and never reuses a domain that already works', async () => {
  env(); const { createNameserverProvider } = await shared(); let body;
  const fresh = createNameserverProvider(async (_u, i) => { if (i.method !== 'POST') return reply([]); body = JSON.parse(i.body); return reply(zone('pending')); });
  const snap = await fresh.createHostname('www.dokonim.uz', 'k');
  assert.equal(body.name, 'dokonim.uz'); assert.equal(body.jump_start, true);
  assert.deepEqual(snap.records.map((r) => r.type), ['NS', 'NS']); assert.equal(snap.ownershipVerified, false);
  await assert.rejects(createNameserverProvider(async () => reply([zone('active')])).createHostname('dokonim.uz', 'k'), /domain_needs_support/);
});

test('when the domain arrives, old site records go, mail stays, and it is ready only after it really opens', async () => {
  env(); const { createNameserverProvider } = await shared(); const removed = [], put = []; let open = false;
  const p = createNameserverProvider(async (u, i = {}) => {
    if (u.startsWith('https://dokonim.uz')) { if (!open) throw new Error('tls'); return { status: 200 }; }
    if (/\/zones\/z1$/.test(u)) return reply(zone('active'));
    if (/workers\/domains\?/.test(u)) return reply([]);
    if (/dns_records\?/.test(u)) return reply([{ id: 'a', type: 'A' }, { id: 'mx', type: 'MX' }, { id: 'txt', type: 'TXT' }]);
    if (i.method === 'DELETE') { removed.push(u.split('/').pop()); return reply({}); }
    if (i.method === 'PUT') { put.push(JSON.parse(i.body).hostname); return reply({}); }
    throw new Error(`unexpected ${u}`);
  });
  const before = await p.inspectHostname('z1');
  assert.deepEqual(put, ['dokonim.uz', 'www.dokonim.uz']); assert.ok(removed.every((id) => id === 'a'));
  assert.equal(before.tlsStatus, 'PENDING'); assert.equal(before.routed, false);
  open = true; assert.equal((await p.inspectHostname('z1')).routed, true);
});

test('without the extra token the NS way stays off, and removal keeps the owner’s mail zone', async () => {
  env({ CLOUDFLARE_ZONES_TOKEN: '' }); const { createNameserverProvider, nameserversReady } = await shared();
  assert.equal(nameserversReady(), false); await assert.rejects(createNameserverProvider().createHostname('a.uz', 'k'), /unavailable/);
  env(); const urls = [];
  await createNameserverProvider(async (u, i = {}) => { urls.push(`${i.method || 'GET'} ${u}`); return reply(i.method ? {} : [{ id: 'd1' }]); }).deleteHostname('z1');
  assert.ok(urls.some((u) => /^DELETE .*workers\/domains\/d1$/.test(u))); assert.ok(!urls.some((u) => /^DELETE .*\/zones\/z1$/.test(u)));
});

test('www of an NS domain opens the same shop, www of a CNAME domain does not', async () => {
  const { resolveActiveDomainRoute } = await shared();
  const db = (provider_name) => ({ from: () => { let host; const q = { select: () => q, eq: (k, v) => { if (k === 'hostname') host = v; return q; }, maybeSingle: async () => ({ data: host === 'dokonim.uz' ? { shop_id: 's', provider_name } : null }) }; return q; } });
  assert.equal((await resolveActiveDomainRoute(db('CLOUDFLARE_NS'), 'www.dokonim.uz')).shop_id, 's');
  assert.equal(await resolveActiveDomainRoute(db('CLOUDFLARE'), 'www.dokonim.uz'), null);
});

test('the minute worker finishes a domain and tells the owner once', async () => {
  env(); const { checkWaitingDomains } = await shared();
  const row = { id: 'd', shop_id: 's', kind: 'CUSTOM', hostname: 'dokonim.uz', provider_name: 'CLOUDFLARE_NS', provider_id: 'z1', status: 'PENDING_DNS', revision: 1, operation_kind: null };
  const db = { from: () => { let patch = null; const q = { then: (ok) => ok({ data: [{ ...row }] }) };
    for (const k of ['select', 'eq', 'is', 'in', 'gte', 'or', 'order', 'limit']) q[k] = () => q;
    q.update = (p) => { patch = p; return q; }; q.maybeSingle = q.single = async () => { if (patch) Object.assign(row, patch); return { data: { ...row } }; }; return q; } };
  const real = global.fetch; global.fetch = async (u) => (String(u).startsWith('https://dokonim.uz') ? { status: 200 } : /\/zones\/z1$/.test(u) ? reply(zone('active')) : reply([{ hostname: 'dokonim.uz', service: 'ustore-web' }, { hostname: 'www.dokonim.uz', service: 'ustore-web' }]));
  const told = []; try { for (let i = 0; i < 3 && row.status !== 'ACTIVE'; i++) await checkWaitingDomains(db, async (d) => told.push(d.hostname)); } finally { global.fetch = real; }
  assert.deepEqual(told, ['dokonim.uz']); assert.equal(row.status, 'ACTIVE'); assert.equal(row.operation_kind, null);
});

test('the screen understands a pasted link', () => {
  const box = { window: {}, document: {}, uiLang: 'uz' }; vm.runInNewContext(read('ustore-domain.js'), box); const { clean, isRoot } = box.window.UDomain;
  assert.equal(clean(' https://Dokonim.uz/katalog?a=1 '), 'dokonim.uz'); assert.ok(isRoot('dokonim.uz') && isRoot('www.dokonim.uz') && isRoot('dokonim.co.uz')); assert.ok(!isRoot('shop.dokonim.uz'));
});
