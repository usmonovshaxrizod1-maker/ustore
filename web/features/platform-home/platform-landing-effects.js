// Behaviour of the landing page in a real browser: the live shop preview and pointer motion.
// Everything registered here is removed again by the returned function.
import { SHOP_KINDS, findShopKind, shopSlug } from './shop-kinds.js?v=20261227a';

const HERO_KINDS = Object.freeze(['kiyim', 'kosmetika', 'sport', 'elektronika', 'gullar', 'oziq']);
const money = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} so‘m`;

export function startLandingEffects(root, draft) {
  const doc = root.ownerDocument;
  const cleanups = [];
  const on = (target, type, handler, options) => { target.addEventListener(type, handler, options); cleanups.push(() => target.removeEventListener(type, handler, options)); };
  const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const finePointer = !!globalThis.matchMedia?.('(pointer: fine)')?.matches;
  const part = (name) => root.querySelector(`[data-pl="${name}"]`);

  startPreview({ doc, root, part, draft, calm, on, cleanups });
  startReveal({ root, calm, cleanups });
  startRest({ root, calm, cleanups });

  if (!calm && finePointer) {
    // A soft light that trails the pointer across the whole page.
    const glow = part('glow');
    if (glow && typeof globalThis.requestAnimationFrame === 'function') {
      let x = 0, y = 0, tx = 0, ty = 0, frame = 0;
      const step = () => {
        x += (tx - x) * 0.12; y += (ty - y) * 0.12;
        glow.style.transform = `translate(${x}px,${y}px)`;
        frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? globalThis.requestAnimationFrame(step) : 0;
      };
      on(globalThis, 'pointermove', (e) => {
        tx = e.clientX; ty = e.clientY;
        glow.classList.add('on');
        if (!frame) frame = globalThis.requestAnimationFrame(step);
      }, { passive: true });
      cleanups.push(() => globalThis.cancelAnimationFrame(frame));
    }

    const stage = part('stage'), tilt = part('tilt');
    if (stage && tilt) {
      on(stage, 'pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        tilt.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`);
        tilt.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 10}deg`);
      });
      on(stage, 'pointerleave', () => { tilt.style.setProperty('--ry', '0deg'); tilt.style.setProperty('--rx', '0deg'); });
    }

    // Cards light up under the pointer and lean towards it; main buttons pull towards it.
    // Delegated, so tariff cards rebuilt by the billing toggle work too.
    let leaning = null;
    const settle = () => {
      if (!leaning) return;
      leaning.style.setProperty('--rx', '0deg'); leaning.style.setProperty('--ry', '0deg');
      leaning.style.removeProperty('--tx'); leaning.style.removeProperty('--ty');
      leaning = null;
    };
    on(root, 'pointermove', (e) => {
      const el = e.target?.closest?.('.lv-spot,.plan,.lv-btn.pri,.lv-btn.light');
      if (el !== leaning) settle();
      if (!el) return;
      leaning = el;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      if (el.classList.contains('lv-btn')) {
        el.style.setProperty('--tx', `${(px - 0.5) * 8}px`);
        el.style.setProperty('--ty', `${(py - 0.5) * 6}px`);
        return;
      }
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
      el.style.setProperty('--ry', `${(px - 0.5) * 7}deg`);
      el.style.setProperty('--rx', `${-(py - 0.5) * 7}deg`);
    }, { passive: true });
    on(root, 'pointerleave', settle);
  }

  // Frosted glass over a moving background is work for the graphics chip. A device that cannot keep
  // up gets solid panels and a still background instead of a stuttering page.
  if (!calm && typeof globalThis.requestAnimationFrame === 'function') {
    let frames = 0, started = 0, probe = 0;
    const count = (now) => {
      if (doc.hidden) frames = 0;
      else if (!frames++) started = now;
      else if (frames > 90) { if ((now - started) / 90 > 28) root.classList.add('lv-lite'); return; }
      probe = globalThis.requestAnimationFrame(count);
    };
    const wait = setTimeout(() => { probe = globalThis.requestAnimationFrame(count); }, 1500);
    cleanups.push(() => { clearTimeout(wait); globalThis.cancelAnimationFrame(probe); });
  }

  return () => cleanups.forEach((fn) => fn());
}

// Endless motion only where it can be seen: sections outside the screen are paused.
function startRest({ root, calm, cleanups }) {
  if (calm || typeof globalThis.IntersectionObserver !== 'function') return;
  const watch = new globalThis.IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle('lv-off', !entry.isIntersecting);
      if (entry.target.classList.contains('lv-hero')) root.classList.toggle('lv-past', !entry.isIntersecting);
    }
  });
  root.querySelectorAll('section,.lv-hero,.lv-strip').forEach((el) => watch.observe(el));
  cleanups.push(() => watch.disconnect());
}

// Sections fade up as they are reached. Without IntersectionObserver everything is simply visible.
function startReveal({ root, calm, cleanups }) {
  if (calm || typeof globalThis.IntersectionObserver !== 'function') return;
  const seen = new globalThis.IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      seen.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  const watch = () => root.querySelectorAll('.lv-rv:not(.in),.plan:not(.in)').forEach((el) => seen.observe(el));
  root.classList.add('lv-anim');
  watch();
  // The tariff cards are rebuilt when the billing period changes.
  const Observer = globalThis.MutationObserver;
  const changes = Observer ? new Observer(watch) : null;
  changes?.observe(root, { childList: true, subtree: true });
  cleanups.push(() => { seen.disconnect(); changes?.disconnect(); });
}

function startPreview({ doc, root, part, draft, calm, on, cleanups }) {
  const stage = part('stage');
  const cats = part('cats');
  const input = part('name');
  if (!stage || !cats) return;
  let kind = findShopKind('kiyim');
  let demo = !calm;
  let demoTimer = null, orderTimer = null, orders = 0;

  const text = (name, value) => { const el = part(name); if (el) el.textContent = value; };
  // A sample shop with cut-out product photos shows them; the others keep the drawn icon.
  const art = (mark, tone, photo) => {
    const el = doc.createElement('i'); el.className = `lv-art t${tone}`;
    if (!photo) { el.innerHTML = mark; return el; }
    const img = doc.createElement('img'); img.src = `./assets/demo/${photo}.webp`; img.alt = ''; img.decoding = 'async';
    el.classList.add('photo'); el.append(img);
    return el;
  };
  const card = ([title, price], tone) => {
    const el = doc.createElement('div'); el.className = 'lv-prod';
    const name = doc.createElement('span'); name.textContent = title;
    const cost = doc.createElement('small'); cost.textContent = money(price);
    el.append(art(kind.icon, tone, kind.photos?.[tone - 1]), name, cost);
    return el;
  };

  const paint = () => {
    const brand = draft.name || kind.brand;
    text('brand', brand); text('brand2', brand);
    text('letter', brand.trim().slice(0, 1).toUpperCase() || 'U');
    text('domain', draft.name ? shopSlug(draft.name) : shopSlug(kind.brand));
    text('headline', kind.headline);
    text('headline2', kind.headline);
    for (const name of ['tabs', 'tabs2']) part(name)?.replaceChildren(...kind.tabs.map((label) => { const el = doc.createElement('span'); el.textContent = label; return el; }));
    part('grid')?.replaceChildren(...kind.products.map((product, i) => card(product, i + 1)));
    part('list')?.replaceChildren(...kind.products.map((product, i) => card(product, i + 1)));
    stage.dataset.kind = kind.id;
    for (const chip of cats.querySelectorAll('button')) chip.setAttribute('aria-pressed', chip.dataset.kind === kind.id ? 'true' : 'false');
  };

  const swap = () => {
    stage.classList.remove('swap');
    void stage.offsetWidth; // restart the CSS animation
    stage.classList.add('swap');
    paint();
  };

  cats.replaceChildren(...HERO_KINDS.map((id) => {
    const item = findShopKind(id);
    const chip = doc.createElement('button'); chip.type = 'button'; chip.className = 'lv-cat'; chip.dataset.kind = id;
    const mark = doc.createElement('i'); mark.innerHTML = item.icon;
    const label = doc.createElement('span'); label.textContent = id === 'kosmetika' ? 'Kosmetika' : item.name;
    chip.append(mark, label);
    return chip;
  }));

  const stopDemo = () => { demo = false; if (demoTimer) clearInterval(demoTimer); demoTimer = null; };
  const choose = (id) => { stopDemo(); kind = findShopKind(id); swap(); };

  const views = part('views');
  if (views) {
    on(views, 'click', (e) => {
      const tab = e.target.closest?.('button[data-view]');
      if (!tab) return;
      stage.classList.toggle('app', tab.dataset.view === 'app');
      for (const other of views.querySelectorAll('button')) other.setAttribute('aria-pressed', other === tab ? 'true' : 'false');
    });
  }
  on(cats, 'click', (e) => { const chip = e.target.closest?.('button[data-kind]'); if (chip) choose(chip.dataset.kind); });
  on(root, 'click', (e) => {
    const chip = e.target.closest?.('.lv-chip[data-kind]');
    if (!chip) return;
    choose(chip.dataset.kind);
    stage.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  });
  if (input) {
    on(input, 'input', () => { stopDemo(); draft.name = String(input.value || '').trimStart().slice(0, 40); paint(); });
    on(input, 'keydown', (e) => { if (e.key === 'Enter') root.querySelector('.lv-maker [data-act="new-shop"]')?.click(); });
  }

  paint();
  if (demo) {
    demoTimer = setInterval(() => {
      if (!demo || doc.hidden) return;
      const next = (HERO_KINDS.indexOf(kind.id) + 1) % HERO_KINDS.length;
      kind = findShopKind(HERO_KINDS[next]);
      swap();
    }, 4200);
  }
  if (!calm) {
    // Orders keep arriving in the sample shop.
    orderTimer = setInterval(() => {
      if (doc.hidden) return;
      const [, price] = kind.products[orders % kind.products.length];
      orders += 1;
      text('order', money(price));
      text('count', String((orders % 9) + 1));
      stage.classList.remove('ordered');
      void stage.offsetWidth;
      stage.classList.add('ordered');
    }, 3600);
  }
  cleanups.push(() => { stopDemo(); if (orderTimer) clearInterval(orderTimer); });
}
