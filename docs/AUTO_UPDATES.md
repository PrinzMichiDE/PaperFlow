# Auto-Updates Setup

PaperFlow verwendet `electron-updater` für automatische Updates über GitHub Releases.

## Funktionsweise

1. **Automatische Update-Prüfung**: Die App prüft beim Start (nach 30 Sekunden) und dann alle 4 Stunden automatisch auf Updates.

2. **Manuelle Update-Prüfung**: Benutzer können über die UI manuell auf Updates prüfen.

3. **Update-Prozess**:
   - Wenn ein Update verfügbar ist, wird der Benutzer benachrichtigt
   - Der Benutzer kann entscheiden, ob er jetzt aktualisieren möchte
   - Der Download wird mit Fortschrittsanzeige durchgeführt
   - Nach dem Download kann der Benutzer die App neu starten, um das Update zu installieren

## GitHub Releases Setup

### 1. GitHub Token erstellen

Erstellen Sie ein GitHub Personal Access Token mit `repo` Berechtigung:
- Gehen Sie zu: https://github.com/settings/tokens
- Erstellen Sie ein neues Token mit `repo` Scope
- Speichern Sie das Token sicher

### 2. Environment Variable setzen

Für den Build-Prozess muss das GitHub Token als Environment Variable gesetzt werden:

**Windows (PowerShell):**
```powershell
$env:GITHUB_TOKEN="your-token-here"
```

**macOS/Linux:**
```bash
export GITHUB_TOKEN="your-token-here"
```

### 3. Release erstellen

Nach dem Build wird automatisch ein GitHub Release erstellt:

```bash
# Windows Build mit Auto-Publish
npm run dist:win -- --publish always

# macOS Build mit Auto-Publish
npm run dist:mac -- --publish always

# Beide Plattformen
npm run dist -- --publish always
```

### 4. Manuelles Release (optional)

Falls Sie Releases manuell erstellen möchten:

1. Erstellen Sie ein Release auf GitHub: https://github.com/PrinzMichiDE/PaperFlow/releases/new
2. Tag-Name: `v1.0.0` (muss mit `v` beginnen)
3. Titel: `v1.0.0` oder beschreibender Titel
4. Beschreibung: Release Notes (optional)
5. Laden Sie die Build-Artefakte hoch:
   - `PaperFlow-1.0.0-Setup-x64.exe` (Windows)
   - `PaperFlow-1.0.0-x64.dmg` (macOS)
   - `latest.yml` (Windows Update Metadata)
   - `latest-mac.yml` (macOS Update Metadata)

## Versionierung

Die Version wird aus `package.json` gelesen. Für ein neues Release:

1. Version in `package.json` erhöhen (z.B. `1.0.0` → `1.0.1`)
2. Build und Release erstellen
3. Git Tag erstellen: `git tag v1.0.1 && git push origin v1.0.1`

## Konfiguration

Die Update-Konfiguration befindet sich in:
- `electron-builder.yml`: GitHub Repository Konfiguration
- `electron/services/updater.ts`: Update-Logik und Event-Handler

## Testing

### Development Mode

Im Development-Modus werden keine Update-Checks durchgeführt. Um Updates zu testen:

1. Erstellen Sie eine Test-Version (z.B. `1.0.0`)
2. Bauen Sie die App: `npm run dist:win`
3. Installieren Sie die App
4. Erhöhen Sie die Version in `package.json` (z.B. `1.0.1`)
5. Erstellen Sie ein neues Release auf GitHub
6. Starten Sie die installierte App - sie sollte das Update finden

### Update-Kanäle

Standardmäßig verwendet die App den `latest` Release-Kanal. Für Beta/Staging-Kanäle können Sie `electron-builder.yml` anpassen:

```yaml
publish:
  provider: github
  owner: PrinzMichiDE
  repo: PaperFlow
  channel: beta  # Optional: beta, alpha, etc.
```

## Troubleshooting

### Update wird nicht gefunden

1. Prüfen Sie, ob das GitHub Release existiert und öffentlich ist
2. Prüfen Sie, ob die Version in `package.json` korrekt ist
3. Prüfen Sie die Logs in der App (Log Viewer)
4. Prüfen Sie die Browser-Konsole für Fehler

### Download schlägt fehl

1. Prüfen Sie die Internet-Verbindung
2. Prüfen Sie, ob GitHub erreichbar ist
3. Prüfen Sie die Logs für detaillierte Fehlermeldungen

### Update installiert nicht

1. Stellen Sie sicher, dass die App als Administrator ausgeführt wird (Windows)
2. Prüfen Sie die Berechtigungen für das Installationsverzeichnis
3. Prüfen Sie die Logs für Installationsfehler
