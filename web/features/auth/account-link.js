// Adding the second key (Telegram or Google) from a signed-in account. Every
// step is a redirect, so one click is all the person has to do.
const NOTICE_KEY = 'ustore:web:link-notice';

export function setLinkNotice(outcome, storage = globalThis.sessionStorage) {
  if (outcome) storage.setItem(NOTICE_KEY, outcome);
}

export function takeLinkNotice(storage = globalThis.sessionStorage) {
  const notice = storage.getItem(NOTICE_KEY) || '';
  storage.removeItem(NOTICE_KEY);
  return notice;
}

export async function startGoogleLink({ authPort, redirect, returnTo = '/platform/app' }) {
  const result = await authPort.beginGoogleSignIn({ returnTo, linkOnly: true });
  if (result.ok) redirect(result.data.redirectUrl);
  return result;
}

export async function startTelegramLink({ authPort, redirect, returnTo = '/platform/app', allowReauth = true }) {
  const prepared = await authPort.prepareTelegramLink();
  if (!prepared.ok) {
    // An older sign-in proves Google again first, then continues here.
    if (prepared.error?.code !== 'AUTH_REQUIRED' || !allowReauth) return prepared;
    const again = await authPort.beginGoogleSignIn({ returnTo, after: 'link-telegram' });
    if (again.ok) redirect(again.data.redirectUrl);
    return again;
  }
  const started = await authPort.beginOfficialTelegramSignIn({ returnTo });
  if (started.ok) redirect(started.data.redirectUrl);
  else await authPort.cancelGoogleLink();
  return started;
}

// Runs right after a Telegram sign-in or a Google return. Returns null when
// nothing was waiting, so ordinary sign-ins are untouched.
export async function finishPendingLink({ authPort }) {
  const pending = (await authPort.getPendingGoogleLink())?.data?.pending;
  if (!pending) return null;
  const result = await authPort.linkGoogle();
  if (result.ok) return 'linked';
  // The session is too old to add a key; the request stays for one more sign-in.
  if (result.error?.code === 'AUTH_REQUIRED') return 'reauth';
  await authPort.cancelGoogleLink();
  if (result.error?.message === 'GOOGLE_IN_USE') return 'google-in-use';
  if (result.error?.message === 'ACCOUNT_HAS_GOOGLE') return 'has-google';
  return 'failed';
}
