/* UStorE admin: ko'p tovarni birdan kiritish. Matn (AI javobi, oddiy ro'yxat,
   Telegram postlari) yoki Telegram'dan saqlangan papka o'qiladi, oldindan
   ko'rsatiladi, tuzatiladi va saqlanadi. Narx hech qachon to'qib yozilmaydi. */
window.UPaste = (() => {
  'use strict';
  const doc = document;
  const say = (uz, ru) => tr(uz, ru);
  const norm = (v) => window.ULex.clean(v);

  /* ---------- O'qish ---------- */

  // "120 000 so'm", "120,000", "120k", "1.2 mln". Dollar o'girilmaydi.
  function moneyIn(text) {
    const s = String(text || '').toLowerCase().replace(/\u00a0/g, ' ');
    if (/[$€]|\busd\b|у\.?\s?е\.?/.test(s)) return 0;
    const m = s.match(/(\d{1,3}(?:[ .,']\d{3})+|\d+(?:[.,]\d+)?)\s*(mln|млн|million|миллион|ming|минг|тыс|k\b|к\b)?/);
    if (!m) return 0;
    const grouped = /^\d{1,3}(?:[ .,']\d{3})+$/.test(m[1]);
    const n = Number(grouped ? m[1].replace(/[ .,']/g, '') : m[1].replace(',', '.'));
    return Math.round(n * (/mln|млн|mill|милл/.test(m[2] || '') ? 1e6 : m[2] ? 1e3 : 1));
  }
  const PRICE_LINE = /(narx|цена|стоимость|price|so['‘’ʻ`]?m|сум|uzs|💰|💵)/iu;
  const NOISE = /(https?:|t\.me\/|@\w{4,}|\+?998[\s\d()-]{7,}|tel\s*:|тел\s*:|murojaat|buyurtma uchun|для заказа|manzil|адрес|#\p{L})/iu;
  const strip = (s) => String(s || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ').replace(/^[\s\-–—•*·✓✔▪️]+|^\d{1,3}[.)]\s+/gu, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
  const attrsOf = (text) => { const out = {}; for (const part of String(text || '').split(/[;\n]+/)) { const at = part.indexOf(':'); if (at > 0) { const k = part.slice(0, at).trim(), v = part.slice(at + 1).trim(); if (k && v && k.length <= 40) out[k] = v.slice(0, 120); } } return out; };
  const pathOf = (text) => String(text || '').split(/\s*(?:>|›|→|\/)\s*/).map(strip).filter(Boolean).slice(0, 3);

  function parseTable(lines) {
    const rows = [];
    for (const raw of lines) {
      const line = raw.trim().replace(/^\||\|$/g, '');
      if (!line.includes('|') || /^[\s|:-]+$/.test(line)) continue;
      const c = line.split('|').map((x) => x.trim());
      if (/^(katalog|каталог|категория)/i.test(c[0]) && /^(nomi?|name|название|наименование)$/i.test(c[1])) continue;
      if (c.length < 2 || !c[1]) continue;
      rows.push({ path: pathOf(c[0]), name: strip(c[1]), price: moneyIn(c[2]), stock: Math.round(Number(String(c[3] || '').replace(/\D/g, ''))) || 0, desc: (c[4] || '').replace(/<br\s*\/?>/gi, '\n'), attrs: attrsOf(c[5]) });
    }
    return rows;
  }
  function parsePost(text) {
    const lines = String(text || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const at = lines.findIndex((l) => PRICE_LINE.test(l) && moneyIn(l) >= 500);
    if (at < 0) return null;
    const useful = lines.map(strip), name = useful.find((l, i) => i !== at && l && !NOISE.test(lines[i])) || strip(lines[at].replace(/[-–—:]?\s*(?:narxi?|цена)?\s*:?\s*\d[\d .,']*.*$/iu, ''));
    if (!name || name.length < 2) return null;
    const priceText = lines[at].replace(/^.*?(?:narxi?|цена|price)\s*:?/iu, '');
    const desc = lines.filter((l, i) => i !== at && !NOISE.test(l) && strip(l) !== name).map(strip).filter(Boolean).join('\n');
    return { path: [], name: name.slice(0, 250), price: moneyIn(priceText), stock: 0, desc, attrs: {} };
  }
  // Oddiy ro'yxat: har qatorda bitta tovar, oxirida narx bo'lsa olinadi.
  function parseLine(raw) {
    const line = strip(raw);
    if (!line || line.length < 2 || NOISE.test(raw)) return null;
    const m = line.match(/^(.*?\p{L}.*?)\s*(?:[-–—:=\t]|\s)\s*(\d{1,3}(?:[ .,']\d{3})+|\d{4,}|\d+(?:[.,]\d+)?\s*(?:mln|млн|ming|минг|тыс|k|к))\s*(?:so['‘’ʻ`]?m|сум|uzs)?\s*$/iu);
    return m ? { path: [], name: m[1].replace(/[\s\-–—:]+$/, '').trim(), price: moneyIn(m[2]), stock: 0, desc: '', attrs: {} } : { path: [], name: line.slice(0, 250), price: 0, stock: 0, desc: '', attrs: {} };
  }
  function parse(text) {
    const source = String(text || '').replace(/\r/g, '').replace(/^```.*$/gm, ''), lines = source.split('\n');
    const table = lines.filter((l) => (l.match(/\|/g) || []).length >= 1).length;
    let rows;
    if (table && table >= lines.filter((l) => l.trim()).length * 0.4) rows = parseTable(lines);
    else {
      const blocks = source.split(/\n\s*\n+/).filter((b) => b.trim()), many = blocks.filter((b) => b.trim().includes('\n'));
      // Post: bir bo'lakda bitta narx. Bir bo'lakda ko'p narx bo'lsa bu oddiy ro'yxat.
      const listy = blocks.some((b) => b.split('\n').filter((l) => parseLine(l)?.price >= 500 && !/^\W*(?:narx|цена)/iu.test(l.trim())).length > 1);
      const posts = !listy && many.length && many.length >= blocks.length / 2 ? blocks.map(parsePost) : [];
      rows = posts.filter(Boolean).length ? posts : lines.map(parseLine);
    }
    const seen = new Set();
    return rows.filter((r) => r?.name && !seen.has(norm(r.name)) && seen.add(norm(r.name))).slice(0, 1000);
  }

  /* ---------- Kataloglarni joylash ---------- */

  const catPath = (id) => window.UGoods.pathOf(id);
  const findPath = (path) => { let parent = null; for (const name of path) { const c = categories.find((x) => (x.parentId || null) === parent && [x.name, x.nameRu].some((n) => n && norm(n) === norm(name))); if (!c) return null; parent = c.id; } return parent; };
  // Avval do'kondagi kataloglar, keyin lug'at. Mayda bo'laklar yuqoriga qo'shiladi.
  function place(rows) {
    for (const r of rows) {
      if (r.fixed) continue;
      if (r.path.length && !findPath(r.path)) {
        const last = r.path.at(-1), same = categories.filter((c) => [c.name, c.nameRu].some((n) => n && norm(n) === norm(last)));
        if (same.length === 1) r.path = catPath(same[0].id);
      }
      if (!r.path.length) { const g = window.ULex.categoryFor(r.name, categories, products); if (g) r.path = g.sure ? catPath(g.id) : g.path; }
      if (!Object.keys(r.attrs).length) r.attrs = window.ULex.valuesIn(r.name);
    }
    for (const [depth, least] of [[3, 15], [2, 3]]) {
      const count = new Map(), key = (r) => r.path.map(norm).join('>');
      rows.forEach((r) => { if (r.path.length === depth) count.set(key(r), (count.get(key(r)) || 0) + 1); });
      rows.forEach((r) => { if (!r.fixed && r.path.length === depth && !findPath(r.path) && count.get(key(r)) < least) r.path = r.path.slice(0, -1); });
    }
    return rows;
  }

  /* ---------- Telegram papkasi ---------- */

  async function readExport(files) {
    const byPath = new Map(files.map((f) => [(f.webkitRelativePath || f.name).split('/').slice(f.webkitRelativePath ? 1 : 0).join('/'), f]));
    const json = files.find((f) => f.name === 'result.json'), pages = files.filter((f) => /^messages\d*\.html$/.test(f.name)), posts = [];
    if (json) {
      for (const m of JSON.parse(await json.text()).messages || []) {
        const text = Array.isArray(m.text) ? m.text.map((x) => (typeof x === 'string' ? x : x.text || '')).join('') : m.text;
        posts.push({ text, photo: m.photo, at: Number(m.date_unixtime) || 0 });
      }
    } else {
      for (const page of pages) {
        const html = new DOMParser().parseFromString(await page.text(), 'text/html');
        for (const el of html.querySelectorAll('.message.default')) { const t = el.querySelector('.text'); t?.querySelectorAll('br').forEach((b) => b.replaceWith('\n')); posts.push({ text: t?.textContent || '', photo: el.querySelector('.photo_wrap')?.getAttribute('href') || null, at: 0 }); }
      }
    }
    // Albom: rasmlar ketma-ket, matn faqat bittasida bo'ladi.
    const rows = []; let last = null, loose = [];
    for (const p of posts) {
      const photo = p.photo && byPath.get(p.photo), row = p.text?.trim() ? parsePost(p.text) : null;
      if (row) { row.files = [...loose, photo].filter(Boolean).slice(0, 3); rows.push(row); last = { row, at: p.at }; loose = []; }
      else if (photo && !p.text?.trim() && last && p.at - last.at <= 2 && last.row.files.length < 3) last.row.files.push(photo);
      else if (photo && !p.text?.trim()) loose = [...loose, photo].slice(-2);
      else { last = null; loose = []; }
    }
    const newest = new Map(); // bitta tovar bir necha marta yozilgan bo'lsa oxirgisi olinadi
    rows.forEach((r) => newest.set(norm(r.name), r));
    return [...newest.values()].slice(0, 1000);
  }

  /* ---------- AI buyrug'i ---------- */

  function prompt(names, fill) {
    const cats = categories.map((c) => catPath(c.id).join(' > ')).slice(0, 150);
    return `Sen onlayn do'kon uchun tovar ro'yxatini tayyorlaysan. Javobing faqat jadval qatorlari bo'lsin, boshqa hech narsa yozma.

Har bir tovar bitta qator, ustunlar | bilan ajratilsin:
Katalog > Ichki katalog | Nomi | Narx | Soni | Tavsif | Xususiyatlar

Qoidalar:
1. Narx va sonini men bergan bo'lsam yoz, bermagan bo'lsam bo'sh qoldir. Hech qachon o'zing to'qima.
2. Nomini men yozganday qoldir.
3. Tavsif: 2–3 qisqa gap, o'zbekcha. Bilmagan narsangni yozma, davolaydi deb va'da berma.
4. Xususiyatlar "nomi: qiymati" ko'rinishida, nuqtali vergul bilan: Og'irligi: 2 kg; Ta'mi: Shokolad. Faqat aniq bilganingni yoz.
5. Kataloglar keng bo'lsin: ustida umumiy nom (masalan Sport ozuqalari), ichida turlari (Protein, Kreatin). 1–2 ta tovar uchun alohida katalog ochma. Uchinchi daraja faqat 15 tadan ko'p tovar bo'lsa.
${cats.length ? `6. Avval do'kondagi kataloglardan foydalan:\n${cats.join('\n')}\n` : ''}
${fill ? "Bu tovarlar do'konda bor. Nomini o'zgartirma, faqat katalog, tavsif va xususiyatini to'ldir:" : 'Mana tovarlarim:'}
${names.join('\n') || '(shu yerga tovarlaringizni yozing yoki rasmini qo‘shing)'}`;
  }

  /* ---------- Oyna ---------- */

  let rows = [], mode = 'new', el = null;
  const poor = () => products.filter((p) => !p.desc || p.desc === p.name || !p.categoryId);

  function open(startMode = 'new') {
    if (!canManageProducts()) return;
    mode = startMode; rows = [];
    doc.getElementById('gd-edit')?.remove();
    el = doc.createElement('div');
    el.id = 'gd-edit'; el.className = 'gp';
    const lack = poor().length;
    el.innerHTML = `<div class="gd-scrim" data-gp="close"></div><div class="gd-panel" role="dialog" aria-modal="true">
      <header><button type="button" data-gp="close" aria-label="${say('Yopish', 'Закрыть')}"><i data-lucide="x"></i></button><h3>${say('Ko‘p tovar kiritish', 'Много товаров')}</h3><span></span></header>
      <div class="gd-fields">
        ${lack ? `<div class="gp-tabs" role="tablist"><button type="button" role="tab" data-gp="mode" data-mode="new">${say('Yangi tovarlar', 'Новые')}</button><button type="button" role="tab" data-gp="mode" data-mode="fill">${say('Borini to‘ldirish', 'Дополнить')} · ${lack}</button></div>` : ''}
        <label class="gd-field"><span class="gp-label"></span><textarea rows="7" id="gp-text" spellcheck="false"></textarea></label>
        <div class="gp-ways"><button type="button" data-gp="ai"><i data-lucide="sparkles"></i><span><b>${say('AI yozib bersin', 'Пусть напишет ИИ')}</b><small>${say('Buyruqni nusxalash', 'Скопировать запрос')}</small></span></button>
          <button type="button" data-gp="tg"><i data-lucide="send"></i><span><b>${say('Telegram kanaldan', 'Из Telegram-канала')}</b><small>${say('Saqlangan papka', 'Папка экспорта')}</small></span></button></div>
        <div class="gp-guide" hidden></div>
        <div class="gp-view"></div>
      </div>
      <footer hidden><button type="button" class="gd-save" data-gp="save"></button></footer>
      <input type="file" id="gp-folder" webkitdirectory multiple hidden></div>`;
    doc.body.appendChild(el); doc.documentElement.classList.add('gd-lock');
    let timer = null;
    el.querySelector('#gp-text').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { rows = place(parse(e.target.value)); if (mode === 'fill') link(); view(); }, 220); });
    el.querySelector('#gp-folder').addEventListener('change', async (e) => {
      const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
      try { rows = place(await readExport(files)); if (!rows.length) showActionToast(say('Narxi yozilgan post topilmadi', 'Посты с ценой не найдены'), 'error', 2600); view(); }
      catch (err) { console.error(err); showActionToast(say('Papka o‘qilmadi', 'Папка не прочитана'), 'error', 2400); }
    });
    el.addEventListener('click', onClick); el.addEventListener('change', onEdit);
    paintMode(); safeCreateIcons();
    requestAnimationFrame(() => el.classList.add('is-open'));
  }
  function close() { el?.remove(); el = null; doc.documentElement.classList.remove('gd-lock'); }
  function paintMode() {
    el.querySelectorAll('[data-mode]').forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
    el.querySelector('.gp-label').textContent = mode === 'fill' ? say('AI javobi', 'Ответ ИИ') : say('Ro‘yxat yoki AI javobi', 'Список или ответ ИИ');
    el.querySelector('#gp-text').placeholder = mode === 'fill' ? say('AI javobini shu yerga tashlang', 'Вставьте ответ ИИ') : say('Oq futbolka 120 000\nQora shim 240 000', 'Белая футболка 120 000\nЧёрные брюки 240 000');
    el.querySelector('[data-gp="tg"]').hidden = mode === 'fill' || matchMedia('(pointer:coarse)').matches;
    el.querySelector('.gp-guide').hidden = true;
  }
  // To'ldirish: javobdagi nom do'kondagi tovarga mos kelgani olinadi.
  function link() { const map = new Map(products.map((p) => [norm(p.name), p])); rows = rows.map((r) => ({ ...r, product: map.get(norm(r.name)) })).filter((r) => r.product); }

  function view() {
    const host = el.querySelector('.gp-view'), foot = el.querySelector('footer'), groups = new Map();
    rows.forEach((r, i) => { const k = r.path.join(' › '); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
    const known = new Set(products.map((p) => norm(p.name))), noPrice = mode === 'new' ? rows.filter((r) => !r.price).length : 0;
    host.innerHTML = rows.length ? `<p class="gp-sum"><b>${rows.length}</b> ${say('tovar', 'товаров')} · <b>${groups.size}</b> ${say('katalog', 'каталогов')}${noPrice ? ` · ${noPrice} ${say('tasi narxsiz, yashirin turadi', 'без цены, будут скрыты')}` : ''}</p>
      ${[...groups].sort((a, b) => a[0].localeCompare(b[0])).map(([k, ids]) => `<details class="gd-fold" ${groups.size <= 6 ? 'open' : ''}><summary><span>${escapeHtml(k || say('Katalogsiz', 'Без каталога'))}</span>${k && !findPath(rows[ids[0]].path) ? `<small>${say('yangi', 'новый')}</small>` : ''}<small>${ids.length}</small></summary><button type="button" class="gd-quiet" data-gp="cat" data-ids="${ids.join(',')}">${say('Boshqa katalogga', 'В другой каталог')}</button>
        ${ids.map((i) => { const r = rows[i]; return `<div class="gp-row${mode === 'new' && known.has(norm(r.name)) ? ' is-twin' : ''}" data-i="${i}">${r.files?.length ? `<em><i data-lucide="image"></i>${r.files.length}</em>` : ''}<input data-f="name" value="${escapeHtml(r.name)}" aria-label="${say('Nomi', 'Название')}" ${mode === 'fill' ? 'readonly' : ''}>${mode === 'new' ? `<input data-f="price" inputmode="numeric" value="${r.price ? window.UGoods.spaced(r.price) : ''}" placeholder="${say('Narx', 'Цена')}" aria-label="${say('Narx', 'Цена')}"><input data-f="stock" inputmode="numeric" value="${r.stock || ''}" placeholder="${say('Soni', 'Кол-во')}" aria-label="${say('Soni', 'Кол-во')}">` : ''}<button type="button" data-gp="drop" aria-label="${say('Olib tashlash', 'Убрать')}"><i data-lucide="x"></i></button>${mode === 'new' && known.has(norm(r.name)) ? `<small>${say('Do‘konda bor', 'Уже есть')}</small>` : ''}</div>`; }).join('')}</details>`).join('')}`
      : (el.querySelector('#gp-text').value.trim() ? `<p class="gp-sum">${say('Tovar topilmadi', 'Товары не найдены')}</p>` : '');
    foot.hidden = !rows.length;
    foot.querySelector('button').textContent = `${rows.length} ${mode === 'fill' ? say('tasini to‘ldirish', 'дополнить') : say('tovarni saqlash', 'сохранить')}`;
    safeCreateIcons();
  }
  function onEdit(e) {
    const f = e.target.dataset?.f; if (!f) return;
    const r = rows[Number(e.target.closest('[data-i]').dataset.i)];
    if (f === 'name') r.name = e.target.value.trim(); else r[f] = Number(e.target.value.replace(/\D/g, '')) || 0;
    if (f === 'price') view();
  }
  async function onClick(e) {
    const b = e.target.closest('[data-gp]'); if (!b) return;
    const act = b.dataset.gp;
    if (act === 'close') { if (rows.length && !(await fcConfirm(say('Yopilsinmi?', 'Закрыть?'), say('Ro‘yxat saqlanmaydi.', 'Список не сохранится.')))) return; close(); }
    else if (act === 'mode') { mode = b.dataset.mode; rows = []; el.querySelector('#gp-text').value = ''; paintMode(); view(); }
    else if (act === 'drop') { rows.splice(Number(b.closest('[data-i]').dataset.i), 1); view(); }
    else if (act === 'cat') { const ids = b.dataset.ids.split(',').map(Number); window.UGoods.pickCategory(say('Katalog', 'Каталог'), null, (id) => { ids.forEach((i) => { rows[i].path = id ? catPath(id) : []; rows[i].fixed = true; }); view(); }); }
    else if (act === 'ai') {
      const typed = el.querySelector('#gp-text').value.trim(), names = mode === 'fill' ? poor().slice(0, 60).map((p) => p.name) : typed && !typed.includes('|') ? typed.split('\n') : [];
      try { await navigator.clipboard.writeText(prompt(names, mode === 'fill')); } catch (_) { const t = doc.createElement('textarea'); t.value = prompt(names, mode === 'fill'); doc.body.appendChild(t); t.select(); doc.execCommand('copy'); t.remove(); }
      guide(`<b>${say('Nusxa olindi', 'Скопировано')}</b><ol><li>${say('Quyidagilardan birini oching va tashlang', 'Откройте и вставьте')}<span><a href="https://chatgpt.com" target="_blank" rel="noopener">ChatGPT</a><a href="https://gemini.google.com" target="_blank" rel="noopener">Gemini</a><a href="https://claude.ai" target="_blank" rel="noopener">Claude</a></span></li><li>${say('Javobini yuqoridagi maydonga tashlang', 'Ответ вставьте в поле выше')}</li></ol>`);
      showActionToast(say('Nusxa olindi', 'Скопировано'), 'success', 1200);
    } else if (act === 'tg') guide(`<ol><li>${say('Telegram Desktop’da kanalni oching: ⋮ → Eksport', 'Откройте канал в Telegram Desktop: ⋮ → Экспорт')}</li><li>${say('Rasmlarni belgilang, saqlang', 'Отметьте фото и сохраните')}</li><li>${say('Hosil bo‘lgan papkani tanlang', 'Выберите полученную папку')}</li></ol><button type="button" class="gd-save" data-gp="folder">${say('Papkani tanlash', 'Выбрать папку')}</button>`);
    else if (act === 'folder') el.querySelector('#gp-folder').click();
    else if (act === 'save') void save();
  }
  const guide = (html) => { const g = el.querySelector('.gp-guide'); g.hidden = false; g.innerHTML = html; };

  async function save() {
    const list = rows.filter((r) => r.name), btn = el.querySelector('footer button');
    btn.disabled = true;
    const step = (n) => showActionToast(`${say('Saqlanmoqda', 'Сохраняется')} ${n}/${list.length}`, 'saving');
    let done = 0;
    try {
      const paths = [...new Map(list.filter((r) => r.path.length && !findPath(r.path)).map((r) => [r.path.map(norm).join('>'), r.path])).values()];
      if (paths.length) {
        if (!canManageCatalog()) throw new Error('catalog_permission');
        for (let i = 0; i < paths.length; i += 400) await callApi('bulk_create_categories', { paths: paths.slice(i, i + 400) });
        await loadCatalog();
      }
      while (done < list.length) {
        const part = list.slice(done, done + 50);
        step(done);
        const r = await callApi('quick_save_products', { rows: part.map((x) => ({ productId: x.product?.id, name: x.name, price: x.price || 0, stock: x.stock || 0, desc: x.desc, attrs: x.product ? { ...x.attrs, ...x.product.attrs } : x.attrs, categoryId: x.product?.categoryId && !x.fixed ? null : findPath(x.path) })) });
        r.products.forEach(upsertLocalProduct);
        const byName = new Map(r.products.map((p) => [norm(p.name), p.id]));
        part.forEach((x) => { x.savedId = byName.get(norm(x.name)); });
        done += part.length;
        rows = rows.filter((x) => !part.includes(x)); // yarmida uzilsa saqlangani qayta yozilmaydi
      }
      const withPics = list.filter((x) => x.files?.length && x.savedId); let n = 0;
      for (const x of withPics) {
        showActionToast(`${say('Rasmlar', 'Фото')} ${++n}/${withPics.length}`, 'saving');
        const pics = [];
        for (const file of x.files) try { pics.push(await productImagePayloadFromSnapshot({ file, preparing: captureAndPrepareImageV2(file, TARGET_PRODUCT_IMAGE_BYTES, 1200, 0.8), url: null }, true)); } catch (e) { console.warn(e); }
        if (pics.length) { const r = await callApi('update_product', { productId: x.savedId, patch: { img: pics[0].img, thumbImg: pics[0].thumbImg, images: pics.slice(1).map((p) => p.img) } }); upsertLocalProduct(r.product); }
      }
      saveCatalogCache(); close(); window.UGoods.paint();
      showActionToast(`${list.length} ${say('ta tovar saqlandi', 'товаров сохранено')}`, 'success', 2200);
    } catch (e) {
      console.error(e);
      const m = String(e?.message || '');
      showActionToast(m.startsWith('product_limit_reached') ? `${say('Tarif chegarasi', 'Лимит тарифа')}: ${m.split(':')[1]}` : m === 'catalog_permission' ? say('Katalog ochishga ruxsat yo‘q', 'Нет доступа к каталогам') : `${done} ${say('ta saqlandi. Qolganini qayta bosing.', 'сохранено. Повторите для остальных.')}`, 'error', 3600);
      if (el) { btn.disabled = false; view(); }
      window.UGoods.paint();
    }
  }
  return { open, parse, place, readExport, moneyIn };
})();
