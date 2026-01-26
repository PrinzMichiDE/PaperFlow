---
name: DATEI-BUTLER Clone - Multi-Platform App
overview: Erstellung einer vollständigen Multi-Platform-Anwendung ähnlich DATEI-BUTLER für Desktop (Windows, macOS, Linux) und Mobile (Android, iOS) mit Tauri für Desktop, React Native für Mobile, und geteilter Business-Logic für automatisierte PDF-Verarbeitung, KI-gestützte Benennung und E-Mail-Integration.
todos:
  - id: setup-project
    content: Tauri-Projekt initialisieren mit React + TypeScript + Tailwind CSS
    status: completed
  - id: setup-database
    content: Prisma Schema definieren und SQLite-Datenbank einrichten
    status: completed
    dependencies:
      - setup-project
  - id: rust-file-watcher
    content: Rust File Watcher Service implementieren mit notify Crate
    status: completed
    dependencies:
      - setup-project
  - id: rust-pdf-processor
    content: PDF-Verarbeitung in Rust implementieren (Text-Extraktion, Metadaten)
    status: completed
    dependencies:
      - setup-project
  - id: rust-ocr-service
    content: OCR-Service mit Tesseract-Bindings implementieren
    status: completed
    dependencies:
      - rust-pdf-processor
  - id: tauri-commands
    content: Tauri Commands für Frontend-Backend-Kommunikation erstellen
    status: completed
    dependencies:
      - rust-file-watcher
      - rust-pdf-processor
  - id: frontend-profile-manager
    content: React-Komponenten für Profile-Management erstellen
    status: completed
    dependencies:
      - setup-database
      - tauri-commands
  - id: frontend-settings-ui
    content: Settings-Panel und Ordner-Auswahl UI implementieren
    status: completed
    dependencies:
      - frontend-profile-manager
  - id: ai-integration
    content: OpenAI API und lokale KI (Ollama) Integration implementieren
    status: completed
    dependencies:
      - tauri-commands
  - id: email-service
    content: IMAP-E-Mail-Service für PDF-Anhänge-Verarbeitung
    status: completed
    dependencies:
      - tauri-commands
  - id: zugferd-parser
    content: ZUGFeRD-XML-Parser für Rechnungen implementieren
    status: completed
    dependencies:
      - rust-pdf-processor
  - id: duplicate-detection
    content: Duplikatserkennung mit Hash-System implementieren
    status: completed
    dependencies:
      - setup-database
      - rust-pdf-processor
  - id: logging-system
    content: Strukturiertes Logging-System mit Echtzeit-Frontend-Updates
    status: completed
    dependencies:
      - tauri-commands
  - id: frontend-log-viewer
    content: Echtzeit-Log-Viewer Komponente im Frontend
    status: completed
    dependencies:
      - logging-system
  - id: ui-polish
    content: UI/UX-Verbesserungen, Dark Mode, Responsive Design
    status: completed
    dependencies:
      - frontend-settings-ui
      - frontend-log-viewer
  - id: shared-package
    content: Shared Package für gemeinsame Types, Utils und API-Client erstellen
    status: completed
    dependencies:
      - setup-project
  - id: mobile-setup
    content: React Native Projekt initialisieren mit TypeScript
    status: completed
    dependencies:
      - shared-package
  - id: mobile-native-modules
    content: Native Modules für File System, OCR und E-Mail Bridges implementieren
    status: completed
    dependencies:
      - mobile-setup
  - id: mobile-ui
    content: React Native UI-Komponenten basierend auf Desktop-Design erstellen
    status: completed
    dependencies:
      - mobile-setup
      - frontend-profile-manager
  - id: mobile-background
    content: Background Processing für Mobile (WorkManager/Background Tasks)
    status: completed
    dependencies:
      - mobile-native-modules
  - id: mobile-testing
    content: Android & iOS Testing und App Store Deployment-Vorbereitung
    status: completed
    dependencies:
      - mobile-ui
      - mobile-background
---

# DATEI-BUTLER Clone - Multi-Platform Application

## Architektur-Übersicht

Die Anwendung wird als Hybrid-Lösung entwickelt:

### Desktop (Windows, macOS, Linux)

- **Frontend**: React + TypeScript + Tailwind CSS (in Tauri integriert)
- **Backend**: Rust (Tauri Core) für Dateisystem-Operationen, PDF-Verarbeitung, OCR
- **Datenbank**: SQLite mit Prisma ORM für Profile, Settings, Historie

### Mobile (Android, iOS)

- **Frontend**: React Native + TypeScript
- **Backend**: Shared Rust Core (via FFI) oder Node.js Backend
- **Datenbank**: SQLite mit Prisma ORM (gleiche Schema wie Desktop)

### Gemeinsam

- **KI-Integration**: OpenAI API + lokale KI-Optionen (Ollama)
- **Shared Business Logic**: Geteilte TypeScript/JavaScript Utilities
- **API-Kompatibilität**: Einheitliche API-Schnittstelle für beide Plattformen

## Projektstruktur

```
datei-butler/
├── packages/
│   ├── shared/            # Shared Code (TypeScript)
│   │   ├── types/         # Gemeinsame TypeScript Types
│   │   ├── utils/         # Shared Utilities
│   │   ├── constants/     # Shared Constants
│   │   └── api/           # API Client (für beide Plattformen)
│   │
│   ├── desktop/           # Desktop App (Tauri)
│   │   ├── src-tauri/     # Rust Backend (Tauri)
│   │   │   ├── src/
│   │   │   │   ├── main.rs
│   │   │   │   ├── commands/       # Tauri Commands (API)
│   │   │   │   ├── services/       # Business Logic
│   │   │   │   │   ├── file_watcher.rs
│   │   │   │   │   ├── pdf_processor.rs
│   │   │   │   │   ├── ocr_service.rs
│   │   │   │   │   ├── ai_service.rs
│   │   │   │   │   ├── email_service.rs
│   │   │   │   │   ├── zugferd_parser.rs
│   │   │   │   │   └── duplicate_detector.rs
│   │   │   │   └── models/
│   │   │   ├── Cargo.toml
│   │   │   └── tauri.conf.json
│   │   └── src/           # React Frontend (Desktop)
│   │       ├── components/
│   │       ├── hooks/
│   │       └── lib/
│   │
│   └── mobile/            # Mobile App (React Native)
│       ├── src/
│       │   ├── components/
│       │   ├── screens/
│       │   ├── hooks/
│       │   └── services/  # Native Module Bridges
│       ├── android/       # Android Native Code
│       ├── ios/           # iOS Native Code
│       └── package.json
│
├── prisma/
│   └── schema.prisma      # Database Schema (geteilt)
│
└── package.json           # Root Workspace
```

## Plattform-Unterstützung

### Desktop (Tauri)

- ✅ **Windows** (10/11, 64-bit)
- ✅ **macOS** (10.15+)
- ✅ **Linux** (Ubuntu, Debian, etc.)

### Mobile

**Option A: React Native (Empfohlen)**

- ✅ **Android** (API 21+)
- ✅ **iOS** (iOS 13+)
- Geteilter Code mit Desktop-Frontend
- Native Module für File System, OCR, etc.

**Option B: Tauri Mobile (Beta)**

- ⚠️ **Android** (Beta, experimentell)
- ⚠️ **iOS** (Beta, experimentell)
- Gleiche Codebase wie Desktop, aber noch nicht production-ready

**Empfehlung**: Start mit React Native für Mobile, da stabiler und etablierter.

## Kernfunktionen & Implementierung

### 1. Ordnerüberwachung (File Watcher)

**Desktop (Tauri)**:

- **Rust**: `notify` Crate für File System Events
- Echtzeit-Überwachung des Eingabeordners
- Wartet auf vollständige Dateien (keine Lock-Dateien)
- Sendet Events an Frontend via Tauri Events

**Mobile (React Native)**:

- **Native Module**: File System Watcher via React Native FS
- Android: `react-native-fs` oder native Java/Kotlin Module
- iOS: Native Swift/Objective-C Module
- Background Processing: WorkManager (Android) / Background Tasks (iOS)

### 2. PDF-Verarbeitung

- **Rust**: `pdf-extract` oder `lopdf` für PDF-Parsing
- Extrahiert Text aus PDFs
- Erkennt Metadaten (Datum, Rechnungsnummern via Regex)
- Unterstützt gescannte PDFs (mit OCR)

### 3. OCR-Integration

**Desktop (Tauri)**:

- **Rust**: Tesseract Bindings (`tesseract-rs`)
- Verarbeitet gescannte PDFs
- Extrahiert Text aus ersten Seiten
- Konfigurierbare Seitenanzahl

**Mobile (React Native)**:

- **Native Module**: Tesseract via React Native OCR
- Android: `tesseract4android` oder `ML Kit Text Recognition`
- iOS: `TesseractOCR` Framework oder `Vision Framework`
- Cloud-Alternative: Google Cloud Vision API (optional)

### 4. KI-gestützte Benennung

- **OpenAI Integration**: Rust HTTP Client (`reqwest`) für API-Calls
- **Lokale KI**: Ollama API Integration
- Konfigurierbare Prompts (Expertenmodus)
- Fallback auf regelbasierte Benennung

### 5. E-Mail-Verarbeitung (IMAP)

**Desktop (Tauri)**:

- **Rust**: `async-imap` Crate
- Überwacht IMAP-Ordner
- Extrahiert PDF-Anhänge
- Verarbeitet automatisch ohne Original-Mail-Änderung

**Mobile (React Native)**:

- **Native Module**: IMAP via React Native IMAP Client
- Android/iOS: Native IMAP Libraries oder Cloud-Sync
- Alternative: E-Mail-Provider APIs (Gmail API, Outlook API)
- Background Sync: WorkManager / Background Tasks

### 6. ZUGFeRD-Unterstützung

- **Rust**: XML-Parsing für ZUGFeRD-Metadaten
- Erkennt ZUGFeRD-Rechnungen automatisch
- Extrahiert strukturierte Daten (Rechnungsnummer, Datum, Betrag)

### 7. Duplikatserkennung

- Hash-Berechnung (SHA-256) vor Verarbeitung
- Datenbank-Speicherung verarbeiteter Dateien
- Verhindert doppelte Verarbeitung

### 8. Profile-Management

- SQLite-Datenbank mit Prisma
- Bis zu 4 Profile speichern
- JSON-Konfiguration pro Profil
- Schneller Wechsel zwischen Profilen

### 9. GUI (React Frontend)

**Desktop (Tauri + React)**:

- **Komponenten**:
  - Profile-Manager
  - Ordner-Auswahl (Native File Dialogs via Tauri)
  - Settings-Panel
  - Echtzeit-Log-Viewer
  - Status-Dashboard
- **Styling**: Tailwind CSS (dunkles Theme wie Original)
- **State Management**: Zustand oder React Context

**Mobile (React Native)**:

- **Komponenten**: Gleiche Funktionalität, mobile-optimiert
- **Navigation**: React Navigation
- **UI Library**: React Native Paper oder NativeBase
- **Styling**: StyleSheet API + Theme System
- **State Management**: Zustand (geteilt mit Desktop)
- **Native Features**: File Picker, Share Sheet, Notifications

### 10. Logging & Status

- Strukturiertes Logging (Rust `log` + `tracing`)
- Echtzeit-Logs an Frontend
- Kritische Fehler in Datei speichern
- Log-Export-Funktion

## Datenbank-Schema (Prisma)

```prisma
model Profile {
  id          String   @id @default(uuid())
  name        String
  config      Json     // Profile-Konfiguration
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model ProcessedFile {
  id          String   @id @default(uuid())
  fileHash    String   @unique
  originalPath String
  newPath     String
  processedAt DateTime @default(now())
  profileId   String?
}

model Settings {
  id          String   @id @default(uuid())
  key         String   @unique
  value       Json
  updatedAt   DateTime @updatedAt
}
```

## API-Schnittstelle (Geteilt für Desktop & Mobile)

### Desktop (Tauri Commands)

- `start_file_monitoring(profile_id: string)`
- `stop_file_monitoring()`
- `process_pdf_file(path: string, profile_id: string)`
- `get_profiles()`
- `save_profile(profile: ProfileConfig)`
- `delete_profile(id: string)`
- `get_logs(limit: number)`
- `export_logs(path: string)`
- `test_email_connection(config: EmailConfig)`
- `test_ai_connection(api_key: string)`

### Mobile (React Native Bridge)

- Gleiche API-Methoden via Native Modules
- `react-native-bridge` für Rust-FFI (optional)
- Oder: Node.js Backend-Service für Mobile

## Sicherheit & Performance

- Input-Validierung (Zod für Frontend, Rust für Backend)
- Sichere API-Key-Speicherung (System Keychain)
- Rate Limiting für KI-API-Calls
- Effiziente File-Hashing (Streaming)
- Memory-Efficient PDF-Processing
- Error Handling & Recovery

## Dependencies

**Rust (Cargo.toml)**:

- `tauri` (^2.0)
- `notify` (File watching)
- `pdf-extract` oder `lopdf`
- `tesseract-rs` (OCR)
- `reqwest` (HTTP/OpenAI)
- `async-imap` (E-Mail)
- `sqlx` oder `diesel` (Database)
- `serde` (Serialization)
- `tokio` (Async Runtime)

**Desktop Frontend (package.json)**:

- `@tauri-apps/api` (^2.0)
- `react` + `react-dom`
- `typescript`
- `tailwindcss`
- `@prisma/client`
- `zod` (Validation)
- `zustand` (State Management)

**Mobile Frontend (React Native)**:

- `react-native` (^0.73+)
- `typescript`
- `@react-navigation/native`
- `react-native-paper` (UI Components)
- `@prisma/client` (SQLite)
- `zod` (Validation)
- `zustand` (State Management)
- `react-native-fs` (File System)
- `react-native-ocr` (OCR)
- Native Modules für Plattform-spezifische Features

## Entwicklungsschritte

### Phase 1: Desktop-App (MVP)

1. **Projekt-Setup**: Tauri + React + TypeScript + Prisma initialisieren
2. **Shared Package**: Gemeinsame Types, Utils, API-Client erstellen
3. **Datenbank-Schema**: Prisma Schema definieren und migrieren
4. **Rust Services**: File Watcher, PDF Processor, OCR Service
5. **Tauri Commands**: API zwischen Frontend und Backend
6. **Desktop Frontend**: Profile-Manager, Settings, Log-Viewer
7. **KI-Integration**: OpenAI + lokale KI (Ollama)
8. **E-Mail-Service**: IMAP-Integration
9. **ZUGFeRD-Parser**: XML-Parsing für Rechnungen
10. **Duplikatserkennung**: Hash-System implementieren

### Phase 2: Mobile-App

11. **React Native Setup**: Projekt initialisieren mit TypeScript
12. **Shared Code Integration**: Gemeinsame Packages einbinden
13. **Native Modules**: File System, OCR, E-Mail Bridges
14. **Mobile UI**: React Native Components (basierend auf Desktop-Design)
15. **Mobile-spezifische Features**: Background Processing, Notifications
16. **Testing**: Android & iOS Testing
17. **App Store Deployment**: Google Play & Apple App Store

### Phase 3: Polish & Optimization

18. **Cross-Platform Testing**: Alle Plattformen testen
19. **Performance-Optimierung**: Mobile & Desktop
20. **UI/UX-Verbesserungen**: Responsive Design, Accessibility

## Besondere Herausforderungen

### Desktop-spezifisch

- **PDF-Lock-Detection**: Warten bis Datei vollständig geschrieben
- **Native File Dialogs**: Tauri Native APIs nutzen
- **Background Processing**: System Tray Integration

### Mobile-spezifisch

- **File System Permissions**: Android Storage Access Framework, iOS File Provider
- **Background Processing**: WorkManager (Android) / Background Tasks (iOS)
- **Battery Optimization**: Effiziente Background-Processing
- **App Store Guidelines**: Compliance für Google Play & Apple App Store
- **Mobile Storage**: Begrenzter Speicherplatz, Cloud-Sync Optionen

### Cross-Platform

- **OCR-Performance**: Optimierung für große PDFs (besonders Mobile)
- **KI-Cost-Management**: Effiziente Prompt-Gestaltung
- **Code-Sharing**: Maximale Wiederverwendung zwischen Desktop & Mobile
- **Datenbank-Sync**: Optional: Cloud-Sync für Profile zwischen Geräten
- **Platform-spezifische UI**: Native Look & Feel auf jeder Plattform