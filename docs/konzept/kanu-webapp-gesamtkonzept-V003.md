# Gesamtkonzept: Eigene Kanu-Wettkampf-Webapp (V003)

Version 003 vom 12.12.2026 (Stand 19.12.2026, Nachträge: Finalrunden, DM-Format, Torliste, Meldestatus, Liveanzeige) – baut auf V002 (22.11.2026) auf und beschreibt zusätzlich den umgesetzten Stand: Vereins-App mit Add-ons, Bibliothek und Wizard, SQLite-Server mit normalisierten Tabellen, Rennbetrieb, Startuhr, Ergebnislisten, Kontrolle mit Fristen und Einsprüchen, Mehrgerätebetrieb im WLAN sowie Export, Import und Sicherungen. Fachliche Grundlage bleiben Canoe123-Wiki-Konzept, DKV WR-KSL 2026 und ICF-Regeln 2025/2026 inkl. beschlossener Änderungen 2027.


## 0. Änderungen gegenüber V002

V002 war ein reines Fachkonzept. V003 ergänzt, was inzwischen gebaut ist, und korrigiert drei Technikentscheidungen. Die fachlichen Kapitel 1 bis 20 gelten unverändert weiter, soweit unten nichts anderes steht.

- Neu: die App ist eine allgemeine **Vereins-App** (Hülle). Kanu-Wettkampf ist ein auswählbares **Add-on** (Kapitel 21).
- Neu: **Bibliothek** aller Wettkämpfe und **Wizard** mit sechs Schritten zum Anlegen (Kapitel 22).
- Neu: lokaler **Server mit SQLite**, eine Datei pro Wettkampf, normalisierte Tabellen (Kapitel 23).
- Neu: **Rennbetrieb**, **Startuhr**, **Ergebnislisten** mit Druckansicht (Kapitel 24).
- Neu: **Mehrgerätebetrieb** im WLAN mit Rollen und Live-Aktualisierung (Kapitel 25).
- Neu (Stand 19.12.2026): **Kontrolle durch zwei Kampfrichter, Einspruchsfrist und Einsprüche** auf dem Weg von vorläufig zu offiziell (Kapitel 24).
- Neu (Stand 19.12.2026): **Liveanzeige** als reine Anzeigeseite für ein großes Display (Kapitel 12 und 24).
- Neu (Stand 19.12.2026): **DM-Format** mit Starterzahl-Tabelle, Hoffnungslauf und Gesamtplatzierung nach WR-KSL 3.6.1 (Kapitel 7 und 24).
- Neu (Stand 19.12.2026): **Strecke mit Torliste, Richtung je Tor und Abschnitten**, Strafen-Geräte nach Abschnitt, Konflikterkennung bei widersprüchlichen Eingaben (Kapitel 4 und 25).
- Neu (Stand 19.12.2026): **Meldeschluss, Nachmeldung, Abmeldung** und **Startnummernausgabe** als Checkliste je Verein (Kapitel 6 und 22).
- Neu (Stand 19.12.2026): **Halbfinale und Finale** mit Qualifikanten, Startliste aus dem Vorphasen-Ergebnis und Gesamtplatzierung (Kapitel 22 und 24).
- Neu (Stand 19.12.2026): **Export und Import** ganzer Wettkämpfe als SQLite-Datei und **automatische Sicherungen** (Kapitel 23).
- Geändert (Kapitel 3): Backend ohne Fastify, nur `node:http`. SQLite über das in Node.js eingebaute `node:sqlite` statt `better-sqlite3`. Live-Aktualisierung über Server-Sent Events statt WebSocket.
- Neu: Umsetzungsstand je Kapitel und Fahrplan (Kapitel 26), Arbeitsweise (Kapitel 27).
- Vorgemerkt, noch nicht gebaut: Import und Export ganzer Wettkämpfe in der Bibliothek (Kapitel 22 und 26).


## 1. Zweck und Abgrenzung

Dieses Dokument fasst das gesamte öffentliche Canoe123-Wiki (58 Seiten, davon 11 leer und viele weitere fast nur mit Screenshots) zusammen und überführt das fachliche Konzept in eine eigene Zielarchitektur. [[1]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages) V002 gleicht das Konzept zusätzlich mit den aktuell gültigen Regelwerken für Kanu-Slalom ab. Übernommen werden Abläufe und Fachlogik, nicht Code, Oberflächen, Dateiformate oder Texte.

- Keine Schnittstelle, kein Import des Canoe123-Eventformats und keine Kompatibilität zum Terminal-Protokoll.
- Regelwerk führend sind DKV-Wettkampfregeln und ICF-Regeln, nicht das Verhalten von Canoe123. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Ziel: geringer Stromverbrauch, vollständig offline lauffähig, mehrere Geräte im lokalen Netz.

| Wiki-Bereich | Status im Wiki | Relevanz für die neue App |
|---|---|---|
| Event (Daten, Klassen, Zeitplan, Teilnehmer, Teams, Import) | ausführlich, teils nur Screenshots | Kern, MVP |
| Start Lists | nur Screenshots | Kern, MVP |
| Race & Results inkl. Startuhr | kurz, Screenshots | Kern, MVP |
| Canoe123 Terminal | ausführlich | Kern (als Browser-Client) |
| Config / Settings | kurz je Unterseite | teilweise, vereinfacht |
| Displays, Report Designer | Screenshots | später, als Adapter bzw. feste Vorlagen |
| Extra (Medaillen, Punkte, fehlende Startnummern, Nation/Verein) | leer | später, selbst definieren |
| Attribute filters, Data exchange, Timing hardware, General, Info | leer | entfällt bzw. selbst definieren |
| Licensing, CIS, Session, Web Scoring, Customization | vorhanden, teils veraltet | nicht übernehmen |


## 2. Das Konzept von Canoe123 in einem Bild

Canoe123 ist eine Desktopanwendung mit einer Ereignisdatei pro Veranstaltung. Die Navigation hat vier Hauptbereiche: Event (Stammdaten und Planung), Start Lists, Race & Results und Extra, dazu Config für Einstellungen. [[2]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/7/Canoe123-User-Interface) Unter Event liegen Event data, Classes, Schedule, Participants, Teams, Import, Data exchange und Attribute filters. [[3]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/18/Event)

Der Ablauf folgt einer klaren Kette: Stammdaten und Strecke anlegen, Klassen definieren, Zeitplan mit Rennphasen aufbauen, Teilnehmer erfassen oder importieren, Startlisten erzeugen, Rennen live erfassen (Zeiten, Torstrafen), Ergebnis inoffiziell und dann offiziell setzen, daraus die nächste Phase erzeugen, Berichte drucken oder als PDF veröffentlichen. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results)

Für den Betrieb gibt es drei Rollen eines Rechners: MAIN (führendes System), BACKUP (zweites System mit gleichen Daten) und OFFLINE (liest die regelmäßig gespeicherte Ereignisdatei nur ein, um Berichte zu drucken, ohne das Rennsystem zu stören). [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) Terminals verbinden sich per UDP-Broadcast oder TCP mit MAIN oder BACKUP und dienen zur Eingabe von Strafen und zur Zeitsteuerung. [[21]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-Terminal)


### Übertragung auf die neue App

| Canoe123 | Neue Webapp |
|---|---|
| Ereignisdatei (XML), Autosave alle n Sekunden | SQLite-Datenbank pro Veranstaltung im WAL-Modus, jede Änderung sofort transaktional gespeichert; Snapshots als Backup-Datei |
| MAIN / BACKUP / OFFLINE-Rechner | Ein Server-Laptop (MAIN). Optional ein Standby-Laptop, der laufend Snapshots oder ein Änderungsprotokoll erhält. Berichte druckt jeder Browser-Client direkt, ein OFFLINE-System ist unnötig |
| Terminal-Programm (Windows, UDP/TCP) | Browser-Ansicht der gleichen Angular-App mit Rolle "Strafen", "Zeitnahme" oder "Kontrolle"; Live-Aktualisierung per WebSocket oder Server-Sent Events |
| Displays über serielle/UDP-Treiber | Anzeige-Ansichten im Browser (Zielanzeige, Startanzeige, Ergebnistafel, Streaming-Overlay); Hardware-Treiber später als Plugin |
| Lizenz-Token pro Veranstaltung | entfällt |


## 3. Zielarchitektur

- Frontend: Angular als statische SPA, ausgeliefert vom lokalen Server; installierbar als PWA, damit Tablets ohne Internet arbeiten.
- Backend: kleiner Node.js-Server mit REST-API und Server-Sent Events (SSE) als Live-Kanal; umgesetzt mit `node:http` ohne Zusatzpakete (V003, statt Fastify und WebSocket). Läuft auf dem Wettkampf-Laptop oder einem Raspberry Pi bzw. Mini-PC für minimalen Stromverbrauch.
- Datenbank: SQLite über das in Node.js eingebaute `node:sqlite` (V003, statt `better-sqlite3`; kein natives Modul, kein Kompilieren), eine Datei pro Veranstaltung, WAL-Modus mit synchronem Festschreiben, nie auf einem Netzlaufwerk. Der Zugriff ist in einer Datei gekapselt (`server/src/db.js`), ein Wechsel der Bibliothek bleibt möglich.
- Netz: eigener WLAN-Router oder Access Point, Clients greifen per Browser zu; Server ist die einzige Wahrheit (Single Writer).
- Ereignisprotokoll: jede fachliche Aktion (Strafe gesetzt, Zeit zugeordnet, Status geändert) wird zusätzlich als Zeile in einer Audit-Tabelle gespeichert. Das ermöglicht Nachvollziehbarkeit, Rückgängig machen und Replikation auf ein Standby-Gerät.
- Zeitmessung: Adapter-Schicht für Impulsquellen (manuelle Taste, Lichtschranke über serielle Schnittstelle, später ALGE/Tag Heuer). Impulse werden roh gespeichert und erst danach Startern zugeordnet.
- Online (optional, später): Einweg-Veröffentlichung von Ergebnissen und PDFs auf einen Webserver, sobald Internet verfügbar ist; der Wettkampf hängt nie davon ab.


## 4. Veranstaltung und Stammdaten


### Beschreibung

Pro Veranstaltung: Titel (mehrzeilig), Ort, Anlage/Strecke, Zeitraum und eine optionale externe Veranstaltungs-ID (bei Canoe123 die ICF-Event-ID). [[6]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/67/Description) Neue App: zusätzlich Ausrichter, Veranstaltungsart (DKV-Rangliste, Landesmeisterschaft, Vereinsrennen) und Logos für Berichte.


### Eigenschaften

| Eigenschaft | Bedeutung und Umsetzung |
|---|---|
| Disziplin | Slalom oder Wildwasser (Abfahrt); steuert Berichtsvorlagen, Zeitformat und verfügbare Rennformate. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |
| Vereine/Nationen | Arbeiten mit Nationen, Vereinen, beidem oder ohne. Für DKV-Rennen standardmäßig Verein plus Landesverband. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |
| Teilnehmer-ID | Eindeutige interne ID je Veranstaltung, beim Anlegen oder Import erzeugt; zusätzlich externe IDs (ICF-ID, DKV-Lizenznummer) als eigene Felder. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |
| Zeitformat | Slalom üblich SSS.hh (Sekunden mit Hundertsteln), Wildwasser M:SS.hh. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) Intern immer Millisekunden als Ganzzahl speichern. |
| Startnummern-Modus | Entweder eine Startnummer je Athlet für die ganze Veranstaltung oder neue Nummern je Startliste (Weltcup-Stil). [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |
| Team-Startnummern | Wahl, welche Nummernlogik Teams verwenden. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |
| Startnummern-Pfand | Optional Pfand je Verein auf der Ausgabeliste ausweisen. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |
| Sortierung nach Rangliste | Startreihenfolge aufsteigend oder absteigend nach Ranglistenplatz; Nummernvergabe aufsteigend oder absteigend. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) |


### Berichts-Einstellungen und Kampfgericht

Berichte können zweisprachig erzeugt werden, optional mit Ranglistenspalte, beiden Namen bei C2, IDs, Seitenumbrüchen je Klasse, Spaltenköpfen und Logos. [[5]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/64/Reporting) Je Kampfgericht wird mindestens der Schiedsrichter (Chief Judge) erfasst und auf offiziellen Listen gedruckt. [[7]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/63/Jury-Officials) Neue App: Tabelle Kampfrichter mit Funktion (Schiedsrichter, Torrichter, Zeitnehmer, Technischer Delegierter) und Zuordnung zu Rennphasen.


### Strecke (Kursdaten)

Die Strecke ist eine geordnete Liste von Elementen: grünes Tor (abwärts, grün-weiße Stäbe), rotes Tor (aufwärts, rot-weiße Stäbe), Zwischenzeit, Sektor-Hütte (Ende eines Abschnitts) sowie für Kayak Cross Rollzone und Startrampe. Jeder Abschnitt muss mit einer Sektor-Hütte enden, weil die Abschnitte die Zuständigkeit der Strafen-Eingabegeräte festlegen. [[8]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/62/Course-Data) Mehrere Strecken je Veranstaltung sind möglich; der Zeitplan ordnet jeder Phase eine Strecke zu. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)

- Validierung je Regelprofil: Standardstrecke 18 bis 25 Tore, davon 6 oder 8 Aufwärtstore; letztes Tor mindestens 10 m vor dem Ziel; empfohlene Länge 150 bis 400 m. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Vereinfachte allgemeine DKV-Veranstaltungen: bis auf 15 Tore mit mindestens 4 Aufwärtstoren (2 links, 2 rechts) verkürzbar; Schülerspiele 12 bis 18 Tore mit höchstens 4 Aufwärtstoren. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- ICF ab 2027: allgemein 12 bis 25 Tore mit 2 bis 8 Aufwärtstoren, für Canoe-and-Kayak-Wettbewerbe auf höchster Ebene weiterhin 18 bis 25 Tore mit 6 oder 8 Aufwärtstoren; Mindestlänge 75 m. [[32]](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf)
- Vorlage "Standard-Cross-Strecke" als Startpunkt, danach frei änderbar. [[8]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/62/Course-Data)
- Strafen-Clients bekommen genau die Tore ihres Abschnitts angezeigt.


## 5. Klassen und Altersklassen

Canoe123 arbeitet mit Klassen (Bootsart plus Geschlecht) und Kategorien mit Von-bis-Alter, etwa Junioren 15 bis 18. [[9]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/58/Classes) Für DKV-Rennen reicht das nicht: Die Altersklasse richtet sich nach dem Alter, das im laufenden Kalenderjahr erreicht wird, und hat eine feste Zweijahres-Staffel. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)

| Altersklasse (DKV) | Alter im laufenden Kalenderjahr |
|---|---|
| U6 / U8 / U10 | 5–6 / 7–8 / 9–10 (Schülerspiele mit Sonderbestimmungen) |
| U12 / U14 | 11–12 / 13–14 |
| U16 / U18 | 15–16 / 17–18 |
| Leistungsklasse | ab 19 |
| Senioren Ü30, Ü35, Ü40 ... | 30–34, 35–39, 40–44, fortlaufend in 5-Jahres-Stufen |

- Bootsklassen: K1, C1, C2 jeweils männlich und weiblich, C2 zusätzlich Mix; Mannschaft = drei Boote derselben Bootsklasse. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- ICF-Klassen: MK1, WK1, MC1, WC1, MC2, WC2, XC2, Teams jeweils x3, Kayak Cross MX1/WX1. [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Altersklasse wird aus Geburtsjahr und Saisonjahr berechnet, nicht aus dem Geburtsdatum am Wettkampftag. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- C2 aus angrenzenden Altersklassen: Boot startet in der Klasse des Älteren, bei Senioren in der des Jüngeren; nicht bei U12. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Kein Doppelstart in verschiedenen Altersklassen derselben Bootsklasse innerhalb eines Wettkampfs (Einzel und Mannschaft gelten als verschiedene Bootsklassen). [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Weniger als drei Boote in einer Seniorenklasse: Ü30 startet in der Leistungsklasse, alle anderen in der nächstjüngeren Altersklasse; vorzeitiger Wechsel im letzten Jahr der Altersklasse möglich, danach keine Rückstufung. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Mannschaften dürfen altersklassenübergreifend gebildet werden (z. B. U18-Team aus U16 und U18, bis zu zwei U14-Boote); bei allgemeinen Veranstaltungen entfallen diese Beschränkungen und Klassen dürfen zusammengelegt werden. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Umsetzung: Klasse = Bootsklasse + Geschlecht + Altersklasse; Prüfregeln als Teil des Regelprofils, Verstöße als Warnung bei der Meldung.


## 6. Teilnehmer, Teams und Import

Die Teilnehmerliste enthält je Meldung: Klasse, Startnummer, externe ID, Familienname, Vorname, bei C2 die Daten des zweiten Athleten (ID, Name, Vorname), Nation, Verein, Ranglistenplatz, Ranglistenpunkte, Geburtsdatum(e) und Jahrgang. Werkzeuge: Löschen, Archivieren, Import von Meldungen aus dem ICF-System, Abgleich mit der Weltrangliste, Berichte. [[11]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/55/Participants)

Teams haben Klasse, Startnummer, Teamname, Nation, Verein, Rang und drei Mitglieder, die aus den Einzelmeldungen gewählt werden. [[12]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/54/Teams)

Der Import arbeitet über eine Zwischentabelle: Daten aus der Zwischenablage einfügen (z. B. aus Excel), Spalten zuordnen, Zeilen ergänzen, Option "zweiter C2-Name in zweiter Zeile", danach in die Teilnehmerliste oder direkt in eine Startliste übernehmen. [[13]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/52/Import)


### Umsetzung

- Person und Meldung trennen: Athlet (Stammdaten, wiederverwendbar über Veranstaltungen) und Meldung (Athlet bzw. Crew in Klasse bei Veranstaltung).
- Crew-Modell: eine Meldung hat 1 bis n Athleten mit Position (C2: 2, Team: 3). Damit sind C2 und Teams dasselbe Konzept.
- Import-Assistent im Browser: CSV oder Einfügen aus Tabellenkalkulation, Spaltenzuordnung, Dublettenprüfung, Vorschau, dann Übernahme in einer Transaktion.
- Meldeschluss, Startgeld und Abmeldungen (Nachmeldung, DNS vor Start) als eigene Felder.


### Meldung nach DKV-Regeln

- Pflichtangaben je Einzelmeldung: Name, Vorname, Geschlecht, Geburtsjahr, Verein mit Kurzname, Bootsklasse, Altersklasse; bei C2-Renngemeinschaften die Vereinskürzel. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Meldeschluss grundsätzlich am vierten Montag vor der Veranstaltung; Nachmeldung bis 24 h, Ummeldung bis 2 h vor der Mannschaftsführerbesprechung; Nachmeldungen ohne Anspruch auf leistungsgerechten Startplatz. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Abmeldung: Startgeld verfällt, Boot ist im Rennen nicht mehr startberechtigt. Ummeldung nur innerhalb desselben Rennens. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Mannschaften müssen namentlich gemeldet (inkl. Ersatzfahrer) und bei DKV-Veranstaltungen vor Ort bestätigt werden, sonst verlieren sie das Startrecht. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Startnummernausgabe: Sportpässe abgeben, Startgeld zahlen, ggf. Pfand; Rückgabe bei Abgabe der Startnummern. In der App als Checkliste je Verein (Pass da, bezahlt, Pfand, zurück). [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)


## 7. Zeitplan und Rennformate

Der Zeitplan ist die zentrale Steuerung: jede Zeile ist eine Einheit für Zeitnahme und Wertung. Klassen müssen vorher existieren; Zeilen werden am besten chronologisch angelegt. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) Details zu Spalten und Slalom-Formaten stehen im bereits gelieferten Bericht "Canoe123-Wiki: Zeitplan, Veranstaltung und Klassen"; hier die Essenz.

| Feld | Bedeutung |
|---|---|
| Reihenfolge, Datum, Uhrzeit | Uhrzeit fest (hh:mm:ss) oder relativ zur Vorphase (+m:ss). [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Klasse, Phase | Klasse ist Gruppierung; Phase ist z. B. Lauf 1, Lauf 2, Halbfinale, Finale, Gesamtergebnis. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Erste Startnummer | fest oder relativ (fortlaufend zur Vorphase). [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Startintervall | m:ss; einzelne Zusatzpausen in der Startliste möglich. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Kampfgericht, Strecke | Zuordnung je Phase. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Status | Geplant, Startliste (gesperrt), Inoffiziell, Offiziell. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Qualifikanten | Anzahl, die in die nächste Phase kommen bzw. aus der Vorphase kommen. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |
| Punktetabelle, eigener Titel | Punkte auf Ergebnislisten; Titel überschreibt den generierten Namen. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |

Schwachstelle in Canoe123: relative Zeiten und Startnummern müssen manuell in der richtigen Reihenfolge neu berechnet werden, was im Wiki ausdrücklich als fehleranfällig beschrieben wird. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) Die neue App berechnet abhängige Zeiten und Nummern automatisch neu, sobald sich eine Vorphase ändert, solange die Zielphase noch nicht gesperrt ist, und zeigt betroffene Phasen vorher an.


### Formate je Disziplin

| Disziplin | Unterstützte Abläufe (vereinfacht) |
|---|---|
| Slalom | Vorlauf + Finale (ICF ab 2025); Lauf 1 + Lauf 2 + Halbfinale + Finale mit Direktqualifikation; zwei Läufe, bester zählt (DKV-Standard); Einzellauf; Team-Läufe; Formate mit Halbfinale/Finale B. [[15]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/98/Canoe-Slalom) [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Kayak Cross | Zeitfahren (32, 24 oder 16 Qualifikanten), danach Heats, Viertelfinale, Halbfinale, Finale; Variante mit zwei Zeitfahrläufen, bester zählt; Gesamtergebnis aus allen Phasen. [[16]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/96/Kayak-Cross) |
| Wildwasser | Sprint: Lauf 1 (5 direkt ins Finale), Lauf 2 (füllt auf), Finale mit 15, 12 oder 10; Classic als Einzellauf; Team-Sprint mit zwei eigenständigen Läufen. [[17]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/95/Wild-Water) |
| Rafting | Qualifikation, Achtel-, Viertel-, Halbfinale, Finale; laut Wiki veraltet und nicht aktuellen Regeln entsprechend. [[18]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/93/Rafting) |
| Info-Zeilen | Pausen, Streckenumbau usw. für den gedruckten Zeitplan. [[15]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/98/Canoe-Slalom) |

Prinzip in Canoe123: Beim Erzeugen einer Startliste sucht das Programm das Ergebnis der vorherigen Phase derselben Klasse; eigene Titel kaschieren Formate (z. B. Halbfinale als Finale benennen). [[15]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/98/Canoe-Slalom) [[17]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/95/Wild-Water) Neue App: Formate als explizite, versionierte Vorlagen (Phasen-Graph mit Qualifikationsregeln je Kante), statt impliziter Suche. Das macht Sonderfälle wie Finale B ohne Tricks abbildbar.


### Formate nach aktuellem Regelwerk

| Veranstaltung | Format laut Regel |
|---|---|
| DKV allgemein | Zwei Läufe, der bessere zählt; mindestens 1 h zwischen den Startzeiten beider Läufe bei DKV-Veranstaltungen und Gruppenmeisterschaften; Mannschaftsrennen bei allgemeinen Veranstaltungen auf einen Lauf reduzierbar. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Deutschland-Cup / Cup U18 | Ein Lauf; mehrere Cup-Wettbewerbe an einem Tag auf gleicher Strecke möglich; Cup-Punkte 60, 55, 50, 44, 43, 42 ... bis 1. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Deutsche Meisterschaften | Qualifikation, Hoffnungslauf (nur U12/U14), Halbfinale, Finale je ein Lauf; Starterzahlen aus Tabelle nach gemeldeten Booten (z. B. über 40 Boote: 30 ins Halbfinale, 12 ins Finale); keine Nachrücker; Gleichstand am letzten Qualifikationsplatz: alle kommen weiter. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| ICF Level 1 (WM, Weltcup-Finale) | Vorlauf, Halbfinale (30), Finale (12). [[31]](https://www.canoeicf.com/sites/default/files/2026_icf_canoe_slalom_rules_appendices.pdf) [[35]](https://cdn.paddleworldwide.com/media/2026_icf_canoe_slalom_pre_season_meeting_29.04.2026.pdf) |
| ICF Level 2/3 (Weltcup, Ranglistenrennen) | Ein Vorlauf, Finale mit 12; bei Ranglistenrennen an Kontinentalmeisterschaften auch Level-1-Format. [[34]](https://www.canoeicf.com/sites/default/files/icf_csl_ranking_competition_requirments_v2026_v1.pdf) [[35]](https://cdn.paddleworldwide.com/media/2026_icf_canoe_slalom_pre_season_meeting_29.04.2026.pdf) |
| ICF Level 4 | Frei wählbar: zwei Läufe (besserer zählt), Vorlauf + Finale oder Vorlauf(e) + Halbfinale + Finale; Zahlen in der Ausschreibung. [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| ICF ab 2027 (olympisches Format) | Zwei Vorläufe: 10 qualifizieren sich direkt aus Lauf 1, Lauf 2 ohne diese, restliche Halbfinal-Plätze aus Lauf 2. [[32]](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf) |

- Neue App: DM-Starterzahlen als hinterlegte Tabelle, die nach Nach- und Abmeldungen automatisch die Qualifikantenzahl je Phase setzt. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Gesamtplatzierung bei DM: Finale, dann Halbfinale, dann Qualifikation, bei U12/U14 danach Hoffnungslauf. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Höhere Gewalt: Ergebnis aus dem letzten vollständig gefahrenen Lauf (ICF). [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Validierung: Mindestabstand zwischen Läufen, Startintervall-Untergrenzen und Pausen als Warnung im Zeitplan.


## 8. Startlisten

Links ein Baum nach Tag mit allen Startlisten (Uhrzeit, Klasse, Phase), rechts die Liste mit Startposition, Startnummer, Name, Nation, Verein, Rang und Startzeit je Lauf. Aktionen: Löschen, Startliste erzeugen, Werkzeuge, Zusatzpause einfügen oder entfernen, Intervall, Zeile hoch/runter, Status und Berichte. [[19]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/16/Start-Lists)

- Erzeugung aus Meldungen (erste Phase) oder aus Vorphasen-Ergebnis (Folgephasen); Sortierung nach Rangliste, Los oder umgekehrter Ergebnisreihenfolge. [[4]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties) [[15]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/98/Canoe-Slalom)
- Startzeit = Phasenstart + Position x Intervall + Summe der Zusatzpausen davor. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General)
- Lauf 2 mit gleicher Reihenfolge wie Lauf 1, wahlweise ohne DNS-Starter. [[15]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/98/Canoe-Slalom)
- Sperre: Status "Startliste" verhindert unbeabsichtigte Neuberechnung. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General)
- Neue App: Änderungen nach Sperre nur als protokollierte Korrektur (wer, wann, warum); Druckversion mit Versionsnummer.


### Startfolge nach Regel

- DKV: Startfolge nach letztem Cup-Endstand (LK: Deutschland-Cup, U16/U18: Cup U18, Schüler: letzte DM Schüler, Senioren: letzte German Masters); die Besten starten zuletzt; ohne Angaben kein Anspruch auf leistungsgerechten Platz. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- DKV Halbfinale/Finale: nach Ergebnis der Vorphase, der Beste startet zuletzt. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- ICF: umgekehrte Reihenfolge der aktuellen Weltrangliste, Athleten ohne Ranglistenplatz vorne in ausgeloster Reihenfolge; Folgephasen umgekehrt zum Vorphasen-Ergebnis; Teams nach Nationenrangliste. [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Startintervall: DKV-Veranstaltungen sollen 60 s haben, mindestens 45 s; Mannschaften mindestens 90 s; ICF Einzel mindestens 45 s, Teams 90 s, Kayak Cross Individual 30 s. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Umsetzung: Startfolge-Strategie als Teil des Regelprofils (Rangliste, Cup-Stand, Los, umgekehrtes Ergebnis), mit Auslosung per protokolliertem Zufallswert.


## 9. Rennbetrieb und Ergebnisse

Die Rennansicht von Canoe123 ist zweigeteilt. Oben die Boote auf der Strecke: Phase, Startnummer, Start- und Zielzeit, Strafsekunden, Laufzeit, Gesamtzeit, Haken "OK" (alle Daten vollständig) und je Sektor die Torspalten, abwärts grün und aufwärts rot nummeriert, dazu Warnungen. Unten das laufende Ergebnis der gewählten Phase mit Startzeit, Status, Zeit, Strafen, Gesamt. [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results)

| Funktion | Beschreibung und Übernahme |
|---|---|
| Startnummer auf Strecke | Starter manuell auf die Strecke setzen, wieder entfernen. [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results) |
| Impulse | Zeitimpuls wiederherstellen, Impuls löschen; Impulsverlauf (Start, Zwischenzeiten, Ziel, jeweils Foto/Manuell) und Neuzuordnung zu Startern. [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results) [[21]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-Terminal) |
| Out-Menü | Status setzen (in der neuen App: DNS, DNF, DSQ mit Regelgrund). [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results) |
| Auto Remove | Boot automatisch von der Strecke nehmen, wenn alle Daten vollständig sind. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) |
| Aktueller Starter | Wer ins Ziel kommt, wird automatisch auf allen Anzeigen gezeigt, oder manuell per Taste. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) |
| Rang trotz offener Strafen | Option, ob schon vor Eingang aller Strafen ein Rang angezeigt wird. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) |
| Ansichtsmodi | Tageszeiten oder Ränge, Filter nach Klasse/Status/Attribut, Bearbeiten, Berichte. [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results) |
| Erweiterte Startuhr | Zeigt aktuelle und zwei nächste Startnummern, Name, Countdown. Autocourse setzt Starter 5 s vor Startzeit auf die Strecke; Stopp, Verzögerung (mm:ss, verschiebt alle folgenden Startzeiten ohne die Startliste zu ändern), Reset. [[20]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results) |
| Rechenzyklus | Expert-Einstellung für das Intervall der Laufzeit-Berechnung. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) |


### Wertungslogik nach aktuellem Regelwerk

- Ergebnis = Fahrzeit + Strafen; der DKV spricht von Strafpunkten, die ICF von Strafsekunden, rechnerisch identisch. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Je Tor 0, 2 oder 50; wiederholte Berührung desselben Tores zählt einmal; höchstens 50 je Boot und Tor; im Zweifel für den Sportler. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Mannschaft: Zeit vom Start des ersten bis zum Ziel des letzten Boots; Strafen aller Boote werden addiert; 50 zusätzlich, wenn die drei Boote nicht innerhalb von 15 s ins Ziel kommen; Disqualifikation eines Mitglieds trifft die ganze Mannschaft. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Zeitgenauigkeit: ICF auf 1/100 s; DKV allgemein mindestens 1/10 s, bei DKV-Veranstaltungen zwei unabhängige Zeitnahmen auf 1/100 s, fällt eine aus, gilt die andere. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Gleichstand DKV: schlechterer Lauf entscheidet; ist auch der gleich oder gibt es keinen zweiten Lauf, gemeinsame Platzierung, der folgende Platz entfällt. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Gleichstand ICF: bei Qualifikationsplatz kommen alle weiter (Reihung nach Weltrangliste); Medaillenregel ohne nachfolgende Medaille. [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Platzierung nur, wenn mindestens ein Lauf ins Ziel gebracht wurde (DKV); Athleten nur mit DNS werden nicht platziert (ICF). [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)

| DKV | ICF | Bedeutung und Folge in der App |
|---|---|---|
| NG | DNS | nicht gestartet; Lauf zählt nicht |
| NIZ | DNF | nicht im Ziel, auch kieloben im Ziel oder Lichtschranke verfehlt |
| DIS-L | DSQ | für einen Lauf disqualifiziert (z. B. zweiter Frühstart, Ausrüstung, fremde Hilfe) |
| DIS-V | DQB | für die ganze Veranstaltung; alle Ergebnisse des Sportlers werden gestrichen, Anzeige ohne Ergebnis, auch rückwirkend |
| – | FLT, RAL | nur Kayak Cross: Fehler bzw. Rangierung als Letzter |

Die Kennzeichen werden intern einheitlich geführt und je Regelprofil mit dem passenden Kürzel gedruckt. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)


## 10. Kontrolle, Ergebnisfreigabe und Fristen

Hier lag die größte Lücke in V001. Bei DKV-Veranstaltungen prüfen mindestens zwei Kampfrichter aus verschiedenen Landesverbänden Zeitnahme und Ergebniserfassung gegen die Wertungsunterlagen. Vorläufige Ergebnisse dürfen schon vorher veröffentlicht werden, die Einspruchs- und Protestfrist beginnt aber erst nach Abschluss der Kontrolle, und das muss auf dem Aushang stehen. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)

| Status (V002) | Bedeutung |
|---|---|
| Läuft | Rennen aktiv, Strafen und Zeiten werden erfasst |
| Vorläufig | alle Läufe im Ziel, Kontrolle läuft; Aushang mit Vermerk "Frist beginnt nach Kontrolle" |
| Kontrolliert / Frist läuft | Kontrolle durch zwei Kampfrichter quittiert, Countdown der Einspruchsfrist sichtbar |
| Einspruch offen | Frist gehemmt bis zur Entscheidung (aufschiebende Wirkung) |
| Offiziell | Frist abgelaufen, alle Einsprüche entschieden, Liste mit Version und Unterschrift des Hauptschiedsrichters |

| Frist | DKV | ICF |
|---|---|---|
| Einspruch / Enquiry | 15 min nach Ergebnisbekanntgabe beim Hauptschiedsrichter [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) | 5 min nach Aushang der Checkliste; je Boot eine Enquiry; Level 1/2 nur in Vorlauf und Halbfinale [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Protest | 15 min nach Bekanntgabe (Unregelmäßigkeiten im Lauf), sonst vor der Siegerehrung; schriftlich mit Gebühr bei der Jury [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) | Absicht binnen 5 min, schriftlich binnen 20 min nach inoffiziellem Ergebnis; 75 EUR Kaution [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Berufung / Beschwerde | Beschwerde binnen einer Woche beim Ressortleiter; gegen Strafpunkt-Entscheidungen der Jury keine Beschwerde [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) | Jury-Appeal binnen 20 min, Entscheidung binnen 60 min [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Technische Korrektur | durch den Hauptschiedsrichter bis zum Beginn der Siegerehrung [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) | – |
| Ergebnisversand | Ergebnislisten spätestens 3 Tage nach dem Wettkampf, Internetveröffentlichung genügt [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) | Level 1–3 elektronisch binnen 7 Tagen, für die Weltrangliste binnen 2 Tagen [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Kayak Cross | keine Einsprüche, keine Proteste gegen Bewertungen [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) | keine Enquiry in allen Phasen [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |

- Fristen sind Parameter des Regelprofils, nicht fest im Code.
- Einspruch und Protest als eigene Objekte mit Zeitpunkt, Gegenstand (Wertung, Fahrzeit, Nachstart), Entscheidung, Gebühr und Auswirkung auf Ergebnisse.
- Nachstart, Startverschiebung, Neustart und Laufunterbrechung (Hauptschiedsrichter) als protokollierte Aktionen im Rennbetrieb. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)


## 11. Terminals und Mehrplatzbetrieb

Das Canoe123 Terminal ist ein separates Programm für die Strafen-Eingabe und Rennsteuerung. Es zeigt die Verbindung zu MAIN oder BACKUP, ob Netz besteht und die Uhrzeit; die Verbindung läuft über UDP-Broadcast im gleichen Netzsegment oder über TCP. [[21]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-Terminal) Funktionen sind einzeln zuschaltbar: [[21]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-Terminal)

| Terminal-Funktion | Rolle in der neuen App |
|---|---|
| Strafen auf der Strecke eingeben | Rolle "Torrichter/Sektor": nur Tore des eigenen Abschnitts, große Tasten 0 / 2 / 50, offline-tolerant mit Warteschlange |
| Zeitsteuerung | Rolle "Zeitnahme": Starter auf Strecke setzen, entfernen, Impulse löschen |
| Impulsverlauf | Teil der Rolle "Zeitnahme": Rohimpulse sehen und zuordnen |
| Strafenkontrolle | Rolle "Strafenkontrolle": alle nicht offiziellen Phasen, Strafen-Matrix je Starter; farbliche Kennzeichnung 0/2/50 |
| Uneingeschränktes Bearbeiten | Recht in der Rolle "Schiedsrichter": vorhandene Strafen ändern, mit Pflicht-Kommentar |

- Rollen und Geräte per QR-Code anmelden (Gerätename, Rolle, Abschnitt); keine Benutzerkonten nötig, optional PIN je Rolle.
- Konflikte: Server nimmt Eingaben mit Zeitstempel und Gerät an; Doppel-Eingaben für dasselbe Tor werden in der Kontrolle als Konflikt markiert, statt still zu überschreiben.
- Strafen-Clients puffern bei Funkabriss lokal (IndexedDB) und senden nach, mit sichtbarem Status "nicht synchron".


### Wertungsstelle nach Regel

- Torrichter dokumentieren die Wertung einzeln je Tor und vermerken Kenterung, Aufgabe, fremde Hilfe und Behinderungen; die Signalisierung am Tor ist unverbindlich. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Der Wertungsstellenleiter (DKV) bzw. der Primary Judge mit Transmission Judge je Abschnitt (ICF) entscheidet und übermittelt die endgültige Wertung; das passt direkt zum Sektor-Konzept der Strecke. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Videokampfrichter dürfen bei offiziellem Videosignal eingesetzt werden; bei Abweichung entscheidet der Hauptschiedsrichter. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
- Umsetzung: Torrichter-Eingabe = Vorschlag; Bestätigung durch die Sektor-Rolle = Wertung; Änderungen durch Video oder Hauptschiedsrichter mit Pflichtbegründung; alle Stufen bleiben im Audit sichtbar.


## 12. Anzeigen und Laufzeit-Darstellung

Canoe123 steuert eine lange Liste von Anzeigetypen (Zielanzeigen, Startuhren, Matrixanzeigen, TV-Ausgaben, Ergebnistafeln verschiedener Hersteller), jeweils mit Port, Einstellungen und Vorschau. [[23]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Displays) Einstellungen zur Laufzeit-Darstellung: Zielzeit nach dem Zieldurchgang 20 s halten, "Zeit zum Schlagen" 5 s vor der Bestzeit zeigen, Zwischenzeiten 4 s einblenden (Beispielwerte aus dem Wiki). [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings)

- MVP: Browser-Anzeigen (Vollbild) für Zielanzeige, Startuhr, Ergebnistafel und Streaming-Overlay mit transparentem Hintergrund.
- Gleiche Regeln (Haltezeit, Zeit zum Schlagen, Zwischenzeit-Dauer) als Einstellungen je Anzeige.
- Hardware-Anzeigen später über Adapter-Plugins (seriell/UDP), je Hersteller ein Modul.


## 13. Berichte und Druck

Canoe123 arbeitet mit einem Berichtsdesigner und Vorlagen je Berichtstyp. [[24]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Report-Designer) Sichtbare Typen sind u. a.: Laufergebnis, Gesamtergebnis, Finalergebnis, Slalom-Gesamtergebnis (mit und ohne ICF-Rangliste), Teamergebnis, Analyse-Ergebnis, Startliste (mehrere Varianten), vorläufige Startliste, Kontrollliste und Korrekturliste, Startnummern nach Nation/Verein, Teilnehmer nach Klasse und nach Nation/Verein, Teilnehmerübersicht, Länder-/Vereinsliste, Medaillengewinner, Medaillenspiegel, Zeitplan, Cross-Bracket (2, 3 oder 4 Runden) sowie Kopf-, Fuß- und Titelelemente. [[24]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Report-Designer)

Druckeinstellungen: Standarddrucker, automatischer Druck der Kontrollliste alle n Starter, PDF-Veröffentlichung in die Live-Ergebnisse und Kopie in einen lokalen Ordner, zwei Freitextzeilen, Versions- und Revisionsangabe, maximale Seitenhöhe. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings)

- Neue App: Berichte als HTML-Vorlagen mit Druck-CSS; PDF serverseitig (z. B. Headless-Chromium oder pdfmake) oder direkt über den Browser-Druck.
- MVP-Berichte: Zeitplan, Teilnehmerliste, Startliste, Laufergebnis, Gesamtergebnis, Kontrollliste. Alles andere später.
- Jeder offizielle Bericht trägt Status, Version, Druckzeit und Unterschriftsfeld des Schiedsrichters.
- Kein frei programmierbarer Berichtsdesigner im MVP; stattdessen konfigurierbare Spalten, Logos und Freitexte.


### Pflichtinhalte nach Regel

- Nach jedem Lauf: Startnummer, Name, Strafen, Fahrzeit, Gesamt; Aushang bis Ende der Protestzeit; bei DKV-Veranstaltungen zusätzlich Strafen je Tor. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- Endergebnisliste: Veranstaltung, Ort, Datum, Rennen, Platz mit Name und Verein, Strafen und Zeiten beider Läufe, ausgeschiedene, disqualifizierte und nicht gestartete Sportler. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
- ICF: Zeiten als Sekunden mit Hundertsteln, z. B. 90.05 statt 1:30.05. [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)


## 14. Datensicherung und Ausfallsicherheit

Canoe123 schreibt die Ereignisdatei in einem festen Intervall (Beispiel 65 s) und kann sie in einen geteilten Ordner für ein OFFLINE-System legen; das OFFLINE-System lädt die Datei bei Änderung neu. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) Zusätzlich gibt es Befehle "Backup schreiben" und "Aus Backup wiederherstellen". [[2]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/7/Canoe123-User-Interface)

- SQLite mit WAL und synchronem Commit: kein Datenverlust-Fenster wie bei Intervall-Speicherung.
- Automatische Snapshots (z. B. jede Minute und bei jedem Statuswechsel) über die SQLite-Backup-API auf USB-Stick oder zweiten Datenträger.
- Standby-Gerät: zieht Snapshots oder das Audit-Protokoll über das Netz und kann bei Ausfall per Knopfdruck übernehmen.
- Export/Import einer kompletten Veranstaltung als eine Datei (die SQLite-Datei selbst).


## 15. Was nicht übernommen wird

| Canoe123-Element | Begründung |
|---|---|
| Lizenzierung (Kundencode, Token, 10 Tage vor bis 2 Tage nach dem Wettkampf, max. 6 Tage, 10 Aktivierungen) | Geschäftsmodell von Siwidata, für eine eigene App irrelevant. [[25]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Licensing) |
| Live-Internet-Session über Siwidata-Server | ersetzt durch eigene, optionale Veröffentlichung. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) [[25]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Licensing) |
| Web Scoring | im Original eingestellt, da ein Internetserver nötig war. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) |
| CIS (Silverlight), Session (TVS-Aufzeichnung), Protestzeit-Einstellung | laut Wiki veraltet. [[22]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings) |
| Customization (alternative Berichtssätze) | laut Wiki kaum noch genutzt; nur Sprachwahl übernehmen (DE, EN, später weitere). [[24]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Report-Designer) |
| Attribut-ID im Zeitplan | laut Wiki nicht mehr genutzt. [[14]](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General) |


## 16. Regelprofile

Statt eine Regelvariante fest einzubauen, bekommt jede Veranstaltung und bei Bedarf jede Phase ein Regelprofil. Es bündelt alle Parameter, die sich zwischen DKV, Cup, DM und ICF unterscheiden.

| Parameter | Beispiele |
|---|---|
| Format | zwei Läufe bester zählt, ein Lauf, Quali/Hoffnungslauf/HF/Finale, Vorlauf + Finale |
| Wertung | Strafwerte 0/2/50, Teamregel 15 s, Gleichstandsregel, Platzierungsbedingung |
| Kennzeichen | NG/NIZ/DIS-L/DIS-V oder DNS/DNF/DSQ/DQB |
| Zeit | Auflösung 1/10 oder 1/100, zwei Zeitnahmen Pflicht ja/nein |
| Start | Mindestintervall Einzel/Team, Mindestabstand der Läufe, Startfolge-Strategie |
| Strecke | Torzahl, Aufwärtstore, Abstand letztes Tor |
| Fristen | Einspruch, Protest, Berufung, Kontrollpflicht |
| Klassen | Altersklassen-Tabelle, Zusammenlegung erlaubt, Team-Bildungsregeln |
| Berichte | Strafen je Tor veröffentlichen, Zeitformat, Kürzel |

Mitgelieferte Profile: DKV allgemeine Veranstaltung, DKV-Veranstaltung, Gruppenmeisterschaft, Deutschland-Cup, Deutsche Meisterschaft, Schülerspiele, ICF Level 1 bis 4. Profile sind versioniert (z. B. WR-KSL 2026, ICF 2025 + Anhänge 2026, ICF 2027), damit eine Veranstaltung immer nach der Fassung ausgewertet wird, die zu ihrem Datum galt.


## 17. Regelabgleich: Änderungen gegenüber V001

Stand der Regelwerke am 22.11.2026: DKV WR-KSL 2026 (Fassung vom 22.11.2025) ist gültig. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[38]](https://www.kanuslalom.de/offizielles/) Der DKV-Verbandsausschuss hat am 21.11.2026 getagt; eine Fassung 2027 war beim Abgleich noch nicht veröffentlicht und muss nachgeprüft werden. [[37]](https://www.kanu.de/DKV-Verbaende-52262.html?block=1) Bei der ICF gelten die Regeln 2025 mit den Anhängen 2026. [[35]](https://cdn.paddleworldwide.com/media/2026_icf_canoe_slalom_pre_season_meeting_29.04.2026.pdf) [[36]](https://paddleworldwide.com/rules) Die Sport-Rule-Änderungen für 2027 hat das ICF-Board im Mai 2026 abschließend beschlossen. [[32]](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf) [[33]](https://cdn.paddleworldwide.com/media/online_version_06.05_2026_bod_meeting_minutes_.pdf)

| Thema | V001 | Regel / Änderung in V002 |
|---|---|---|
| Strecke | 18–25 Tore, "6 bis 8" aufwärts | 6 oder 8 aufwärts; DKV-Erleichterungen (15 Tore, Schülerspiele 12–18); ICF 2027 allgemein 12–25 Tore [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[32]](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf) |
| Altersklassen | Von-bis-Alter nach Canoe123 | DKV-Staffel U6 bis Ü-Klassen, Alter im Kalenderjahr, C2- und Teamregeln [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Status-Kürzel | DNS, DNF, DSQ | zusätzlich DIS-V/DQB mit rückwirkender Streichung; DKV-Kürzel NG/NIZ/DIS-L [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Gleichstand | "zweitbester Lauf", zu prüfen | bestätigt: schlechterer Lauf, sonst gemeinsamer Platz, Folgeplatz entfällt [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Zeitnahme | Impulse, eine Quelle | zwei unabhängige Zeitnahmen auf 1/100 bei DKV-Veranstaltungen, Ersatzzeit bei Ausfall [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Mannschaft | nicht beschrieben | Teamzeit, Strafsumme, 15-s-Regel, Mitglied-DSQ trifft Team [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Ergebnisstatus | inoffiziell / offiziell | Vorläufig, Kontrolliert, Frist läuft, Einspruch, Offiziell; Kontrolle durch zwei Kampfrichter [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Fristen | Protestfrist allgemein | DKV 15 min, ICF 5/20/20 min, als Profilparameter [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Formate | Canoe123-Formate | DKV-Formate (Cup ein Lauf, DM mit Starterzahl-Tabelle) und ICF-Formate 2026/2027 [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[31]](https://www.canoeicf.com/sites/default/files/2026_icf_canoe_slalom_rules_appendices.pdf) [[32]](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf) |
| Startfolge | Rangliste auf/absteigend | Regelbasierte Strategien (Cup-Stand, Weltrangliste, Los, umgekehrtes Ergebnis) [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[28]](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf) |
| Startintervall | frei | Mindestwerte je Profil (DKV 60/45 s, Team 90 s) [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Meldung | Import, Dubletten | Fristen, Nach-/Ab-/Ummeldung, Mannschaftsbestätigung, Pass/Pfand-Checkliste [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Berichte | Laufergebnis, Gesamt | Strafen je Tor (DKV-Veranstaltung), Pflichtinhalte der Endliste, Versand binnen 3 Tagen [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |
| Punkte | später | Deutschland-Cup-Punkte als erste Punktetabelle [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) |

ICF-Neuerungen für 2027 mit Software-Relevanz: in Team-Läufen löst das Boot im Startbereich die Zeit aus, sonst 50; Kennzeichen (IRM) werden im Regelwerk ausdrücklich gelistet; neue Vorlauf-Progression mit Direktqualifikation aus Lauf 1; Kayak Cross mit Round 1 und Repechage, "Final phase" statt "Elimination", "1/8 Finals" statt "Heats", höchstens 8 Tore im Final-Kurs. [[32]](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf)


## 18. Datenmodell (Entwurf, V002; Umsetzungsstand in Kapitel 23)

| Tabelle | Wichtige Felder |
|---|---|
| ruleset | id, name, version, gueltig_ab, parameter_json (Format, Wertung, Fristen, Start, Strecke, Kürzel) |
| event | id, titel, ort, anlage, von, bis, disziplin, ruleset_id, saisonjahr, startnr_modus, verein_modus, sprache, externe_id |
| club | id, kuerzel, name, ort, landesverband, gruppe (Nord/Ost/Süd/West) |
| athlete | id, name, vorname, geburtsjahr, geschlecht, club_id, nation, lizenz_nr, icf_id |
| age_class | ruleset_id, kuerzel, alter_von, alter_bis, sonderregel |
| class | id, event_id, bootsklasse (K1/C1/C2), geschlecht (m/w/mix), age_class, ist_team, startgeld, pfand |
| entry | id, event_id, class_id, startnr, ranglistenplatz, cup_punkte, meldestatus (gemeldet/nachgemeldet/abgemeldet/umgemeldet), pass_abgegeben, bezahlt, team_bestaetigt |
| entry_member | entry_id, athlete_id, position, ist_ersatz |
| course / course_element | wie V001, plus abstand_letztes_tor_m, laenge_m |
| official | id, event_id, funktion (Jury, HSR, Assistent, Wertungsstellenleiter, Torrichter, Zielrichter, Starter, Vorstarter, Video), name, stufe, landesverband |
| phase | wie V001, plus ruleset_id, qual_tabelle, kontrolliert_von_1, kontrolliert_von_2, kontrolle_ende, frist_ende, status (geplant, gesperrt, läuft, vorläufig, kontrolliert, offiziell) |
| start_slot | phase_id, pos, entry_id, startnr, startzeit_ms, zusatzpause_ms, losnummer |
| run | id, phase_id, entry_id, start_ms, ziel_ms, quelle_zeit (A/B/manuell), laufzeit_ms, strafe, gesamt_ms, irm (OK/DNS/DNF/DSQ/DQB/FLT/RAL), irm_grund, rang |
| timing_channel | run_id, kanal (A/B), start_ms, ziel_ms, gueltig |
| penalty | run_id, tor_nr, wert, stufe (vorschlag/bestaetigt/video/hsr), device_id, official_id, zeitstempel, begruendung |
| impulse / device | wie V001 |
| inquiry | id, phase_id, entry_id, typ (Einspruch/Protest/Berufung), eingang, gegenstand, entscheidung, gebuehr, entschieden_am |
| audit_log / report_version | wie V001 |


## 19. Umfang: MVP und Ausbau (V002; Umsetzungsstand in Kapitel 26)

| Stufe | Inhalt |
|---|---|
| MVP (erstes eigenes Rennen) | Regelprofil "DKV allgemeine Veranstaltung" und "DKV-Veranstaltung" (WR-KSL 2026), DKV-Altersklassen mit Berechnung, Meldungen mit CSV-Import und Nach-/Abmeldung, eine Strecke mit Validierung, zwei Läufe bester zählt, Startfolge nach Rangliste/Los, Startintervall-Prüfung, zwei Zeitkanäle (A/B), Strafen-Clients mit Sektor-Bestätigung, DKV-Kennzeichen inkl. DIS-V, Gleichstandsregel, Ergebnisstatus mit Kontrolle und 15-min-Frist, Einspruchsprotokoll, Start- und Ergebnislisten mit Strafen je Tor, Snapshots |
| Stufe 2 | Mannschaftsrennen mit 15-s-Regel, C2, Deutschland-Cup (ein Lauf, Punkte), Lichtschranken-Adapter, Startuhr mit Verzögerung, Video-Rolle, Zielanzeige und Ergebnistafel |
| Stufe 3 | DM-Format mit Starterzahl-Tabelle und Hoffnungslauf, ICF-Profile Level 1–4 inkl. 2027, Kayak Cross mit Round 1/Repechage und Bracket, Online-Veröffentlichung, ICF-Ergebnisexport (falls gewünscht), Hardware-Anzeigen |


## 20. Offene Fragen vor der Umsetzung (V002)

- Fassung WR-KSL 2027 nach dem Verbandsausschuss vom 21.11.2026 prüfen, sobald veröffentlicht; Änderungen als neue Profilversion einpflegen. [[37]](https://www.kanu.de/DKV-Verbaende-52262.html?block=1)
- Ausführungsbestimmungen bzw. Festlegungen der Saison (z. B. Zahl der Cup-Streichergebnisse, vollständige Cup-Punktetabelle) beschaffen; die Punkte ab Platz 7 sind im Regelwerk nur angedeutet. [[27]](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf) [[38]](https://www.kanuslalom.de/offizielles/)
- Welche Veranstaltungsarten richtet euer Verein aus (allgemein, Gruppenmeisterschaft, Cup, DM)? Davon hängt ab, wie viele Profile das MVP braucht.
- Welche Zeitmesshardware ist für zwei unabhängige Zeitnahmen vorhanden?
- Werden Strafen je Tor auch digital von Torrichtern erfasst, oder weiter auf Papier mit Erfassung in der Wertungsstelle? Stand V003: beides ist möglich. Zentral an einem Rechner im Rennbetrieb oder digital auf Tablets mit der Rolle "Strafen" (Kapitel 25). Die Entscheidung bleibt offen und hängt von der Ausstattung ab.
- Ist später ein Ergebnisexport für ICF-Ranglistenrennen gewünscht? Die ICF erlaubt bei Level-3-Rennen eigene Software, wenn die Ergebnisse im geforderten Format geliefert werden. [[34]](https://www.canoeicf.com/sites/default/files/icf_csl_ranking_competition_requirments_v2026_v1.pdf)

Hinweis: Wiki-Inhalte und Regeltexte wurden inhaltlich zusammengefasst, nicht wörtlich übernommen. Maßgeblich sind immer die Originalregelwerke von DKV und ICF in der jeweils gültigen Fassung.


## 21. Vereins-App und Add-ons (V003)

Die App besteht aus einer kleinen **Hülle** (Shell) und beliebig vielen **Add-ons**. Die Hülle zeigt die allgemeine Vereinsübersicht und eine Navigation. Jedes Add-on ist ein abgeschlossener Funktionsbereich, der sich nur über einen festen Vertrag einhängt. Das erste Add-on ist `kanu-wettkampf`; spätere Add-ons (Beispiele, nicht geplant): Mitglieder, Termine, Material.

- Vertrag: `src/app/core/addons/addon.model.ts`. Ein Add-on liefert `id`, `title`, `description`, `path` und `loadRoutes`. Mehr weiß die Hülle nicht. Die Routen werden erst beim ersten Aufruf geladen (lazy).
- Register: `src/app/addons/index.ts` ist die einzige Stelle, die alle Add-ons kennt.
- Regeln: Ein Add-on importiert nichts aus einem anderen Add-on und nichts aus `shell/`. Die Hülle importiert nur das Register. Jedes Add-on liegt unter `/apps/<path>` und verwaltet seine URLs darunter selbst.
- Neues Add-on: Ordner mit `<name>.addon.ts` und `<name>.routes.ts` anlegen, im Register eintragen. Navigation und Startseiten-Kachel erscheinen automatisch.

Die Details stehen in `docs/architektur.md`.

## 22. Bibliothek und Wizard (V003)

**Bibliothek** (`/apps/kanu`): alle Wettkämpfe nach Status gruppiert (aktiv, Entwurf, geplant, abgeschlossen), Button "Neuer Wettkampf". Entwürfe öffnen den Wizard, alle anderen die Übersicht. Mit "Wettkampf importieren" wird eine zuvor exportierte Datei eingelesen, der Export steht in der Übersicht des Wettkampfs (Kapitel 23).

**Status eines Wettkampfs:** `entwurf` (im Wizard), `geplant` (fertig angelegt, noch nicht gestartet), `aktiv` (Rennbetrieb läuft), `abgeschlossen` (nur Ansehen).

**Wizard** (`/apps/kanu/neu/:eventId/:step`), jeder Schritt wird sofort gespeichert:

| Schritt | Inhalt | Prüfung |
|---|---|---|
| Veranstaltung | Titel, Ort, Zeitraum, Regelprofil, Meldeschluss (Vorschlag: vierter Montag vor der Veranstaltung) | Pflichtangaben; Ende nicht vor Start |
| Strecke | Tore, Aufwärtstore, Länge, Zielabstand; Torliste mit Richtung je Tor (grün ab, rot auf) und Abschnittsenden (Sektor-Hütten) | Pflichtangaben sperren; Abweichungen vom Regelprofil nur als Hinweis (Kapitel 4) |
| Klassen | Bootsklassen und Altersklassen als Auswahl, daraus alle Kombinationen | mindestens je eine Auswahl |
| Meldungen | Formular, Einfügen aus Tabelle (Tab oder Semikolon), Testmeldungen; Meldestatus gemeldet, nachgemeldet (automatisch nach dem Meldeschluss), abgemeldet | mindestens eine Meldung; Hinweise zu Altersklasse, Dubletten, Doppelstart (Kapitel 5 und 6) |
| Zeitplan | Vorschlag "zwei Läufe", "Vorlauf, Halbfinale, Finale" oder "Deutsche Meisterschaft", danach bearbeitbar; je Phase Art (Lauf, Hoffnungslauf, Halbfinale, Finale) und Qualifikanten | Datum im Zeitraum, Zeit, Intervall; Hinweise zu Intervall unter 45 s, weniger als 60 Minuten zwischen den Läufen, Überschneidungen (Kapitel 7 und 8) |
| Startlisten | Los oder Meldereihenfolge, eine Startnummer je Athlet, Lauf 2 wie Lauf 1; Halbfinale und Finale bekommen ihre Liste erst im Rennbetrieb | Startlisten müssen zum aktuellen Stand von Meldungen und Zeitplan passen |

- Abschluss: "Wettkampf starten" (Status aktiv, öffnet die Übersicht) oder "Als geplant speichern".
- Wer den Wizard mitten im Ablauf verlässt, bekommt ein Bestätigungs-Popup ("Geführten Ablauf verlassen?"). Die Eingaben sind bereits gespeichert, der Wettkampf bleibt Entwurf.
- Änderungen an Meldungen oder Zeitplan machen vorhandene Startlisten "veraltet" (Vergleich per Fingerabdruck). Der Wettkampf lässt sich dann erst nach neuer Erzeugung starten.
- Das Regelprofil (Kapitel 16) steuert die Prüfungen. Ausgeliefert sind DKV allgemein, DKV-Veranstaltung, Deutsche Meisterschaft (vorläufig mit den Werten der DKV-Veranstaltung), Schülerspiele und ICF Level 1 bis 4 (bisher nur mit der Prüfung des Startintervalls).

**Übersicht** (`/apps/kanu/uebersicht/:id`): Strecke, Meldungen, Phasen mit Status und Fortschritt, nächste Starts, Zugänge zu Rennbetrieb, Startuhr, Ergebnissen und Geräten. Geplante Wettkämpfe lassen sich aktivieren, aktive abschließen.

## 23. Server und Datenhaltung (V003)

Der Server liegt im Ordner `server/` und braucht keine zusätzlichen Pakete (`node:http`, `node:sqlite`, Node.js ab 22.13, entwickelt mit 26). Der Browser hält eine Kopie im Speicher und sendet Änderungen an den Wizard-Daten 400 ms nach der letzten Eingabe an den Server; beim Schließen der Seite sofort.

**Dateien** (Ordner `server/data/`, mit `CANOE_DATA_DIR` änderbar, nicht im Repository):

- `library.sqlite`: Liste aller Wettkämpfe (Titel, Zeitraum, Status).
- `events/<id>.sqlite`: eine Datei pro Wettkampf. Eine Datei ist zugleich der Export (Kapitel 14).

**Tabellen je Wettkampf** (normalisiert, Version steht in `PRAGMA user_version`, Änderungen als Migration in `server/src/schema.js`):

| Gruppe | Tabellen |
|---|---|
| Veranstaltung | `event`, `course` |
| Klassen | `boat_class_selected`, `age_class_selected` |
| Teilnehmer | `club`, `athlete`, `entry`, `entry_member` (Person und Meldung getrennt, Crew-Modell wie in Kapitel 6) |
| Zeitplan und Startlisten | `phase`, `start_list_run`, `start_slot` |
| Rennbetrieb | `run`, `penalty`, `phase_state` (Status, Kontrolle, Fristende), `race_setting`, `audit_log` |
| Kontrolle und Einsprüche | `inquiry` (Einspruch, Protest, Berufung mit Entscheidung, Auswirkung und Gebühr) |

**Speichern:** Das Dokument des Wizards wird in einer Transaktion abgeglichen. Meldungen und Phasen werden aktualisiert, ergänzt oder gelöscht, nicht komplett ersetzt. So bleiben Zeiten und Strafen erhalten, wenn jemand den Wizard noch einmal öffnet. Wird eine Meldung gelöscht, verschwinden ihre Läufe mit.

**Schnittstelle:**

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/health` | Lebenszeichen |
| GET | `/api/netz` | Adressen des Rechners im lokalen Netz |
| GET, PUT, DELETE | `/api/competitions/:id` | Wettkampf lesen, anlegen oder ersetzen, löschen |
| GET | `/api/competitions` | alle Wettkämpfe |
| GET | `/api/competitions/:id/race` | Rennstand: Phasenstatus, Läufe, Zeiten, Strafen, Verzögerung |
| POST | `/api/competitions/:id/race/<aktion>` | `start`, `ziel`, `zeit`, `strafe`, `irm`, `phase`, `verzoegerung` |
| POST | `/api/competitions/:id/race/kontrolle` | Kontrolle durch zwei Kampfrichter quittieren, startet die Einspruchsfrist |
| POST | `/api/competitions/:id/race/offiziell` | Phase offiziell setzen (nach Frist und ohne offene Einsprüche) |
| POST | `/api/competitions/:id/race/einspruch` | Einspruch, Protest oder Berufung erfassen |
| POST | `/api/competitions/:id/race/entscheidung` | Einspruch entscheiden |
| GET | `/api/competitions/:id/export` | Wettkampf als SQLite-Datei herunterladen |
| POST | `/api/import` | SQLite-Datei als neuen Wettkampf einlesen |
| GET | `/api/competitions/:id/events` | Live-Kanal (Server-Sent Events) |

**Sicherungen, Export und Import:**

- Nach Änderungen schreibt der Server höchstens einmal pro Minute eine Sicherung nach `server/data/backups/<id>/`, bei Statuswechseln und Entscheidungen sofort. Es bleiben die letzten 30 je Wettkampf. Mit `CANOE_BACKUP_DIR` lässt sich ein USB-Stick oder zweiter Datenträger wählen.
- Der Export liefert eine konsistente Kopie der Wettkampf-Datei (SQLite `VACUUM INTO`), inklusive Zeiten, Strafen, Einsprüchen und Protokoll.
- Der Import legt aus einer solchen Datei einen **neuen** Wettkampf mit neuer ID an. Geprüft werden Dateikopf, Integrität, die nötigen Tabellen und die Schema-Version. Ältere Dateien werden auf den aktuellen Stand gebracht, Dateien aus einer neueren Version der App werden abgelehnt.
- Sicherungen sind normale Wettkampf-Dateien und lassen sich über den Import wiederherstellen.
- Die Dateien enthalten personenbezogene Daten von Athleten (Namen, Geburtsjahre, Vereine). Der Export fragt deshalb vorher nach. Importiert werden sollten nur Dateien aus vertrauenswürdiger Quelle.

Wettkampf-IDs werden Teil des Dateinamens und sind daher auf `A-Z a-z 0-9 _ -` beschränkt. Der Server lauscht standardmäßig nur auf `127.0.0.1` (Kapitel 25).

## 24. Rennbetrieb, Startuhr und Ergebnisse (V003)

**Rennbetrieb** (`/apps/kanu/rennen/:id`): Phase wählen, Starterliste in Startreihenfolge. Je Starter: Start und Ziel per Knopf, Fahrzeit korrigieren, Kennzeichen setzen, Strafen je Tor (0, 2, 50) in einem Raster eintragen. Die Spalte "Tore" zeigt, wie viele Tore eingetragen sind (das entspricht dem Haken "alle Daten vollständig" im Canoe123-Rennfenster).

- Zeiten stammen von der Uhr des **Servers**, nicht vom Browser. Alle Geräte haben dieselbe Zeitbasis.
- Intern gilt: Millisekunden als Ganzzahl (Kapitel 4). Angezeigt werden Sekunden mit Hundertsteln, **abgeschnitten** (nicht gerundet). Verglichen wird auf Hundertstel.
- Eingabeformate für die Fahrzeit: `92.45`, `92,45`, `1:32.45`.
- Jede Aktion wird mit Zeit und Gerätename im `audit_log` protokolliert.

**Phasenstatus und Ergebnisfreigabe** (Kapitel 10): `geplant` → `läuft` (automatisch beim ersten Start) → `vorläufig` → `kontrolliert` → `offiziell`.

- **Vorläufig:** alle Läufe sind im Ziel, das Ergebnis darf ausgehängt werden. Die Einspruchsfrist beginnt noch nicht.
- **Kontrolliert:** zwei verschiedene Kampfrichter quittieren, dass sie Zeitnahme und Ergebniserfassung gegen die Wertungsunterlagen geprüft haben (Namen, bei DKV-Veranstaltungen und Deutschen Meisterschaften zusätzlich verschiedene Landesverbände). Damit beginnt die **Einspruchsfrist**, 15 Minuten bei DKV-Profilen, 5 Minuten bei ICF-Profilen. Die Werte sind Profilparameter in `server/src/regeln.js`.
- **Einsprüche:** Einspruch, Protest oder Berufung mit Gegenstand (Wertung, Fahrzeit, Nachstart, Sonstiges), betroffenem Starter, Beschreibung und Absender. Neue Einsprüche sind bei vorläufigen Phasen und innerhalb der Frist möglich, danach nicht mehr. Die Entscheidung hält Text, Auswirkung (keine Änderung, Wertung geändert, Nachstart gewährt) und eine optionale Gebühr fest.
- **Hemmung:** Solange ein Einspruch offen ist, lässt sich die Phase nicht offiziell setzen. Nach Ablauf der Frist und ohne offene Einsprüche geht "Offiziell setzen".
- **Verfall der Kontrolle:** Ändert sich nach der Kontrolle eine Zeit, ein Strafwert oder ein Kennzeichen, wird die Phase wieder vorläufig. Die Frist beginnt erst nach einer neuen Kontrolle.
- **Offiziell:** die Phase ist gesperrt. Wiederöffnen geht nur auf "vorläufig" und nur mit protokolliertem Grund.

Alle Schritte stehen im Audit-Protokoll. Die Frist läuft nach der Serveruhr, nicht nach der Uhr eines Browsers.

**Meldestatus:** Eine Meldung ist `gemeldet`, `nachgemeldet` (automatisch, wenn sie nach dem Meldeschluss erfasst wird, ohne Anspruch auf einen leistungsgerechten Startplatz) oder `abgemeldet` (Startgeld verfällt, Boot ist nicht mehr startberechtigt). Abgemeldete Boote zählen nicht bei den Starterzahlen, den Startlisten und den Ergebnissen. Wer sich nach dem Erzeugen der Startlisten abmeldet, macht sie "veraltet".

**Startnummernausgabe** (`/apps/kanu/ausgabe/:id`): Checkliste je Verein mit Pass da, Startgeld bezahlt, Pfand und Nummern zurück. Die Haken werden auf dem Server gespeichert und gelten für alle Geräte.

**Halbfinale, Finale und Hoffnungslauf** (Kapitel 7 und 8): Eine Phase hat eine Art (`lauf`, `hoffnungslauf`, `halbfinale`, `finale`). Läufe der Vorrunde werden zusammen gewertet, der beste zählt. Hoffnungslauf, Halbfinale und Finale sind eigene Stufen mit einer Zahl von Qualifikanten.

- **Startliste aus der Vorphase:** Sobald die Vorphase mindestens vorläufig ist, zeigt der Rennbetrieb die Qualifikanten und erzeugt auf Knopfdruck die Startliste. Quelle des Hoffnungslaufs sind die Läufe, Quelle des Halbfinales die Läufe und der Hoffnungslauf, Quelle des Finales das Halbfinale (ohne Halbfinale die Läufe).
- **Gleichstand an der Grenze:** Alle Starter mit dem Platz des letzten Qualifikanten kommen weiter, auch wenn es dadurch mehr als die vorgesehene Zahl sind. Es gibt keine Nachrücker.
- **Startfolge:** umgekehrt zum Ergebnis der Vorphase, der Beste startet zuletzt. Die Startnummer bleibt die der Veranstaltung.
- **Festschreiben:** Die Liste lässt sich neu erzeugen, solange in der Phase noch niemand gestartet ist. Danach ist sie fest. Der Server prüft Klasse, Startnummern und Vorphasenstatus und protokolliert den Vorgang.
- **Hoffnungslauf (nur Schüler, DM):** Teilnehmer sind alle platzierten Starter der Qualifikation, die nicht direkt ins Halbfinale kommen. Im Halbfinale stehen die besten der Qualifikation (Zahl im Halbfinale) und die besten des Hoffnungslaufs (Zahl im Hoffnungslauf). Die Startfolge im Halbfinale folgt dem Ergebnis der Qualifikation, auch für die Starter aus dem Hoffnungslauf. Für den Hoffnungslauf selbst nennt die Regel keine Startfolge, die App startet umgekehrt zur Qualifikation.
- **Gesamtplatzierung (WR-KSL 3.6.1):** Finalteilnehmer nach dem Finale, wer dort keine gültige Platzierung hat, nach dem Halbfinale. Halbfinalteilnehmer nach dem Halbfinale, ohne gültige Platzierung nach der Qualifikation. Alle übrigen nach der Qualifikation, bei Schülern die Teilnehmer des Hoffnungslaufs nach dessen Platzierung. Ein Gleichstand innerhalb einer Gruppe bleibt gemeinsamer Platz.
- **Starterzahl-Tabelle (WR-KSL 3.4.3):** Der Zeitplan-Vorschlag "Deutsche Meisterschaft" setzt je Klasse die Zahlen nach der Zahl der gemeldeten Boote (ohne Abmeldungen), getrennt für U12 und U14 (mit Hoffnungslauf) und ab U16. Für weniger als 5 Boote nennt die Regel keine Zahlen, dort gibt es nur die Qualifikation. Weichen die Zahlen im Zeitplan von der Tabelle ab, erscheint ein Hinweis.
- **Prüfungen im Wizard:** Halbfinale und Finale brauchen einen Lauf davor und eine Zahl von Qualifikanten, je Klasse höchstens ein Halbfinale und ein Finale. Hinweise gibt es zur zeitlichen Reihenfolge und zu den ICF-Zahlen (Level 1: Halbfinale mit 30, Finale mit 12).
- Die Zahl der Qualifikanten lässt sich im Zeitplan jederzeit von Hand ändern.

**Kennzeichen:** intern einheitlich DNS, DNF, DSQ, DQB; gedruckt je Regelprofil. DKV-Profile: NG, NIZ, DIS-L, DIS-V. ICF-Profile: DNS, DNF, DSQ, DQB. DQB streicht alle Ergebnisse des Sportlers in der Veranstaltung.

**Startuhr** (`/apps/kanu/startuhr/:id`): Tageszeit, nächster Starter mit Startnummer, Name, Verein und Countdown (überfällig zählt als +mm:ss), die nächsten drei, die Boote auf der Strecke mit laufender Zeit und Zielknopf. Die **Startverzögerung** (+10 s, +30 s, +1 min, −10 s, Zurücksetzen) verschiebt alle noch nicht gestarteten Boote, ohne die Startliste zu ändern. Vollbildmodus für ein großes Display.

**Ergebnislisten** (`/apps/kanu/ergebnisse/:id`): je Klasse Platz, Startnummer, Name, Verein, je Lauf Fahrzeit + Strafen = Ergebnis, bestes Ergebnis. Statusplakette je Klasse nach der am wenigsten fortgeschrittenen Phase ("Vorläufig – Einspruchsfrist beginnt nach der Kontrolle", "Kontrolliert – Einspruchsfrist bis hh:mm:ss", "Offiziell"), Zeitstempel, Protokoll-Nr. als Versionsnummer des Aushangs, bei offiziellen Listen Unterschriftszeile für den Hauptschiedsrichter, Druckansicht über den Browser (Druck-CSS, Navigation ausgeblendet).

Wertung (DKV, Kapitel 9):

- Ergebnis eines Laufs = Fahrzeit + Strafsekunden. Bei mehreren Läufen derselben Klasse zählt der **beste**.
- Gleichstand: der schlechtere Lauf entscheidet. Ist auch er gleich oder gibt es keinen zweiten Lauf, gibt es eine gemeinsame Platzierung und der folgende Platz entfällt.
- Wer nur Kennzeichen hat (zum Beispiel nur nicht gestartet), wird nicht platziert.
- Noch nicht umgesetzt: Mannschaftswertung, Kayak Cross, Cup-Punkte, ICF-Gleichstandsregel nach Weltrangliste.

**Liveanzeige** (`/apps/kanu/live/:id`): reine Anzeige ohne Eingabe, für ein großes Display. Sie belegt den ganzen Bildschirm (dunkler Hintergrund, große Schrift) und aktualisiert sich über den Live-Kanal. Gezeigt werden der nächste Starter mit Countdown und die folgenden, die Boote auf der Strecke mit laufender Zeit, die zuletzt im Ziel mit Zeit, Strafen, Ergebnis und Platz sowie eine Ergebnistabelle, die alle zehn Sekunden zur nächsten Klasse mit Ergebnissen wechselt (Kennzeichnung "vorläufig", solange nicht alle Phasen offiziell sind). Mit `?ansicht=start`, `?ansicht=ziel` oder `?ansicht=ergebnis` zeigt eine Seite nur einen dieser Teile, so lassen sich Startanzeige, Zielanzeige und Ergebnistafel auf getrennten Bildschirmen betreiben. Die Taste F schaltet den Vollbildmodus um.

## 25. Mehrgerätebetrieb im WLAN (V003)

- **Start im Netz:** `npm run start:netz` startet Server und Oberfläche auf allen Netzwerkadressen. Der Server schreibt die erreichbaren Adressen in die Konsole. Beim ersten Start fragt die Windows-Firewall nach Zugriff. Alle Geräte müssen im selben WLAN sein.
- **Live-Aktualisierung:** Jede Seite im Rennbetrieb hält eine SSE-Verbindung. Ändert ein Gerät etwas, laden alle anderen den Stand neu (Anzeige "Live verbunden"). Der Server ist die einzige Wahrheit.
- **Geräte-Seite** (`/apps/kanu/geraet/:id`): Gerätename und Rolle werden im Browser des Geräts gespeichert. Sie zeigt die Adressen, unter denen Tablets die Seite öffnen können.
  - Rolle **Zeitnahme**: großer Startknopf für den nächsten Starter, Zielknöpfe für Boote auf der Strecke.
  - Rolle **Strafen** (Torrichter): Auswahl der Phase und des Starters, Raster nur für die Tore des eigenen Abschnitts. Der Abschnitt wird aus der Liste der Sektoren der Strecke gewählt (oder erstes und letztes Tor von Hand). Das Raster zeigt je Tor die Richtung (grün ab, rot auf).
- Zeit und Strafen werden bei jeder Eingabe sofort an den Server gesendet. Jeder Eintrag steht im Audit-Protokoll.
- **Konflikte:** Widerspricht ein anderes Gerät einem vorhandenen Strafwert, wird das nicht still überschrieben. Das Tor wird als Konflikt markiert, im Rennbetrieb rot hervorgehoben, und eine Kontrolle ist erst möglich, wenn der richtige Wert angetippt wurde. Korrigiert dasselbe Gerät sich selbst, ist das kein Konflikt.

## 26. Umsetzungsstand und Fahrplan (V003)

| Bereich (Kapitel) | Stand |
|---|---|
| Veranstaltung, Strecke (4) | umgesetzt mit Torliste, Richtung und Abschnitten; Kampfgericht, Logos, Zwischenzeiten, Kayak-Cross-Elemente offen |
| Klassen (5) | Auswahl und Altersprüfung umgesetzt; Regeln für C2-Mischklassen, Zusammenlegung und Seniorenwechsel offen |
| Teilnehmer (6) | Einzelmeldung, Tabellenimport, Dubletten- und Doppelstartwarnung, Meldeschluss, Nach- und Abmeldung, Checkliste je Verein umgesetzt; Mannschaften, C2-Eingabe, Ummeldung, Mannschaftsbestätigung offen (Datenmodell vorbereitet) |
| Zeitplan (7) | Läufe, Hoffnungslauf, Halbfinale und Finale je Klasse mit Qualifikanten, Warnungen und DM-Starterzahl-Tabelle; Kayak Cross, freier Phasen-Graph mit Finale B, relative Zeiten offen |
| Startlisten (8) | Los und Meldereihenfolge, Startnummer je Athlet, Folgelisten aus dem Vorphasen-Ergebnis, Sperre durch Veralten; Rangliste, Cup-Stand, Zusatzpausen offen |
| Rennbetrieb (9) | Zeiten, Strafen, Kennzeichen, DKV-Wertung umgesetzt; zwei Zeitkanäle, Impulse, Lichtschranke offen |
| Kontrolle und Fristen (10) | Status vorläufig, kontrolliert, offiziell mit Sperre, Zwei-Kampfrichter-Kontrolle, Einspruchsfrist als Profilparameter, Einsprüche mit Entscheidung und Gebühr umgesetzt; Berufungs-Fristen (eine Woche beim Ressortleiter), Jury-Verfahren, Kayak-Cross-Ausnahmen, Hemmung der Frist über das Fristende hinaus, Einspruchs-Aushang offen |
| Terminals (11) | Rollen Zeitnahme und Strafen als Browser-Seiten; Anmeldung per QR, PIN, Sektor-Bestätigung, Konflikterkennung, Offline-Warteschlange offen |
| Anzeigen (12), Berichte (13) | Startuhr, Liveanzeige (Start, Ziel, Ergebnis) und Druckansicht der Ergebnisse; Hardware-Anzeigen, PDF-Export, Zeitplan- und Startlistendruck offen |
| Datensicherung (14) | SQLite mit WAL, Audit-Protokoll, automatische Sicherungen, Export und Import ganzer Wettkämpfe umgesetzt; Standby-Gerät mit laufender Übernahme, Übernahme einzelner Teile (zum Beispiel nur Meldungen) offen |
| Regelprofile (16) | Profilauswahl und Prüfungen für DKV; Profile als versionierte Datensätze und ICF-Prüfungen offen |

**Nächste Schritte (Vorschlag):**

1. Mannschaften und C2 (Crew-Modell, Altersklassenregeln, Teamzeit mit 15-s-Regel).
2. Kayak Cross.
3. Strafen-Geräte mit Sektor-Bestätigung (Vorschlag und Bestätigung), Anmeldung per QR-Code, Offline-Warteschlange.
4. Auslieferung der fertigen Oberfläche durch den Server (statt Entwicklungsserver), PWA, Standby-Gerät.
5. Berichte: PDF-Export, Zeitplan und Startlisten als Druckvorlagen, Zielanzeige und Ergebnistafel (Kapitel 12 und 13).

**Hinweis zum Teststand:** Der Servercode (Speichern, Rennbetrieb, Statuswechsel, Kontrolle und Fristen, Einsprüche, Live-Kanal, Migration, Export, Import, Sicherungen) und die reine Rechenlogik (Wertung mit Gleichstand und Kennzeichen, Qualifikation und Gesamtplatzierung, Zeiteingabe, Prüfregeln, Startlisten) wurden mit automatischen Tests geprüft. Die Oberfläche läuft im Entwicklungsbetrieb; ein Rennen mit echten Tablets im WLAN ist noch nicht erprobt.

## 27. Arbeitsweise (V003)

- Die KI liefert komplette Dateien, meist als ZIP mit der Ordnerstruktur des Projekts. Entpacken, überschreiben, `npm start`. Fehlermeldungen von `npm start` kommen in den Chat.
- Git läuft lokal. Pro Aufgabe ein Branch (`feature/…`, `fix/…`, `docs/…`), Pull Request auf GitHub, danach `main` aktualisieren.
- Die Details stehen in `docs/arbeitsweise.md`.

## Quellen

1. [Canoe123-Wiki: Startseite](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages)
2. [Canoe123-Wiki: User Interface](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/7/Canoe123-User-Interface)
3. [Canoe123-Wiki: Event](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/18/Event)
4. [Canoe123-Wiki: Event data / Properties](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/66/Properties)
5. [Canoe123-Wiki: Event data / Reporting](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/64/Reporting)
6. [Canoe123-Wiki: Event data / Description](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/67/Description)
7. [Canoe123-Wiki: Jury & Officials](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/63/Jury-Officials)
8. [Canoe123-Wiki: Course Data](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/62/Course-Data)
9. [Canoe123-Wiki: Classes](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/58/Classes)
11. [Canoe123-Wiki: Participants](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/55/Participants)
12. [Canoe123-Wiki: Teams](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/54/Teams)
13. [Canoe123-Wiki: Import](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/52/Import)
14. [Canoe123-Wiki: Schedule / General](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/100/General)
15. [Canoe123-Wiki: Schedule / Canoe Slalom](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/98/Canoe-Slalom)
16. [Canoe123-Wiki: Schedule / Kayak Cross](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/96/Kayak-Cross)
17. [Canoe123-Wiki: Schedule / Wild Water](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/95/Wild-Water)
18. [Canoe123-Wiki: Schedule / Rafting](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/93/Rafting)
19. [Canoe123-Wiki: Start Lists](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/16/Start-Lists)
20. [Canoe123-Wiki: Race & Results](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/15/Race-Results)
21. [Canoe123-Wiki: Canoe123 Terminal](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-Terminal)
22. [Canoe123-Wiki: Config / Settings (Race & Results, Running Clock, Printed Reports, Main/Offline Storage, Viewer, Expert, CIS, Session, Live Internet, Web Scoring)](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Settings)
23. [Canoe123-Wiki: Config / Displays](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Displays)
24. [Canoe123-Wiki: Config / Report Designer und Customization](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Report-Designer)
25. [Canoe123-Wiki: Config / Licensing](https://dev.azure.com/Canoe123/Wiki/_wiki/wikis/Wiki.wiki/1/Welcome-to-the-Canoe123-Wiki-Pages?pagePath=/Welcome-to-the-Canoe123-Wiki-Pages/Canoe123-User-Interface/Config/Licensing)
27. [DKV: Wettkampfregeln Kanu-Slalom 2026](https://www.kanu.de/_ws/mediabase/_ts_1769013221000//downloads/leistung/ks/2026-01-02-dkv-wr-kanu-slalom-2026.pdf)
28. [ICF: Canoe Slalom Competition Rules 2025](https://canoeicf.com/sites/default/files/2025_icf_competition_rules_canoe_slalom_-_marked-up.pdf)
31. [ICF: Canoe Slalom Rules Appendices 2026](https://www.canoeicf.com/sites/default/files/2026_icf_canoe_slalom_rules_appendices.pdf)
32. [ICF: 2027 Canoe Slalom Sport Rule Change Proposals](https://cdn.paddleworldwide.com/media/2026_rule_changes_csl_sr.pdf)
33. [ICF: Protokoll Board of Directors, 6.-7. Mai 2026](https://cdn.paddleworldwide.com/media/online_version_06.05_2026_bod_meeting_minutes_.pdf)
34. [ICF: Operational Requirements World Ranking Competition 2026](https://www.canoeicf.com/sites/default/files/icf_csl_ranking_competition_requirments_v2026_v1.pdf)
35. [ICF: Pre-Season Meeting Canoe Slalom 2026](https://cdn.paddleworldwide.com/media/2026_icf_canoe_slalom_pre_season_meeting_29.04.2026.pdf)
36. [Paddle Worldwide: Rules (aktuelle Regelwerke)](https://paddleworldwide.com/rules)
37. [DKV: Verbandsausschuss tagt am 21. November 2026](https://www.kanu.de/DKV-Verbaende-52262.html?block=1)
38. [kanuslalom.de: Offizielle Informationen](https://www.kanuslalom.de/offizielles/)
