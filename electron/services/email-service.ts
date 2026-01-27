import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { addLogEntry } from './ipc-handlers';
import { processFile } from './file-processor';
import type { EmailConfig, ProfileConfig } from './types';

let imapClient: Imap | null = null;
let emailCheckInterval: NodeJS.Timeout | null = null;
let currentProfileId: string | null = null;
let currentProfile: ProfileConfig | null = null;
let mainWindowRef: Electron.BrowserWindow | null = null;

/**
 * Test email connection
 */
export async function testEmailConnection(config: EmailConfig): Promise<boolean> {
  return new Promise((resolve) => {
    const testClient = new Imap({
      user: config.username,
      password: config.password,
      host: config.host,
      port: config.port,
      tls: config.secure,
      tlsOptions: { rejectUnauthorized: false },
    });

    testClient.once('ready', () => {
      testClient.end();
      resolve(true);
    });

    testClient.once('error', (error: Error) => {
      console.error('Email connection test failed:', error);
      resolve(false);
    });

    testClient.connect();
  });
}

/**
 * Start monitoring email for PDF attachments
 */
export async function startEmailMonitoring(
  profileId: string,
  profile: ProfileConfig,
  mainWindow?: Electron.BrowserWindow | null
): Promise<void> {
  if (!profile.emailConfig) {
    throw new Error('Email configuration not provided');
  }

  if (imapClient) {
    await stopEmailMonitoring();
  }

  currentProfileId = profileId;
  currentProfile = profile;
  mainWindowRef = mainWindow || null;

  const config = profile.emailConfig;

  imapClient = new Imap({
    user: config.username,
    password: config.password,
    host: config.host,
    port: config.port,
    tls: config.secure,
    tlsOptions: { rejectUnauthorized: false },
  });

  imapClient.once('ready', () => {
    void checkEmails();
    
    // Set up periodic checking
    const intervalMs = config.checkInterval * 60 * 1000; // Convert minutes to milliseconds
    emailCheckInterval = setInterval(() => {
      void checkEmails();
    }, intervalMs);

    addLogEntry('info', 'Email monitoring started', {
      host: config.host,
      folder: config.folder,
    });
  });

  imapClient.once('error', (error) => {
    addLogEntry('error', 'Email monitoring error', {
      error: error.message,
    });
  });

  imapClient.connect();
}

/**
 * Stop monitoring email
 */
export async function stopEmailMonitoring(): Promise<void> {
  if (emailCheckInterval) {
    clearInterval(emailCheckInterval);
    emailCheckInterval = null;
  }

  if (imapClient) {
    imapClient.end();
    imapClient = null;
    currentProfileId = null;
    currentProfile = null;
    mainWindowRef = null;
    await addLogEntry('info', 'Email monitoring stopped');
  }
}

/**
 * Get temporary directory for email attachments
 */
function getTempDir(): string {
  return path.join(os.tmpdir(), 'paperflow-email-attachments');
}

/**
 * Check emails for PDF attachments and process them through the pipeline
 */
async function checkEmails(): Promise<void> {
  if (!imapClient || !currentProfile || !currentProfileId || !currentProfile.emailConfig) {
    return;
  }

  const config = currentProfile.emailConfig;

  return new Promise((resolve, reject) => {
    imapClient!.openBox(config.folder, false, (err: Error | null) => {
      if (err) {
        addLogEntry('error', 'Failed to open email folder', {
          folder: config.folder,
          error: err.message,
        });
        reject(err);
        return;
      }

      // Search for unseen emails
      imapClient!.search(['UNSEEN'], (err: Error | null, results: number[]) => {
        if (err) {
          addLogEntry('error', 'Failed to search emails', { error: err.message });
          reject(err);
          return;
        }

        if (results.length === 0) {
          resolve();
          return;
        }

        const fetch = imapClient!.fetch(results, { bodies: '', struct: true });

        fetch.on('message', (msg: { on: (event: string, callback: (stream: unknown) => void) => void }) => {
          msg.on('body', async (stream: unknown) => {
            try {
              const parsed = await simpleParser(stream);
              
              // Check for PDF attachments
              if (parsed.attachments && parsed.attachments.length > 0) {
                for (const attachment of parsed.attachments) {
                  if (attachment.contentType === 'application/pdf' || attachment.filename?.endsWith('.pdf')) {
                    await processEmailAttachment(
                      attachment,
                      parsed.from?.text,
                      parsed.subject
                    );
                  }
                }
              }
            } catch (error) {
              const errorMessage = error instanceof Error ? error.message : 'Unknown error';
              addLogEntry('error', 'Failed to process email attachment', {
                error: errorMessage,
              });
            }
          });
        });

        fetch.once('end', () => {
          resolve();
        });

        fetch.once('error', (err: Error) => {
          addLogEntry('error', 'Email fetch error', { error: err.message });
          reject(err);
        });
      });
    });
  });
}

/**
 * Process a single email attachment through the file processing pipeline
 */
async function processEmailAttachment(
  attachment: {
    filename?: string;
    contentType: string;
    content: Buffer | NodeJS.ReadableStream | unknown;
  },
  from?: string,
  subject?: string
): Promise<void> {
  if (!currentProfile || !currentProfileId) {
    await addLogEntry('error', 'No profile configured for email processing');
    return;
  }

  const filename = attachment.filename || `attachment_${Date.now()}.pdf`;
  const tempDir = getTempDir();
  
  // Ensure temp directory exists
  await fs.mkdir(tempDir, { recursive: true });
  
  // Save attachment to temp location
  const tempPath = path.join(tempDir, `${Date.now()}_${filename}`);
  
  try {
    // Write attachment to temp file
    if (Buffer.isBuffer(attachment.content)) {
      await fs.writeFile(tempPath, attachment.content);
    } else if (attachment.content) {
      // Handle Readable stream
      const { Readable } = await import('stream');
      if (attachment.content instanceof Readable) {
        const chunks: Buffer[] = [];
        for await (const chunk of attachment.content) {
          chunks.push(Buffer.from(chunk));
        }
        await fs.writeFile(tempPath, Buffer.concat(chunks));
      } else {
        await fs.writeFile(tempPath, attachment.content as Buffer);
      }
    }

    await addLogEntry('info', 'Email attachment saved for processing', {
      filename,
      tempPath,
      from,
      subject,
    });

    // Process the attachment through the full pipeline
    const result = await processFile(
      tempPath,
      currentProfileId,
      currentProfile,
      mainWindowRef,
      { source: 'email' }
    );

    if (result.success) {
      await addLogEntry('info', 'Email attachment processed successfully', {
        filename,
        from,
        subject,
        newPath: result.newPath,
      });

      // Clean up temp file if it was moved (not copied)
      try {
        await fs.access(tempPath);
        // If we can still access the temp file, it was copied, so delete it
        await fs.unlink(tempPath);
      } catch {
        // File was moved, no cleanup needed
      }
    } else {
      await addLogEntry('error', 'Email attachment processing failed', {
        filename,
        from,
        subject,
        error: result.error,
      });

      // Clean up temp file on error
      try {
        await fs.unlink(tempPath);
      } catch {
        // Ignore cleanup errors
      }
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Failed to process email attachment', {
      filename,
      from,
      subject,
      error: errorMessage,
    });

    // Clean up temp file on error
    try {
      await fs.unlink(tempPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

