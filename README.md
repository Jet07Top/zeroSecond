# zeroSecond – Website

Bullet-Time-Fotobox für Events. Statische Website mit kleinem Node.js-Backend für Buchungsanfragen und einen Admin-Bereich. Gebaut für das Deployment mit **Docker Compose auf Dokploy**.

## Aufbau

```
public/              Website (index.html), Admin-Bereich (admin.html), Demo-Clips
server/
  index.js           Express-Server: statische Dateien + API
  auth.js            Better Auth (E-Mail + Passwort, nur für Admins)
  db.js              PostgreSQL-Verbindung + Tabellen der Website
  defaults.js        Grundfassung von Kontakt, Impressum, Datenschutz
  pricing.js         Preisberechnung (wie im Frontend)
  mail.js            E-Mail-Benachrichtigung (optional, SMTP)
docker-compose.yml        Produktiv (Dokploy): app + PostgreSQL
docker-compose.local.yml  Ergänzung für lokal: Port 8080, Mailpit, Live-Sync
Dockerfile
.env.example         alle Umgebungsvariablen mit Erklärung
start-local.ps1 / stop-local.ps1   lokale Testumgebung unter Windows
```

### Was das Backend macht

| Funktion | Route | Zugriff |
|---|---|---|
| Inhalte (E-Mail, Telefon, Impressum, Datenschutz, Preise) | `GET /api/settings` | öffentlich |
| Buchungsanfrage absenden (Preis wird serverseitig berechnet) | `POST /api/bookings` | öffentlich, Spam-Bremse + Honeypot |
| Anmelden, Abmelden, Passwort ändern | `/api/auth/*` (Better Auth) | Registrierung gesperrt |
| Anfragen ansehen, Status/Notiz ändern, löschen | `/api/admin/bookings` | Admin |
| Inhalte ändern / Grundfassung wiederherstellen | `/api/admin/settings` | Admin |
| Healthcheck | `GET /api/health` | öffentlich |

Schriften (Montserrat, Hanken Grotesk) und three.js werden über npm installiert und vom eigenen Server ausgeliefert, es gibt keine Verbindungen zu Google Fonts oder CDNs.

Der Admin-Account wird beim ersten Start aus `ADMIN_EMAIL` / `ADMIN_PASSWORD` angelegt, wenn noch kein Benutzer existiert. Eine öffentliche Registrierung gibt es nicht.

## Lokal testen (Windows, PowerShell)

Voraussetzung: [Docker Desktop](https://www.docker.com/products/docker-desktop/) läuft.

```powershell
cd <dieser Ordner>
powershell -ExecutionPolicy Bypass -File .\start-local.ps1
```

Beim ersten Start legt das Skript eine `.env` mit zufälligen Passwörtern an und zeigt die Admin-Zugangsdaten an.

- Website: http://localhost:8080
- Admin: http://localhost:8080/admin
- Test-Postfach (Mailpit): http://localhost:8025, hier landen alle E-Mails, nichts wird wirklich verschickt
- Datenbank: `localhost:5433`, Benutzer `zerosecond`, Passwort aus `.env`

Während der Entwicklung: `.\start-local.ps1 -Watch`, dann werden Änderungen in `public/` und `server/` automatisch in den Container übernommen.

Stoppen: `.\stop-local.ps1` (Daten bleiben), `.\stop-local.ps1 -Reset` (lokale Datenbank löschen).

Wichtig: Den Admin-Bereich über `http://localhost:8080` öffnen, nicht über `127.0.0.1`, sonst lehnt Better Auth die Anmeldung wegen der Herkunftsprüfung ab.

## Deployment auf Dokploy

1. Diesen Ordner in ein Git-Repository legen (GitHub, GitLab, Gitea …). `.env` nicht einchecken.
2. In Dokploy: **Project → Create Service → Compose**, Repository verbinden, *Compose Path* `./docker-compose.yml`.
3. Tab **Environment**: Variablen aus `.env.example` eintragen, mindestens
   - `BETTER_AUTH_URL` = die echte Adresse, z. B. `https://zerosecond.de`
   - `BETTER_AUTH_SECRET` = langer Zufallswert (`openssl rand -base64 32`)
   - `POSTGRES_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - optional SMTP-Daten für E-Mail-Benachrichtigungen
4. Tab **Domains**: Domain hinzufügen, *Service Name* `app`, *Container Port* `3000`, HTTPS mit Let's Encrypt.
5. **Deploy**. Beim ersten Start legt die App die Tabellen und den Admin-Account an.
6. Unter `https://<domain>/admin` anmelden, Passwort ändern, Impressum und Datenschutz ausfüllen. Danach `ADMIN_PASSWORD` in Dokploy wieder entfernen.

Die Datenbank liegt im Docker-Volume `db-data`. Für Backups in Dokploy unter *Volume Backups* einrichten oder regelmäßig `pg_dump` ausführen.

## Umgebungsvariablen

Siehe `.env.example`. Preise (`PRICE_PER_HOUR`, `NIGHT_SURCHARGE_PER_HOUR`) gelten für die Berechnung im Backend und werden auch an das Buchungsformular übergeben. Die Texte auf der Website („200 € pro Stunde“) stehen in `public/index.html` und müssen bei einer Preisänderung mit angepasst werden.

## Offene Punkte

- `package-lock.json` erzeugen (`npm install` einmal lokal ausführen) und einchecken, damit Builds reproduzierbar sind.
- Impressum und Datenschutz: Platzhalter in [eckigen Klammern] im Admin-Bereich ausfüllen und rechtlich prüfen lassen.
- SMTP-Zugang für E-Mail-Benachrichtigungen einrichten (z. B. vom E-Mail-Anbieter der Domain).

## Variante: GitHub Pages (statisch, ohne Server)

Die Website lässt sich auch ohne eigenen Server auf GitHub Pages veröffentlichen. Dann gibt es kein Backend: Buchungsanfragen laufen über einen Formular-Dienst (z. B. Formspree), Inhalte werden direkt in GitHub bearbeitet.

- `content/kontakt.txt`: E-Mail, Telefon, Formular-Adresse, Preise
- `content/impressum.txt`, `content/datenschutz.txt`: Rechtstexte
- `pages/admin.html`: Admin-Seite mit Links zum GitHub-Editor (wird zu `/admin.html`)
- `scripts/build-pages.mjs`: baut die statische Seite nach `_site/`
- `.github/workflows/pages.yml`: baut und veröffentlicht bei jedem Push auf `main`

Einrichten: Repository → **Settings → Pages → Source: GitHub Actions**. Eigene Domain unter **Settings → Pages → Custom domain**.
