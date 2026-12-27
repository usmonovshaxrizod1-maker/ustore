/* Mahalliy namuna: mijoz sahifasida "Do'koningizni yasab ko'ring" oynasini yoqadi (ustore-try.js).
   ?ui=glass&home=sahna&palette=p2&tint=%23ff8800 bilan ochilsa, o'sha ko'rinishdan boshlanadi. */
(() => {
  const q = new URLSearchParams(location.search), first = q.get('ui') ? { ui: q.get('ui'), home: q.get('home') || '', palette: q.get('palette') || 'p1', tint: q.get('tint') || '' } : null;
  const load = () => { const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = '/ustore-try.css'; js.src = '/ustore-try.js'; js.onload = () => UTry.start(first); document.head.append(css, js); };
  let asked = false;
  const wait = setInterval(() => {
    if (!window.UBuyer || !document.querySelector('.u-page')) return;
    // Namuna do'konda oynani ustore-demo.js o'zi ochadi, saytdagidek.
    if (!document.getElementById('ustore-try')) { if (!window.UDemo?.on && !asked) { asked = true; load(); } return; }
    clearInterval(wait); window.uiDemo = UTry.set; if (first && !asked) UTry.set(first); if (q.get('sinov') === '1') UTry.open();
  }, 120);
})();
