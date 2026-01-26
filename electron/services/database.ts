import path from 'path';
import { app } from 'electron';

// Declare __dirname for TypeScript
declare const __dirname: string;

// Initialize Prisma Client with ASAR compatibility
let PrismaClientConstructor: new (args?: unknown) => any;

if (app.isPackaged) {
  // In production, Prisma Client is unpacked from ASAR (asarUnpack)
  // The app.asar.unpacked folder contains unpacked files
  const appPath = app.getAppPath();
  const appDir = path.dirname(appPath);
  
  // Prisma Client is in app.asar.unpacked/node_modules/@prisma/client
  const prismaClientPath = path.join(appDir, 'app.asar.unpacked', 'node_modules', '@prisma', 'client');
  const prismaEnginePath = path.join(appDir, 'app.asar.unpacked', 'node_modules', '.prisma', 'client');
  
  // Set Prisma query engine paths for Windows
  if (process.platform === 'win32') {
    const queryEngineDll = path.join(prismaEnginePath, 'query_engine-windows.dll.node');
    const queryEngineExe = path.join(prismaEnginePath, 'query-engine-windows.exe');
    
    const fsSync = require('fs');
    try {
      if (fsSync.existsSync(queryEngineDll)) {
        process.env.PRISMA_QUERY_ENGINE_LIBRARY = queryEngineDll;
      }
      if (fsSync.existsSync(queryEngineExe)) {
        process.env.PRISMA_QUERY_ENGINE_BINARY = queryEngineExe;
      }
    } catch {
      // Ignore errors
    }
  }
  
  // Load Prisma Client from unpacked location
  try {
    const prismaModule = require(prismaClientPath);
    PrismaClientConstructor = prismaModule.PrismaClient;
  } catch (error) {
    console.error('Failed to load Prisma Client from unpacked location:', error);
    // Fallback: try to load from default location (might work)
    try {
      const defaultPrisma = require('@prisma/client');
      PrismaClientConstructor = defaultPrisma.PrismaClient;
    } catch (fallbackError) {
      console.error('Failed to load Prisma Client:', fallbackError);
      throw new Error('Cannot load Prisma Client. Please rebuild the app.');
    }
  }
} else {
  // In development, use standard import
  const defaultPrisma = require('@prisma/client');
  PrismaClientConstructor = defaultPrisma.PrismaClient;
}

// Initialize Prisma Client
// In production, database is in user data directory
// In development, it's in the project root
function getDatabasePath(): string {
  if (app.isPackaged) {
    // In production, use user data directory (works across platforms)
    const userDataPath = app.getPath('userData');
    return path.join(userDataPath, 'datei-butler.db');
  }
  // In development, database is in prisma folder
  return path.join(__dirname, '../../prisma/datei-butler.db');
}

const databasePath = getDatabasePath();

// Override Prisma datasource URL at runtime
process.env.DATABASE_URL = `file:${databasePath}`;

export const prisma = new PrismaClientConstructor({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
}) as import('@prisma/client').PrismaClient;

// Initialize database connection
export async function initializeDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    console.log('Database connected successfully');
  } catch (error) {
    console.error('Failed to connect to database:', error);
    throw error;
  }
}

// Close database connection
export async function closeDatabase(): Promise<void> {
  await prisma.$disconnect();
}

// Run migrations (in production, migrations should be run before app starts)
export async function runMigrations(): Promise<void> {
  // In production, migrations should be handled by electron-builder
  // This is a placeholder for development
  console.log('Migrations should be run via: npm run prisma:migrate');
}
