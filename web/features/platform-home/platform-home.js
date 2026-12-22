import { createStatePanel } from '../../components/ui.js';
import { LANDING_NAV, LANDING_MAIN_TOP, LANDING_MAIN_BOTTOM, LANDING_FOOTER } from './platform-landing-markup.js?v=20261222live1';

function getDocument(documentRef) {
  const doc = documentRef ?? globalThis.document;
  if (!doc?.createElement) throw new Error('Platform home UI uchun DOM document kerak.');
  return doc;
}

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `${new Intl.NumberFormat('uz-UZ').format(Math.round(amount))} so‘m` : '—';
}

function productLimitLabel(limit) {
  const count = Number(limit);
  if (limit == null || !Number.isFinite(count)) return 'Cheksiz mahsulot';
  return `${new Intl.NumberFormat('uz-UZ').format(Math.max(0, Math.trunc(count)))} tagacha mahsulot`;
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
    productLimit: raw.productLimit == null ? null : Number(raw.productLimit),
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

const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const CATEGORY_CHIPS = Object.freeze([
  ['Sport', '#3ae1ff'], ['Atir va kosmetika', '#70f1fb'], ['Kiyim', '#3863e0'], ['Gullar', '#7dfcef'], ['Elektronika', '#51d9fb'],
  ['Bolalar uchun', '#3ae1ff'], ['Oziq-ovqat', '#3863e0'], ['Uy-ro‘zg‘or', '#70f1fb'], ['Kitoblar', '#51d9fb'], ['Sovg‘alar', '#7dfcef'],
]);
const TYPED_WORDS = Object.freeze(['sport', 'atir', 'kiyim', 'gullar', 'kitob', 'soat']);

const fmtNumber = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const prefersCalm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

function fragment(doc, html) {
  const node = doc.createElement('div');
  node.className = 'pl-frag';
  node.innerHTML = html; // static, developer-authored markup (platform-landing-markup.js)
  return node;
}

// CSP forbids inline style attributes, so the markup carries them as data-s="prop:value;..." and they are applied through the CSSOM.
function applyInlineStyles(root) {
  root.querySelectorAll?.('[data-s]').forEach((el) => {
    for (const declaration of String(el.dataset.s || '').split(';')) {
      const at = declaration.indexOf(':');
      if (at > 0) el.style.setProperty(declaration.slice(0, at).trim(), declaration.slice(at + 1).trim());
    }
  });
}

function fillCategoryStrip(doc, root) {
  const track = root.querySelector?.('[data-pl="track"]');
  if (!track) return;
  for (let round = 0; round < 2; round += 1) {
    for (const [name, color] of CATEGORY_CHIPS) {
      const chip = doc.createElement('div'); chip.className = 'chip';
      const dot = doc.createElement('i'); dot.style.background = color;
      chip.append(dot, doc.createTextNode(name));
      if (round === 1) chip.setAttribute('aria-hidden', 'true');
      track.append(chip);
    }
  }
}

function countTo(el, from, to) {
  const calm = prefersCalm();
  if (calm || typeof globalThis.requestAnimationFrame !== 'function') { el.textContent = fmtNumber(to); return; }
  const started = globalThis.performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - started) / 500); const eased = 1 - (1 - k) ** 3;
    el.textContent = fmtNumber(from + (to - from) * eased);
    if (k < 1) globalThis.requestAnimationFrame(step);
  };
  globalThis.requestAnimationFrame(step);
}

// Decorative motion only (typed address, tilt, cursor glow). Every listener is removed in destroy().
function startLandingEffects(root) {
  const cleanups = [];
  const on = (target, type, handler, options) => { target.addEventListener(type, handler, options); cleanups.push(() => target.removeEventListener(type, handler, options)); };
  const calm = prefersCalm();

  if (!calm) {
    const typed = root.querySelector('[data-pl="tw"]');
    if (typed) {
      let word = 0, letters = 0, deleting = false, timer = null;
      const tick = () => {
        const text = TYPED_WORDS[word];
        typed.textContent = text.slice(0, letters);
        let wait = 70;
        if (!deleting && letters < text.length) { letters += 1; wait = 130; }
        else if (!deleting) { deleting = true; wait = 1500; }
        else if (letters > 0) { letters -= 1; }
        else { deleting = false; word = (word + 1) % TYPED_WORDS.length; wait = 250; }
        timer = setTimeout(tick, wait);
      };
      typed.textContent = ''; tick();
      cleanups.push(() => clearTimeout(timer));
    }

    for (const button of root.querySelectorAll('.btn.pri,.btn.gl')) {
      on(button, 'pointermove', (e) => {
        const r = button.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
        button.style.transform = `translate(${x * 8}px,${y * 8 - 3}px)`;
      });
      on(button, 'pointerleave', () => { button.style.transform = ''; });
    }

    const stage = root.querySelector('[data-pl="stage"]'), tilt = root.querySelector('[data-pl="tilt"]');
    if (stage && tilt) {
      on(stage, 'pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        tilt.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
        tilt.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 8}deg`);
      });
      on(stage, 'pointerleave', () => { tilt.style.setProperty('--ry', '0deg'); tilt.style.setProperty('--rx', '0deg'); });
    }

    const glow = root.querySelector('[data-pl="glow"]');
    if (glow) on(globalThis, 'pointermove', (e) => { if (globalThis.scrollY < 900) glow.style.transform = `translate(${e.clientX - 210}px,${e.clientY + globalThis.scrollY - 210}px)`; }, { passive: true });
  }

  for (const card of root.querySelectorAll('.card')) {
    on(card, 'pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  }
  return () => cleanups.forEach((fn) => fn());
}

function createTariffCard(tariff, { doc, onChoosePlan, billingPeriod = 'monthly', previousPrice = null }) {
  const annual = billingPeriod === 'annual';
  const card = doc.createElement('article');
  card.className = tariff.isPopular ? 'plan pop' : 'plan';
  card.dataset.popular = tariff.isPopular ? 'true' : 'false';
  if (tariff.isPopular) { const tag = doc.createElement('span'); tag.className = 'tag'; tag.textContent = 'Tavsiya etiladi'; card.append(tag); }
  const name = doc.createElement('h3'); name.textContent = tariff.name;

  const price = doc.createElement('div'); price.className = 'price';
  const amount = doc.createElement('span'); amount.dataset.plPrice = String(tariff.price);
  const target = annual ? tariff.price * 10 : tariff.price;
  amount.textContent = fmtNumber(previousPrice ?? target);
  const unit = doc.createElement('small'); unit.textContent = `so‘m / ${annual ? 'yil' : 'oy'}`;
  price.append(amount, unit);
  card.append(name, price);
  if (previousPrice != null && previousPrice !== target) countTo(amount, previousPrice, target);

  if (annual) {
    const saving = doc.createElement('small'); saving.className = 'was';
    const old = doc.createElement('s'); old.textContent = `${fmtNumber(tariff.price * 12)} so‘m`;
    saving.append(old, doc.createTextNode(' · 2 oy bepul'));
    card.append(saving);
  }

  const list = doc.createElement('ul');
  for (const text of [productLimitLabel(tariff.productLimit), ...tariff.features.slice(0, 3)]) {
    const row = doc.createElement('li'); row.innerHTML = CHECK_SVG;
    const label = doc.createElement('span'); label.textContent = text; row.append(label); list.append(row);
  }
  card.append(list);

  const choose = doc.createElement('button'); choose.type = 'button'; choose.className = 'btn pri';
  const inner = doc.createElement('span'); inner.className = 'in';
  choose.append(inner, doc.createTextNode('Tanlash'));
  choose.addEventListener('click', () => onChoosePlan?.(tariff, billingPeriod));
  card.append(choose);
  return card;
}

function createPricingSection(doc, { controller, state, onChoosePlan }) {
  const section = doc.createElement('section'); section.className = 'sec'; section.id = 'platform-pricing';
  const wrap = doc.createElement('div'); wrap.className = 'wrap';
  const head = doc.createElement('div'); head.className = 'head';
  const eyebrow = doc.createElement('span'); eyebrow.className = 'eyebrow'; eyebrow.textContent = 'Narxlar';
  const title = doc.createElement('h2'); title.textContent = 'Biznesingiz hajmiga mos tarif';
  head.append(eyebrow, title); wrap.append(head);

  let billingPeriod = 'monthly';
  let plans = null;
  const toggle = doc.createElement('div'); toggle.className = 'tog'; toggle.setAttribute('role', 'group'); toggle.setAttribute('aria-label', 'To‘lov davri');
  const knob = doc.createElement('span'); knob.className = 'knob';
  const monthly = doc.createElement('button'); monthly.type = 'button'; monthly.textContent = 'Oylik';
  const annual = doc.createElement('button'); annual.type = 'button'; annual.append(doc.createTextNode('Yillik'));
  const badge = doc.createElement('small'); badge.textContent = '2 oy bepul'; annual.append(badge);
  toggle.append(knob, monthly, annual); wrap.append(toggle);

  const renderPlans = (animateFrom = null) => {
    monthly.setAttribute('aria-pressed', billingPeriod === 'monthly' ? 'true' : 'false');
    annual.setAttribute('aria-pressed', billingPeriod === 'annual' ? 'true' : 'false');
    toggle.className = billingPeriod === 'annual' ? 'tog y' : 'tog';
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
    plans = doc.createElement('div'); plans.className = 'plans';
    wrap.append(plans); renderPlans();
    const note = doc.createElement('p'); note.className = 'note'; note.textContent = 'Narx va limitlar amaldagi tariflardan olinadi. Yillik to‘lovda 2 oy bepul.';
    wrap.append(note);
  }
  section.append(wrap);
  return section;
}

export function createPlatformHomeView({ controller, state = controller?.getState?.() || {}, onLogin, onChoosePlan } = {}, documentRef) {
  const doc = getDocument(documentRef);
  if (!controller) throw new TypeError('controller kerak');
  const page = doc.createElement('div');
  page.className = 'pl uw-root';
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

  for (const part of [nav, top, bottom, footer]) applyInlineStyles(part);
  fillCategoryStrip(doc, page);

  // CTA buttons in the static markup are plain data-act hooks: one delegated listener instead of one per button.
  page.addEventListener('click', (event) => {
    const hook = event.target?.closest?.('[data-act]');
    if (!hook) return;
    if (hook.dataset.act === 'new-shop') onLogin?.({ intent: 'new-shop' });
    else if (hook.dataset.act === 'login') onLogin?.();
  });

  const stopEffects = doc === globalThis.document && page.querySelector ? startLandingEffects(page) : () => {};
  return { element: page, destroy: stopEffects };
}

export const platformHomeCopy = Object.freeze({
  channels: Object.freeze(['Web sayt', 'Telegram Mini App']),
});
