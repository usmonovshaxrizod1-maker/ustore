// Google sign-in screens and the one-time redirect handling. Google never creates
// an account: an unlinked Google account first proves which UStorE account it is.
import { createButton } from '../../components/ui.js';

export const GOOGLE_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
// Google refuses OAuth inside in-app browsers, so the button is not offered there.
export function isEmbeddedBrowser(userAgent = '') {
  return /; wv\)|Telegram|Instagram|FBAN|FBAV|Line\//i.test(String(userAgent));
}

const REDIRECT_PARAMS = ['code', 'state', 'error', 'error_description', 'scope', 'authuser', 'prompt', 'hd', 'iss'];

export async function completeGoogleCallback({ locationRef, historyRef, authPort }) {
  const url = new URL(locationRef.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');
  if (!code && !state && !error) return null;
  // The code is short-lived but must never remain in browser history/referrers.
  for (const key of REDIRECT_PARAMS) url.searchParams.delete(key);
  historyRef.replaceState(historyRef.state ?? null, '', `${url.pathname}${url.search}${url.hash}`);
  if (error) return { ok: false, error: { code: 'FORBIDDEN', message: 'Google orqali kirish bekor qilindi.' } };
  if (!code || !state || code.length > 2048 || !/^[A-Za-z0-9_-]{43}$/.test(state)) {
    return { ok: false, error: { code: 'VALIDATION_ERROR', message: 'Google javobi noto‘g‘ri.' } };
  }
  return authPort.completeGoogleSignIn({ code, state });
}

function linkErrorMessage(error, tr) {
  if (error?.message === 'GOOGLE_IN_USE') return tr('Bu Google akkaunt boshqa UStorE akkauntiga ulangan.', 'Этот аккаунт Google уже привязан к другому аккаунту UStorE.');
  if (error?.message === 'ACCOUNT_HAS_GOOGLE') return tr('Akkauntingizga boshqa Google ulangan. Avval Profil bo‘limida uni uzing.', 'К вашему аккаунту привязан другой Google. Сначала отвяжите его в профиле.');
  if (error?.code === 'AUTH_REQUIRED') return tr('Xavfsizlik uchun akkauntdan chiqib, qaytadan kiring va ulang.', 'Для безопасности выйдите, войдите снова и привяжите.');
  if (error?.code === 'SESSION_EXPIRED') return tr('So‘rov muddati tugadi. «Google orqali kirish» tugmasini qayta bosing.', 'Срок запроса истёк. Нажмите «Войти через Google» ещё раз.');
  return tr('Ulab bo‘lmadi. Qayta urinib ko‘ring.', 'Не удалось привязать. Попробуйте ещё раз.');
}

export function createGoogleLinkController({ authPort, emailHint = '', onDone } = {}) {
  if (!authPort?.linkGoogle) throw new TypeError('authPort.linkGoogle kerak');
  let state = { busy: false, error: null, emailHint, accountName: '' };
  const listeners = new Set();
  const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn({ ...state })); return state; };
  return Object.freeze({
    getState: () => ({ ...state }),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async load() {
      const result = await authPort.getGoogleStatus?.();
      if (result?.ok) set({ accountName: String(result.data?.displayName || '') });
      return result;
    },
    async confirm() {
      if (state.busy) return null;
      set({ busy: true, error: null });
      const result = await authPort.linkGoogle();
      if (!result.ok) { set({ busy: false, error: result.error }); return result; }
      set({ busy: false });
      onDone?.();
      return result;
    },
    async skip() {
      if (state.busy) return null;
      await authPort.cancelGoogleLink?.();
      onDone?.();
      return null;
    },
  });
}

export function createGoogleLinkView({ controller, state = controller?.getState?.() || {}, locale = 'uz' } = {}, documentRef) {
  const doc = documentRef || globalThis.document;
  if (!doc?.createElement || !controller) throw new TypeError('DOM document va controller kerak');
  const tr = (uz, ru) => locale === 'ru' ? ru : uz;
  const root = doc.createElement('section'); root.className = 'uw-auth uw-auth--platform-style'; root.dataset.feature = 'google-link';
  const heading = doc.createElement('div'); heading.className = 'uw-auth__heading uw-auth-profile-card';
  const copy = doc.createElement('div'); copy.className = 'uw-auth-profile-card__copy';
  const title = doc.createElement('h1'); title.textContent = tr('Google akkauntni ulash', 'Привязать Google');
  const text = doc.createElement('p'); text.textContent = tr('Ulaganingizdan keyin shu Google bilan akkauntingizga kirasiz.', 'После привязки вы сможете входить в аккаунт через этот Google.');
  copy.append(title, text); heading.append(copy); root.append(heading);

  const pair = doc.createElement('dl'); pair.className = 'uw-auth-google-pair';
  for (const [label, value] of [
    ['Google', state.emailHint || tr('tanlangan akkaunt', 'выбранный аккаунт')],
    [tr('UStorE akkaunt', 'Аккаунт UStorE'), state.accountName || tr('siz hozir kirgan akkaunt', 'аккаунт, в который вы вошли')],
  ]) {
    const row = doc.createElement('div');
    const term = doc.createElement('dt'); term.textContent = label;
    const detail = doc.createElement('dd'); detail.textContent = value;
    row.append(term, detail); pair.append(row);
  }
  root.append(pair);
  if (state.error) {
    const box = doc.createElement('div'); box.className = 'uw-auth-inline-error'; box.setAttribute('role', 'alert');
    const message = doc.createElement('p'); message.textContent = linkErrorMessage(state.error, tr);
    box.append(message); root.append(box);
  }
  root.append(
    createButton({ label: state.busy ? tr('Ulanmoqda…', 'Привязываем…') : tr('Ha, ulash', 'Да, привязать'), busy: state.busy, onClick: () => controller.confirm() }, doc),
    createButton({ label: tr('Ulamasdan davom etish', 'Продолжить без привязки'), variant: 'secondary', disabled: state.busy, onClick: () => controller.skip() }, doc),
  );
  return { element: root };
}
