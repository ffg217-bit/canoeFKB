# Kanu-Server

Lokaler Server für die Kanu-Wettkampf-App. Er nutzt nur Bordmittel von Node.js (`node:http` und `node:sqlite`), es gibt keine zusätzlichen Pakete.

## Starten

- Alles zusammen (Server und Angular): `npm start` im Projektordner
- Nur der Server: `npm run start:server`

Der Server lauscht auf `http://127.0.0.1:3000`. Mit `PORT=...` und `HOST=0.0.0.0` lässt sich das ändern, zum Beispiel für Tablets im WLAN.

## Daten

Die Dateien liegen in `server/data/` (mit `CANOE_DATA_DIR` änderbar):

- `library.sqlite`: Liste aller Wettkämpfe (Titel, Zeitraum, Status)
- `events/<id>.sqlite`: eine Datei pro Wettkampf mit normalisierten Tabellen

Zum Zurücksetzen: Server beenden und den Ordner `server/data/` löschen. Einen Wettkampf sichern oder weitergeben: seine `.sqlite`-Datei kopieren (die Dateien `-wal` und `-shm` daneben nur bei laufendem Server).

## Schnittstelle

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/health` | Lebenszeichen |
| GET | `/api/competitions` | alle Wettkämpfe |
| GET | `/api/competitions/:id` | ein Wettkampf |
| PUT | `/api/competitions/:id` | Wettkampf anlegen oder ersetzen |
| DELETE | `/api/competitions/:id` | Wettkampf samt Datei löschen |

## Tabellen je Wettkampf

`event`, `course`, `boat_class_selected`, `age_class_selected`, `club`, `athlete`, `entry`, `entry_member`, `phase`, `start_list_run`, `start_slot`.

Schemaänderungen kommen als neuer Eintrag in `src/schema.js`. Die Version steht in der Datei (`PRAGMA user_version`) und wird beim Öffnen automatisch angehoben.
