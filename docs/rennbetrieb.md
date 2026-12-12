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

## Nach dem Lauf

1. Wenn alle Starter im Ziel sind und alle Tore stehen: "Vorläufig setzen". Die Ergebnisse sind jetzt als vorläufig gekennzeichnet.
2. Nach der Kontrolle: "Offiziell setzen". Die Phase ist gesperrt. Wieder öffnen geht nur mit Grund, der im Protokoll steht.
3. Ergebnisse öffnen, Klasse wählen, "Drucken".
4. Am Ende in der Übersicht "Wettkampf abschließen".

## Noch nicht enthalten

Fristen für Einspruch und Protest, Kontrolle durch zwei Kampfrichter, Einsprüche, Mannschaftswertung, Halbfinale und Finale, Zielanzeige und Ergebnistafel, PDF-Export, Zeitnahme mit Lichtschranke.
