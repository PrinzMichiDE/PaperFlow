# PaperFlow

Automated PDF processing desktop application with AI-powered naming and email integration.

## Features

- 📁 Automated file watching and processing
- 📄 PDF text extraction and metadata parsing
- 🔍 OCR support for scanned documents
- 🤖 AI-powered file naming (OpenAI & Ollama)
- 📧 Email attachment processing (IMAP)
- 📋 ZUGFeRD invoice parsing
- 🔄 Duplicate detection
- ⚙️ Profile management (up to 4 profiles)
- 🔒 Security scanning and automated dependency updates

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Electron (Node.js/TypeScript)
- **Database**: SQLite + Prisma ORM
- **Build**: Vite + Electron Builder
- **Security**: GitHub Actions, CodeQL, Dependabot, npm audit

## Development

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Setup

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run prisma:generate

# Run database migrations
npm run prisma:migrate

# Start development server
npm run dev
```

### Build

```bash
# Build for current platform
npm run build

# Build for Windows
npm run dist:win

# Build for macOS
npm run dist:mac
```

## Project Structure

```
paperflow/
├── electron/          # Electron Main Process (Backend)
│   ├── main.ts        # Main entry point
│   ├── preload.ts     # IPC bridge
│   └── services/      # Backend services
├── src/               # React Frontend
│   ├── components/    # React components
│   ├── hooks/         # React hooks
│   └── lib/           # Utilities
├── prisma/            # Database schema
└── public/            # Static assets
```

## Security

This project uses automated security scanning:

- **Dependency Audit**: Weekly npm audit scans via GitHub Actions
- **CodeQL**: Static code analysis for security vulnerabilities
- **Dependabot**: Automated dependency updates
- **npm overrides**: Enforced secure versions for critical dependencies

All dependencies are regularly updated and scanned for vulnerabilities. Security reports are available in the GitHub Security tab.

## License

MIT

---

# PaperFlow

Automatisierte PDF-Verarbeitungs-Desktop-Anwendung mit KI-gestützter Benennung und E-Mail-Integration.

## Funktionen

- 📁 Automatische Dateiüberwachung und -verarbeitung
- 📄 PDF-Text-Extraktion und Metadaten-Parsing
- 🔍 OCR-Unterstützung für gescannte Dokumente
- 🤖 KI-gestützte Dateibenennung (OpenAI & Ollama)
- 📧 E-Mail-Anhang-Verarbeitung (IMAP)
- 📋 ZUGFeRD-Rechnungs-Parsing
- 🔄 Duplikat-Erkennung
- ⚙️ Profil-Verwaltung (bis zu 4 Profile)
- 🔒 Sicherheits-Scans und automatisierte Dependency-Updates

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Electron (Node.js/TypeScript)
- **Datenbank**: SQLite + Prisma ORM
- **Build**: Vite + Electron Builder
- **Sicherheit**: GitHub Actions, CodeQL, Dependabot, npm audit

## Entwicklung

### Voraussetzungen

- Node.js 18+
- npm oder yarn

### Setup

```bash
# Dependencies installieren
npm install

# Prisma Client generieren
npm run prisma:generate

# Datenbank-Migrationen ausführen
npm run prisma:migrate

# Development-Server starten
npm run dev
```

### Build

```bash
# Für aktuelle Plattform bauen
npm run build

# Für Windows bauen
npm run dist:win

# Für macOS bauen
npm run dist:mac
```

## Projektstruktur

```
paperflow/
├── electron/          # Electron Main Process (Backend)
│   ├── main.ts        # Haupt-Einstiegspunkt
│   ├── preload.ts     # IPC-Brücke
│   └── services/      # Backend-Services
├── src/               # React Frontend
│   ├── components/    # React-Komponenten
│   ├── hooks/         # React Hooks
│   └── lib/           # Utilities
├── prisma/            # Datenbank-Schema
└── public/            # Statische Assets
```

## Sicherheit

Dieses Projekt nutzt automatisierte Sicherheits-Scans:

- **Dependency Audit**: Wöchentliche npm audit Scans via GitHub Actions
- **CodeQL**: Statische Code-Analyse für Sicherheits-Schwachstellen
- **Dependabot**: Automatisierte Dependency-Updates
- **npm overrides**: Erzwungene sichere Versionen für kritische Dependencies

Alle Dependencies werden regelmäßig aktualisiert und auf Schwachstellen gescannt. Sicherheits-Reports sind im GitHub Security Tab verfügbar.

## Lizenz

MIT
