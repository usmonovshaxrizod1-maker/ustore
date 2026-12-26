const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { generateKeyPairSync, createSign, createHash } = require('node:crypto');
const { beginGoogleLogin, exchangeGoogleLogin, verifyGoogleIdToken, linkGoogleIdentity, maskEmail } = require('../../supabase/functions/_shared/google-oidc.ts');

const root = path.resolve(__dirname, '../..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const moduleUrl = (file) => pathToFileURL(path.join(root, file)).href;

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'google-key', use: 'sig', alg: 'RS256' };
const b64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('hex');
const s256 = (value) => createHash('sha256').update(value).digest('base64url');
const nonce = 'n'.repeat(43);
const clientId = '123456789-abcdef.apps.googleusercontent.com';
function signedToken(patch = {}, header = { alg: 'RS256', kid: 'google-key' }) {
  const claims = { iss: 'https://accounts.google.com', aud: clientId, sub: '108000000000000000001',
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 300,
    email: 'shaxzod@example.com', email_verified: true, nonce, ...patch };
  const input = `${b64(header)}.${b64(claims)}`;
  return `${input}.${createSign('RSA-SHA256').update(input).sign(privateKey).toString('base64url')}`;
}
const keysFetch = async () => ({ ok: true, json: async () => ({ keys: [jwk] }) });

test('Google ID token binds signature, audience, issuer, expiry and nonce', async () => {
  const verified = await verifyGoogleIdToken(signedToken(), clientId, hash(nonce), keysFetch);
  assert.deepEqual(verified, { subject: '108000000000000000001', emailHint: 'sh***@example.com' });
  for (const claim of [{ aud: 'other' }, { iss: 'https://evil.example' }, { nonce: 'wrong' },
    { exp: Math.floor(Date.now() / 1000) - 1 }, { sub: '' }]) {
    await assert.rejects(verifyGoogleIdToken(signedToken(claim), clientId, hash(nonce), keysFetch), /VALIDATION_ERROR/);
  }
  await assert.rejects(verifyGoogleIdToken(signedToken({}, { alg: 'none', kid: 'google-key' }), clientId, hash(nonce), keysFetch), /VALIDATION_ERROR/);
  const altered = signedToken().split('.'); altered[1] = b64({ sub: '1', nonce });
  await assert.rejects(verifyGoogleIdToken(altered.join('.'), clientId, hash(nonce), keysFetch), /VALIDATION_ERROR/);
  const unverified = await verifyGoogleIdToken(signedToken({ email_verified: false }), clientId, hash(nonce), keysFetch);
  assert.equal(unverified.emailHint, null);
  assert.equal(maskEmail('not-an-email'), null);
});

test('begin stores only hashes and refuses to return to another site', async () => {
  let inserted;
  const db = { from: () => ({ insert: async (row) => { inserted = row; return { error: null }; } }) };
  const codeChallenge = s256('v'.repeat(43));
  const out = await beginGoogleLogin(db, { origin: 'https://ustr.uz', returnTo: '/platform/app', codeChallenge, clientId });
  const url = new URL(out.redirectUrl);
  assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://ustr.uz/auth/google/callback');
  assert.equal(url.searchParams.get('scope'), 'openid email');
  assert.equal(inserted.state_hash, hash(out.state));
  assert.equal(JSON.stringify(inserted).includes(out.browserVerifier), false);
  for (const returnTo of ['https://evil.example/', '//evil.example', '/admin']) {
    await assert.rejects(beginGoogleLogin(db, { origin: 'https://ustr.uz', returnTo, codeChallenge, clientId }), /VALIDATION_ERROR/);
  }
});

function exchangeDb(outcome, seen = {}) {
  const row = { return_origin: 'https://ustr.uz', redirect_uri: 'https://ustr.uz/auth/google/callback',
    code_challenge: s256('v'.repeat(43)), nonce_hash: hash(nonce), expires_at: new Date(Date.now() + 60000).toISOString(), consumed_at: null };
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: row, error: null }) };
  return { from: () => query, rpc: async (name, args) => { seen.name = name; seen.args = args; return { data: [outcome], error: null }; } };
}
const exchangeInput = { origin: 'https://ustr.uz', state: 's'.repeat(43), browserVerifier: 'b'.repeat(43),
  code: 'auth-code', codeVerifier: 'v'.repeat(43), clientId, clientSecret: 'secret' };
const googleFetch = async (url) => url === 'https://oauth2.googleapis.com/token'
  ? { ok: true, json: async () => ({ id_token: signedToken() }) } : keysFetch();

test('adding Google from a signed-in cabinet asks the database for a ticket, never a session', async () => {
  const seen = {};
  const result = await exchangeGoogleLogin(exchangeDb({ result: 'LINK_REQUIRED', return_path: '/platform/app' }, seen), { ...exchangeInput, linkOnly: true }, googleFetch);
  assert.equal(seen.args.p_link_only, true);
  assert.equal(result.ok, true);
  assert.equal(result.linkRequired, true);
  assert.equal(result.session, undefined);
  assert.equal(seen.args.p_link_ticket_hash, hash(result.linkTicket));
});

test('a linked Google account signs in; a foreign browser is refused before Google is called', async () => {
  const result = await exchangeGoogleLogin(exchangeDb({ result: 'OK', account_id: 'acc-1', session_id: 'sess-1',
    session_expires_at: '2027-01-01T00:00:00Z', return_path: '/platform/app' }), exchangeInput, googleFetch);
  assert.equal(result.linkRequired, false);
  assert.match(result.session.token, /^us1_/);
  const mismatch = await exchangeGoogleLogin(exchangeDb({ result: 'OK' }), { ...exchangeInput, codeVerifier: 'x'.repeat(43) },
    async () => { throw new Error('must not call Google'); });
  assert.deepEqual(mismatch, { ok: false, result: 'MISMATCH' });
});

test('linking passes the current session and rejects a malformed ticket', async () => {
  const seen = {};
  const db = { rpc: async (name, args) => { Object.assign(seen, args); return { data: 'OK', error: null }; } };
  assert.equal(await linkGoogleIdentity(db, 'acc-1', 'sess-1', 'short'), 'INVALID');
  assert.equal(await linkGoogleIdentity(db, 'acc-1', 'sess-1', 't'.repeat(43)), 'OK');
  assert.equal(seen.p_session_id, 'sess-1');
});

test('Google creates an account on first sign-in; keys join only Telegram accounts after a fresh sign-in', () => {
  const sql = read('supabase/migrations/20261222200000_google_direct_sign_in.sql');
  assert.match(sql, /insert into public\.accounts\(display_name\)/);
  assert.match(sql, /created_at > now_ts - interval '15 minutes'/);
  // A Google key leaves its old account only when that account has no Telegram.
  assert.match(sql, /where account_id=v_owner and provider='TELEGRAM'\) then return 'GOOGLE_IN_USE'/);
  assert.match(sql, /ustore_revoke_all_web_sessions_atomic\(v_owner,'GOOGLE_MOVED'\)/);
  for (const fn of ['ustore_finish_google_oidc', 'ustore_link_google_identity', 'ustore_issue_google_link_ticket']) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public,anon,authenticated`));
  }
});

test('a Google-only account reaches nothing keyed by Telegram ID', () => {
  const platform = read('supabase/functions/platform-api/index.ts');
  // 2026-12-27: Google bilan kirgan odamga server o'zi ichki raqam beradi; bo'sh raqam bilan hech qanday amal o'tmaydi.
  assert.match(platform, /if \(!tgId\) return json\(\{ error: "forbidden:telegram_link_required" \}, 403\)/);
  assert.match(platform, /tgId = await localPersonId\(db, session\.accountId\)/);
  const identity = read('supabase/functions/_shared/account-identity.ts');
  assert.match(identity, /if \(!isLocalId\(data\)\) throw new Error\("local_person_failed"\)/);
  assert.ok(platform.indexOf('forbidden:telegram_link_required') < platform.indexOf('switch (action)'));
  const webAuth = read('supabase/functions/web-auth/index.ts');
  assert.ok(webAuth.indexOf('hasTelegramIdentity(db, session.accountId)') < webAuth.indexOf('authorizeOriginAuthHandoff(db,'));
});

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test('browser adapter keeps the link ticket private until a signed-in confirmation', async () => {
  const live = await import(moduleUrl('web/services/live/auth.js'));
  const storage = memoryStorage();
  const tokens = live.createMemoryTokenStore();
  const googleStore = live.createSessionStorageGoogleStore(storage);
  googleStore.set({ state: 's'.repeat(43), browserVerifier: 'b'.repeat(43), codeVerifier: 'v'.repeat(43), expiresAt: new Date(Date.now() + 60000).toISOString() });
  const calls = [];
  const fetchImpl = async (url, options) => {
    const { action, payload } = JSON.parse(options.body);
    calls.push({ action, payload, authorization: options.headers.authorization });
    const body = action === 'exchange_google_oidc'
      ? { ok: true, linkRequired: true, linkTicket: 't'.repeat(43), emailHint: 'sh***@example.com', returnTo: '/platform/app' }
      : { ok: true, linked: true };
    return { ok: true, status: 200, json: async () => body };
  };
  const adapter = live.createLiveAuthAdapter({ endpoint: 'https://x.supabase.co/functions/v1/web-auth', fetchImpl, tokenStore: tokens, googleStore });
  const done = await adapter.completeGoogleSignIn({ code: 'c', state: 's'.repeat(43) });
  assert.deepEqual(done.data, { linkRequired: true, returnTo: '/platform/app' });
  assert.equal(tokens.get(), '');
  assert.deepEqual((await adapter.getPendingGoogleLink()).data.pending, { emailHint: 'sh***@example.com' });
  assert.equal((await adapter.linkGoogle()).error.code, 'AUTH_REQUIRED');
  tokens.set('us1_' + 'a'.repeat(43));
  assert.equal((await adapter.linkGoogle()).ok, true);
  assert.equal(calls.at(-1).payload.ticket, 't'.repeat(43));
  assert.match(calls.at(-1).authorization, /^UStoreSession us1_/);
  assert.equal((await adapter.getPendingGoogleLink()).data.pending, null);
});

test('linking is one click: Google-only adds Telegram, an old sign-in proves Google again first', async () => {
  const link = await import(moduleUrl('web/features/auth/account-link.js'));
  const run = async (prepared, extra = {}) => {
    const calls = [];
    const authPort = {
      prepareTelegramLink: async () => prepared,
      beginOfficialTelegramSignIn: async (input) => { calls.push(['telegram', input.returnTo]); return { ok: true, data: { redirectUrl: 'https://oauth.telegram.org/auth' } }; },
      beginGoogleSignIn: async (input) => { calls.push(['google', input.after]); return { ok: true, data: { redirectUrl: 'https://accounts.google.com/x' } }; },
    };
    await link.startTelegramLink({ authPort, redirect: (url) => calls.push(['go', new URL(url).host]), ...extra });
    return calls;
  };
  assert.deepEqual(await run({ ok: true }), [['telegram', '/platform/app'], ['go', 'oauth.telegram.org']]);
  assert.deepEqual(await run({ ok: false, error: { code: 'AUTH_REQUIRED' } }), [['google', 'link-telegram'], ['go', 'accounts.google.com']]);
  assert.deepEqual(await run({ ok: false, error: { code: 'AUTH_REQUIRED' } }, { allowReauth: false }), []);
});

test('a waiting link is finished after sign-in, and ordinary sign-ins are untouched', async () => {
  const link = await import(moduleUrl('web/features/auth/account-link.js'));
  const run = async (pending, result) => {
    let cancelled = false;
    const outcome = await link.finishPendingLink({ authPort: {
      getPendingGoogleLink: async () => ({ ok: true, data: { pending } }),
      linkGoogle: async () => { if (!pending) throw new Error('must not link'); return result; },
      cancelGoogleLink: async () => { cancelled = true; },
    } });
    return [outcome, cancelled];
  };
  assert.deepEqual(await run(null), [null, false]);
  assert.deepEqual(await run({}, { ok: true }), ['linked', false]);
  assert.deepEqual(await run({}, { ok: false, error: { code: 'AUTH_REQUIRED' } }), ['reauth', false]);
  assert.deepEqual(await run({}, { ok: false, error: { code: 'CONFLICT', message: 'GOOGLE_IN_USE' } }), ['google-in-use', true]);
});

test('a Google-only visitor of a shop is offered the Telegram link', async () => {
  const shop = await import(moduleUrl('web/features/auth/origin-handoff.js'));
  let linked = 0;
  const view = shop.createCentralOriginHandoffView({ controller: {}, state: { error: { code: 'FORBIDDEN', message: 'TELEGRAM_REQUIRED' } }, onLinkTelegram: () => { linked += 1; } }, doc);
  const nodes = walk(view.element);
  const button = nodes.find((n) => n.listeners?.click);
  button.listeners.click({ preventDefault() {} });
  assert.equal(linked, 1);
});

test('the Google redirect is scrubbed from the address bar before anything else', async () => {
  const { completeGoogleCallback } = await import(moduleUrl('web/features/auth/google-login.js'));
  let replaced = '';
  const historyRef = { state: null, replaceState: (_s, _t, url) => { replaced = url; } };
  let exchanged;
  const authPort = { completeGoogleSignIn: async (input) => { exchanged = input; return { ok: true, data: {} }; } };
  await completeGoogleCallback({ historyRef, authPort, locationRef: { href: `https://ustr.uz/auth/google/callback?code=abc&state=${'s'.repeat(43)}&scope=openid&authuser=0&prompt=none` } });
  assert.equal(replaced, '/auth/google/callback');
  assert.equal(exchanged.code, 'abc');
  const cancelled = await completeGoogleCallback({ historyRef, authPort, locationRef: { href: 'https://ustr.uz/auth/google/callback?error=access_denied' } });
  assert.equal(cancelled.ok, false);
  assert.equal(await completeGoogleCallback({ historyRef, authPort, locationRef: { href: 'https://ustr.uz/auth/google/callback' } }), null);
});

class FakeNode {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.dataset = {}; this.className = ''; this.textContent = ''; this.value = ''; this.listeners = {}; this.classList = { add: (name) => { this.className += ` ${name}`; } }; }
  append(...items) { this.children.push(...items); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  removeAttribute(name) { delete this.attributes[name]; }
}
const doc = { createElement: (tag) => new FakeNode(tag) };
const walk = (node, out = []) => { out.push(node); for (const child of node.children || []) if (child && typeof child === 'object') walk(child, out); return out; };
const methodRows = (view) => walk(view.element).filter((n) => n.dataset?.authTab).map((n) => n.dataset.authTab);

test('the Google row appears only when the server offers it, outside in-app browsers', async () => {
  const { createLoginController, createLoginView } = await import(moduleUrl('web/features/auth/login.js'));
  const authPort = { getSignInMethods: async () => ({ ok: true, data: { google: true } }) };
  const off = createLoginController({ authPort: {}, userAgent: 'Mozilla' });
  assert.deepEqual(methodRows(createLoginView({ controller: off }, doc)), ['telegram', 'password']);
  const on = createLoginController({ authPort, userAgent: 'Mozilla' });
  await on.loadSignInMethods();
  assert.deepEqual(methodRows(createLoginView({ controller: on }, doc)), ['telegram', 'google', 'password']);
  const webview = createLoginController({ authPort, userAgent: 'Mozilla/5.0 (Linux; Android 13; wv)' });
  await webview.loadSignInMethods();
  assert.equal(webview.getState().googleAvailable, false);
});

test('shop sign-in sends the Google choice to the central page', async () => {
  const shop = await import(moduleUrl('web/features/auth/origin-handoff.js'));
  const authPort = { getSignInMethods: async () => ({ ok: true, data: { google: true } }),
    beginOriginHandoff: async () => ({ ok: true, data: { state: 's', authorizeUrl: 'https://ustr.uz/auth/handoff?state=s', expiresAt: new Date(Date.now() + 60000).toISOString() } }),
    getOriginHandoff: async () => ({ ok: true }) };
  let redirect = '';
  const controller = shop.createCustomDomainSignInController({ authPort, userAgent: 'Mozilla', store: { set() {}, get() {}, clear() {} }, onRedirect: (url) => { redirect = url; } });
  const rows = () => walk(shop.createCustomDomainSignInView({ controller }, doc).element).filter((n) => n.dataset?.authMethod).map((n) => n.dataset.authMethod);
  assert.deepEqual(rows(), ['telegram', 'password']);
  await controller.loadMethods();
  assert.deepEqual(rows(), ['telegram', 'google', 'password']);
  await controller.begin('google');
  assert.equal(new URL(redirect).searchParams.get('method'), 'google');
});
