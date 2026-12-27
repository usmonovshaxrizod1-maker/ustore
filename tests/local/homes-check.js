/* Mahalliy tekshiruv: har ko'rinish × bosh sahifa × kenglik. Sahifada: await homesCheck({ banner: true, widths: [390, 1280], uis: [...] }) */
window.homesCheck = async ({ banner = false, widths = [390, 1280], uis = null, few = 0 } = {}) => {
  document.querySelectorAll('.hc').forEach((x) => x.remove()); const out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.all(widths.map(async (w) => {
    const f = document.createElement('iframe'); f.className = 'hc'; f.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:900px;border:0;opacity:.01;pointer-events:none`; f.src = '/?role=user&bot_id=1'; document.body.append(f);
    for (let i = 0; i < 120 && !(f.contentWindow.uiDemo && f.contentDocument.querySelector('.u-page')); i++) await wait(150);
    const W = f.contentWindow, D = f.contentDocument; W.addEventListener('error', (e) => out.push(`${w} XATO ${e.message}`)); W.confirm = () => true;
    if (banner) { const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAAUEBAAAACwAAAAAAQABAAACAkQBADs='; W.__b = [1, 2, 3].map((i) => ({ id: `b${i}`, imageUrl: px, title: 'Aksiya', isActive: true })); W.__c = [{ id: 'd1', kind: 'PROMOTION', name: 'Qishki katta aksiya', discountLabel: '15%', discountType: 'PERCENT', discountValue: 15, endsAt: new Date(Date.now() + 2e8).toISOString(), isActive: true }, { id: 'd2', kind: 'BUNDLE', name: 'To‘plam', discountLabel: '99 000', isActive: true }, { id: 'd3', kind: 'BUNDLE', name: 'To‘plam 2', discountLabel: '99 000', isActive: true }]; W.eval("activeBanners=__b;marketingCampaigns=__c;products.filter(p=>p.img).slice(0,14).forEach((p,i)=>{p.oldPrice=Math.round(p.price*(1.1+i*.05)/1000)*1000})"); }
    if (few) W.eval(`products=products.filter((p)=>p.img).slice(0,${few})`);
    for (const ui of W.UUI.list) if (!uis || uis.includes(ui.id)) for (const home of ui.homes) {
      W.uiDemo({ ui: ui.id, home, palette: 'p1' }); W.scrollTo(0, 0); await wait(60); const key = `${w} ${ui.id}/${home}`, root = D.querySelector('.u-home'); if (!root?.classList.contains(`is-${home}`)) { out.push(`${key}: chizilmadi`); continue; }
      const page = D.documentElement.scrollWidth; if (page > w + 1) { const bad = [...root.querySelectorAll('*')].find((e) => e.getBoundingClientRect().right > w + 2 && !e.closest('.u-track,.u-rail,.c-row,.h-links,.h-chips,.h-round,.h-posters,.h-sets,.h-deals,.h-board,.h-signs,.u-stories,.h-tape,.h-podium,.h-show,.h-hero,.h-promo')); out.push(`${key}: yonga chiqdi ${page} ${bad?.className || ''}`); }
      const seen = new Set();
      for (const b of root.querySelectorAll('.u-add,.u-btn,.u-step')) { const q = b.getBoundingClientRect(); if (!q.width || b.closest('article:not(.is-on)[data-pos]')) continue; const bad = [...b.children].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > q.right + 2 || r.left < q.left - 2); }); if (bad) { const k = `ichi ${b.className} ${b.closest('.u-card,.h-box,.h-tile,section')?.parentElement?.className}`; if (!seen.has(k)) { seen.add(k); out.push(`${key}: tugma ichi kesildi ${k}`); } } }
      for (const e of root.querySelectorAll('b,h1,h2,small,button>span,.u-price')) { if (!e.offsetParent || e.matches('.h-fan,.h-pile,.u-b-text') || e.closest('[aria-hidden="true"],.h-tape,.h-fan,.h-pile,article:not(.is-on)[data-pos],.u-foot')) continue; const cs = W.getComputedStyle(e), clip = cs.overflow !== 'visible'; if (!clip && e.scrollWidth > e.clientWidth + 3 && cs.display !== 'inline') { const k = `${e.parentElement.className}>${e.tagName}`; if (!seen.has(k)) { seen.add(k); out.push(`${key}: matn sig'madi ${k} «${e.textContent.trim().slice(0, 22)}»`); } } }
      for (const c of root.querySelectorAll('.u-card,.h-box,.h-tile,.h-promo,.h-hot,.tn1,.tn2')) { const r = c.getBoundingClientRect(); if (!r.width) continue; for (const b of c.querySelectorAll('.u-buy>*,.u-btn')) { const q = b.getBoundingClientRect(); if (q.width && (q.right > r.right + 2 || q.left < r.left - 2 || q.bottom > r.bottom + 3) && !b.closest('article:not(.is-on)[data-pos]')) { const k = `${c.className.split(' ').slice(0, 2)}`; if (!seen.has(k)) { seen.add(k); out.push(`${key}: tugma chiqib ketdi ${k}`); } } } }
      for (const b of root.querySelectorAll('button')) { const q = b.getBoundingClientRect(); if (q.width && q.height < 40 && !b.closest('.u-pips,.h-bars,article:not(.is-on)[data-pos],.u-foot,.u-info')) { const k = b.className || b.dataset.h || b.parentElement.className; if (!seen.has(k)) { seen.add(k); out.push(`${key}: tugma past ${k} ${Math.round(q.height)}`); } } }
      for (const t of root.querySelectorAll('.u-tag')) if (t.offsetHeight > 40) { out.push(`${key}: chegirma belgisi cho'zilgan ${t.offsetHeight}px`); break; }
      const m = root.querySelector('.h-mosaic'); if (m) { const g = m.getBoundingClientRect(), cs = W.getComputedStyle(m), row = parseFloat(cs.rowGap), pad = parseFloat(cs.paddingLeft), a = [...m.children].reduce((n, t) => { const r = t.getBoundingClientRect(), gap = parseFloat(cs.columnGap); return n + (r.width + gap) * (r.height + row); }, 0), gap = parseFloat(cs.columnGap), full = (g.width - 2 * pad + gap) * (g.height + row - parseFloat(cs.paddingBottom || 0)); if (Math.abs(a / full - 1) > 0.02) out.push(`${key}: blokda bo'sh joy ${(100 - a / full * 100).toFixed(0)}%`); }
      const card = root.querySelectorAll('.h-feed .u-card').length; if (!few && card < 12) out.push(`${key}: tovar kam ${card}`);
    }
    f.remove();
  }));
  return out;
};

/* Header: tugmalar bosiladigan kattalikda, ustma-ust tushmagan, matni sig'gan, sahifa header ostidan boshlanadi. await headsCheck() */
window.headsCheck = async ({ widths = [360, 390, 690, 1024, 1280] } = {}) => {
  const out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.all(widths.map(async (w) => {
    const f = document.createElement('iframe'); f.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:900px;border:0;opacity:.01;pointer-events:none`; f.src = '/?role=user&bot_id=1'; document.body.append(f);
    for (let i = 0; i < 120 && !(f.contentWindow.uiDemo && f.contentDocument.querySelector('.u-page')); i++) await wait(150);
    const W = f.contentWindow, D = f.contentDocument; W.addEventListener('error', (e) => out.push(`${w} XATO ${e.message}`)); W.confirm = () => true;
    for (const lang of ['uz', 'ru']) {
      if (W.eval('uiLang') !== lang) { W.toggleUiLang(); await wait(500); }
      for (const ui of W.UUI.list) {
        W.uiDemo({ ui: ui.id, home: ui.homes[0], palette: 'p1' }); W.scrollTo(0, 0); await wait(320);
        const key = `${w} ${lang} ${ui.id}`, top = D.querySelector('#u-top'), say = (t) => out.push(`${key}: ${t}`), rects = [];
        if (!top?.classList.contains(`t-${ui.id}`)) { say('header chizilmadi'); continue; }
        if (D.documentElement.scrollWidth > w + 1) say(`sahifa keng ${D.documentElement.scrollWidth}`);
        for (const b of top.querySelectorAll('button,a')) {
          if (b.closest('.t-row')) { if (b.offsetHeight && b.offsetHeight < 32) say(`qator past ${b.textContent}`); continue; }
          const q = b.getBoundingClientRect(), bar = b.closest('.t-a,.t-b')?.getBoundingClientRect(); if (!q.width) continue;
          const name = b.getAttribute('aria-label') || b.textContent; if (q.left < -1 || q.right > w + 1) say(`chetga chiqqan ${name}`);
          if (b.closest('.t-b') && !b.classList.contains('u-brand') && (q.height < 40 || q.width < 36)) say(`kichik ${name} ${Math.round(q.width)}x${Math.round(q.height)}`);
          if (b.scrollWidth > b.clientWidth + 2 && !b.querySelector('.u-count:not([hidden])')) say(`matn sig'magan ${name}`);
          for (const [n2, r] of rects) if (Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2) say(`ustma-ust ${name} / ${n2}`);
          rects.push([name, q]);
        }
        const img = [...top.querySelectorAll('.u-brand img')].find((x) => x.offsetParent), first = D.querySelector('.u-home>*'); if (img && img.offsetWidth < 60) say(`logo kichik ${img.offsetWidth}`);
        const low = Math.max(...[...top.querySelectorAll('.t-a,.t-b,.t-c,.t-medal')].map((x) => x.getBoundingClientRect().bottom)); if (first && first.getBoundingClientRect().top < low - 1) say(`sahifa header ostida ${Math.round(first.getBoundingClientRect().top)} < ${Math.round(low)}`);
        W.scrollTo(0, 600); W.dispatchEvent(new W.Event('scroll')); let b; const want = ui.id === 'glass' ? (w < 1024 ? 8 : 12) : 0; for (let i = 0; i < 25; i++) { await wait(100); b = top.querySelector('.t-b').getBoundingClientRect(); if (Math.abs(b.top - want) <= 2) break; }
        if (Math.abs(b.top - want) > 2) say(`surilganda asosiy qator ${Math.round(b.top)} da`);
      }
    }
    f.remove();
  }));
  return out;
};
