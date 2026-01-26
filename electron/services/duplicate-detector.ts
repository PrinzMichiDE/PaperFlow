import { createHash } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import { prisma } from './database';
import { addLogEntry } from './ipc-handlers';

/**
 * Calculate SHA-256 hash of a file using streaming for memory efficiency
 */
export async function calculateFileHash(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);

    stream.on('data', (data) => {
      hash.update(data);
    });

    stream.on('end', () => {
      resolve(hash.digest('hex'));
    });

    stream.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Check if a file has already been processed
 */
export async function isDuplicate(fileHash: string): Promise<boolean> {
  try {
    const existing = await prisma.processedFile.findUnique({
      where: { fileHash },
    });
    return !!existing;
  } catch (error) {
    console.error('Error checking for duplicate:', error);
    return false;
  }
}

/**
 * Mark a file as processed
 */
export async function markAsProcessed(
  fileHash: string,
  originalPath: string,
  newPath: string,
  profileId?: string
): Promise<void> {
  try {
    await prisma.processedFile.create({
      data: {
        fileHash,
        originalPath,
        newPath,
        profileId,
      },
    });

    await addLogEntry('info', 'File marked as processed', {
      fileHash,
      originalPath,
      newPath,
    });
  } catch (error) {
    console.error('Error marking file as processed:', error);
    throw error;
  }
}

/**
 * Check if file exists and is readable
 */
export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Wait for file to be fully written (no longer locked)
 */
export async function waitForFileReady(
  filePath: string,
  maxWaitTime: number = 5000,
  checkInterval: number = 500
): Promise<boolean> {
  const startTime = Date.now();
  let lastSize = -1;
  let stableCount = 0;
  const requiredStableChecks = 2; // File size must be stable for 2 checks

  while (Date.now() - startTime < maxWaitTime) {
    let handle: fs.FileHandle | null = null;
    try {
      // Open file atomically to avoid race condition between stat and open
      handle = await fs.open(filePath, 'r');
      
      // Get file stats from the opened handle (atomic operation)
      const stats = await handle.stat();
      const currentSize = stats.size;

      if (currentSize === lastSize) {
        stableCount++;
        if (stableCount >= requiredStableChecks) {
          // File size is stable and file is accessible
          // Keep handle open to verify file is readable
          await handle.close();
          return true;
        }
      } else {
        stableCount = 0;
        lastSize = currentSize;
      }
      
      // Close handle before next iteration
      await handle.close();
      handle = null;
    } catch (error) {
      // File might not exist yet, is locked, or access was denied
      // Ensure handle is closed if it was opened
      if (handle !== null) {
        try {
          await handle.close();
        } catch {
          // Ignore errors when closing handle
        }
        handle = null;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, checkInterval));
  }

  return false;
}
