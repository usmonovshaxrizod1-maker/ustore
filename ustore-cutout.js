/* Rasm fonini kesish (qurilmaning o'zida, serverga yuborilmaydi).
   Egasi rasm tanlaganda "Fonni kesish" tugmasi chiqadi; natija ma'qul bo'lsa
   o'sha maydonga qaytadan qo'yiladi. Model: U²-Net (kichik), Apache-2.0. */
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

  function openDialog(input, file) {
    hidePill();
    const box = doc.createElement('div');
    box.className = 'uc-cut';
    const original = URL.createObjectURL(file);
    let cutFile = null;
    let cutUrl = '';
    box.innerHTML = `<section role="dialog" aria-label="${say('Fonni kesish', 'Убрать фон')}">
      <div class="uc-cut-view"><img src="${original}" alt=""><span class="uc-cut-wait" hidden><i></i><b>${say('Fon kesilmoqda…', 'Убираем фон…')}</b></span></div>
      <div class="uc-cut-actions"><button type="button" data-cut="close">${say('Asl holida', 'Как есть')}</button><button type="button" data-cut="run" class="is-main">${SCISSORS}${say('Fonni kesish', 'Убрать фон')}</button></div>
    </section>`;
    const close = () => {
      URL.revokeObjectURL(original);
      if (cutUrl) URL.revokeObjectURL(cutUrl);
      box.remove();
    };
    box.addEventListener('click', async (event) => {
      const action = event.target.closest('[data-cut]')?.dataset.cut;
      if (event.target === box || action === 'close') { close(); return; }
      if (action === 'use' && cutFile) {
        const transfer = new DataTransfer();
        transfer.items.add(cutFile);
        input.files = transfer.files;
        input.dataset.ucCut = '1';
        close();
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
      if (action !== 'run') return;
      const button = event.target.closest('button');
      const wait = box.querySelector('.uc-cut-wait');
      button.disabled = true;
      wait.hidden = false;
      try {
        cutFile = await removeBackground(file);
        if (!box.isConnected) return;
        cutUrl = URL.createObjectURL(cutFile);
        box.querySelector('.uc-cut-view img').src = cutUrl;
        box.querySelector('.uc-cut-view').classList.add('is-cut');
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
    });
    doc.body.appendChild(box);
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

  window.UCutout = { removeBackground, openDialog };
})();
