const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const platform = fs.readFileSync(path.join(root, 'platform/platform-app.js'), 'utf8');
const platformCss = fs.readFileSync(path.join(root, 'platform/platform.css'), 'utf8');
const studioCss = fs.readFileSync(path.join(root, 'platform/studio.css'), 'utf8');
const shop = fs.readFileSync(path.join(root, 'ustore-shop-app.js'), 'utf8');
const shopCss = fs.readFileSync(path.join(root, 'ustore.css'), 'utf8');
function section(src, start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `Missing section ${start} -> ${end}`);
  return src.slice(a,b);
}

test('user shops show coherent, separate status and plan/expiry with status-first ordering', () => {
  const body = section(platform, 'function renderMyShopsTab()', 'function openMyShopManage(');
  assert.match(body, /shops\.sort\(/);
  assert.match(body, /ACTIVE:\s*0[\s\S]*?FROZEN:\s*2[\s\S]*?TERMINATED:\s*4/);
  const card = section(platform, 'function renderShopCard(', 'function renderMyShopsTab()');
  for (const name of ['st-shop-head', 'status-pill', 'plat-dashboard-kpis', 'st-shop-actions']) assert.ok(card.includes(name), name);
  assert.match(card, /openMyShopManage\('\$\{shop\.id\}'\)/);
  assert.match(studioCss, /\.st-shops \{ display: grid; grid-template-columns: repeat\(auto-fill/);
});

test('help offers asking a question right there, problem reports and the ticket history', () => {
  const help = section(platform, 'function renderHelpTab()', 'async function submitNewSupportMessage(');
  assert.match(help, /id="plat-support-new-msg"/);
  assert.match(help, /openSupportPage\('history'\)/);
  assert.match(help, /openPage\('BUG_REPORT'\)/);
  assert.match(help, /FAQ_ITEMS/);
  const body = section(platform, 'function renderSupportBody()', 'async function submitNewSupportMessage(');
  assert.match(body, /supportUserView === 'history'/);
  assert.match(body, /!viewHistory\s*\?/);
  assert.match(body, /ticketsHtml/);
  assert.match(platform, /window\.switchSupportUserView = switchSupportUserView;/);
});

test('support creates only via existing API and navigates to newly created ticket', () => {
  const src = section(platform, 'async function submitNewSupportMessage()', 'function supportThreadTitle()');
  assert.match(src, /platform_create_support_ticket/);
  assert.match(src, /type: 'SUPPORT', message/);
  assert.match(src, /supportUserView = 'history'/);
  assert.match(src, /openSupportThread\(result\.ticketId\)/);
});

test('renewal bypasses tariff shopping carousel and uses the same payment/period flow', () => {
  const entry = section(platform, 'function startExtendFor(shopId)', 'function startUpgradeFor(');
  assert.match(entry, /flowTariffId = shop\.tariffId/);
  assert.match(entry, /flowUpgradeAction = 'EXTEND'/);
  assert.match(entry, /openPage\('PAYMENT'\)/);
  const payment = section(platform, 'function renderPaymentBody()', 'function selectCardPayment()');
  assert.match(payment, /flowUpgradeAction === 'EXTEND' && shop/);
  assert.match(payment, /plat-renew-summary/);
  assert.match(payment, /renderBillingToggle\(\)/);
  assert.match(payment, /plat-payment-method-grid/);
  assert.match(payment, /Qolgan kunlar saqlanadi/);
});

test('renewal back respects payment history or shop details route', () => {
  const back = section(platform, 'function paymentBackAction()', 'function tariffsBackAction()');
  for (const v of ['MY_SHOP_DETAILS','MY_SHOP_SUB_PAYMENTS','PAYMENT_HISTORY']) assert.ok(back.includes(v));
});

test('native emoji and transparent category uploads get explicit backgroundless wrappers on mobile and featured categories', () => {
  assert.match(shop, /function categoryVisualShellClass\(category\)/);
  assert.match(shop, /fc-category-icon-frame\$\{categoryVisualShellClass\(sub\)\}/);
  assert.match(shop, /fc-cat-nav-icon\$\{categoryVisualShellClass\(c\)\}/);
  assert.match(shop, /fc-featured-cat-icon\$\{categoryVisualShellClass\(c\)\}/);
  assert.match(shopCss, /fc-category-icon-frame\.fc-category-visual-shell[\s\S]*background:transparent!important/);
  assert.match(shopCss, /\.fc-featured-cat-icon\.fc-category-visual-shell img[\s\S]*object-fit:contain!important/);
});

test('both entrypoints include fresh asset versions', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'),'utf8');
  const platformEntry = fs.readFileSync(path.join(root, 'platform/index.html'),'utf8');
  assert.match(html, /ustore\.css\?v=333/);
  assert.match(html, /ustore-shop-app\.js\?v=336/);
  assert.match(platformEntry, /platform\.css\?v=44/);
  assert.match(platformEntry, /platform-app\.js\?v=69/);
});
