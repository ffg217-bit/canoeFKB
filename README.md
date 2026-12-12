# canoeFKB

Vereins-App mit Add-ons. Das erste Add-on ist **Kanu-Wettkampf**: Bibliothek aller Wettkämpfe, Wizard zum Anlegen, Rennbetrieb mit Startuhr und Ergebnislisten, Geräte im WLAN. Die Daten liegen in SQLite (eine Datei pro Wettkampf).

## Voraussetzungen

- Node.js ab 22.13 (entwickelt mit Node 26 LTS). Der Server nutzt das eingebaute `node:sqlite`, es sind keine zusätzlichen Pakete nötig.
- Git

## Start

```bash
npm install
npm start
```

Dann http://localhost:4200 öffnen. `npm start` startet den Server (Port 3000) und die Oberfläche (Port 4200) zusammen. Beenden mit `Strg+C`.

Für Tablets und Handys im WLAN:

```bash
npm run start:netz
```

Der Server schreibt die erreichbaren Adressen in die Konsole. Beim ersten Start fragt die Windows-Firewall nach Zugriff.

## Daten

Alle Wettkampfdaten liegen in `server/data/` (nicht im Repository). Zurücksetzen: Server beenden und den Ordner löschen. Einen Wettkampf sichern oder weitergeben: seine Datei in `server/data/events/` kopieren.

## Stand

Prototyp, in Entwicklung. Umgesetzt sind Wizard, Rennbetrieb, Startuhr, Ergebnislisten mit Druckansicht und Geräte-Rollen. Noch offen sind unter anderem Kontrolle und Fristen, Einsprüche, Halbfinale und Finale, Mannschaften sowie Import und Export in der Bibliothek. Die genaue Liste steht in Kapitel 26 des Gesamtkonzepts.

## Dokumentation

- `docs/konzept/kanu-webapp-gesamtkonzept-V003.md` Gesamtkonzept mit fachlichen Regeln und Umsetzungsstand (V002 bleibt als Vorgänger erhalten)
- `docs/architektur.md` Aufbau der Hülle, der Add-ons, des Servers und der Seiten
- `docs/rennbetrieb.md` Ablauf eines Wettkampftags in der App
- `docs/arbeitsweise.md` Einrichtung, Arbeiten mit Git, Zusammenarbeit mit der KI
- `server/README.md` Server, Dateien und Schnittstelle
