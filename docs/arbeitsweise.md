# Arbeitsweise ohne Werkzeug-Credits

Regel: Alles muss sich ohne Werkzeug-Aufrufe der KI umsetzen lassen.

- Die KI liefert komplette Dateien als Text oder als ZIP. Du legst sie lokal an.
- Fehlermeldungen von `npm start` kopierst du in den Chat. Die KI antwortet mit Korrekturen
  als komplette Dateien.
- Git läuft nur lokal bei dir. Die KI schreibt nicht ins Repo.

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

## Projekt starten

```powershell
cd canoeFKB
npm install
npm start
```

## Git-Befehle

Erstes Mal (Projekt aus dem ZIP in das leere Repo bringen):

```powershell
git init
git add .
git commit -m "Vereins-Huelle mit Add-On Kanu-Wettkampf"
git branch -M main
git remote add origin https://github.com/ffg217-bit/canoeFKB.git
git pull origin main --allow-unrelated-histories
git push -u origin main
```

Wenn `git pull` bei der README einen Konflikt meldet, behalte die lokale Datei:

```powershell
git checkout --ours README.md
git add README.md
git commit -m "README behalten"
git push -u origin main
```

Täglicher Ablauf:

```powershell
git switch -c feature/<thema>
git add .
git commit -m "Beschreibung"
git push -u origin feature/<thema>
```

Danach auf GitHub einen Pull Request öffnen und zusammenführen. Zurück zu `main`:

```powershell
git switch main
git pull
```

Hilfreich:

```powershell
git status
git log --oneline -10
git diff
```
