# GitHub Actions Workflows

Dieses Projekt verwendet GitHub Actions für kontinuierliche Integration (CI) und automatische Releases.

## Workflows

### 1. CI Workflow (`.github/workflows/ci.yml`)

**Trigger:**
- Push auf `main` oder `develop` Branch
- Pull Requests zu `main` oder `develop`

**Jobs:**
- **lint-and-test**: TypeScript Type-Check und Build-Verifikation
- **build-test**: Build-Tests auf Windows und macOS

**Zweck:** Sicherstellen, dass Code-Änderungen kompilieren und keine TypeScript-Fehler enthalten.

### 2. Build and Release Workflow (`.github/workflows/build-and-release.yml`)

**Trigger:**
- Push eines Version-Tags (z.B. `v1.0.0`)
- Manueller Trigger über GitHub Actions UI

**Jobs:**
- **build**: Baut die App für Windows und macOS parallel
- **release**: Erstellt ein GitHub Release und lädt Artefakte hoch

**Zweck:** Automatische Erstellung von Releases mit Installern für beide Plattformen.

## Verwendung

### Automatisches Release erstellen

1. **Version in `package.json` erhöhen:**
   ```json
   {
     "version": "1.0.1"
   }
   ```

2. **Änderungen committen und pushen:**
   ```bash
   git add package.json
   git commit -m "Bump version to 1.0.1"
   git push origin main
   ```

3. **Version Tag erstellen und pushen:**
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```

4. **GitHub Actions startet automatisch:**
   - Build für Windows und macOS
   - Erstellt GitHub Release
   - Lädt Installer hoch
   - Auto-Updates funktionieren sofort

### Manuelles Release erstellen

1. Gehen Sie zu: https://github.com/PrinzMichiDE/PaperFlow/actions
2. Wählen Sie "Build and Release" Workflow
3. Klicken Sie auf "Run workflow"
4. Geben Sie die Version ein (z.B. `1.0.1`)
5. Klicken Sie auf "Run workflow"

### Release-Artefakte

Nach erfolgreichem Build werden folgende Dateien erstellt:

**Windows:**
- `PaperFlow-{version}-Setup-x64.exe` - Installer
- `latest.yml` - Update-Metadaten

**macOS:**
- `PaperFlow-{version}-x64.dmg` - Installer für Intel Macs
- `PaperFlow-{version}-arm64.dmg` - Installer für Apple Silicon
- `latest-mac.yml` - Update-Metadaten

## GitHub Secrets

Die Workflows verwenden automatisch `GITHUB_TOKEN`, das von GitHub Actions bereitgestellt wird. Für zusätzliche Funktionen können Sie folgende Secrets konfigurieren:

### Optional: Code Signing (für macOS)

1. Gehen Sie zu: https://github.com/PrinzMichiDE/PaperFlow/settings/secrets/actions
2. Fügen Sie folgende Secrets hinzu:
   - `APPLE_ID`: Ihre Apple ID
   - `APPLE_ID_PASS`: App-spezifisches Passwort
   - `APPLE_CERTIFICATE`: Base64-kodiertes Zertifikat
   - `APPLE_CERTIFICATE_PASSWORD`: Passwort für das Zertifikat

### Optional: Windows Code Signing

1. Fügen Sie folgende Secrets hinzu:
   - `WINDOWS_CERTIFICATE`: Base64-kodiertes Zertifikat
   - `WINDOWS_CERTIFICATE_PASSWORD`: Passwort für das Zertifikat

## Workflow-Anpassungen

### Build nur für eine Plattform

Bearbeiten Sie `build-and-release.yml` und entfernen Sie die ungewünschte Plattform aus der Matrix:

```yaml
strategy:
  matrix:
    os: [windows-latest]  # Nur Windows
```

### Release-Notizen anpassen

Bearbeiten Sie den `body` Abschnitt im `Create Release` Step:

```yaml
body: |
  ## Änderungen in v${{ steps.version.outputs.version }}
  
  Ihre benutzerdefinierten Release-Notizen hier...
```

### Release als Draft erstellen

Ändern Sie `draft: false` zu `draft: true` im `Create Release` Step.

## Troubleshooting

### Build schlägt fehl

1. Prüfen Sie die GitHub Actions Logs
2. Stellen Sie sicher, dass alle Dependencies installiert werden können
3. Prüfen Sie, ob Prisma Client korrekt generiert wird

### Release wird nicht erstellt

1. Prüfen Sie, ob der Tag korrekt gepusht wurde (`git tag -l`)
2. Stellen Sie sicher, dass der Tag mit `v` beginnt (z.B. `v1.0.0`)
3. Prüfen Sie die GitHub Actions Logs für Fehler

### Artefakte fehlen

1. Prüfen Sie, ob beide Build-Jobs erfolgreich waren
2. Stellen Sie sicher, dass die Artefakt-Pfade korrekt sind
3. Prüfen Sie die Upload-Logs

## Best Practices

1. **Versionierung:** Verwenden Sie [Semantic Versioning](https://semver.org/)
2. **Tags:** Tags sollten immer mit `v` beginnen (z.B. `v1.0.0`)
3. **Release Notes:** Aktualisieren Sie `CHANGELOG.md` vor jedem Release
4. **Testing:** Testen Sie Builds lokal vor dem Tagging
5. **Branching:** Entwickeln Sie Features in separaten Branches

## Lokales Testen

Vor dem Pushen eines Tags können Sie die Builds lokal testen:

```bash
# Windows Build testen
npm run dist:win

# macOS Build testen
npm run dist:mac

# Beide Builds testen
npm run dist
```

Die Builds werden im `release/` Verzeichnis erstellt.
