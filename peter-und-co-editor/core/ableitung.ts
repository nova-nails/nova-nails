// Passwort-Ableitung auf dem Gerät der Kundin (PBKDF2). Cloudflare Workers Free erlaubt nur 10 ms CPU pro Anfrage,
// deshalb rechnet der Browser, und der Server vergleicht nur noch einen SHA-256 der Ableitung (sitzung.ts).
// Läuft gleich im Browser und in Node (Passwort-Werkzeug, Tests). Die E-Mail ist der Salt: neue E-Mail = neuer Hash.
const RUNDEN = 600_000;

export async function leitePasswortAb(email: string, passwort: string): Promise<string> {
  const bytes = (s: string) => new TextEncoder().encode(s);
  const schluessel = await crypto.subtle.importKey('raw', bytes(passwort.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const salt = bytes(`peter-und-co-editor:${email.trim().toLowerCase()}`);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: RUNDEN }, schluessel, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
