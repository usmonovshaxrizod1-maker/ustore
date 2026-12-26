const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname, '../platform/platform-app.js'), 'utf8');
const ast = ts.createSourceFile('platform-app.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

function declaration(name, variable = false) {
  let result;
  function visit(node) {
    if (!variable && ts.isFunctionDeclaration(node) && node.name?.text === name) result = node.getText(ast);
    else if (variable && ts.isVariableStatement(node) && node.declarationList.declarations.some(d => d.name.getText(ast) === name)) result = node.getText(ast);
    if (!result) ts.forEachChild(node, visit);
  }
  visit(ast);
  assert.ok(result, `Missing ${name}`);
  return result;
}

function fixture(shops) {
  const context = vm.createContext({ shops: structuredClone(shops), window: {}, renderCount: 0, browserBridge: null });
  vm.runInContext(`
    let myShops = shops;
    const render = () => renderCount++, pIcon = () => '', daysUntil = () => null;
    ${declaration('escapeHtml')}
    ${declaration('statusLabel')}
    const statusIcon = () => '';
    ${declaration('myShopStatusFilter', true)}
    ${declaration('myShopStatusFilters', true)}
    ${['getFilteredMyShops', 'renderMyShopStatusFilters', 'renderFilteredShopsEmpty', 'setMyShopStatusFilter', 'shopAvatarHtml', 'shopAvatarClass', 'shopOpenUrl', 'graceLeft', 'graceNoticeHtml', 'renderShopCard', 'renderMyShopsTab', 'renderLandingHero'].map(n => declaration(n)).join('\n')}
  `, context);
  return { context, run: code => vm.runInContext(code, context) };
}
const shops = [
  ...Array.from({ length: 10 }, (_, i) => ({ id: `active-${i}`, shopName: `Shop ${i}`, status: 'ACTIVE' })),
  { id: 'frozen', shopName: 'Frozen shop', status: 'FROZEN' },
  { id: 'deleted', shopName: 'Deleted shop', status: 'TERMINATED' },
  { id: 'creating', shopName: 'Creating shop', status: 'PROVISIONING' },
  { id: 'deleting', shopName: 'Deleting shop', status: 'TERMINATING' },
];

const cards = html => (html.match(/<article class="st-shop /g) || []).length;

test('default active filter and one status dropdown drive the shop list', () => {
  const f = fixture(shops);
  assert.equal(f.run('myShopStatusFilter'), 'ACTIVE');
  const html = f.run('renderMyShopsTab()');
  for (const label of ['Barchasi (14)', 'Faol (10)', 'Muzlatilgan (1)', 'O‘chirilgan (1)']) assert.ok(html.includes(label));
  assert.match(html, /<option value="ACTIVE" selected>/);
  assert.ok(!html.includes('Frozen shop') && !html.includes('Deleted shop'));
  assert.equal(cards(html), 10);
});

test('status filters include exactly their status; All preserves transitional shops and data', () => {
  const f = fixture(shops);
  for (const [filter, count] of [['ALL', 14], ['ACTIVE', 10], ['FROZEN', 1], ['TERMINATED', 1]]) {
    f.run(`setMyShopStatusFilter('${filter}')`);
    assert.equal(f.run('getFilteredMyShops().length'), count);
    if (filter !== 'ALL') assert.equal(f.run(`getFilteredMyShops().every(s => s.status === '${filter}')`), true);
  }
  assert.deepEqual(JSON.parse(f.run('JSON.stringify(myShops)')), shops);
  assert.equal(f.context.renderCount, 4);
  f.run(`setMyShopStatusFilter('not-a-status')`);
  assert.equal(f.run('myShopStatusFilter'), 'TERMINATED');
  assert.equal(f.context.renderCount, 4);
});

test('changing the filter lists only that status', () => {
  const f = fixture(shops);
  f.run("setMyShopStatusFilter('FROZEN')");
  const html = f.run('renderMyShopsTab()');
  assert.match(html, /<h2>Frozen shop<\/h2>/);
  assert.ok(!html.includes('Shop 3'));
  assert.match(html, /openMyShopManage\('frozen'\)/);
});

test('empty filtered list keeps filters and recovery without stale shop stats', () => {
  const frozen = shops.find(s => s.status === 'FROZEN');
  const f = fixture([frozen, { ...frozen, id: 'frozen-2' }]);
  const html = f.run('renderMyShopsTab()');
  assert.match(html, /Faol do‘kon yo‘q/);
  assert.match(html, /setMyShopStatusFilter\('ALL'\)/);
  assert.ok(!html.includes('plat-dashboard-kpis') && !html.includes('Frozen shop'));
  f.run("setMyShopStatusFilter('ALL')");
  assert.match(f.run('renderMyShopsTab()'), /<h2>Frozen shop<\/h2>/);
});

test('a single shop is always shown, whatever its status, and needs no filter', () => {
  const f = fixture(shops.filter(s => s.status === 'FROZEN'));
  const html = f.run('renderMyShopsTab()');
  assert.match(html, /<h2>Frozen shop<\/h2>/);
  assert.ok(!html.includes('<select'));
});

test('zero shops shows the start card and does not crash', () => {
  const f = fixture([]);
  assert.match(f.run('renderMyShopsTab()'), /startNewShopFlow/);
});

test('shop names are escaped in compact cards', () => {
  const f = fixture([{ id: 'active-0', status: 'ACTIVE', shopName: '<script>bad</script>' }]);
  const html = f.run('renderMyShopsTab()');
  assert.ok(!html.includes('<script>bad'));
  assert.ok(html.includes('&lt;script&gt;'));
});
