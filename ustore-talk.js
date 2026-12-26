/* UStorE do'kon: mijoz va do'kon yozishmasi. Oyna — ustore-chat.js (UChat),
   bu fayl uni do'kon ma'lumotiga ulaydi va egaga suhbatlar ro'yxatini chizadi. */
window.UTalk = (() => {
  'use strict';
  const say = (uz, ru) => tr(uz, ru);
  const esc = (v) => escapeHtml(v ?? '');
  const icon = (n) => `<i data-lucide="${n}"></i>`;

  const toView = (m, mine) => ({ id: m.id, own: m.sender === mine, body: m.body || '', createdAt: m.createdAt, readAt: m.readAt, attachmentUrl: m.attachment?.url || null });
  async function upload(file) {
    if (!file) return null;
    const small = await compressImage(file, 1600, .82);
    if (small.size > 5 * 1024 * 1024) { showAppNotice(say('Rasm 5 MB dan kichik bo‘lishi kerak.', 'Изображение должно быть меньше 5 МБ.')); throw new Error('too_large'); }
    return uploadSupportAttachmentDraft({ file: small, name: file.name || 'rasm', mimeType: small.type || file.type, size: small.size, uploaded: null });
  }

  /* ---------- Mijoz ---------- */
  function customer({ orderId = null, type = 'SUPPORT', ticketId = null } = {}) {
    const back = type === 'RETURN', name = shopDisplayName();
    const label = (t) => (t.orderId ? `${t.ticketType === 'RETURN' ? say('Qaytarish', 'Возврат') : say('Buyurtma', 'Заказ')} #${t.orderId}` : say('Umumiy savol', 'Общий вопрос'));
    let id = ticketId, closed = false;
    const quick = orderId ? [] : [say('Yetkazib berish qancha?', 'Сколько стоит доставка?'), say('Bugun ochiqmisiz?', 'Вы сегодня работаете?')];
    const chat = UChat.open({
      key: `shop-${shopId()}-${ticketId || `${type}-${orderId || 'new'}`}`, lang: uiLang, title: name,
      subtitle: orderId ? label({ orderId, ticketType: type }) : say('Do‘konga savol', 'Вопрос магазину'),
      avatar: shopLogoUrl, attach: true, quick,
      placeholder: back ? say('Nima uchun qaytarasiz?', 'Почему хотите вернуть?') : '',
      actions: [{ label: say('Avvalgi suhbatlar', 'Прошлые обращения'), icon: 'history', run: (c) => c.showList(
        [...supportTickets].sort((a, b) => at(b) - at(a)).map((t) => ({ id: t.id, title: label(t), note: (t.lastMessage?.body || say('Rasm', 'Фото')).slice(0, 60), t })),
        ({ t }) => customer({ orderId: t.orderId, type: t.ticketType || 'SUPPORT', ticketId: t.id })) }],
      load: async () => {
        if (!id) {
          supportTickets = (await callApi('get_my_support_tickets', {})).tickets || []; supportTicketsLoaded = true;
          id = supportTickets.find((t) => t.status !== 'CLOSED' && (t.orderId || null) === (orderId || null) && (t.ticketType || 'SUPPORT') === type)?.id || null;
          if (!id) return [];
        }
        const mine = supportTickets.find((t) => String(t.id) === String(id));
        if (mine?.status === 'CLOSED' && !closed) { closed = true; chat.setClosed(true); }
        const list = ((await callApi('get_support_messages', { ticketId: id })).messages || []).map((m) => toView(m, 'USER'));
        seen(list.at(-1)?.createdAt);
        return list;
      },
      send: async (text, file) => {
        if (!id && back && !text) { showAppNotice(say('Qaytarish sababini ham yozing.', 'Напишите причину возврата.')); throw new Error('reason_required'); }
        const attachment = await upload(file);
        const r = id ? await callApi('send_support_message', { ticketId: id, body: text, attachment }) : await callApi('create_support_ticket', { message: text, orderId, ticketType: type, attachment });
        if (!id) { id = r.ticket.id; supportTickets = [{ ...r.ticket, lastMessage: r.message }, ...supportTickets.filter((t) => String(t.id) !== String(id))]; if (back) ordersLoaded = false; }
        return toView(r.message, 'USER');
      },
      onClose: () => { void loadMySupportTicketsLazy(true); },
    });
    return chat;
  }
  const at = (t) => new Date(t.lastMessage?.createdAt || t.createdAt || 0).getTime();
  const shopId = () => scopedKey('talk');
  function seen(when) { if (when) try { localStorage.setItem(scopedKey('talk-seen'), String(new Date(when).getTime())); } catch (_) {} }

  /* ---------- Do'kon egasi ---------- */
  const READY = () => [say('Assalomu alaykum! Ha, bor.', 'Здравствуйте! Да, есть в наличии.'), say('Bugun yetkazamiz.', 'Доставим сегодня.'), say('Hozir tekshirib aytaman.', 'Сейчас уточню и напишу.'), say('Afsuski, tugagan.', 'К сожалению, закончилось.')];
  function admin(ticketId) {
    const t = adminSupportTickets.find((x) => String(x.id) === String(ticketId)); if (!t) return null;
    const who = supportUserCardInfo(t.tgId), actions = [];
    if (t.orderId) actions.push({ label: say('Buyurtmani ochish', 'Открыть заказ'), icon: 'box', run: (c) => { c.close(); openOrderModal(t.orderId); } });
    if (who.phone) actions.push({ label: say('Qo‘ng‘iroq qilish', 'Позвонить'), icon: 'phone', run: () => { location.href = `tel:${String(who.phone).replace(/[^\d+]/g, '')}`; } });
    return UChat.open({
      key: `shop-admin-${shopId()}-${t.id}`, lang: uiLang, title: who.name, letter: who.name, attach: true, closed: t.status === 'CLOSED', actions, quick: READY(),
      subtitle: [t.orderId && `${t.ticketType === 'RETURN' ? say('Qaytarish', 'Возврат') : say('Buyurtma', 'Заказ')} #${t.orderId}`, who.phone].filter(Boolean).join(' · '),
      load: async () => ((await callApi('get_support_messages', { ticketId: t.id })).messages || []).map((m) => toView(m, 'ADMIN')),
      send: async (text, file) => {
        const r = await callApi('send_support_message', { ticketId: t.id, body: text, attachment: await upload(file) });
        Object.assign(t, r.ticket || {}, { lastMessage: r.message });
        return toView(r.message, 'ADMIN');
      },
      onClose: () => { if (activePage === 'SUPPORT') render(); },
    });
  }

  let view = 'WAIT';
  const waits = (t) => t.status !== 'CLOSED' && (t.status === 'OPEN' || t.lastMessage?.sender === 'USER');
  function when(value) {
    const d = new Date(value), now = new Date();
    return d.toDateString() === now.toDateString() ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  }
  function rows() {
    const all = [...adminSupportTickets].sort((a, b) => at(b) - at(a)), list = view === 'WAIT' ? all.filter(waits) : all;
    if (!list.length) return adminSupportTicketsLoading && !adminSupportTicketsLoaded ? '<div class="tk-skel"><i></i><i></i><i></i></div>'
      : `<div class="tk-empty">${icon(view === 'WAIT' && all.length ? 'circle-check-big' : 'messages-square')}<b>${adminSupportSearch ? say('Topilmadi', 'Не найдено') : view === 'WAIT' && all.length ? say('Hammasiga javob berilgan', 'Всем ответили') : say('Hali savol yo‘q', 'Вопросов пока нет')}</b>${view === 'WAIT' && all.length ? `<button type="button" data-tk="ALL">${say('Hammasini ko‘rish', 'Показать все')}</button>` : ''}</div>`;
    return `<div class="tk-list">${list.map((t) => {
      const who = supportUserCardInfo(t.tgId), hot = waits(t), last = t.lastMessage || {};
      return `<button type="button" class="${hot ? 'is-hot' : ''}${t.status === 'CLOSED' ? ' is-old' : ''}" data-tk-open="${esc(t.id)}"><span class="tk-face">${esc(who.name.trim().charAt(0).toUpperCase())}</span><span class="tk-main"><b>${esc(who.name)}${t.orderId ? `<em${t.ticketType === 'RETURN' ? ' class="is-back"' : ''}>${t.ticketType === 'RETURN' ? `${say('Qaytarish', 'Возврат')} ` : ''}#${esc(t.orderId)}</em>` : ''}</b><small>${last.sender === 'ADMIN' ? `${say('Siz', 'Вы')}: ` : ''}${esc(last.body || say('Rasm', 'Фото'))}</small></span><span class="tk-side"><time>${when(last.createdAt || t.createdAt)}</time>${hot ? '<i></i>' : ''}</span></button>`;
    }).join('')}</div>${adminSupportTotalPages > 1 ? renderPagerHTML(adminSupportPage, adminSupportTotalPages, 'goToAdminSupportPage') : ''}`;
  }
  function page(container) {
    const old = document.getElementById('tk-find'), typing = old && document.activeElement === old ? [old.value, old.selectionStart] : null;
    const wait = adminSupportTickets.filter(waits).length;
    renderPageShell(container, say('Mijoz savollari', 'Вопросы клиентов'), `<div class="tk">
      <label class="tk-find">${icon('search')}<input id="tk-find" type="search" value="${esc(adminSupportSearch)}" placeholder="${say('Ism yoki telefon', 'Имя или телефон')}"></label>
      <div class="tk-tabs"><button type="button" aria-pressed="${view === 'WAIT'}" data-tk="WAIT">${say('Javob kutyapti', 'Ждут ответа')}${wait ? `<i>${wait}</i>` : ''}</button><button type="button" aria-pressed="${view === 'ALL'}" data-tk="ALL">${say('Hammasi', 'Все')}</button></div>
      ${rows()}</div>`, { wide: true });
    const root = container.querySelector('.tk');
    if (typing) { const el = document.getElementById('tk-find'); el.value = typing[0]; el.focus({ preventScroll: true }); el.setSelectionRange(typing[1], typing[1]); }
    root.addEventListener('input', (e) => { if (e.target.id === 'tk-find') { view = 'ALL'; setAdminSupportSearch(e.target.value); } });
    root.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tk]'), row = e.target.closest('[data-tk-open]');
      if (tab) { view = tab.dataset.tk; render(); } else if (row) admin(row.dataset.tkOpen);
    });
    safeCreateIcons();
  }
  return { customer, admin, page, waits };
})();
