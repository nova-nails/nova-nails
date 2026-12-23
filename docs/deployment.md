# Deployment und Übergabe – Nova Nails

Grundsatz: Alle Konten gehören Julia Tellenbach. Peter & Co wird nur eingeladen. Keine kostenpflichtigen Dienste.

## 1. GitHub
1. Julia legt ein GitHub-Konto an (Gratis, ihre E-Mail-Adresse).
2. Repo an Julias GitHub-Konto `nova-nails` übertragen (erledigt 2026-10-29): `nova-nails/nova-nails`, öffentlich, `raxmon04` ist Collaborator (Write).
3. Julia lädt `raxmon04` als Collaborator (Write) ein.
4. Lokal Remote anpassen: `git remote set-url origin https://github.com/<julia>/nova-nails.git`
5. Bearbeiten-Modus: neuen Fine-grained Token für das übertragene Repo erstellen, `PE_GITHUB_TOKEN` in Cloudflare ersetzen, alten Token löschen (`docs/bearbeiten-modus.md`).

## 2. Cloudflare
Seit dem Umzug läuft die Website als **Cloudflare Worker mit Static Assets** im Gratis-Konto von Julia (Login über ihr GitHub `nova-nails`, Ramon ist Super Administrator).

| Teil | Wo |
|---|---|
| Konfiguration | `wrangler.jsonc`, Header in `public/_headers`, Node-Version in `.node-version` |
| Seiten | `dist/`, werden ohne Code ausgeliefert (gratis, unbegrenzt) |
| Code | `worker/index.ts`, läuft nur für `/api/pe/*` (Bearbeiten-Modus) |
| Datenbank | D1 `nova-nails`, eine Tabelle für Fehlversuche beim Login (`migrations/`) |
| Deploy | Workers Builds: jeder Push auf `main` baut und stellt online (`npm run build`, `npx wrangler deploy`) |
| Secrets | `PE_EMAIL`, `PE_PASSWORT_HASH`, `PE_SESSION_SECRET`, `PE_GITHUB_TOKEN` (`docs/bearbeiten-modus.md`) |

**Eine Version zurück:** Cloudflare → Worker `nova-nails` → Deployments → vorige Version aktivieren.

**Gratis-Limits:** 3000 Build-Minuten pro Monat (ein Build dauert 1 bis 2 Minuten), 100 000 Aufrufe der Editor-API pro Tag, 10 ms CPU pro Aufruf. Darum rechnet beim Login das Gerät und nicht der Server.

### Umzug von Netlify (Stand 2026-12-23: Code fertig auf Branch `cloudflare`, noch nichts online)
Die Live-Seite bleibt bis Schritt 7 auf Netlify.

1. **Ramon:** Bei cloudflare.com mit Julias GitHub registrieren (Free). Unter Manage Account → Members `ramonpeter6@gmail.com` als Super Administrator einladen und annehmen.
2. **Claude:** `npx wrangler login` (Ramon wählt Julias Konto), `npx wrangler d1 create nova-nails`, `account_id` und `database_id` in `wrangler.jsonc` eintragen, `npx wrangler d1 migrations apply nova-nails --remote`, erster Deploy auf die Testadresse `workers.dev`.
3. **Ramon:** Die vier Secrets beim Worker eintragen (`docs/bearbeiten-modus.md`).
4. **Mit Ramons Ja:** `cloudflare` nach `main` mergen und pushen. Netlify baut dank `ignore = "exit 0"` nichts mehr, der alte Stand bleibt online. Ab hier bearbeitet Julia nichts, bis Schritt 7 fertig ist.
5. **Ramon:** Worker → Settings → Builds → Repo `nova-nails/nova-nails` verbinden, Branch `main`, Build `npm run build`, Deploy `npx wrangler deploy`, Builds für andere Branches aus.
6. **Test auf der Testadresse:** `/bearbeiten` öffnen, anmelden, Text ändern, veröffentlichen, warten bis «online» kommt. Auch am iPhone.
7. **Domain umstellen, an einem ruhigen Abend.** Domain und Mail bleiben bei Infomaniak, nur die Nameserver wechseln.
   1. Cloudflare: Domain `novanails-studio.ch` hinzufügen (Free), `docs/dns-zone.txt` importieren, Proxy überall aus, mit Infomaniak vergleichen. Kein Email Routing aktivieren.
   2. Infomaniak: DNSSEC ausschalten und **sofort** die zwei Cloudflare-Nameserver eintragen. Rund 1 Stunde lang sind Website und Mail für viele nicht erreichbar, Mails kommen verspätet an.
   3. Sobald die Zone aktiv ist: `www` löschen, in `wrangler.jsonc` `"routes": [{ "pattern": "www.novanails-studio.ch", "custom_domain": true }]`, `"workers_dev": false` und `"preview_urls": false` ergänzen, pushen.
   4. `novanails-studio.ch` ohne www: A-Eintrag durch AAAA `100::` (Proxy an) ersetzen, Redirect Rule 301 auf `https://www.novanails-studio.ch/${1}`. «Always Use HTTPS» an, Minimum TLS 1.2.
   5. Mail senden und empfangen, `/bearbeiten` und Buchung prüfen.
8. **Nach 1 bis 2 Wochen:** Netlify-Projekt löschen, danach im Repo `netlify.toml`, `netlify/`, `peter-und-co-editor/adapter/netlify/`, `@netlify/blobs` und den Befehl `vorbereiten` (`generated/build-info.ts`) entfernen.

**Rückweg bis Schritt 8:** `A` auf `75.2.60.5` und `www` als CNAME auf `novanails-studio.netlify.app` setzen, Proxy aus. Der Bearbeiten-Modus auf Netlify läuft dann mit dem alten Passwort-Hash, veröffentlicht aber nichts mehr.

## 3. Domain
1. **`novanails-studio.ch`** (Wunsch der Inhaberin, 2026-10-28) bei Infomaniak, auf Julias Namen, ca. CHF 10–20/Jahr. Gratis-Mail `kontakt@novanails-studio.ch` ebenfalls dort.
2. Hauptadresse ist `https://www.novanails-studio.ch` (`site` in `astro.config.mjs`: Canonical, Sitemap, OG-Bild), ohne www wird weitergeleitet.

## 4. Online-Buchung (Cal.com)
Empfehlung: **Cal.com Free** auf Julias Konto, (cal.eu nimmt seit 2026 keine neuen Konten mehr an, Daten liegen international, Datenschutz entsprechend formuliert). Einrichtung Schritt für Schritt (Konto, Verfügbarkeit, Event-Typen, Buchungsfragen, Link eintragen): **`docs/cal-com-einrichtung.md`**.

Sobald `booking.url` in `content/site.json` gesetzt ist, erscheint auf der Startseite die Sektion «Termin buchen» mit dem Cal.com-Kalender (Inline-Embed, lädt beim Hinscrollen), alle «Termin buchen»-Buttons (Header, Hero, Anfahrt, 404) springen dorthin und die Datenschutzerklärung zeigt den Cal.com-Abschnitt automatisch. Optional `booking.events` für Direktlinks je Leistung. Leer = Buttons führen zu WhatsApp.

Alternativen geprüft: SimplyBook.me (Free bis 50 Buchungen/Monat, aber Branding und Werbung), Calendly (Free nur 1 Event-Typ, USA). Keine ist besser als Cal.com Free mit EU-Region.

Solange `booking.url` leer ist: «Termin buchen» öffnet WhatsApp mit vorausgefülltem Text, daneben «Anrufen».

## 5. Vor dem Livegang
- `docs/todo-inhaberin.md` abarbeiten
- Logo-SVG ersetzen, sobald Original aus Canva da ist (`brand/`, dann `npm run assets` anpassen)
- Abschluss-Checkliste im Vault: `10-Peter-und-Co/kunden/nova-nails/abschluss/website-abschluss.md`

## 6. Schalter (alle in `content/site.json`)
| Schalter | Wirkung |
|---|---|
| `schalter.preisphase` | `"ausbildung"` = Hinweis «Zahl, was es dir wert ist» + reguläre Preise; `"regulaer"` = nur Preisliste |
| `schalter.showOpeningBanner` | Hinweis «Eröffnung November 2026» im Hero und in der Meta-Beschreibung |
| `schalter.showGallery` | Galerie ein/aus (nur Fotos mit `freigegeben: true` aus `content/galerie.json`) |
| `booking.url` | Buchungslink; leer = WhatsApp-Fallback |
| `booking.events` | Cal.com-Slug je Leistung; leer = kein Direktlink auf der Leistungskarte |
| `social.instagram`, `social.tiktok` | Links; leer = ausgeblendet |
| `kursabschluss` | Datum; Preis-Label «Preis ab …» statt «Preis nach Ausbildung» |

## 7. Repo öffentlich
`nova-nails/nova-nails` ist seit 2026-10-29 **öffentlich** (geprüft: keine Secrets, keine privaten Daten in Dateien und History). Grund war der Gratis-Plan von Netlify. Cloudflare braucht das nicht, nach dem Umzug kann Julia es auf privat stellen.
