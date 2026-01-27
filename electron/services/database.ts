import path from 'path';
import fs from 'fs';
import { app } from 'electron';
import type { PrismaClient } from '@prisma/client';

// Declare __dirname for TypeScript
declare const __dirname: string;

/**
 * Retrieves the path to the Prisma query engine for the current platform.
 * Supports Prisma 5+/6+ naming conventions.
 */
function findQueryEnginePath(basePath: string): string | null {
  const platform = process.platform;
  
  // Prisma 5+/6+ uses different naming conventions for query engines
  const enginePatterns: Record<string, string[]> = {
    win32: [
      'query_engine-windows.dll.node',
      'libquery_engine-windows.dll.node',
      'query-engine-windows.exe'
    ],
    darwin: [
      'libquery_engine-darwin.dylib.node',
      'libquery_engine-darwin-arm64.dylib.node',
      'query_engine-darwin.dylib.node'
    ],
    linux: [
      'libquery_engine-linux-musl-openssl-3.0.x.so.node',
      'libquery_engine-debian-openssl-3.0.x.so.node',
      'query_engine-linux-musl-openssl-3.0.x.so.node'
    ]
  };

  const patterns = enginePatterns[platform] || [];
  
  for (const pattern of patterns) {
    const enginePath = path.join(basePath, pattern);
    try {
      if (fs.existsSync(enginePath)) {
        console.log(`Prisma query engine found: ${enginePath}`);
        return enginePath;
      }
    } catch {
      // Continue to next pattern
    }
  }
  
  return null;
}

// Type for Prisma Client constructor
type PrismaClientConstructorType = new (args?: Record<string, unknown>) => PrismaClient;

/**
 * Configures Prisma engine paths for packaged app.
 */
function configurePrismaForProduction(): PrismaClientConstructorType | null {
  const appPath = app.getAppPath();
  const appDir = path.dirname(appPath);
  
  // Try multiple potential locations for the unpacked Prisma files
  const possiblePaths = [
    // Standard asar.unpacked location
    path.join(appDir, 'app.asar.unpacked', 'node_modules'),
    // Alternative: resources folder
    path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules'),
    // Direct resources path
    path.join(appDir, 'resources', 'app.asar.unpacked', 'node_modules'),
  ];

  for (const basePath of possiblePaths) {
    const prismaClientPath = path.join(basePath, '@prisma', 'client');
    const prismaEnginePath = path.join(basePath, '.prisma', 'client');
    
    // Check if paths exist
    if (!fs.existsSync(prismaClientPath)) {
      console.log(`Prisma Client not found at: ${prismaClientPath}`);
      continue;
    }
    
    console.log(`Trying Prisma Client at: ${prismaClientPath}`);
    console.log(`Engine path: ${prismaEnginePath}`);
    
    // Find and set query engine path
    const enginePath = findQueryEnginePath(prismaEnginePath);
    if (enginePath) {
      process.env.PRISMA_QUERY_ENGINE_LIBRARY = enginePath;
    }
    
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const prismaModule = require(prismaClientPath);
      console.log('Prisma Client loaded successfully from:', prismaClientPath);
      return prismaModule.PrismaClient as PrismaClientConstructorType;
    } catch (error) {
      console.error(`Failed to load Prisma from ${prismaClientPath}:`, error);
    }
  }
  
  return null;
}

/**
 * Gets the database path in the installation directory.
 * This ensures the database persists across updates.
 */
function getDatabasePath(): string {
  if (app.isPackaged) {
    // In production: Use the resources directory (installation folder)
    // This keeps the database in the installation directory
    const resourcesPath = process.resourcesPath;
    const dbPath = path.join(resourcesPath, 'paperflow.db');
    
    // Ensure the resources directory is writable, otherwise fall back to userData
    try {
      const testFile = path.join(resourcesPath, '.write-test');
      fs.writeFileSync(testFile, 'test');
      fs.unlinkSync(testFile);
      console.log(`Database path (installation dir): ${dbPath}`);
      return dbPath;
    } catch {
      // Resources directory is not writable (e.g., in Program Files on Windows)
      // Fall back to userData but log a warning
      const userDataPath = app.getPath('userData');
      const fallbackPath = path.join(userDataPath, 'paperflow.db');
      console.warn(`Resources directory not writable. Using userData: ${fallbackPath}`);
      return fallbackPath;
    }
  }
  
  // In development, database is in prisma folder
  return path.join(__dirname, '../../prisma/paperflow.db');
}

// Initialize Prisma Client
let PrismaClientConstructor: PrismaClientConstructorType;

if (app.isPackaged) {
  // In production, try to load from unpacked location
  const ProductionPrismaClient = configurePrismaForProduction();
  
  if (ProductionPrismaClient) {
    PrismaClientConstructor = ProductionPrismaClient;
  } else {
    // Final fallback: try default require
    console.warn('Trying fallback Prisma Client loading...');
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const defaultPrisma = require('@prisma/client');
      PrismaClientConstructor = defaultPrisma.PrismaClient as PrismaClientConstructorType;
      console.log('Prisma Client loaded via fallback');
    } catch (error) {
      console.error('All Prisma Client loading attempts failed:', error);
      throw new Error('Cannot load Prisma Client. Please rebuild the app with: npm run build && npm run dist');
    }
  }
} else {
  // In development, use standard require
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const defaultPrisma = require('@prisma/client');
  PrismaClientConstructor = defaultPrisma.PrismaClient as PrismaClientConstructorType;
}

// Set database path
const databasePath = getDatabasePath();
process.env.DATABASE_URL = `file:${databasePath}`;
console.log(`Database URL set to: ${process.env.DATABASE_URL}`);

/**
 * Prisma Client instance for database operations.
 */
export const prisma: PrismaClient = new PrismaClientConstructor({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

/**
 * Initializes the database connection.
 * Creates the database file if it doesn't exist.
 */
export async function initializeDatabase(): Promise<void> {
  try {
    // Ensure database directory exists
    const dbDir = path.dirname(databasePath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    
    await prisma.$connect();
    console.log('Database connected successfully at:', databasePath);
  } catch (error) {
    console.error('Failed to connect to database:', error);
    throw error;
  }
}

/**
 * Closes the database connection gracefully.
 */
export async function closeDatabase(): Promise<void> {
  await prisma.$disconnect();
  console.log('Database connection closed');
}

/**
 * Returns the current database path.
 */
export function getCurrentDatabasePath(): string {
  return databasePath;
}
