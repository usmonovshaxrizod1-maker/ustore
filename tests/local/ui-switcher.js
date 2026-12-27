/* Mahalliy namuna: mijoz sahifasida "Do'koningizni yasab ko'ring" oynasini yoqadi (ustore-try.js).
   ?ui=glass&home=sahna&palette=p2&tint=%23ff8800 bilan ochilsa, o'sha ko'rinishdan boshlanadi. */
(() => {
  const q = new URLSearchParams(location.search), css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = '/ustore-try.css'; js.src = '/ustore-try.js';
  js.onload = () => { const wait = setInterval(() => { if (!window.UBuyer || !document.querySelector('.u-page')) return; clearInterval(wait); window.uiDemo = UTry.set; UTry.start(q.get('ui') ? { ui: q.get('ui'), home: q.get('home') || '', palette: q.get('palette') || 'p1', tint: q.get('tint') || '' } : null); if (q.get('sinov') === '1') UTry.open(); }, 120); };
  document.head.append(css, js);
})();
