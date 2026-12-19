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
| `CANOE_BACKUP_DIR` | Ordner für automatische Sicherungen (zum Beispiel USB-Stick) | `server/data/backups` |
| `CANOE_FRIST_SEKUNDEN` | nur zum Testen: überschreibt die Einspruchsfrist | aus dem Regelprofil |

## Daten

- `library.sqlite`: Liste aller Wettkämpfe (Titel, Zeitraum, Status)
- `events/<id>.sqlite`: eine Datei pro Wettkampf mit normalisierten Tabellen
- `backups/<id>/`: automatische Sicherungen, höchstens eine pro Minute, die letzten 30 bleiben; jede Datei ist ein vollständiger Wettkampf und lässt sich importieren
- `tmp/`: Zwischenablage für Export und Import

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
| POST | `/api/competitions/:id/race/phase` | Phasenstatus auf geplant, läuft oder vorläufig setzen (Wiederöffnen einer offiziellen Phase nur mit Grund) |
| POST | `/api/competitions/:id/race/kontrolle` | Kontrolle durch zwei Kampfrichter quittieren (Status kontrolliert, Einspruchsfrist beginnt) |
| POST | `/api/competitions/:id/race/folgeliste` | Startliste eines Hoffnungslaufs, Halbfinales oder Finales schreiben (Starter in Startreihenfolge, nur vor dem ersten Start, Vorphase mindestens vorläufig) |
| POST | `/api/competitions/:id/race/konflikt` | Widersprüchliche Strafeingabe klären (Wert für ein Tor festlegen) |
| POST | `/api/competitions/:id/race/ausgabe` | Haken der Startnummernausgabe je Verein setzen |
| POST | `/api/competitions/:id/race/offiziell` | Phase offiziell setzen (nur nach Fristende und ohne offene Einsprüche) |
| POST | `/api/competitions/:id/race/einspruch` | Einspruch, Protest oder Berufung erfassen |
| POST | `/api/competitions/:id/race/entscheidung` | Einspruch entscheiden (Text, Auswirkung, Gebühr) |
| POST | `/api/competitions/:id/race/verzoegerung` | Startverzögerung in Sekunden |
| GET | `/api/competitions/:id/export` | Wettkampf als SQLite-Datei herunterladen |
| POST | `/api/import` | SQLite-Datei (Rohdaten im Body) als neuen Wettkampf einlesen |
| GET | `/api/competitions/:id/events` | Live-Kanal (Server-Sent Events) |

Fehler kommen als JSON `{ "fehler": "Text" }` mit passendem Statuscode (400 ungültig, 404 nicht gefunden, 409 Konflikt, zum Beispiel bei einer offiziellen Phase).

## Tabellen je Wettkampf

`event`, `course`, `boat_class_selected`, `age_class_selected`, `club`, `athlete`, `entry`, `entry_member`, `course_gate`, `course_sector`, `club_check`, `phase` (mit Art und Qualifikanten), `start_list_run`, `start_slot`, `run`, `penalty`, `phase_state`, `race_setting`, `audit_log`, `inquiry`.

Schemaänderungen kommen als neuer Eintrag in `src/schema.js`. Die Version steht in der Datei (`PRAGMA user_version`) und wird beim Öffnen automatisch angehoben. Bestehende Datenbanken werden dabei nicht gelöscht.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `src/index.js` | HTTP-Server und Weiche |
| `src/db.js` | einzige Stelle, die `node:sqlite` kennt |
| `src/schema.js` | Tabellen und Migrationen |
| `src/library.js`, `src/event.js` | Bibliothek und Wettkampf-Dokument |
| `src/race.js` | Rennbetrieb, Kontrolle, Einsprüche mit Audit-Protokoll |
| `src/regeln.js` | Profilparameter: Einspruchsfrist, Landesverband-Pflicht |
| `src/backup.js` | automatische Sicherungen |
| `src/transfer.js` | Export und Import |
| `src/events.js` | Live-Kanal (SSE) |
| `src/validate.js` | Prüfung aller Eingaben |
| `src/netz.js` | Netzwerkadressen |
