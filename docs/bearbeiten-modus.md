# Bearbeiten-Modus (Peter & Co Editor)

Julia ändert Texte, Preise und ihr Porträt direkt auf der echten Seite unter **`/bearbeiten`**: antippen, tippen, «Veröffentlichen». Ein Klick ergibt **einen** Commit und damit **einen** Deploy. Ersetzt Keystatic und Tina (Branches am 2026-10-27 gelöscht; Vergleich: Vault `40-Wissen/cms-vergleich-keystatic-tina`).

Stand 2026-12-23: Umbau auf Cloudflare fertig (Branch `cloudflare`), lokal im echten Worker getestet. Umzug: `docs/deployment.md`, Abschnitt 2.

## Aufbau

```
peter-und-co-editor/          wiederverwendbar, nichts Nova-spezifisches
  core/                       hosting-unabhängig (Web-Standard Request → Response, node:crypto)
    api.ts                    Routen /api/pe/*: Login, Sitzung, Status, Veröffentlichen (Validierung, Konflikte, ein Commit)
    schema.ts                 Feld-Schema, Prüfung, Bereinigung (auch im Browser und im Build)
    ableitung.ts              Passwort-Ableitung im Browser (PBKDF2, 600 000 Runden)
    sitzung.ts                Passwort-Hash (SHA-256 der Ableitung), HMAC-Sitzungs-Cookie, CSRF
    github.ts                 RepoZugriff über die Git Data API (Blob → Tree → Commit → Ref)
    bild.ts                   Bildprüfung (JPEG/WebP, Masse aus dem Dateikopf)
    speicher.ts               Interface KV (Rate-Limit) + Arbeitsspeicher-Variante
    deploy.ts                 Interface DeployStatus
    texte.ts                  alle Texte für Julia und Fehlercodes
  adapter/cloudflare/         einziger Cloudflare-Teil: Env lesen, D1 als KV
  adapter/netlify/            alt, entfällt nach dem Umzug
  client/                     Editor im Browser (Vanilla TS, ca. 27 KB JS + 8 KB CSS, nur auf /bearbeiten)
  astro/                      pe()-Helper, PeText, Editor.astro (Daten + Skript)
  build/                      pe.ts (vorbereiten, inhalte, seite, passwort), build-info.ts
  dev/server.ts               lokaler Server (Fake-GitHub mit echten Builds oder echtes GitHub)
worker/index.ts               Einstieg auf Cloudflare, Pfade /api/pe/*
.github/workflows/build-pruefen.yml   baut bei Push auf main wie Cloudflare, Mail bei Fehler
pe.config.ts                  seitenspezifisch: welche Felder, Limits, Bildformate
content/texte.json            neu: Abschnitts-Titel/Einleitungen, die vorher fest im Code standen
src/pages/bearbeiten.astro    gleiche Startseite (src/components/Startseite.astro) + Editor
src/pages/pe-version.json.ts  welcher Commit gerade online ist
```

**Öffentliche Seiten bleiben byte-identisch** mit `main` (`dist/index.html`, Impressum, Datenschutz, 404, Sitemap, CSS). Deshalb sind auch Lighthouse (100/96/100/100, CLS 0) und axe unverändert. `data-pe` gibt es nur auf `/bearbeiten`: `pe()` liefert dort den Pfad, sonst `undefined`, und Astro lässt das Attribut dann weg. Spread-Attribute (`{...x}`) sind bewusst nicht verwendet, weil Astro sonst Scope-Klassen ins öffentliche HTML schreibt.

## Felder (pe.config.ts)
Änderbar sind alle sichtbaren Texte der Startseite: Hero, Eröffnung, Leistungen (Name, Beschreibung, Dauer, Preise), Aufpreis, Hinweise, Ausbildungs-Kasten, Über mich (Titel, Absätze, Kästen, Porträt + Beschreibung), Gut zu wissen, Anfahrt-Texte und Abschnittstitel. Galerie-Fotos sind vorbereitet (1:1), sobald es Fotos gibt.

**Nicht änderbar** (bleibt bei Ramon): Name, Untertitel, Adresse, Telefon, WhatsApp, E-Mail, SEO, Schalter, Buchung, Impressum und Datenschutz.

Limits sind aus der Gestaltung abgeleitet und mit `npm run pe:limits` geprüft: Jedes Feld wird bis zum Limit gefüllt, bei 390 und 1280 px ragt nichts hinaus. Preise gehen bis höchstens 999, weil «CHF 9999–9999» bei drei Spalten die Karte sprengt.

**Achtung, Leistungsname:** `site.json → booking.events` ordnet Cal.com-Slugs dem Namen zu. Benennt Julia eine Leistung um, fehlt deren Direktlink, bis der Schlüssel dort angepasst ist. Aktuell sind alle Slugs leer, also ohne Folgen.

## Ablauf Veröffentlichen
1. Der Browser sendet `{ pfad, alt, neu }` je Änderung und Fotos als base64 (zugeschnitten, ≤ maxPx, < 1 MB, WebP oder JPEG).
2. Die Function prüft Sitzung, CSRF und Origin. Danach validiert sie **jedes Feld** gegen das Schema: nur bestehende Pfade, kein neuer Eintrag, Typ, Limit, HTML entfernt. Bei Fotos prüft sie Format, Grösse, Pixel und Seitenverhältnis.
3. Sie liest die Dateien am aktuellen Branch-Stand. Steht ein Feld dort noch auf `alt`, wird es übernommen. Ist es inzwischen anders (z. B. Ramon hat gepusht), entsteht ein **Konflikt nur für dieses Feld**, und Julia wird gefragt: «Deine Version behalten?». Andere Änderungen werden einfach zusammengeführt.
4. Alle geänderten Dateien werden nochmals vollständig validiert und dann als **ein Commit** geschrieben, z. B. «Julia: Hero-Titel, Preis (Maniküre), Porträt». Das alte Foto wird im selben Commit gelöscht. Ist der Branch inzwischen weiter (Ref-Update schlägt fehl), versucht sie es automatisch bis zu 3-mal.
5. Der Browser fragt `/pe-version.json` ab, bis der neue Commit online ist, und zeigt dann «Fertig, deine Änderungen sind online!».

Beim Öffnen von `/bearbeiten` vergleicht der Editor den eingebetteten Build-Commit mit dem GitHub-Stand. Läuft noch ein Deploy, sieht Julia «Deine letzte Änderung wird gerade online gestellt …» und kann erst danach weiterarbeiten.

**Build-Sicherheit:** `npm run build` = `pe.ts vorbereiten` (alle `content/*.json` gegen das Schema, Bilddateien vorhanden) → `astro build` → `pe.ts seite` (jedes `data-pe` im Schema und umgekehrt, öffentliche Seiten ohne Editor-Code). Ein Fehler bricht ab, und die alte Seite bleibt online.

## Fehlerfälle (alle einmal ausgelöst, `npm run pe:abnahme`)
| Fall | Julia sieht | Screenshot |
|---|---|---|
| Kein Internet | «Keine Verbindung. Deine Änderungen sind gespeichert, versuch es gleich nochmal.» | `pe-fehler-offline.png` |
| Anmeldung abgelaufen | Anmeldung mit «Bitte melde dich nochmal an. Deine Änderungen sind gespeichert.», danach wird automatisch veröffentlicht | `pe-fehler-abgelaufen.png` |
| Gleichzeitig geändert, gleiches Feld | «Dieses Feld wurde inzwischen geändert. Deine Version behalten?» mit beiden Versionen | `pe-fehler-konflikt.png` |
| Foto unbrauchbar | «Dieses Foto klappt leider nicht. Versuch ein anderes oder mach einen Screenshot davon.» | `pe-fehler-foto.png` |
| Bau schlägt fehl | «Das hat nicht geklappt, Ramon ist informiert. Deine Website bleibt wie vorher online.» | `pe-fehler-bau.png` |
| Veröffentlichung läuft noch | «Deine letzte Änderung wird gerade online gestellt …» | `pe-fehler-laeuft.png` |
| Falsches Passwort / zu viele Versuche | «E-Mail oder Passwort stimmt nicht.» / «Bitte warte 15 Minuten» | `pe-fehler-login.png` |
| Buchstabe im Preis, leeres Feld, zu lang | «Bitte nur eine Zahl, z. B. 40» / «Dieses Feld darf nicht leer sein.» / «Mehr Platz hat es hier nicht.» | `pe-4-preis.png` |

Technische Details stehen nur in der Konsole bzw. im Worker-Log. **Bau-Fehler** erkennt der Editor nach 10 Minuten Wartezeit. «Ramon ist informiert» stimmt dank der GitHub Action `Build prüfen` (Einrichtung, Schritt 5).

## Einrichtung Cloudflare
Umzug und Konto: `docs/deployment.md`, Abschnitt 2. Repo und Branch stehen in `wrangler.jsonc`.

1. **GitHub-Token:** Der bestehende Token gilt weiter (läuft am 2027-10-29 ab). Neu erstellen: github.com → Settings → Developer settings → Fine-grained tokens, Resource owner `nova-nails`, nur Repo `nova-nails/nova-nails`, Permission **Contents: Read and write**, sonst nichts.
2. **Passwort:** `npm run pe:passwort` fragt Julias E-Mail und Passwort (mind. 10 Zeichen, Eingabe unsichtbar) und gibt die Werte aus. Nicht in Chats oder Mails kopieren. Der alte Hash von Netlify funktioniert hier nicht, das Passwort selbst kann gleich bleiben.
3. **Secrets:** Cloudflare → Worker `nova-nails` → Settings → Variables and Secrets → Add, Typ **Secret** (`PE_EMAIL` darf eine normale Variable sein):

| Secret | Wert |
|---|---|
| `PE_EMAIL` | Julias E-Mail (Login), genau wie bei `pe:passwort` eingegeben |
| `PE_PASSWORT_HASH` | aus `npm run pe:passwort` |
| `PE_SESSION_SECRET` | aus `npm run pe:passwort` (nur einmal setzen, ein Wechsel meldet alle ab) |
| `PE_GITHUB_TOKEN` | Token aus Schritt 1 |

4. **Mail bei kaputtem Bau:** Die GitHub Action `Build prüfen` baut bei jedem Push auf `main` und mailt bei einem Fehler dem Besitzer des Tokens (Julia, `kontakt@novanails-studio.ch`). Einmal prüfen: github.com → Settings → Notifications → Actions.

**Passwort oder E-Mail ändern:** `npm run pe:passwort`, dann `PE_PASSWORT_HASH` (und `PE_EMAIL`) ersetzen. Alte Sitzungen werden damit ungültig. Die E-Mail steckt im Hash, eine neue E-Mail braucht also immer einen neuen Hash.

**Warum rechnet der Browser?** Workers Free erlaubt 10 ms CPU pro Aufruf, scrypt brauchte 109 ms. Der Browser leitet das Passwort ab (PBKDF2-SHA256, 600 000 Runden, E-Mail als Salt), der Server speichert und vergleicht nur den SHA-256 davon. Fehlversuche: 5 pro IP und 30 insgesamt in 15 Minuten, IP-Adressen werden nach spätestens einem Tag beim nächsten Login gelöscht.

## Lokal testen
```bash
npm run pe:dev                 # http://localhost:4335/bearbeiten, Zugang in peter-und-co-editor/dev/test-zugang.json (wird erzeugt)
npm run pe:abnahme             # Klickpfad am Handy + alle Fehlerfälle, Screenshots docs/screenshots/pe-*.png
npm run pe:limits              # Zeichenlimits gegen das Layout
npm run pe:axe                 # Barrierefreiheit Editor + Startseite
npm run pe:sicherheit          # manipulierte Anfragen (zuletzt ausführen: sperrt das Login für 15 Min.)
```
`pe:dev` kopiert den Arbeitsstand nach `.pe-dev/repo` (eigenes Git-Repo). Jede Veröffentlichung wird dort wirklich gebaut (wie ein Deploy). Gegen echtes GitHub:
```bash
PE_GITHUB_TOKEN=… PE_GITHUB_REPO=nova-nails/nova-nails PE_BRANCH=editor-test npm run pe:dev -- --github --port 4336
```

## Offen / bekannt
- Auf Cloudflare selbst noch nicht getestet, nur lokal (`npx wrangler dev`).
- Getestet mit Chromium (Playwright, Handy-Emulation 390 px). Echtes iPhone/Safari noch nicht: vor allem Kamera-Upload (HEIC wird von Safari beim Hochladen in JPEG umgewandelt) und `contenteditable="plaintext-only"` (Safari ok, Firefox ab 136).
- Nicht in v1: Fotos hinzufügen, Bereiche ein-/ausblenden oder verschieben, Leistungen hinzufügen.
