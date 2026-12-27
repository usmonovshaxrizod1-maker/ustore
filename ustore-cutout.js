/* Rasm fonini kesish. Faqat egasi tugmani bosganda ishlaydi.
   Asosiy yo'l: Cloudflare (sifatli, cloud/cutout). Oylik soni tugasa yoki xizmat javob bermasa,
   qurilmaning o'zidagi kichik model (U²-Net, Apache-2.0) davom ettiradi: egasi to'xtab qolmaydi. */
(() => {
  'use strict';
  const doc = document;
  const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.2/dist/';
  const MODEL = './assets/models/u2netp.onnx';
  const SCISSORS = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.6 7.5 20 18M8.6 16.5 20 6"/></svg>';
  const SIZE = 320;
  const FIELDS = /^(banner-image-input|bundle-image-input|m-prod-image-input|miq-image-input|ef-image-input|category-visual-file|vc-\d+-image-input|shop-logo-input|uc-square-input)(-files)?$/;
  const say = (uz, ru) => (typeof tr === 'function' ? tr(uz, ru) : uz);
  let session = null;
  let pillTimer = 0;

  function loadScript(src) {
    return new Promise((done, fail) => {
      const tag = doc.createElement('script');
      tag.src = src;
      tag.onload = done;
      tag.onerror = () => { tag.remove(); fail(new Error('ort_load_failed')); };
      doc.head.appendChild(tag);
    });
  }

  function loadModel() {
    session ??= (async () => {
      if (!window.ort) await loadScript(`${ORT}ort.wasm.min.js`);
      window.ort.env.wasm.wasmPaths = ORT;
      window.ort.env.wasm.numThreads = 1;
      return window.ort.InferenceSession.create(MODEL);
    })().catch((error) => { session = null; throw error; });
    return session;
  }

  const canvasOf = (width, height) => Object.assign(doc.createElement('canvas'), { width, height });

  async function removeBackground(file) {
    const model = await loadModel();
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const small = canvasOf(SIZE, SIZE).getContext('2d', { willReadFrequently: true });
    small.fillStyle = '#fff';
    small.fillRect(0, 0, SIZE, SIZE);
    small.drawImage(bitmap, 0, 0, SIZE, SIZE);
    const pixels = small.getImageData(0, 0, SIZE, SIZE).data;
    let peak = 1;
    for (let i = 0; i < pixels.length; i += 4) peak = Math.max(peak, pixels[i], pixels[i + 1], pixels[i + 2]);
    const mean = [0.485, 0.456, 0.406];
    const spread = [0.229, 0.224, 0.225];
    const input = new Float32Array(3 * SIZE * SIZE);
    for (let p = 0; p < SIZE * SIZE; p += 1) {
      for (let c = 0; c < 3; c += 1) input[c * SIZE * SIZE + p] = (pixels[p * 4 + c] / peak - mean[c]) / spread[c];
    }
    const result = await model.run({ [model.inputNames[0]]: new window.ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) });
    const mask = result[model.outputNames[0]].data;
    let low = Infinity;
    let high = -Infinity;
    for (const value of mask) { if (value < low) low = value; if (value > high) high = value; }

    const maskCanvas = canvasOf(SIZE, SIZE);
    const maskContext = maskCanvas.getContext('2d');
    const maskImage = maskContext.createImageData(SIZE, SIZE);
    for (let p = 0; p < SIZE * SIZE; p += 1) {
      const raw = (mask[p] - low) / (high - low || 1);
      // Chetlar aniqroq bo'lishi uchun yumshoq keskinlashtirish.
      const t = Math.min(1, Math.max(0, (raw - 0.18) / 0.6));
      maskImage.data[p * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
    }
    maskContext.putImageData(maskImage, 0, 0);

    const out = canvasOf(width, height);
    const context = out.getContext('2d');
    context.drawImage(bitmap, 0, 0, width, height);
    context.globalCompositeOperation = 'destination-in';
    context.imageSmoothingQuality = 'high';
    context.drawImage(maskCanvas, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise((done) => out.toBlob(done, 'image/png'));
    return new File([blob], 'cutout.png', { type: 'image/png' });
  }

  function hidePill() {
    clearTimeout(pillTimer);
    doc.getElementById('uc-cut-pill')?.remove();
  }

  /* ---------- Bulut orqali kesish ---------- */

  const call = (action, payload) => callApi(action, payload);
  async function begin(count) {
    try { return await call('cutout_start', { count }); }
    catch (error) { console.error(error); return { mode: 'device', reason: 'busy' }; }
  }
  // Internet tejash: xizmat baribir 1400 pikselgacha ishlaydi, kattasini yuborish befoyda.
  async function shrink(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1500000) { bitmap.close?.(); return file; }
    const canvas = canvasOf(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return await new Promise((done) => canvas.toBlob((blob) => done(blob || file), 'image/webp', 0.92));
  }
  // Natija: { file, ticket }. ticket bo'lmasa qurilmada kesilgan (hisobga olinmaydi).
  async function cutOne(file, plan) {
    // Oq fonli rasm qurilmaning o'zida bir zumda kesiladi, oylik sonidan olinmaydi.
    const quick = await window.UPlain?.file(file).catch(() => null);
    if (quick) return { file: quick, ticket: null };
    const ticket = plan?.mode === 'cloud' ? plan.tickets.shift() : null;
    if (ticket) {
      try {
        const reply = await fetch(`${plan.url}?ticket=${ticket}`, { method: 'POST', body: await shrink(file), signal: AbortSignal.timeout(45000) });
        if (!reply.ok) throw new Error(`cut_${reply.status}`);
        const blob = await reply.blob();
        return { file: new File([blob], 'cutout.webp', { type: blob.type || 'image/webp' }), ticket };
      } catch (error) { console.error(error); }
    }
    return { file: await removeBackground(file), ticket: null };
  }
  const accept = (tickets) => (tickets.length ? call('cutout_accept', { tickets }).catch((error) => console.error(error)) : null);

  const planNote = (plan) => {
    if (!plan) return '';
    if (plan.mode === 'cloud') return say(`Shu oyda yana ${plan.left} ta`, `В этом месяце ещё ${plan.left}`);
    if (plan.reason === 'quota') return `${say('Shu oylik soni tugadi, oddiy kesish ishlayapti.', 'Месячный лимит исчерпан, работает простая обрезка.')} <button type="button" data-cut="buy">${say('100 ta · 9 900 so‘m', '100 шт · 9 900 сум')}</button>`;
    return '';
  };
  const buy = () => { if (typeof openSubscriptionPayment === 'function') openSubscriptionPayment(); };

  // Bitta rasm: oldin/keyin ko'rinadi, faqat "Shuni qo'yish" bosilsa almashadi.
  function open(file, onUse, auto = false) {
    hidePill();
    const box = doc.createElement('div');
    box.className = 'uc-cut';
    const original = URL.createObjectURL(file);
    let result = null;
    let cutUrl = '';
    box.innerHTML = `<section role="dialog" aria-label="${say('Fonni kesish', 'Убрать фон')}">
      <p class="uc-cut-tip">${say('Avval fonini kesib oling: tovar bannerda va “Birga oling”da toza chiqadi. Xohlasangiz, shundayligicha qoldiring.', 'Сначала уберите фон: товар аккуратно смотрится на баннере и в «Берите вместе». Можно оставить и как есть.')}</p><div class="uc-cut-view"><img src="${original}" alt=""><span class="uc-cut-wait" hidden><i></i><b>${say('Fon kesilmoqda…', 'Убираем фон…')}</b></span></div>
      <p class="uc-cut-note" hidden></p>
      <div class="uc-cut-actions"><button type="button" data-cut="close">${say('Asl holida', 'Как есть')}</button><button type="button" data-cut="run" class="is-main">${SCISSORS}${say('Fonni kesish', 'Убрать фон')}</button></div>
    </section>`;
    const close = () => {
      URL.revokeObjectURL(original);
      if (cutUrl) URL.revokeObjectURL(cutUrl);
      box.remove();
    };
    const run = async () => {
      const button = box.querySelector('[data-cut="run"]');
      const wait = box.querySelector('.uc-cut-wait');
      button.disabled = true;
      wait.hidden = false;
      try {
        const plan = await begin(1);
        const done = await cutOne(file, plan);
        if (!box.isConnected) return;
        result = done;
        cutUrl = URL.createObjectURL(done.file);
        box.querySelector('.uc-cut-view img').src = cutUrl;
        box.querySelector('.uc-cut-view').classList.add('is-cut');
        const note = box.querySelector('.uc-cut-note');
        note.innerHTML = planNote(plan);
        note.hidden = !note.innerHTML;
        button.dataset.cut = 'use';
        button.textContent = say('Shuni qo‘yish', 'Использовать');
      } catch (error) {
        console.error(error);
        if (typeof showActionToast === 'function') showActionToast(say('Fonni kesib bo‘lmadi', 'Не удалось убрать фон'), 'error', 2000);
        close();
      } finally {
        wait.hidden = true;
        button.disabled = false;
      }
    };
    box.addEventListener('click', (event) => {
      const action = event.target.closest('[data-cut]')?.dataset.cut;
      if (event.target === box || action === 'close') close();
      else if (action === 'buy') buy();
      else if (action === 'run') void run();
      else if (action === 'use' && result) {
        if (result.ticket) void accept([result.ticket]);
        const chosen = result.file;
        close();
        onUse(chosen);
      }
    });
    doc.body.appendChild(box);
    if (auto) void run();
  }

  function openDialog(input, file) {
    open(file, (chosen) => {
      const transfer = new DataTransfer();
      transfer.items.add(chosen);
      input.files = transfer.files;
      input.dataset.ucCut = '1';
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  // Do'kondagi mavjud rasm (havola) uchun.
  async function openUrl(url, onUse) {
    try {
      const reply = await fetch(url, { cache: 'no-cache' });
      if (!reply.ok) throw new Error('photo_unavailable');
      open(await reply.blob(), onUse, true);
    } catch (error) {
      console.error(error);
      showActionToast(say('Rasm ochilmadi', 'Фото не открылось'), 'error', 2000);
    }
  }

  // Ko'p tovar birdan. Yoqmagani bosilsa chiqib qoladi, qolgani bitta tugma bilan qo'yiladi.
  function bulk(items, apply) {
    const list = items.map((item) => ({ ...item, state: 'wait', on: true }));
    const box = doc.createElement('div');
    box.className = 'uc-cut is-bulk';
    box.innerHTML = `<section role="dialog" aria-label="${say('Fonni kesish', 'Убрать фон')}"><header><h3>${say('Fonni kesish', 'Убрать фон')} <em></em></h3></header>
      <div class="uc-cut-grid">${list.map((x, i) => `<button type="button" data-i="${i}" class="is-wait"><img src="${x.url.replace(/"/g, '&quot;')}" alt="" loading="lazy" referrerpolicy="no-referrer"><i></i></button>`).join('')}</div>
      <p class="uc-cut-note"></p>
      <div class="uc-cut-actions"><button type="button" data-cut="close">${say('Bekor qilish', 'Отмена')}</button><button type="button" data-cut="apply" class="is-main" disabled></button></div></section>`;
    let closed = false;
    const ready = () => list.filter((x) => x.state === 'done' && x.on);
    const paint = (i) => {
      const x = list[i];
      if (x) {
        const tile = box.querySelector(`[data-i="${i}"]`);
        tile.className = `is-${x.state}${x.on ? '' : ' is-off'}`;
        if (x.preview) tile.querySelector('img').src = x.preview;
      }
      const over = list.filter((y) => y.state === 'done' || y.state === 'fail').length;
      box.querySelector('h3 em').textContent = `${over}/${list.length}`;
      const button = box.querySelector('[data-cut="apply"]');
      button.disabled = over < list.length || !ready().length;
      button.textContent = over < list.length ? say('Kesilmoqda…', 'Обработка…') : say(`Qo‘yish · ${ready().length}`, `Применить · ${ready().length}`);
    };
    const close = () => { closed = true; list.forEach((x) => x.preview && URL.revokeObjectURL(x.preview)); box.remove(); };
    box.addEventListener('click', (event) => {
      const tile = event.target.closest('[data-i]');
      if (tile) { const x = list[tile.dataset.i]; if (x.state === 'done') { x.on = !x.on; paint(tile.dataset.i); } return; }
      const action = event.target.closest('[data-cut]')?.dataset.cut;
      if (action === 'close') close();
      else if (action === 'buy') buy();
      else if (action === 'apply') {
        const chosen = ready();
        void accept(chosen.map((x) => x.ticket).filter(Boolean));
        const out = chosen.map((x) => ({ id: x.id, file: x.file }));
        close();
        apply(out);
      }
    });
    doc.body.appendChild(box);
    paint();
    (async () => {
      for (let from = 0; from < list.length && !closed; from += 20) {
        const part = list.slice(from, from + 20);
        const plan = await begin(part.length);
        box.querySelector('.uc-cut-note').innerHTML = planNote(plan);
        // Bulutda uchtadan, qurilmada bittadan: telefon qotmasin.
        let next = 0;
        const worker = async () => {
          while (next < part.length && !closed) {
            const x = part[next]; next += 1;
            try {
              const reply = await fetch(x.url, { cache: 'no-cache' });
              if (!reply.ok) throw new Error('photo_unavailable');
              const done = await cutOne(await reply.blob(), plan);
              Object.assign(x, done, { state: 'done', preview: URL.createObjectURL(done.file) });
            } catch (error) { console.error(error); x.state = 'fail'; }
            if (!closed) paint(list.indexOf(x));
          }
        };
        await Promise.all(Array.from({ length: plan.mode === 'cloud' ? 3 : 1 }, worker));
      }
    })();
  }

  // Inline onchange'dan oldin (capture) faylni eslab qolamiz; asl oqim o'zgarmaydi.
  doc.addEventListener('change', (event) => {
    const input = event.target;
    if (input?.type !== 'file' || !FIELDS.test(input.id || '')) return;
    if (input.dataset.ucCut) { delete input.dataset.ucCut; return; }
    const file = input.files?.[0];
    if (!file || input.files.length !== 1 || (file.type && !file.type.startsWith('image/'))) return;
    if (typeof DataTransfer !== 'function' || typeof createImageBitmap !== 'function' || !window.WebAssembly) return;
    hidePill();
    const pill = doc.createElement('button');
    pill.type = 'button';
    pill.id = 'uc-cut-pill';
    pill.innerHTML = `${SCISSORS}${say('Fonni kesish', 'Убрать фон')}`;
    // Maydon qayta chizilgan bo'lsa, o'sha id'li yangisini topamiz.
    pill.addEventListener('click', () => openDialog(doc.getElementById(input.id) || input, file));
    doc.body.appendChild(pill);
    pillTimer = setTimeout(hidePill, 12000);
  }, true);

  window.UCutout = { removeBackground, openDialog, open, openUrl, bulk };
})();
