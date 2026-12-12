# Kanu-Server

Lokaler Server für die Kanu-Wettkampf-App. Er nutzt nur Bordmittel von Node.js (`node:http` und `node:sqlite`), es gibt keine zusätzlichen Pakete. Voraussetzung: Node.js ab 22.13, entwickelt mit Node 26 LTS.

## Starten

- Alles zusammen (Server und Angular): `npm start` im Projektordner
- Im WLAN erreichbar: `npm run start:netz`
- Nur der Server: `npm run start:server`

Der Server lauscht standardmäßig auf `http://127.0.0.1:3000`.

| Umgebungsvariable | Bedeutung | Standard |
|---|---|---|
| `PORT` | Port des Servers | 3000 |
| `HOST` | Adresse; `0.0.0.0` für alle Netzwerkkarten | 127.0.0.1 |
| `WEB_PORT` | Port der Oberfläche, nur für die angezeigten Adressen | 4200 |
| `CANOE_DATA_DIR` | Ordner für die Datenbanken | `server/data` |

## Daten

- `library.sqlite`: Liste aller Wettkämpfe (Titel, Zeitraum, Status)
- `events/<id>.sqlite`: eine Datei pro Wettkampf mit normalisierten Tabellen

Zurücksetzen: Server beenden und `server/data/` löschen. Einen Wettkampf sichern oder weitergeben: seine `.sqlite`-Datei kopieren (die Dateien `-wal` und `-shm` daneben nur bei laufendem Server). Die Dateien enthalten personenbezogene Daten von Athleten.

## Schnittstelle

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/health` | Lebenszeichen |
| GET | `/api/netz` | Adressen des Rechners im lokalen Netz |
| GET | `/api/competitions` | alle Wettkämpfe |
| GET | `/api/competitions/:id` | ein Wettkampf |
| PUT | `/api/competitions/:id` | Wettkampf anlegen oder ersetzen (Wizard-Daten) |
| DELETE | `/api/competitions/:id` | Wettkampf samt Datei löschen |
| GET | `/api/competitions/:id/race` | Rennstand: Phasenstatus, Läufe, Zeiten, Strafen, Startverzögerung |
| POST | `/api/competitions/:id/race/start` | Start erfassen (Serverzeit) |
| POST | `/api/competitions/:id/race/ziel` | Ziel erfassen, Fahrzeit = Ziel minus Start |
| POST | `/api/competitions/:id/race/zeit` | Fahrzeit von Hand setzen oder löschen |
| POST | `/api/competitions/:id/race/strafe` | Strafen je Tor setzen (0, 2, 50) oder mit `null` löschen |
| POST | `/api/competitions/:id/race/irm` | Kennzeichen DNS, DNF, DSQ, DQB setzen oder löschen |
| POST | `/api/competitions/:id/race/phase` | Phasenstatus ändern (Wiederöffnen nur mit Grund) |
| POST | `/api/competitions/:id/race/verzoegerung` | Startverzögerung in Sekunden |
| GET | `/api/competitions/:id/events` | Live-Kanal (Server-Sent Events) |

Fehler kommen als JSON `{ "fehler": "Text" }` mit passendem Statuscode (400 ungültig, 404 nicht gefunden, 409 Konflikt, zum Beispiel bei einer offiziellen Phase).

## Tabellen je Wettkampf

`event`, `course`, `boat_class_selected`, `age_class_selected`, `club`, `athlete`, `entry`, `entry_member`, `phase`, `start_list_run`, `start_slot`, `run`, `penalty`, `phase_state`, `race_setting`, `audit_log`.

Schemaänderungen kommen als neuer Eintrag in `src/schema.js`. Die Version steht in der Datei (`PRAGMA user_version`) und wird beim Öffnen automatisch angehoben. Bestehende Datenbanken werden dabei nicht gelöscht.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `src/index.js` | HTTP-Server und Weiche |
| `src/db.js` | einzige Stelle, die `node:sqlite` kennt |
| `src/schema.js` | Tabellen und Migrationen |
| `src/library.js`, `src/event.js` | Bibliothek und Wettkampf-Dokument |
| `src/race.js` | Rennbetrieb mit Audit-Protokoll |
| `src/events.js` | Live-Kanal (SSE) |
| `src/validate.js` | Prüfung aller Eingaben |
| `src/netz.js` | Netzwerkadressen |
