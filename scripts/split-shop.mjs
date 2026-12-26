// Do'kon ilovasi bitta manbadan (ustore-shop-app.js) ikkiga bo'linib chiqadi:
//   ustore-shop-app.min.js    hamma uchun
//   ustore-shop-admin.min.js  faqat do'kon egasi/xodimi kirganda yuklanadi
// Oddiy (module bo'lmagan) skriptlar umumiy nomlar maydonini bo'lishadi, shuning
// uchun funksiyalar qaysi faylda tursa ham bir-birini topadi.
//
// Funksiya admin faylga FAQAT unga murojaat qiladigan hamma joy ham admin bo'lsa
// ko'chadi (onclick="..." matnlari ham hisobga olinadi). Istisno: ADMIN_ENTRY,
// ular umumiy kodda "case" ichida turadi va faqat admin yo'lida chaqiriladi.
import { createRequire } from 'node:module';

const ts = createRequire(import.meta.url)('typescript');

export const ADMIN_ENTRY = [
  'renderPlatformAdminsPage', 'renderStaffPage', 'renderRolesPage', 'renderSettingsPage', 'renderOrderPauseSettingsPage', 'renderDomainsSettingsPage',
  'renderDashboardPage', 'renderBillzPage', 'renderDesignSettingsPage', 'renderDesignCustomEditorPage', 'renderDeliverySettingsPage', 'renderPaymentSettingsPage',
  'renderOrderPolicySettingsPage', 'renderLegalSettingsPage', 'renderPromoPage', 'renderPromoUsagePage', 'renderAbandonedCartsPage', 'renderAuditLogPage',
  'renderBannersPage', 'renderFeaturedCategoriesPage', 'renderReportsPage', 'renderBundlesPage', 'renderDiscountTiersPage', 'renderTierGroupDetailPage',
  'renderPersonalDiscountsPage', 'renderPersonalDiscountDetailPage', 'renderRewardRulesPage', 'renderMarketingHubPage', 'renderMarketingSettingsPage',
  'renderAdminCommandCenterOverlay', 'renderWarehouse',
  // Umumiy sahifalar ichidagi faqat admin ko'radigan qismlar va tugmalar.
  'renderAdminSupportBodyHtml', 'openShopParams', 'togglePersonMenu', 'openAuditLogPage', 'cardActionMenuHtml', 'openAddCategoryChooser', 'openBulkCategoryModal',
  'renderAdminOrderNextActionHtml', 'renderAdminActionCenterHtml', 'beginCatalogDrag', 'moveCatalogDrag', 'endCatalogDrag', 'cancelCatalogDrag',
  'openCouponRewardForm', 'renderWarehouseKirimHtml', 'openPromoForm', 'openBannerForm', 'openBundleForm', 'openTierGroupForm', 'openRewardRuleForm', 'openPersonalDiscountForm',
  'openBillzBrowse', 'openTrashModal', 'openEditFieldModal', 'openProductBadgePicker', 'openAbandonedCartsPage', 'updateOrderStatus', 'saveShipmentForOrder',
  'renderFulfillmentPanel', 'openLowStockSettings', 'openAddProductModal', 'openUserModal',
];
export const ADMIN_MODALS = [
  'SHOP_INFO', 'START_MESSAGE', 'WAREHOUSE_STOCK_ADJUST', 'ADD_PROD', 'ADD_CAT', 'EDIT_CAT', 'MISSING_IMAGE_QUEUE', 'DISCOUNT_LIST', 'APPLY_DISCOUNT', 'EXCEL_IMPORT',
  'MOVE_PRODUCT_CATEGORY', 'MOVE_CATEGORY', 'PRICE_HISTORY', 'BULK_MOVE_PRODUCTS', 'BULK_MOVE_CATEGORIES', 'TRASH', 'DUPLICATE_PRODUCTS', 'ADD_ADMIN', 'EDIT_PROD_FIELD',
  'LOW_STOCK_SETTINGS', 'BILLZ_SETTINGS', 'UZUM_SETTINGS', 'BILLZ_IMPORT_CONFIRM', 'SHOP_LOGO_MANAGER', 'BANNER_CROP', 'LOGO_CROP', 'WORDMARK_GENERATOR', 'BLOCK_USER',
  'ORDERS_CALENDAR', 'WAREHOUSE_MOVEMENTS_CALENDAR', 'REJECT_RECEIPT',
];
const HOOK = "if (typeof renderAdminModals === 'function' && renderAdminModals(container)) return;";

const words = (text) => new Set(text.match(/[A-Za-z_$][\w$]*/g) || []);
// Izohdagi nomlar hisobga olinmaydi; satr va shablon ichidagilar (onclick) olinadi.
function nodeWords(node, out = new Set()) {
  if (ts.isIdentifier(node)) out.add(node.text);
  else if (ts.isStringLiteralLike(node) || node.kind === ts.SyntaxKind.TemplateHead || node.kind === ts.SyntaxKind.TemplateMiddle || node.kind === ts.SyntaxKind.TemplateTail) for (const w of words(node.text)) out.add(w);
  ts.forEachChild(node, (child) => { nodeWords(child, out); });
  return out;
}

export function splitShopSource(source, { sharedText = '' } = {}) {
  const file = ts.createSourceFile('shop.js', source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const edits = [];
  const modalParts = [];
  const modalFn = file.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === 'renderModalContainer');
  if (!modalFn) throw new Error('renderModalContainer topilmadi');
  let hooked = false;
  for (const st of modalFn.body.statements[0].tryBlock.statements) {
    if (!ts.isIfStatement(st) || st.elseStatement) continue;
    const name = /^activePopupModal === '([A-Z_]+)'$/.exec(st.expression.getText(file))?.[1];
    if (!name || !ADMIN_MODALS.includes(name)) continue;
    const inner = st.thenStatement.statements;
    if (!ts.isReturnStatement(inner[inner.length - 1])) continue;
    let text = source.slice(st.getStart(file), st.end);
    const base = st.getStart(file), marks = [];
    const visit = (node) => {
      if (ts.isFunctionLike(node)) return;
      if (ts.isReturnStatement(node)) { if (node.expression) throw new Error(`${name}: kutilmagan return`); marks.push(node.getStart(file) - base); }
      ts.forEachChild(node, visit);
    };
    visit(st.thenStatement);
    for (const at of marks.reverse()) text = `${text.slice(0, at)}return true;${text.slice(at).replace(/^return\s*;?/, '')}`;
    modalParts.push(text);
    edits.push([st.getStart(file), st.end, hooked ? '' : HOOK]);
    hooked = true;
  }
  let core = source;
  for (const [a, b, text] of edits.sort((x, y) => y[0] - x[0])) core = core.slice(0, a) + text + core.slice(b);
  const adminModals = `function renderAdminModals(container) {\n${modalParts.join('\n')}\nreturn false;\n}\n`;

  const coreFile = ts.createSourceFile('core.js', core, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  const fns = new Map(); const restWords = new Set();
  for (const st of coreFile.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) fns.set(st.name.text, { a: st.getFullStart(), b: st.end, words: nodeWords(st) });
    else nodeWords(st, restWords);
  }
  for (const [name, fn] of fns) { fn.refs = new Set([...fn.words].filter((w) => w !== name && fns.has(w))); }
  const entry = new Set(ADMIN_ENTRY);
  const kept = new Set(); const queue = [];
  const why = new Map();
  const keep = (name, by = 'umumiy') => { if (fns.has(name) && !kept.has(name) && !entry.has(name)) { kept.add(name); why.set(name, by); queue.push(name); } };
  for (const w of [...restWords, ...words(sharedText)]) keep(w);
  // Umumiy koddan yetib bo'lmaydigan hamma narsa admin faylga o'tadi: uni ismi bilan
  // chaqiradigan umumiy joy yo'q, demak mijozga kerak emas.
  const drain = () => { while (queue.length) { const n = queue.shift(); for (const w of fns.get(n).refs) keep(w, n); } };
  keep('boot'); keep('render'); keep('renderModalContainer'); drain();
  const moved = [...fns.entries()].filter(([n]) => !kept.has(n));
  const admin = `${adminModals}${moved.map(([, f]) => core.slice(f.a, f.b)).join('\n')}\n`;
  for (const [, f] of moved.sort((x, y) => y[1].a - x[1].a)) core = core.slice(0, f.a) + core.slice(f.b);
  return { core, admin, moved: moved.map(([n]) => n), modals: modalParts.length, why };
}
