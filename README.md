# canoeFKB

Vereins-App mit Add-ons. Das erste Add-on ist **Kanu-Wettkampf**: Bibliothek aller Wettkämpfe, Wizard zum Anlegen, Rennbetrieb mit Startuhr, Liveanzeige, Ergebnislisten und Finalrunden (bis zum DM-Format), Kontrolle mit Einspruchsfrist und Einsprüchen, Geräte im WLAN, Export und Import. Die Daten liegen in SQLite (eine Datei pro Wettkampf).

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

Alle Wettkampfdaten liegen in `server/data/` (nicht im Repository). Zurücksetzen: Server beenden und den Ordner löschen.

- **Export und Import:** In der Übersicht eines Wettkampfs gibt es "Exportieren", in der Bibliothek "Wettkampf importieren". Die Datei enthält personenbezogene Daten.
- **Sicherungen:** Der Server legt automatisch Sicherungen in `server/data/backups/` an (höchstens eine pro Minute, die letzten 30 je Wettkampf). Sie lassen sich über den Import wiederherstellen. Mit `CANOE_BACKUP_DIR` kann ein USB-Stick als Ziel dienen.

## Stand

Prototyp, in Entwicklung. Umgesetzt sind Wizard, Rennbetrieb, Startuhr, Ergebnislisten mit Druckansicht, Kontrolle mit Einspruchsfrist, Einsprüche, Geräte-Rollen, Export, Import und Sicherungen. Noch offen sind unter anderem Mannschaften und C2, Kayak Cross und PDF-Export. Die genaue Liste steht in Kapitel 26 des Gesamtkonzepts.

## Dokumentation

- `docs/konzept/kanu-webapp-gesamtkonzept-V003.md` Gesamtkonzept mit fachlichen Regeln und Umsetzungsstand (V002 bleibt als Vorgänger erhalten)
- `docs/architektur.md` Aufbau der Hülle, der Add-ons, des Servers und der Seiten
- `docs/rennbetrieb.md` Ablauf eines Wettkampftags in der App
- `docs/arbeitsweise.md` Einrichtung, Arbeiten mit Git, Zusammenarbeit mit der KI
- `server/README.md` Server, Dateien und Schnittstelle
