/* Faqat kompyuterdagi sinov nusxasi uchun: 10 ta ko'rinish, ranglar va bosh sahifalarni bosib almashtirish. */
(() => {
  const params = new URLSearchParams(location.search);
  const wait = setInterval(() => {
    if (!window.UBuyer || !document.querySelector('.u-page')) return; clearInterval(wait);
    const set = (change) => { shopStyle = { ...shopStyle, palette: shopStyle.palette || 'p1', ...change }; const ui = UUI.get(shopStyle.ui); if (!ui.homes.includes(shopStyle.home)) shopStyle.home = ui.homes[0]; const c = UUI.colors(shopStyle); designSettings = { themeId: 'custom', colors: c }; applyDesignColors(c, 'custom'); try { localStorage.setItem('ui-demo', JSON.stringify(shopStyle)); } catch (_) {} render(); draw(); };
    window.uiDemo = set;
    const box = document.createElement('div'); box.id = 'ui-demo'; document.body.append(box);
    const css = document.createElement('style'); css.textContent = '#ui-demo{position:fixed;left:8px;top:45%;z-index:99;font:600 13px system-ui;color:#fff}#ui-demo>button{padding:10px 12px;border-radius:12px;background:#111c;color:#fff;border:0;font:inherit}#ui-demo>div{display:grid;gap:8px;width:250px;margin-top:6px;padding:12px;border-radius:14px;background:#10131cf2}#ui-demo select{width:100%;padding:9px;border-radius:9px;border:0;background:#fff;color:#111;font:inherit}#ui-demo i{display:inline-block;width:32px;height:32px;margin-right:6px;border-radius:50%;border:2px solid #fff3;cursor:pointer}#ui-demo i.on{border-color:#fff}';
    document.head.append(css); let open = params.get('sinov') === '1';
    function draw() { const s = UBuyer.style(), ui = UUI.get(s.ui); box.innerHTML = `<button>UI</button>${open ? `<div><select data-k="ui">${UUI.list.map((u) => `<option value="${u.id}" ${u.id === ui.id ? 'selected' : ''}>${u.uz}</option>`).join('')}</select><select data-k="home">${ui.homes.map((h) => `<option value="${h}" ${h === UUI.homeFor(s) ? 'selected' : ''}>${UUI.homes.find((x) => x.id === h).uz}</option>`).join('')}</select><span>${ui.palettes.map((p) => `<i class="${s.palette === p.id && !s.tint ? 'on' : ''}" data-p="${p.id}" title="${p.uz}" style="background:linear-gradient(135deg,${p.p} 50%,${p.bg} 50%)"></i>`).join('')}</span></div>` : ''}`; }
    box.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.tagName === 'BUTTON') { open = !open; draw(); } if (e.target.dataset.p) set({ palette: e.target.dataset.p, tint: '' }); });
    box.addEventListener('change', (e) => set({ [e.target.dataset.k]: e.target.value, ...(e.target.dataset.k === 'ui' ? { palette: 'p1', tint: '' } : {}) }));
    const saved = (() => { try { return JSON.parse(localStorage.getItem('ui-demo') || 'null'); } catch (_) { return null; } })();
    const asked = params.get('ui'); if (asked) set({ ui: asked, home: params.get('home') || '', palette: params.get('palette') || 'p1', tint: params.get('tint') || '' }); else if (saved) set(saved); else draw();
  }, 120);
})();
