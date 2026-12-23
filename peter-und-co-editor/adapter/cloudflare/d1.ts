// KV auf D1 (Tabelle `kv`, migrations/0001_init.sql). Enthält nur Fehlversuche beim Login, mit IP-Adresse.
import type { KV } from '../../core/speicher.ts';

const TAG = 86400;

export function d1Kv(db: D1Database): KV {
  return {
    async get<T>(k: string) {
      const zeile = await db.prepare('SELECT v FROM kv WHERE k = ?1').bind(k).first<{ v: string }>();
      return zeile ? (JSON.parse(zeile.v) as T) : null;
    },
    async set(k, v) {
      const jetzt = Math.floor(Date.now() / 1000);
      await db.batch([
        // Alte IP-Adressen nicht aufbewahren
        db.prepare('DELETE FROM kv WHERE expires_at < ?1').bind(jetzt),
        v === null
          ? db.prepare('DELETE FROM kv WHERE k = ?1').bind(k)
          : db.prepare('INSERT INTO kv (k, v, expires_at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = ?2, expires_at = ?3').bind(k, JSON.stringify(v), jetzt + TAG),
      ]);
    },
  };
}
