/* UStorE admin: do'kon manzili. Egasi domenini yozadi, domen olgan saytida bir-ikki qatorni almashtiradi;
   qolganini (tekshirish, xavfsizlik sertifikati, asosiy qilish) biz o'zimiz qilamiz va tayyor bo'lganda xabar beramiz. */
window.UDomain = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => escapeHtml(String(v ?? '')), icon = (n) => `<i data-lucide="${n}"></i>`;
  // Domen sotiladigan saytlarda kerakli joy qanday nomlanadi.
  const SELLERS = {
    eskiz: ['Eskiz', 'eskiz.uz'], ahost: ['Ahost', 'ahost.uz'], webname: ['Webname', 'webname.uz'], other: [null, null],
  };
  let items = [], nsReady = false, target = null, seller = 'eskiz', timer = 0, host = null, busy = '', note = '', loaded = false, failed = false;

  const ERRORS = {
    invalid_hostname: ['Domen nomi noto‘g‘ri. Masalan: dokonim.uz', 'Неверный домен. Например: dokonim.uz'], hostname_taken: ['Bu domen boshqa do‘konga ulangan', 'Домен подключён к другому магазину'],
    reserved_hostname: ['Bu nomni olib bo‘lmaydi', 'Это имя недоступно'], domain_needs_support: ['Bu domen avval ulangan. Yordamga yozing, biz ulab beramiz', 'Домен уже подключали. Напишите в поддержку, мы подключим'],
    domain_operation_busy: ['Hozir tekshirilyapti, biroz kuting', 'Уже проверяется, подождите'], domain_provider_unavailable: ['Hozircha ulab bo‘lmaydi. Yordamga yozing', 'Сейчас подключить нельзя. Напишите в поддержку'],
    slug_taken: ['Bu nom band', 'Имя занято'], invalid_slug: ['3–40 ta lotin harfi yoki raqam', '3–40 латинских букв или цифр'], reserved_slug: ['Bu nomni olib bo‘lmaydi', 'Это имя недоступно'],
  };
  const errorText = (code) => { const key = Object.keys(ERRORS).find((k) => String(code || '').includes(k)); return key ? say(...ERRORS[key]) : say('Bo‘lmadi. Qayta urinib ko‘ring', 'Не получилось. Попробуйте ещё раз'); };
  const sub = () => items.find((d) => d.kind === 'SUBDOMAIN');
  const own = () => items.filter((d) => d.kind === 'CUSTOM' && d.status !== 'REMOVING');
  const base = () => (sub()?.hostname || '').split('.').slice(1).join('.') || 'ustr.uz';
  // Yozilgan har qanday ko'rinishdan ("https://Dokonim.uz/") domenning o'zi olinadi.
  const clean = (v) => String(v || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, '').replace(/\s+/g, '');
  const isRoot = (h) => { const parts = h.replace(/^www\./, '').split('.'); return parts.length === 2 || (parts.length === 3 && /^(com|co|org|net|gov)$/.test(parts[1])); };

  async function call(action, payload = {}) { const r = await callApi(action, payload); if (r?.error) throw new Error(r.error); return r; }
  async function load() {
    try {
      const r = await call('domains_list'); items = r.items || []; nsReady = !!r.nameserversReady; failed = false; loaded = true;
      if (own().some((d) => d.status === 'ACTIVE')) target = await call('domains_get_mini_app_target').then((x) => x.target, () => null);
    } catch (_) { failed = !loaded; }
    draw(); wait();
  }
  // Oyna ochiq turganda o'zi tekshirib turadi; yopilsa serverdagi navbatchi davom ettiradi.
  function wait() {
    clearTimeout(timer);
    if (!host?.isConnected || !own().some((d) => ['PENDING_DNS', 'VERIFYING', 'PENDING_TLS', 'DRAFT'].includes(d.status))) return;
    timer = setTimeout(async () => { if (!host?.isConnected) return; if (!doc.hidden && !busy) await check(own().find((d) => d.status !== 'ACTIVE')?.id, true); wait(); }, 20000);
  }
  async function check(id, quiet) {
    if (!id) return;
    if (!quiet) { busy = 'check'; draw(); }
    note = '';
    try {
      const { domain } = await call('domains_verify', { domainId: id }), was = items.find((d) => d.id === id)?.status;
      items = items.map((d) => (d.id === id ? domain : d));
      if (domain.status === 'ACTIVE' && was !== 'ACTIVE') { await call('domains_set_primary', { domainId: id }).catch(() => null); showActionToast(say('Domeningiz ulandi', 'Домен подключён'), 'success', 3000); return load(); }
      if (!quiet && domain.dnsStatus !== 'VERIFIED') note = say('Hali ko‘rinmayapti. O‘zgarish 10 daqiqadan bir kungacha yetib keladi.', 'Пока не видно. Изменения доходят от 10 минут до суток.');
    } catch (e) { if (!quiet) note = errorText(e.message); }
    busy = ''; draw();
  }

  const copyRow = (label, value) => `<div class="dm-copy"><span><small>${esc(label)}</small><b>${esc(value)}</b></span><button type="button" data-dm="copy" data-v="${esc(value)}" aria-label="${say('Nusxa olish', 'Копировать')}">${icon('copy')}</button></div>`;
  function stepsHtml(d) {
    const [name, site] = SELLERS[seller], ns = d.mode === 'NS', rows = d.dnsRecords || [];
    const cname = rows.find((r) => r.type === 'CNAME' && r.purpose === 'ROUTING') || rows[0], label = d.hostname.split('.')[0];
    const where = ns ? say('Domen sozlamasidan «NS serverlar» (DNS serverlar) bo‘limini oching', 'В настройках домена откройте «NS-серверы» (DNS-серверы)') : say('Domen sozlamasidan «DNS yozuvlar» bo‘limini oching', 'В настройках домена откройте «DNS-записи»');
    const put = !rows.length ? `<p class="dm-soft">${say('Tayyorlanmoqda…', 'Готовим…')}</p>`
      : ns ? rows.map((r, i) => copyRow(`NS ${i + 1}`, r.value)).join('')
        : copyRow(say('Turi', 'Тип'), cname.type) + copyRow(say('Nomi', 'Имя'), label) + copyRow(say('Qiymati', 'Значение'), cname.value);
    const stage = d.dnsStatus === 'VERIFIED' ? 2 : 1, dots = [say('Qator', 'Запись'), say('Xavfsizlik', 'Защита'), say('Tayyor', 'Готово')];
    return `<section class="dm-card dm-wait"><header><b>${esc(d.hostname)}</b><button type="button" class="dm-more" data-dm="remove" data-id="${esc(d.id)}" aria-label="${say('Bekor qilish', 'Отменить')}">${icon('x')}</button></header>
      <div class="dm-dots" aria-label="${esc(dots[stage - 1])}">${dots.map((t, i) => `<span class="${i + 1 < stage ? 'is-done' : i + 1 === stage ? 'is-now' : ''}"><i></i>${esc(t)}</span>`).join('')}</div>
      ${stage === 2 ? `<p class="dm-soft">${say('Qator topildi. Xavfsizlik sertifikati tayyorlanyapti, bir necha daqiqa.', 'Запись найдена. Готовим сертификат, несколько минут.')}</p>` : `
      <div class="dm-sellers" role="radiogroup" aria-label="${say('Domenni qayerdan olgansiz', 'Где куплен домен')}">${Object.entries(SELLERS).map(([k, v]) => `<button type="button" role="radio" aria-checked="${k === seller}" data-dm="seller" data-k="${k}">${esc(v[0] || say('Boshqa', 'Другой'))}</button>`).join('')}</div>
      <ol class="dm-steps"><li>${site ? `<button type="button" class="dm-link" data-dm="open" data-v="https://${site}">${esc(site)} ${icon('external-link')}</button> ${say('saytiga kiring', '— войдите в кабинет')}` : say('Domen olgan saytingizga kiring', 'Войдите на сайт, где куплен домен')}</li>
        <li>${where}</li><li>${ns ? say('Eskisini o‘chirib, shu ikkitasini qo‘ying', 'Удалите старые и вставьте эти два') : say('Yangi yozuv qo‘shing', 'Добавьте запись')}<div class="dm-copies">${put}</div></li></ol>
      ${ns || !d.hostname.startsWith('www.') ? '' : `<p class="dm-soft">${say(`Faqat ${esc(d.hostname)} ochiladi. Domeningiz www siz ham ochilishi uchun o‘sha saytda yo‘naltirish (redirect) qo‘ying.`, `Откроется только ${esc(d.hostname)}. Чтобы работало и без www, включите там переадресацию.`)}</p>`}`}
      ${note ? `<p class="dm-note" role="status">${esc(note)}</p>` : ''}
      <button type="button" class="gd-save" data-dm="check" data-id="${esc(d.id)}" ${busy ? 'disabled' : ''}>${busy === 'check' ? say('Tekshirilmoqda…', 'Проверяем…') : stage === 2 ? say('Tekshirish', 'Проверить') : say('Qo‘ydim, tekshiring', 'Готово, проверьте')}</button>
      <p class="dm-soft dm-mid">${say('Kutib o‘tirmang: ulansa Telegramga yozamiz', 'Не ждите: напишем в Telegram, когда подключится')}</p></section>`;
  }
  const readyHtml = (d) => `<section class="dm-card"><header><span class="dm-ok">${icon('check')}</span><b>${esc(d.hostname)}</b></header>
      <div class="dm-row"><button type="button" class="gd-quiet" data-dm="open" data-v="https://${esc(d.hostname)}">${icon('external-link')}${say('Ochish', 'Открыть')}</button><button type="button" class="gd-quiet" data-dm="copy" data-v="https://${esc(d.hostname)}">${icon('copy')}${say('Nusxa', 'Копия')}</button><button type="button" class="gd-quiet is-red" data-dm="remove" data-id="${esc(d.id)}">${icon('unplug')}${say('Uzish', 'Отключить')}</button></div>
      ${target?.customDomainSwitchEnabled ? `<label class="dm-switch"><span>${say('Botdagi tugma ham shu domenni ochsin', 'Кнопка в боте тоже открывает этот домен')}</span><input type="checkbox" data-dm-target="${esc(d.id)}" ${String(target.domainId) === String(d.id) ? 'checked' : ''}></label>` : ''}</section>`;
  function html() {
    if (failed) return `<div class="dm"><section class="dm-card dm-mid"><p>${say('Yuklanmadi', 'Не загрузилось')}</p><button type="button" class="gd-save" data-dm="reload">${say('Qayta urinish', 'Повторить')}</button></section></div>`;
    if (!loaded) return `<div class="dm"><section class="dm-card dm-ghost"></section><section class="dm-card dm-ghost"></section></div>`;
    const s = sub(), mine = own();
    return `<div class="dm">${mine.map((d) => (d.status === 'ACTIVE' ? readyHtml(d) : stepsHtml(d))).join('')}
      ${mine.length ? '' : `<section class="dm-card"><h3>${say('O‘z domeningiz bormi?', 'Есть свой домен?')}</h3><form data-dm-form><label class="gd-field"><input name="host" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="dokonim.uz" aria-label="${say('Domen', 'Домен')}"></label><button class="gd-save" ${busy ? 'disabled' : ''}>${busy === 'add' ? say('Ulanmoqda…', 'Подключаем…') : say('Ulash', 'Подключить')}</button></form>${note ? `<p class="dm-note" role="alert">${esc(note)}</p>` : ''}</section>
      <button type="button" class="dm-card dm-buy" data-dm="buy"><span class="dm-buy-icon">${icon('globe-2')}</span><span><b>${say('Domeningiz yo‘qmi?', 'Нет домена?')}</b><small>${say('Sotib olib, o‘zimiz ulab beramiz', 'Купим и подключим сами')}</small></span>${icon('chevron-right')}</button>`}
      ${s ? `<section class="dm-card dm-free"><small>${say('Bepul manzil', 'Бесплатный адрес')}</small><header><b>${esc(s.hostname)}</b><button type="button" class="dm-more" data-dm="rename" aria-label="${say('O‘zgartirish', 'Изменить')}">${icon('pencil')}</button></header><div class="dm-row"><button type="button" class="gd-quiet" data-dm="open" data-v="https://${esc(s.hostname)}">${icon('external-link')}${say('Ochish', 'Открыть')}</button><button type="button" class="gd-quiet" data-dm="copy" data-v="https://${esc(s.hostname)}">${icon('copy')}${say('Nusxa', 'Копия')}</button></div></section>` : ''}</div>`;
  }
  function draw() { if (!host?.isConnected) return; const typed = host.querySelector('[name=host]')?.value; host.innerHTML = html(); const input = host.querySelector('[name=host]'); if (input && typed) input.value = typed; safeCreateIcons(); }

  async function add(value) {
    const name = clean(value);
    if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/.test(name)) { note = errorText('invalid_hostname'); return draw(); }
    // NS yo'li faqat asosiy domen uchun; u yoqilmagan bo'lsa www manzili bitta qator bilan ulanadi.
    const viaNs = nsReady && isRoot(name), hostname = viaNs ? name.replace(/^www\./, '') : isRoot(name) && !name.startsWith('www.') ? `www.${name}` : name;
    busy = 'add'; note = ''; draw();
    try {
      const { domain } = await call('domains_add', viaNs ? { hostname, mode: 'NS' } : { hostname });
      items = [...items, domain];
      try { const r = await call('domains_verify', { domainId: domain.id }); items = items.map((d) => (d.id === domain.id ? r.domain : d)); }
      catch (e) {
        note = errorText(e.message);
        if (/needs_support|provider_unavailable|capability/.test(e.message)) { await call('domains_remove', { domainId: domain.id }).catch(() => null); items = items.filter((d) => d.id !== domain.id); }
      }
    } catch (e) { note = errorText(e.message); }
    busy = ''; draw(); wait();
  }
  function rename() {
    const now = sub().hostname.split('.')[0];
    const el = UGoods.sheet(say('Bepul manzil', 'Бесплатный адрес'), `<label class="gd-field"><span>${say('Yangi nom', 'Новое имя')}</span><span class="dm-slug"><input value="${esc(now)}" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="40"><em>.${esc(base())}</em></span></label><p class="dm-soft">${say('Eski havola ishlamay qoladi', 'Старая ссылка перестанет работать')}</p><p class="dm-note" hidden></p><button type="button" class="gd-save">${say('Saqlash', 'Сохранить')}</button>`);
    el.querySelector('.gd-save').onclick = async (e) => {
      const slug = clean(el.querySelector('input').value), warn = el.querySelector('.dm-note');
      if (slug === now) return UGoods.closeSheet();
      if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) { warn.hidden = false; warn.textContent = errorText('invalid_slug'); return; }
      e.target.disabled = true;
      try { const { domain } = await call('domains_change_slug', { slug }); items = items.map((d) => (d.kind === 'SUBDOMAIN' ? domain : d)); UGoods.closeSheet(); draw(); showActionToast(say('Saqlandi', 'Сохранено'), 'success', 1800); }
      catch (err) { warn.hidden = false; warn.textContent = errorText(err.message); e.target.disabled = false; }
    };
  }
  async function remove(id) {
    const d = items.find((x) => x.id === id); if (!d) return;
    const live = d.status === 'ACTIVE';
    if (!(await fcConfirm(live ? say('Domen uzilsinmi?', 'Отключить домен?') : say('Ulash bekor qilinsinmi?', 'Отменить подключение?'), live ? say(`${d.hostname} do‘konni ochmay qoladi. Bepul manzil ishlayveradi.`, `${d.hostname} перестанет открывать магазин. Бесплатный адрес останется.`) : d.hostname))) return;
    try { await call('domains_remove', { domainId: id }); items = items.filter((x) => x.id !== id); note = ''; draw(); } catch (e) { showActionToast(errorText(e.message), 'error', 3000); }
  }
  async function pointBot(input) {
    try { target = { ...target, ...(await call('domains_set_mini_app_target', { domainId: input.checked ? input.dataset.dmTarget : null, confirm: true })).target }; showActionToast(say('Saqlandi', 'Сохранено'), 'success', 1800); }
    catch (e) { input.checked = !input.checked; showActionToast(errorText(e.message), 'error', 2500); }
  }
  const go = (url) => { if (tg?.openLink && tg.initData) tg.openLink(url); else window.open(url, '_blank', 'noopener'); };

  function mount(el) {
    host = el; note = ''; busy = '';
    el.addEventListener('submit', (e) => { e.preventDefault(); add(e.target.host.value); });
    el.addEventListener('change', (e) => { if (e.target.dataset.dmTarget) pointBot(e.target); });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-dm]'); if (!b) return; const { dm, v, k, id } = b.dataset;
      if (dm === 'copy') { const ok = await copyTextToClipboard(v); showActionToast(ok ? say('Nusxa olindi', 'Скопировано') : say('Nusxa olinmadi', 'Не скопировано'), ok ? 'success' : 'error', 1400); }
      else if (dm === 'open') go(v); else if (dm === 'seller') { seller = k; draw(); } else if (dm === 'check') check(id);
      else if (dm === 'remove') remove(id); else if (dm === 'rename') rename(); else if (dm === 'buy') openSubscriptionPayment(); else if (dm === 'reload') { failed = false; draw(); load(); }
    });
    draw(); load();
  }
  return { mount, clean, isRoot, errorText };
})();
