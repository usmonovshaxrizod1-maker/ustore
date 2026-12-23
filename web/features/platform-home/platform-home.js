import { createStatePanel } from '../../components/ui.js';
import { LANDING_NAV, LANDING_MAIN_TOP, LANDING_MAIN_BOTTOM, LANDING_FOOTER } from './platform-landing-markup.js?v=20261224b';
import { SHOP_KINDS } from './shop-kinds.js?v=20261224b';
import { startLandingEffects } from './platform-landing-effects.js?v=20261224b';

function getDocument(documentRef) {
  const doc = documentRef ?? globalThis.document;
  if (!doc?.createElement) throw new Error('Platform home UI uchun DOM document kerak.');
  return doc;
}

function normalizeTariff(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  const name = String(raw.name || '').trim();
  const price = Number(raw.price);
  if (!id || !name || !Number.isFinite(price) || price < 0) return null;
  return Object.freeze({
    id,
    name,
    price,
    productLimit: raw.productLimit == null || !Number.isFinite(Number(raw.productLimit)) ? null : Math.max(0, Math.trunc(Number(raw.productLimit))),
    isPopular: raw.isPopular === true,
    features: Array.isArray(raw.features) ? raw.features.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8) : [],
  });
}

export function createPlatformHomeController({ platformPort } = {}) {
  if (!platformPort?.invoke) throw new TypeError('platformPort.invoke kerak');
  let state = { status: 'idle', tariffs: [], error: null };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn({ ...state, tariffs: [...state.tariffs] }));
  const set = (patch) => { state = { ...state, ...patch }; emit(); return state; };
  return Object.freeze({
    getState: () => ({ ...state, tariffs: [...state.tariffs] }),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async load() {
      if (state.status === 'loading') return null;
      set({ status: 'loading', error: null });
      const result = await platformPort.invoke('platform_public_catalog', {});
      if (!result?.ok) {
        set({ status: 'error', error: result?.error || { code: 'NETWORK_ERROR', message: 'Tariflarni yuklab bo‘lmadi.' } });
        return result;
      }
      const tariffs = (Array.isArray(result.data?.tariffs) ? result.data.tariffs : []).map(normalizeTariff).filter(Boolean);
      set({ status: 'ready', tariffs, error: null });
      return result;
    },
  });
}

// Everything every plan includes, so the cards only differ by the product count.
const SHARED_FEATURES = Object.freeze(['Web sayt', 'Telegram Mini App', 'Buyurtmalar', 'Ombor nazorati', 'Aksiyalar', 'Click · Payme · Uzum']);

const fmtNumber = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const prefersCalm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

function fragment(doc, html) {
  const node = doc.createElement('div');
  node.className = 'lv-frag';
  node.innerHTML = html; // static, developer-authored markup (platform-landing-markup.js)
  return node;
}

function fillCategoryStrip(doc, root) {
  const track = root.querySelector?.('[data-pl="track"]');
  if (!track) return;
  for (let round = 0; round < 2; round += 1) {
    for (const kind of SHOP_KINDS) {
      const chip = doc.createElement('button'); chip.type = 'button'; chip.className = 'lv-chip';
      chip.dataset.kind = kind.id;
      const mark = doc.createElement('i'); mark.innerHTML = kind.icon;
      chip.append(mark, doc.createTextNode(kind.name));
      if (round === 1) { chip.setAttribute('aria-hidden', 'true'); chip.tabIndex = -1; }
      track.append(chip);
    }
  }
}

function countTo(el, from, to) {
  if (prefersCalm() || typeof globalThis.requestAnimationFrame !== 'function') { el.textContent = fmtNumber(to); return; }
  const started = globalThis.performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - started) / 500); const eased = 1 - (1 - k) ** 3;
    el.textContent = fmtNumber(from + (to - from) * eased);
    if (k < 1) globalThis.requestAnimationFrame(step);
  };
  globalThis.requestAnimationFrame(step);
}

// "#section" links scroll inside the page; the address is updated without asking the router to re-render.
function goToSection(page, anchor, event) {
  const id = String(anchor.getAttribute?.('href') || '').slice(1);
  const target = id === 'platform-top' ? page : page.querySelector?.(`#${id}`);
  if (!target?.scrollIntoView) return;
  event.preventDefault?.();
  target.scrollIntoView({ behavior: prefersCalm() ? 'auto' : 'smooth', block: 'start' });
  globalThis.history?.replaceState?.(globalThis.history.state, '', `#${id}`);
}

function createTariffCard(tariff, { doc, onChoosePlan, billingPeriod = 'monthly', previousPrice = null }) {
  const annual = billingPeriod === 'annual';
  const card = doc.createElement('article');
  card.className = tariff.isPopular ? 'plan pop' : 'plan';
  card.dataset.popular = tariff.isPopular ? 'true' : 'false';
  if (tariff.isPopular) { const tag = doc.createElement('span'); tag.className = 'tag'; tag.textContent = 'Tavsiya etiladi'; card.append(tag); }
  const name = doc.createElement('h3'); name.textContent = tariff.name;
  // The product count is the only thing that differs between plans, so it is the biggest thing on the card.
  const unlimited = tariff.productLimit == null;
  const limit = doc.createElement('p'); limit.className = 'lim';
  const count = doc.createElement('b'); count.textContent = unlimited ? 'Cheksiz' : fmtNumber(tariff.productLimit);
  if (unlimited) count.className = 'word';
  const caption = doc.createElement('span'); caption.textContent = unlimited ? 'mahsulot' : 'tagacha mahsulot';
  limit.append(count, caption);

  const price = doc.createElement('div'); price.className = 'price';
  const amount = doc.createElement('span'); amount.dataset.plPrice = String(tariff.price);
  const target = annual ? tariff.price * 10 : tariff.price;
  amount.textContent = fmtNumber(previousPrice ?? target);
  const unit = doc.createElement('small'); unit.textContent = `so‘m / ${annual ? 'yil' : 'oy'}`;
  price.append(amount, unit);
  card.append(name, limit, price);
  if (previousPrice != null && previousPrice !== target) countTo(amount, previousPrice, target);

  if (annual) {
    const saving = doc.createElement('small'); saving.className = 'was';
    const old = doc.createElement('s'); old.textContent = `${fmtNumber(tariff.price * 12)} so‘m`;
    saving.append(old, doc.createTextNode(' · 2 oy bepul'));
    card.append(saving);
  }

  const choose = doc.createElement('button'); choose.type = 'button'; choose.className = tariff.isPopular ? 'lv-btn light' : 'lv-btn soft';
  choose.append(doc.createTextNode('Tanlash'));
  choose.addEventListener('click', () => onChoosePlan?.(tariff, billingPeriod));
  card.append(choose);
  return card;
}

function createPricingSection(doc, { controller, state, onChoosePlan }) {
  const section = doc.createElement('section'); section.className = 'lv-sec'; section.id = 'platform-pricing';
  const wrap = doc.createElement('div'); wrap.className = 'lv-wrap';
  const head = doc.createElement('div'); head.className = 'lv-head lv-rv';
  const title = doc.createElement('h2'); title.textContent = 'Tariflar';
  const sub = doc.createElement('p'); sub.textContent = 'Faqat mahsulot soni farq qiladi.';
  head.append(title, sub); wrap.append(head);

  let billingPeriod = 'monthly';
  let plans = null;
  const toggle = doc.createElement('div'); toggle.className = 'lv-tog'; toggle.setAttribute('role', 'group'); toggle.setAttribute('aria-label', 'To‘lov davri');
  const knob = doc.createElement('span'); knob.className = 'knob';
  const monthly = doc.createElement('button'); monthly.type = 'button'; monthly.textContent = 'Oylik';
  const annual = doc.createElement('button'); annual.type = 'button'; annual.append(doc.createTextNode('Yillik'));
  const badge = doc.createElement('small'); badge.textContent = '−2 oy'; annual.append(badge);
  toggle.append(knob, monthly, annual);
  const toggleRow = doc.createElement('div'); toggleRow.className = 'lv-tog-row'; toggleRow.append(toggle); wrap.append(toggleRow);

  const renderPlans = (animateFrom = null) => {
    monthly.setAttribute('aria-pressed', billingPeriod === 'monthly' ? 'true' : 'false');
    annual.setAttribute('aria-pressed', billingPeriod === 'annual' ? 'true' : 'false');
    toggle.className = billingPeriod === 'annual' ? 'lv-tog y' : 'lv-tog';
    if (plans) plans.replaceChildren(...state.tariffs.map((tariff) => createTariffCard(tariff, {
      doc, onChoosePlan, billingPeriod,
      previousPrice: animateFrom ? (animateFrom === 'annual' ? tariff.price * 10 : tariff.price) : null,
    })));
  };
  monthly.addEventListener('click', () => { if (billingPeriod === 'monthly') return; const from = billingPeriod; billingPeriod = 'monthly'; renderPlans(from); });
  annual.addEventListener('click', () => { if (billingPeriod === 'annual') return; const from = billingPeriod; billingPeriod = 'annual'; renderPlans(from); });

  if (state.status === 'loading' || state.status === 'idle') {
    wrap.append(createStatePanel({ kind: 'loading', title: 'Tariflar yuklanmoqda', message: 'Amaldagi tariflar serverdan olinmoqda.', iconText: '…' }, doc));
  } else if (state.status === 'error') {
    wrap.append(createStatePanel({ kind: 'error', title: 'Tariflar yuklanmadi', message: state.error?.message || 'Server bilan ulanishda xato yuz berdi.', actionLabel: 'Qayta urinish', onAction: () => controller.load() }, doc));
  } else if (!state.tariffs.length) {
    wrap.append(createStatePanel({ kind: 'empty', title: 'Hozircha faol tarif yo‘q', message: 'Faol tariflar qo‘shilganda shu yerda ko‘rinadi.' }, doc));
  } else {
    plans = doc.createElement('div'); plans.className = 'lv-plans';
    wrap.append(plans); renderPlans();
    const shared = doc.createElement('div'); shared.className = 'lv-shared lv-rv';
    const lead = doc.createElement('b'); lead.textContent = 'Har bir tarifda:';
    shared.append(lead);
    for (const text of SHARED_FEATURES) { const item = doc.createElement('span'); item.textContent = text; shared.append(item); }
    wrap.append(shared);
  }
  section.append(wrap);
  return section;
}

export function createPlatformHomeView({ controller, state = controller?.getState?.() || {}, onLogin, onChoosePlan } = {}, documentRef) {
  const doc = getDocument(documentRef);
  if (!controller) throw new TypeError('controller kerak');
  const page = doc.createElement('div');
  page.className = 'lv uw-root';
  page.id = 'platform-top';
  page.dataset.feature = 'platform-home';

  const nav = fragment(doc, LANDING_NAV);
  const main = doc.createElement('main'); main.id = 'uw-main-content';
  const top = fragment(doc, LANDING_MAIN_TOP);
  const bottom = fragment(doc, LANDING_MAIN_BOTTOM);
  const footer = doc.createElement('footer'); footer.innerHTML = LANDING_FOOTER;
  const pricing = createPricingSection(doc, { controller, state, onChoosePlan });
  main.append(top, pricing, bottom);
  page.append(nav, main, footer);
  fillCategoryStrip(doc, page);

  // What the visitor typed in the preview travels to the sign-up, so it is never asked twice.
  const draft = { name: '' };

  // CTA buttons in the static markup are plain data-act hooks: one delegated listener instead of one per button.
  page.addEventListener('click', (event) => {
    const hook = event.target?.closest?.('[data-act]');
    if (!hook) {
      const anchor = event.target?.closest?.('a[href^="#"]');
      if (anchor) goToSection(page, anchor, event);
      return;
    }
    if (hook.dataset.act === 'new-shop') onLogin?.(draft.name ? { intent: 'new-shop', name: draft.name } : { intent: 'new-shop' });
    else if (hook.dataset.act === 'login') onLogin?.();
  });

  const stopEffects = doc === globalThis.document && page.querySelector ? startLandingEffects(page, draft) : () => {};
  // A shared link such as ustr.uz/#platform-pricing: scroll once the tariffs have settled the page height.
  const wanted = String(globalThis.location?.hash || '');
  if (/^#platform-[a-z]+$/.test(wanted) && (state.status === 'ready' || state.status === 'error')) {
    globalThis.requestAnimationFrame?.(() => page.querySelector?.(wanted)?.scrollIntoView?.({ block: 'start' }));
  }
  return { element: page, destroy: stopEffects };
}

export const platformHomeCopy = Object.freeze({
  channels: Object.freeze(['Web sayt', 'Telegram Mini App']),
});
