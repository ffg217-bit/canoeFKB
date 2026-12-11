# Architektur: Vereins-Hülle mit Add-Ons

## Idee

Die App besteht aus einer kleinen **Hülle** (Shell) und beliebig vielen **Add-Ons**.
Die Hülle zeigt die allgemeine Vereinsübersicht und eine Navigation. Jedes Add-On ist ein
abgeschlossener Funktionsbereich, der sich nur über einen festen Vertrag einhängt.

Das erste Add-On ist `kanu-wettkampf`. Spätere Add-Ons (Beispiele, noch nicht geplant):
Mitglieder, Termine, Material.

## Vertrag

Datei: `src/app/core/addons/addon.model.ts`

Ein Add-On liefert `id`, `title`, `description`, `path` und `loadRoutes`. Mehr weiß die Hülle
nicht über ein Add-On. Die Routen werden erst beim ersten Aufruf geladen (lazy).

Eintragen: `src/app/addons/index.ts`. Das ist die einzige Stelle, die alle Add-Ons kennt.

## Ordnerregeln

```text
src/app/
  core/addons/        Vertrag (Typen), von Hülle und Add-Ons genutzt
  shell/              Startseite der Hülle
  addons/
    index.ts          Register
    kanu-wettkampf/   erstes Add-On
      kanu.addon.ts   Beschreibung
      kanu.routes.ts  Routen
      data/           Datendienste des Add-Ons
      pages/          Seiten (Bibliothek, Übersicht)
      wizard/         Wizard zum Anlegen
```

Regeln:

1. Ein Add-On importiert nichts aus einem anderen Add-On.
2. Ein Add-On darf aus `core/` importieren, nicht aus `shell/`.
3. Die Hülle importiert nur `addons/index.ts`, nie Dateien im Inneren eines Add-Ons.
4. Jedes Add-On liegt unter `/apps/<path>`. Es verwaltet seine URLs darunter selbst.

## Neues Add-On anlegen

1. Ordner `src/app/addons/<name>/` mit `<name>.addon.ts` und `<name>.routes.ts` anlegen.
2. In `<name>.addon.ts` ein `AddOn`-Objekt exportieren.
3. In `src/app/addons/index.ts` eintragen.
4. Fertig. Navigation und Startseiten-Kachel erscheinen automatisch.

## Kanu-Wettkampf im Add-On

| Route | Seite | Zweck |
|---|---|---|
| `/apps/kanu` | Bibliothek | alle Wettkämpfe nach Status, Button "Neuer Wettkampf" |
| `/apps/kanu/neu/:eventId/:step` | Wizard | sechs Schritte, endet mit "Wettkampf starten" |
| `/apps/kanu/uebersicht/:id` | Übersicht | Betrieb eines aktiven Wettkampfs, abgeschlossene nur zum Ansehen |

Status eines Wettkampfs: `entwurf`, `geplant`, `aktiv`, `abgeschlossen`.

## Daten

Der Prototyp hält die Wettkämpfe im Speicher (`data/competition-library.ts`). Später ersetzt
eine Server-Schnittstelle diesen Dienst. Die Seiten ändern sich dabei nicht, weil sie nur den
Dienst nutzen.

## Zusammenführung mit `kanu-wettkampf` (Repo mit Server)

Das Repo `ffg217-bit/kanu-wettkampf` hat Server und SQLite. Dessen Oberfläche kann später als
Inhalt dieses Add-Ons eingehängt werden: Seiten aus `features/` wandern nach
`addons/kanu-wettkampf/pages/` und sprechen die vorhandene API an. Bis dahin sind beide
Projekte unabhängig.
