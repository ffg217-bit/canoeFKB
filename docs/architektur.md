# Architektur

## Überblick

```text
Browser (Angular)  ──/api──►  Node.js-Server  ──►  SQLite-Dateien
  Hülle + Add-ons           node:http, SSE         library.sqlite
                                                   events/<id>.sqlite
```

Die App besteht aus einer kleinen **Hülle** (Shell) und beliebig vielen **Add-ons**. Die Hülle zeigt die allgemeine Vereinsübersicht und eine Navigation. Jedes Add-on ist ein abgeschlossener Funktionsbereich, der sich nur über einen festen Vertrag einhängt. Das erste Add-on ist `kanu-wettkampf`. Spätere Add-ons (Beispiele, noch nicht geplant): Mitglieder, Termine, Material.

Im Entwicklungsbetrieb liefert der Angular-Entwicklungsserver (Port 4200) die Oberfläche und leitet `/api` über `proxy.conf.json` an den Server (Port 3000) weiter.

## Vertrag der Add-ons

Datei: `src/app/core/addons/addon.model.ts`. Ein Add-on liefert `id`, `title`, `description`, `path` und `loadRoutes`. Mehr weiß die Hülle nicht über ein Add-on. Die Routen werden erst beim ersten Aufruf geladen (lazy). Eingetragen wird in `src/app/addons/index.ts`, der einzigen Stelle, die alle Add-ons kennt.

## Ordner

```text
src/app/
  core/addons/          Vertrag (Typen), von Hülle und Add-ons genutzt
  shell/                Startseite der Hülle
  addons/
    index.ts            Register
    kanu-wettkampf/
      kanu.addon.ts     Beschreibung
      kanu.routes.ts    Routen
      data/             Datendienste und Datenmodell
      pages/            Seiten (Bibliothek, Übersicht, Rennbetrieb, Startuhr, Ergebnisse, Gerät)
      race/             Rechenlogik und Bausteine des Rennbetriebs (Wertung, Qualifikation, Zeiten, Tor-Raster, Kontrolle, Einsprüche, Startliste für Finalrunden)
      wizard/           Wizard zum Anlegen, Prüfregeln, Schritt-Komponenten
server/
  src/                  Server (node:http, node:sqlite)
  data/                 SQLite-Dateien (nicht im Repository)
scripts/dev.mjs         startet Server und Oberfläche gemeinsam
```

Regeln:

1. Ein Add-on importiert nichts aus einem anderen Add-on.
2. Ein Add-on darf aus `core/` importieren, nicht aus `shell/`.
3. Die Hülle importiert nur `addons/index.ts`, nie Dateien im Inneren eines Add-ons.
4. Jedes Add-on liegt unter `/apps/<path>` und verwaltet seine URLs darunter selbst.

## Neues Add-on anlegen

1. Ordner `src/app/addons/<name>/` mit `<name>.addon.ts` und `<name>.routes.ts` anlegen.
2. In `<name>.addon.ts` ein `AddOn`-Objekt exportieren.
3. In `src/app/addons/index.ts` eintragen.
4. Fertig. Navigation und Startseiten-Kachel erscheinen automatisch.

## Kanu-Wettkampf: Seiten

| Route | Seite | Zweck |
|---|---|---|
| `/apps/kanu` | Bibliothek | alle Wettkämpfe nach Status, Button "Neuer Wettkampf" |
| `/apps/kanu/neu/:eventId/:step` | Wizard | sechs Schritte, endet mit "Wettkampf starten" |
| `/apps/kanu/uebersicht/:id` | Übersicht | Phasen, nächste Starts, Zugänge zum Rennbetrieb, Export, Wettkampf abschließen |
| `/apps/kanu/rennen/:id` | Rennbetrieb | Start, Ziel, Strafen, Kennzeichen, Phasenstatus, Kontrolle, Einsprüche |
| `/apps/kanu/startuhr/:id` | Startuhr | Countdown, Startverzögerung, Boote auf der Strecke |
| `/apps/kanu/ergebnisse/:id` | Ergebnisse | Ergebnislisten je Klasse, Druckansicht |
| `/apps/kanu/live/:id` | Liveanzeige | reine Anzeige für ein großes Display (`?ansicht=start`, `ziel` oder `ergebnis`) |
| `/apps/kanu/ausgabe/:id` | Startnummernausgabe | Checkliste je Verein |
| `/apps/kanu/geraet/:id` | Gerät | Rolle Zeitnahme oder Strafen mit Abschnitt, Adressen für Tablets |

Status eines Wettkampfs: `entwurf`, `geplant`, `aktiv`, `abgeschlossen`. Phasenstatus: `geplant`, `läuft`, `vorläufig`, `kontrolliert`, `offiziell`. Der Status "Einspruch offen" ergibt sich aus offenen Einträgen in `inquiry`.

## Daten im Browser

| Datei | Aufgabe |
|---|---|
| `data/competition.model.ts` | Datentypen des Wettkampf-Dokuments (Veranstaltung, Strecke, Klassen, Meldungen, Zeitplan, Startlisten) |
| `data/competition-library.ts` | Dienst `CompetitionLibrary`: lädt vom Server, hält eine Kopie als Signal, sendet Änderungen nach 400 ms |
| `data/race.model.ts`, `data/race.service.ts` | Rennstand (Läufe, Zeiten, Strafen, Phasenstatus) mit Live-Aktualisierung über Server-Sent Events und Aktionen an den Server |
| `data/class-catalog.ts`, `data/rulesets.ts` | Bootsklassen, Altersklassen, Regelprofile |
| `data/abschnitte.ts` | Abschnitte der Strecke aus den Sektor-Hütten |

Die Seiten sprechen nur diese Dienste an. Die Prüfregeln (`wizard/*-rules.ts`) und die Wertung (`race/ergebnis.ts`) sind reine Funktionen ohne Zugriff auf den Server.

## Server

Siehe `server/README.md`. Kurz: `node:http` mit eigener kleiner Weiche, `node:sqlite` gekapselt in `server/src/db.js`, Schema mit Migrationen in `server/src/schema.js`, Rennbetrieb mit Kontrolle und Einsprüchen in `server/src/race.js`, Profilparameter (Fristen, Landesverband-Pflicht) in `server/src/regeln.js`, Live-Kanal in `server/src/events.js`, Sicherungen in `server/src/backup.js`, Export und Import in `server/src/transfer.js`.

- Das Dokument des Wizards wird als Ganzes gesendet (`PUT`) und in normalisierte Tabellen abgeglichen. Zeiten und Strafen berührt das nicht.
- Der Rennbetrieb nutzt eigene Aktionen (`POST .../race/<aktion>`). Der Server vergibt die Zeiten selbst.
- Nach jeder Änderung meldet der Server allen offenen Seiten per SSE, dass sie neu laden sollen.
- Strafen widersprechen sich zwei Geräte, markiert der Server das Tor als Konflikt (`penalty.konflikt`). Vor der Kontrolle muss er geklärt sein.
- Startlisten von Hoffnungslauf, Halbfinale und Finale schreibt der Server auf Anforderung (`race/folgeliste`) in `start_slot`. Die Oberfläche berechnet die Qualifikanten (`race/ergebnis.ts`), der Server prüft Klasse, Startnummern und Status. Beim Speichern des Wizards bleiben diese Listen unberührt.
- Ändert sich ein Ergebnis nach der Kontrolle, verfällt die Kontrolle. Das prüft der Server, nicht die Oberfläche.
- Export und Sicherung nutzen `VACUUM INTO` und liefern eine konsistente, selbst importierbare Wettkampf-Datei.

## Zusammenführung mit `kanu-wettkampf`

Das Repo `ffg217-bit/kanu-wettkampf` hat einen eigenen Server mit SQLite. Dessen Fachlogik kann bei Bedarf in dieses Projekt übernommen werden. Bis dahin sind beide Projekte unabhängig. Maßgeblich für dieses Projekt ist das Gesamtkonzept V003.
