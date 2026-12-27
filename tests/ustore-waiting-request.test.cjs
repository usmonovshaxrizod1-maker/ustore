// Tekshiruvda turgan ariza bo'lsa, odam buni to'lashidan oldin biladi va ichki kodni ko'rmaydi.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const app = fs.readFileSync('platform/platform-app.js', 'utf8').replace(/\r\n/g, '\n'), api = fs.readFileSync('supabase/functions/platform-api/index.ts', 'utf8').replace(/\r\n/g, '\n');
const cut = (from, to) => { const a = app.indexOf(from), b = app.indexOf(to, a); assert.ok(a > 0 && b > a, from); return app.slice(a, b); };

test('server codes are never shown to a person', () => {
  const ctx = {}; vm.runInNewContext(`${cut('  const ERROR_WORDS = {', '  async function waitForTelegramContext')};this.words=errorWords`, ctx);
  assert.equal(ctx.words(new Error('request_already_pending')), 'Avvalgi arizangiz hali tekshiruvda. Yana to‘lamang.');
  assert.equal(ctx.words('some_new_code'), 'Bajarilmadi. Qayta urinib ko‘ring.');
  assert.equal(ctx.words('Rasm hajmi 6MB dan katta bo\'lmasin.'), 'Rasm hajmi 6MB dan katta bo\'lmasin.');
  assert.match(app, /plat-toast-text'\)\.textContent = errorWords\(message\)/);
});

test('a request under review is found before any payment method is shown', () => {
  const ctx = {}; vm.runInNewContext(`let flowKind='NEW_SHOP',flowShopId=null,resumedSubmittedRequestId=null,preparedNewShopRequestId='mine',myRequests=[];${cut('  function waitingRequest() {', '  function renderWaitingRequest')};this.ask=(list,kind='NEW_SHOP',shop=null)=>{myRequests=list;flowKind=kind;flowShopId=shop;return waitingRequest()?.id||null}`, ctx);
  const row = (over) => ({ id: 'old', kind: 'NEW_SHOP', status: 'NEW', submitted: true, paymentClaimedAt: '2026-12-26T17:36:00Z', paymentDeadlineAt: '2026-12-26T18:36:00Z', ...over });
  assert.equal(ctx.ask([row()]), 'old');
  assert.equal(ctx.ask([row({ status: 'APPROVED' })]), null);
  assert.equal(ctx.ask([row({ id: 'mine' })]), null, 'own draft does not block itself');
  assert.equal(ctx.ask([row({ submitted: false, paymentClaimedAt: null })]), null, 'an unpaid draft does not block');
  assert.equal(ctx.ask([row({ paymentClaimedAt: null })]), null, 'an expired unpaid request does not block');
  assert.equal(ctx.ask([row({ kind: 'UPGRADE', shopId: 's1' })], 'UPGRADE', 's2'), null, 'another shop does not block');
  assert.equal(ctx.ask([row({ kind: 'UPGRADE', shopId: 's1' })], 'UPGRADE', 's1'), 'old');
  const body = cut('  function renderPaymentBody() {', '  function selectCardPayment()');
  assert.ok(body.indexOf('renderWaitingRequest(waiting)') < body.indexOf('buy-methods'));
});

test('the pay button is released before the error is drawn', () => {
  const body = cut('  async function submitSubscriptionRequest() {', '  let sentWatch = null;'), at = body.lastIndexOf('connectError = e.message');
  assert.ok(body.lastIndexOf('submittingRequest = false;', at) > body.lastIndexOf('} catch (e) {', at));
});

test('the server refuses the second draft before payment', () => {
  const block = api.slice(api.indexOf('case "platform_prepare_subscription_request"'), api.indexOf('case "platform_submit_subscription_request"'));
  assert.match(block, /\.not\("payment_method", "is", null\)/);
  assert.ok(block.indexOf('"request_already_pending"') < block.indexOf('.insert({'));
});
