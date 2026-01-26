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

## Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Electron (Node.js/TypeScript)
- **Database**: SQLite + Prisma ORM
- **Build**: Vite + Electron Builder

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

## License

MIT
