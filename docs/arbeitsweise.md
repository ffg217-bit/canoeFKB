# Arbeitsweise

Regel: Alles muss sich ohne Werkzeug-Aufrufe der KI umsetzen lassen.

- Die KI liefert komplette Dateien als Text oder als ZIP mit der Ordnerstruktur des Projekts. Du entpackst sie in den Projektordner und bestätigst das Überschreiben.
- Fehlermeldungen von `npm start` kopierst du in den Chat. Die KI antwortet mit Korrekturen als komplette Dateien.
- Git läuft nur lokal bei dir. Die KI schreibt nicht ins Repo.
- Die KI kann den Angular-Teil nicht bauen. Den Servercode prüft sie mit automatischen Tests, soweit die Umgebung es erlaubt. Ob alles läuft, zeigt dein `npm start`.

## Einrichtung des Laptops (Windows, einmalig)

```powershell
winget install Git.Git
winget install CoreyButler.NVMforWindows
winget install Microsoft.VisualStudioCode
```

Terminal neu öffnen:

```powershell
nvm install lts
nvm use lts
node -v
git config --global user.name "Dein Name"
git config --global user.email "deine@mail.de"
```

Der Server braucht Node.js ab 22.13 (`node:sqlite`). Entwickelt wird mit Node 26 LTS.

## Projekt starten

```powershell
cd canoeFKB
npm install
npm start
```

- `npm start`: Server und Oberfläche, nur auf diesem Rechner (http://localhost:4200)
- `npm run start:netz`: wie oben, aber im WLAN erreichbar (für Tablets)
- `npm run start:server`: nur der Server
- `npm run start:web`: nur die Oberfläche

Daten zurücksetzen: Server beenden, Ordner `server/data/` löschen. Sicherungen liegen in `server/data/backups/` und gehen dabei mit verloren, wenn sie nicht auf einem anderen Datenträger liegen (`CANOE_BACKUP_DIR`).

## Git

Täglicher Ablauf, pro Aufgabe ein Branch:

```powershell
git switch main
git pull
git switch -c feature/<thema>
# arbeiten, testen
git add .
git commit -m "Beschreibung"
git push -u origin feature/<thema>
```

Danach auf GitHub einen Pull Request öffnen und zusammenführen. Zurück auf `main` und aufräumen:

```powershell
git switch main
git pull
git branch -d feature/<thema>
```

`<thema>` ist ein Platzhalter, den du durch einen kurzen Namen ersetzt (klein, mit Bindestrichen, ohne Umlaute). Der Name beim Push muss genau dem Branch-Namen entsprechen; `git branch --show-current` zeigt ihn.

| Präfix | Wofür | Beispiel |
|---|---|---|
| `feature/` | neue Funktion | `feature/rennbetrieb` |
| `fix/` | Fehler beheben | `fix/popup-schliesst-nicht` |
| `docs/` | nur Dokumentation | `docs/konzept-v003` |
| `chore/` | Aufräumen, Einstellungen | `chore/abhaengigkeiten-update` |

Hilfreich:

```powershell
git status
git log --oneline -10
git diff
```

Beim Zusammenführen von `main` in einen Branch kann ein Konflikt entstehen (zum Beispiel in `README.md`). Die Datei im Editor öffnen, die Markierungen `<<<<<<<`, `=======`, `>>>>>>>` auflösen, speichern, dann `git add <datei>` und `git commit`. Öffnet sich dabei Vim: `Esc`, dann `:wq` und Enter.

## Wenn etwas nicht läuft

- Im Fenster von `npm start` nach `ERROR` suchen. Bei einem Build-Fehler zeigt der Browser weiter die letzte funktionierende Version.
- `git branch --show-current` und `git status`: richtiger Branch, alle Dateien geändert?
- Roter Hinweis "Server nicht erreichbar" in der App: läuft `npm start` noch, und meldet der Server "Kanu-Server läuft auf ..."?
- Tablets erreichen die Seite nicht: mit `npm run start:netz` gestartet? Gleiches WLAN? Windows-Firewall hat Node.js zugelassen?
