// Google Sign-In (authorization code + PKCE). Google is a second key to an existing
// Telegram-verified account: an unknown Google subject only gets a short-lived link
// ticket, never an account or a session.
import { canonicalHttpOrigin, isSafeReturnPath } from "./web-telegram-auth.ts";

const TTL = 5 * 60 * 1000;
const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const KEYS_ENDPOINT = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{40,128}$/;
const PKCE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const encoder = new TextEncoder();

export function isGoogleClientId(value: string) {
  return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(value);
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function hash(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return Array.from(bytes, (v) => v.toString(16).padStart(2, "0")).join("");
}
async function pkce(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("VALIDATION_ERROR:token");
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}
function redirectUri(origin: string) {
  return `${origin}/auth/google/callback`;
}
function validateOrigin(origin: string) {
  if (canonicalHttpOrigin(origin) !== origin) throw new Error("VALIDATION_ERROR:origin");
}
function safeLoginDestination(path: string) {
  return isSafeReturnPath(path) && (path.startsWith("/platform/") || path.startsWith("/auth/handoff?"));
}

export function maskEmail(value: unknown): string | null {
  const match = String(value || "").trim().match(/^([^@\s]{1,64})@([^@\s]{1,190})$/);
  if (!match) return null;
  return `${match[1].slice(0, 2)}***@${match[2]}`;
}

export async function beginGoogleLogin(db: any, input: {
  origin: string; returnTo: string; codeChallenge: string; clientId: string;
}) {
  validateOrigin(input.origin);
  if (!safeLoginDestination(input.returnTo) || !PKCE_PATTERN.test(input.codeChallenge) || !isGoogleClientId(input.clientId)) {
    throw new Error("VALIDATION_ERROR:oidc_begin");
  }
  const state = randomToken();
  const browserVerifier = randomToken();
  const nonce = randomToken();
  const callback = redirectUri(input.origin);
  const expiresAt = new Date(Date.now() + TTL).toISOString();
  const { error } = await db.from("web_google_oidc_challenges").insert({
    state_hash: await hash(state), browser_verifier_hash: await hash(browserVerifier),
    code_challenge: input.codeChallenge, nonce_hash: await hash(nonce),
    return_origin: input.origin, return_path: input.returnTo,
    redirect_uri: callback, expires_at: expiresAt,
  });
  if (error) throw error;
  const url = new URL(AUTH_ENDPOINT);
  for (const [key, value] of Object.entries({
    client_id: input.clientId, redirect_uri: callback, response_type: "code",
    scope: "openid email", state, nonce, code_challenge: input.codeChallenge,
    code_challenge_method: "S256", prompt: "select_account",
  })) url.searchParams.set(key, value);
  return { state, browserVerifier, redirectUrl: url.href, expiresAt };
}

export async function verifyGoogleIdToken(token: string, clientId: string, expectedNonceHash: string,
  fetchImpl: typeof fetch = fetch) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3 || token.length > 8192) throw new Error("VALIDATION_ERROR:id_token");
  const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) throw new Error("VALIDATION_ERROR:algorithm");
  const keysResponse = await fetchImpl(KEYS_ENDPOINT, { headers: { accept: "application/json" } });
  if (!keysResponse.ok) throw new Error("CAPABILITY_UNAVAILABLE:google_keys");
  const jwks = await keysResponse.json();
  const keys = Array.isArray(jwks?.keys) ? jwks.keys : [];
  const jwk = keys.find((entry: any) => entry.kid === header.kid && entry.kty === "RSA" &&
    (!entry.alg || entry.alg === "RS256") && (!entry.use || entry.use === "sig"));
  if (!jwk) throw new Error("VALIDATION_ERROR:key");
  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey,
    decodeBase64Url(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`))) throw new Error("VALIDATION_ERROR:signature");
  const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
  const now = Math.floor(Date.now() / 1000);
  if (!ISSUERS.has(claims.iss) || claims.aud !== clientId ||
      typeof claims.exp !== "number" || claims.exp <= now ||
      typeof claims.iat !== "number" || claims.iat > now + 60 || claims.iat < now - 86400 ||
      typeof claims.nonce !== "string" || await hash(claims.nonce) !== expectedNonceHash) {
    throw new Error("VALIDATION_ERROR:claims");
  }
  const subject = typeof claims.sub === "string" ? claims.sub : "";
  if (!/^[\x21-\x7e]{1,255}$/.test(subject)) throw new Error("VALIDATION_ERROR:user_id");
  // The e-mail is only a label for the person; the identity is the subject.
  return { subject, emailHint: claims.email_verified === true ? maskEmail(claims.email) : null };
}

export async function exchangeGoogleLogin(db: any, input: {
  origin: string; state: string; browserVerifier: string; code: string;
  codeVerifier: string; clientId: string; clientSecret: string; linkOnly?: boolean;
}, fetchImpl: typeof fetch = fetch) {
  validateOrigin(input.origin);
  if (!TOKEN_PATTERN.test(input.state) || !TOKEN_PATTERN.test(input.browserVerifier) ||
      !PKCE_PATTERN.test(input.codeVerifier) || !/^[\x21-\x7e]{1,2048}$/.test(input.code))
    throw new Error("VALIDATION_ERROR:oidc_callback");
  const stateHash = await hash(input.state);
  const verifierHash = await hash(input.browserVerifier);
  const codeChallenge = await pkce(input.codeVerifier);
  const { data: row, error } = await db.from("web_google_oidc_challenges")
    .select("return_origin,redirect_uri,code_challenge,nonce_hash,expires_at,consumed_at")
    .eq("state_hash", stateHash).eq("browser_verifier_hash", verifierHash).maybeSingle();
  if (error) throw error;
  if (!row || row.return_origin !== input.origin || row.redirect_uri !== redirectUri(input.origin) ||
      row.code_challenge !== codeChallenge) return { ok: false as const, result: "MISMATCH" };
  if (row.consumed_at || new Date(row.expires_at).getTime() <= Date.now()) return { ok: false as const, result: "EXPIRED" };
  const response = await fetchImpl(TOKEN_ENDPOINT, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: input.code,
      redirect_uri: row.redirect_uri, client_id: input.clientId, client_secret: input.clientSecret,
      code_verifier: input.codeVerifier }),
  });
  if (!response.ok) return { ok: false as const, result: "TOKEN_REJECTED" };
  const tokens = await response.json();
  const verified = await verifyGoogleIdToken(tokens.id_token, input.clientId, row.nonce_hash, fetchImpl);
  const sessionToken = `us1_${randomToken()}`;
  const linkTicket = randomToken();
  const { data, error: rpcError } = await db.rpc("ustore_finish_google_oidc", {
    p_state_hash: stateHash, p_browser_verifier_hash: verifierHash,
    p_code_challenge: codeChallenge, p_nonce_hash: row.nonce_hash,
    p_origin: input.origin, p_google_subject: verified.subject, p_email_hint: verified.emailHint,
    p_session_token_hash: await hash(sessionToken), p_link_ticket_hash: await hash(linkTicket),
    p_link_only: input.linkOnly === true,
  });
  if (rpcError) throw rpcError;
  const finished = Array.isArray(data) ? data[0] : data;
  const result = String(finished?.result || "INVALID");
  if (result !== "OK" && result !== "LINK_REQUIRED") return { ok: false as const, result };
  if (!safeLoginDestination(String(finished.return_path))) return { ok: false as const, result: "MISMATCH" };
  if (result === "LINK_REQUIRED") {
    return { ok: true as const, linkRequired: true as const, linkTicket, emailHint: verified.emailHint,
      returnTo: String(finished.return_path) };
  }
  return { ok: true as const, linkRequired: false as const, accountId: String(finished.account_id),
    session: { id: String(finished.session_id), token: sessionToken, expiresAt: String(finished.session_expires_at) },
    returnTo: String(finished.return_path) };
}

export async function linkGoogleIdentity(db: any, accountId: string, sessionId: string, linkTicket: string): Promise<string> {
  if (!TOKEN_PATTERN.test(linkTicket)) return "INVALID";
  const { data, error } = await db.rpc("ustore_link_google_identity", {
    p_account_id: accountId, p_session_id: sessionId, p_ticket_hash: await hash(linkTicket),
  });
  if (error) throw error;
  return String(data || "INVALID");
}

// For an account that only has Google: a ticket that lets the next Telegram
// sign-in take the Google key over.
export async function issueGoogleLinkTicket(db: any, accountId: string, sessionId: string):
  Promise<{ result: string; linkTicket?: string }> {
  const linkTicket = randomToken();
  const { data, error } = await db.rpc("ustore_issue_google_link_ticket", {
    p_account_id: accountId, p_session_id: sessionId, p_ticket_hash: await hash(linkTicket),
  });
  if (error) throw error;
  const result = String(data || "INVALID");
  return result === "OK" ? { result, linkTicket } : { result };
}

export async function hasTelegramIdentity(db: any, accountId: string): Promise<boolean> {
  const { data, error } = await db.from("account_identities")
    .select("provider_subject").eq("account_id", accountId).eq("provider", "TELEGRAM").limit(1);
  if (error) throw error;
  return !!data?.length;
}

export async function googleIdentityStatus(db: any, accountId: string): Promise<{ linked: boolean; emailHint: string | null }> {
  const { data, error } = await db.from("account_identities")
    .select("email_hint").eq("account_id", accountId).eq("provider", "GOOGLE").maybeSingle();
  if (error) throw error;
  return { linked: !!data, emailHint: data?.email_hint ? String(data.email_hint) : null };
}

export async function unlinkGoogleIdentity(db: any, accountId: string): Promise<string> {
  const { data, error } = await db.rpc("ustore_unlink_google_identity", { p_account_id: accountId });
  if (error) throw error;
  return String(data || "NOT_LINKED");
}
