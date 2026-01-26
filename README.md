# DATEI-BUTLER

Multi-platform PDF document processing application with AI-powered naming, similar to the original DATEI-BUTLER.

## Features

- **Automated PDF Processing**: Automatically detects, processes, and renames PDF documents
- **AI-Powered Naming**: Uses OpenAI GPT-4o-mini or local Ollama for intelligent filename generation
- **OCR Support**: Text recognition for scanned PDFs (Tesseract integration)
- **Email Integration**: IMAP support for automatic PDF attachment processing
- **ZUGFeRD Support**: Automatic detection and parsing of ZUGFeRD invoices
- **Duplicate Detection**: Hash-based duplicate file detection
- **Profile Management**: Multiple profiles for different workflows
- **Real-time Logging**: Live log viewer with export functionality

## Platform Support

### Desktop
- ✅ Windows (10/11, 64-bit)
- ✅ macOS (10.15+)
- ✅ Linux (Ubuntu, Debian, etc.)

### Mobile
- ✅ Android (API 21+)
- ✅ iOS (iOS 13+)

## Project Structure

```
datei-butler/
├── packages/
│   ├── shared/          # Shared TypeScript code
│   ├── desktop/         # Tauri Desktop App
│   └── mobile/          # React Native Mobile App
├── prisma/              # Database schema
└── package.json         # Root workspace
```

## Getting Started

### Prerequisites

- Node.js 18+
- Rust (for desktop app)
- SQLite
- For mobile: Android Studio / Xcode

### Installation

1. Install dependencies:
```bash
npm install
```

2. Generate Prisma client:
```bash
npm run prisma:generate
```

3. Run database migrations:
```bash
npm run prisma:migrate
```

### Development

#### Desktop App
```bash
npm run dev:desktop
```

#### Mobile App
```bash
npm run dev:mobile
```

### Building

#### Desktop App
```bash
npm run build:desktop
```

#### Mobile App
```bash
npm run build:mobile
```

## Technology Stack

### Desktop
- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Rust (Tauri)
- **Database**: SQLite with Prisma ORM

### Mobile
- **Framework**: React Native + TypeScript
- **UI**: React Native Paper
- **Database**: SQLite with Prisma ORM

### Shared
- TypeScript types and utilities
- Zod for validation
- Common API interfaces

## Configuration

Create a `.env` file in the root directory:

```env
DATABASE_URL="file:./data/app.db"
OPENAI_API_KEY="your-api-key-here"
OLLAMA_BASE_URL="http://localhost:11434"
```

## License

MIT
