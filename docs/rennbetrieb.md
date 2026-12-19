# Wettkampftag in der App

Kurzanleitung für den Ablauf. Die Fachregeln stehen im Gesamtkonzept (Kapitel 9 und 24).

## Vorbereitung

1. Im Wizard Veranstaltung, Strecke, Klassen, Meldungen und Zeitplan eingeben.
2. Im Schritt Startlisten "Startlisten erzeugen". Ändert sich danach etwas an Meldungen oder Zeitplan, müssen sie neu erzeugt werden.
3. "Wettkampf starten" setzt den Status auf aktiv. Alternativ "Als geplant speichern" und später in der Übersicht aktivieren.

## Geräte einrichten

1. Mit `npm run start:netz` starten. Der Server schreibt die Adressen in die Konsole.
2. Auf jedem Tablet die Adresse öffnen (Seite "Gerät") und Namen und Rolle wählen: **Zeitnahme** oder **Strafen** (mit erstem und letztem Tor des Abschnitts).

## Während des Rennens

1. In der Übersicht "Rennbetrieb" öffnen, die Phase wählen und mit "Phase starten" freigeben (der erste Start tut das auch von selbst).
2. Startuhr (eigene Seite oder Gerät mit Rolle Zeitnahme): "Start" beim Losfahren, "Ziel" im Ziel. Verspätet sich der Ablauf, die Startverzögerung verwenden.
3. Strafen: auf dem Strafen-Gerät den Starter wählen und je Tor 0, 2 oder 50 antippen. Ein zweiter Tipp auf den gewählten Wert nimmt den Eintrag zurück. Im Rennbetrieb "Fehlende Tore auf 0 setzen" füllt den Rest.
4. Nicht gestartet, nicht im Ziel oder disqualifiziert: im Rennbetrieb das Kennzeichen des Starters setzen.
5. Fahrzeit falsch? Im Rennbetrieb den Starter wählen und die Zeit korrigieren (zum Beispiel `92.45`).

## Liveanzeige

Auf einem Display oder Fernseher `Liveanzeige` öffnen (Übersicht, oder `/apps/kanu/live/<id>`). Die Seite zeigt nur an, es lässt sich nichts eingeben. Für mehrere Bildschirme: `?ansicht=start` (nächste Starter), `?ansicht=ziel` (Strecke und letzte im Ziel) oder `?ansicht=ergebnis` (Ergebnistabelle, wechselt alle zehn Sekunden die Klasse). Taste F für Vollbild.

## Startnummernausgabe

In der Übersicht "Startnummernausgabe" öffnen. Je Verein abhaken: Pass da, Startgeld bezahlt, Pfand, Nummern zurück. Die Haken gelten für alle Geräte.

## Meldungen am Wettkampftag

Im Wizard (Meldungen) lässt sich der Status jeder Meldung ändern: gemeldet, nachgemeldet, abgemeldet. Meldungen nach dem Meldeschluss bekommen automatisch den Status "nachgemeldet". Abgemeldete Boote zählen nicht mehr bei Startlisten, Ergebnissen und der DM-Tabelle. Nach einer Abmeldung müssen die Startlisten neu erzeugt werden, solange der Wettkampf noch nicht läuft.

## Halbfinale und Finale

1. Im Wizard (Zeitplan) "Vorschlag: Vorlauf, Halbfinale, Finale" oder "Vorschlag: Deutsche Meisterschaft" wählen oder die Phasen von Hand anlegen. Bei Halbfinale und Finale die Zahl der Qualifikanten eintragen (ICF Level 1: 30 und 12). Der DM-Vorschlag setzt die Zahlen der Tabelle (WR-KSL 3.4.3) nach der Zahl der Meldungen. Bei U12 und U14 gehört ein Hoffnungslauf dazu: Sein Startfeld sind alle Starter der Qualifikation, die nicht direkt ins Halbfinale kommen. Die Startliste des Halbfinales ergibt sich erst, wenn Qualifikation und Hoffnungslauf mindestens vorläufig sind.
2. Den Vorlauf fahren und auf "vorläufig" setzen. Das genügt, die offizielle Freigabe muss nicht abgewartet werden.
3. Im Rennbetrieb die Phase "Halbfinale" wählen. Das Feld "Startliste" zeigt, wer weiterkommt (bei Gleichstand am letzten Platz alle Beteiligten) und die Startfolge, der Beste startet zuletzt. "Startliste erzeugen" schreibt sie fest. Solange niemand gestartet ist, lässt sie sich neu erzeugen.
4. Das Halbfinale läuft wie jede Phase (Start, Ziel, Strafen, Kontrolle). Für das Finale genauso, die Quelle ist dann das Halbfinale.
5. Die Ergebnisliste zeigt für solche Klassen die Gesamtplatzierung: Finale, dann Halbfinale, dann Vorrunde.

Die Art einer Phase im Wizard bitte nach dem Start des Wettkampfs nicht mehr ändern.

## Nach dem Lauf

1. Wenn alle Starter im Ziel sind und alle Tore stehen: "Vorläufig setzen". Das Ergebnis darf jetzt ausgehängt werden (Ergebnisse, "Drucken"). Es trägt den Vermerk, dass die Einspruchsfrist nach der Kontrolle beginnt.
2. Kontrolle: Zwei Kampfrichter prüfen Zeitnahme und Ergebniserfassung gegen die Wertungsunterlagen. Im Rennbetrieb unter der Phase "Kontrolle quittieren", beide Namen eintragen. Bei DKV-Veranstaltungen und Deutschen Meisterschaften müssen die Landesverbände angegeben und verschieden sein.
3. Die Phase ist jetzt "kontrolliert". Die Einspruchsfrist läuft (15 Minuten bei DKV-Profilen, 5 Minuten bei ICF-Profilen), der Countdown steht im Rennbetrieb. Der Aushang nennt das Fristende.
4. Einsprüche und Proteste: "Einspruch oder Protest erfassen" (Art, Gegenstand, betroffener Starter, Beschreibung, Absender). Danach "Entscheiden" mit Text, Auswirkung und optionaler Gebühr. Solange ein Einspruch offen ist, geht "Offiziell setzen" nicht.
5. Führt eine Entscheidung zu einer Korrektur (Zeit, Strafe oder Kennzeichen ändern), verfällt die Kontrolle. Die Phase ist wieder vorläufig und braucht eine neue Kontrolle mit neuer Frist.
6. Nach Fristende und ohne offene Einsprüche: "Offiziell setzen". Die Phase ist gesperrt. Wieder öffnen geht nur mit Grund, der im Protokoll steht. Die offizielle Liste hat eine Unterschriftszeile für den Hauptschiedsrichter.
7. Am Ende in der Übersicht "Wettkampf abschließen". Mit "Exportieren" lässt sich der ganze Wettkampf als Datei sichern oder weitergeben.

## Noch nicht enthalten

Berufungsverfahren mit eigenen Fristen, Mannschaftswertung, Kayak Cross, Hardware-Anzeigen und Ergebnistafel, PDF-Export, Zeitnahme mit Lichtschranke.

## Sicherung und Wiederherstellung

- Der Server sichert automatisch nach `server/data/backups/<id>/` (höchstens einmal pro Minute, bei Statuswechseln und Entscheidungen sofort, letzte 30 bleiben).
- Auf einem zweiten Datenträger: Server mit `CANOE_BACKUP_DIR=E:\canoe-backups` starten (PowerShell: `$env:CANOE_BACKUP_DIR="E:\canoe-backups"; npm start`).
- Wiederherstellen: in der Bibliothek "Wettkampf importieren" und die gewünschte Sicherungsdatei wählen. Sie erscheint als neuer Wettkampf.
