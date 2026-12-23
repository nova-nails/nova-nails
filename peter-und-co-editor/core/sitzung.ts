// Anmeldung: Passwort-Hash, signiertes Sitzungs-Cookie (HMAC), CSRF-Token pro Sitzung.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { leitePasswortAb } from './ableitung.ts';

export const SITZUNG_TAGE = 30;
export const COOKIE = 'pe_sitzung';
const COOKIE_PFAD = '/api/pe';

const b64u = (b: Buffer) => b.toString('base64url');

const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** SHA-256 (hex) der Ableitung aus ableitung.ts, nie des rohen Passworts. */
export async function hashPasswort(email: string, passwort: string): Promise<string> {
  return sha256(await leitePasswortAb(email, passwort)).toString('hex');
}

/** «abgeleitet» kommt fertig gerechnet vom Browser. */
export function pruefePasswort(abgeleitet: string, gespeichert: string): boolean {
  return gleich(sha256(abgeleitet), Buffer.from(gespeichert, 'hex'));
}

const hmac = (secret: string, daten: string) => createHmac('sha256', secret).update(daten).digest();

function gleich(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface SitzungsDaten { e: string; x: number; n: string; f: string }

/** Fingerabdruck des Passwort-Hashes: neues Passwort → alte Sitzungen ungültig. */
const fingerabdruck = (secret: string, passwortHash: string) => b64u(hmac(secret, `pw:${passwortHash}`)).slice(0, 16);

export function erstelleSitzung(secret: string, passwortHash: string, email: string, jetzt = Date.now()): string {
  const daten: SitzungsDaten = { e: email, x: jetzt + SITZUNG_TAGE * 864e5, n: b64u(randomBytes(16)), f: fingerabdruck(secret, passwortHash) };
  const nutz = b64u(Buffer.from(JSON.stringify(daten)));
  return `${nutz}.${b64u(hmac(secret, nutz))}`;
}

export function leseSitzung(secret: string, passwortHash: string, email: string, token: string | undefined, jetzt = Date.now()): SitzungsDaten | null {
  if (!token || token.length > 1000) return null;
  const [nutz, sig, ...rest] = token.split('.');
  if (!nutz || !sig || rest.length) return null;
  if (!gleich(Buffer.from(sig, 'base64url'), hmac(secret, nutz))) return null;
  try {
    const d = JSON.parse(Buffer.from(nutz, 'base64url').toString()) as SitzungsDaten;
    if (d.e !== email || typeof d.x !== 'number' || d.x < jetzt || d.f !== fingerabdruck(secret, passwortHash)) return null;
    return d;
  } catch {
    return null;
  }
}

export const csrfFuer = (secret: string, nonce: string) => b64u(hmac(secret, `csrf:${nonce}`));

export function pruefeCsrf(secret: string, nonce: string, gesendet: string | null): boolean {
  return !!gesendet && gleich(Buffer.from(gesendet), Buffer.from(csrfFuer(secret, nonce)));
}

export function sitzungsCookie(token: string): string {
  return `${COOKIE}=${token}; Path=${COOKIE_PFAD}; HttpOnly; Secure; SameSite=Strict; Max-Age=${SITZUNG_TAGE * 86400}`;
}

export const abmeldeCookie = () => `${COOKIE}=; Path=${COOKIE_PFAD}; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function leseCookie(req: Request, name: string): string | undefined {
  for (const teil of (req.headers.get('cookie') ?? '').split(';')) {
    const [k, ...v] = teil.trim().split('=');
    if (k === name) return v.join('=');
  }
  return undefined;
}

/** Zufälliges Session-Secret für die Einrichtung. */
export const neuesSecret = () => b64u(randomBytes(32));
