import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { promises as fs } from 'fs';
import path from 'path';
import { addLogEntry } from './ipc-handlers';
import type { EmailConfig } from './types';

let imapClient: Imap | null = null;
let emailCheckInterval: NodeJS.Timeout | null = null;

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
  config: EmailConfig,
  outputFolder: string,
  mainWindow?: Electron.BrowserWindow | null
): Promise<void> {
  if (imapClient) {
    await stopEmailMonitoring();
  }

  imapClient = new Imap({
    user: config.username,
    password: config.password,
    host: config.host,
    port: config.port,
    tls: config.secure,
    tlsOptions: { rejectUnauthorized: false },
  });

  imapClient.once('ready', () => {
    void checkEmails(config, outputFolder, mainWindow);
    
    // Set up periodic checking
    const intervalMs = config.checkInterval * 60 * 1000; // Convert minutes to milliseconds
    emailCheckInterval = setInterval(() => {
      void checkEmails(config, outputFolder, mainWindow);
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
    await addLogEntry('info', 'Email monitoring stopped');
  }
}

/**
 * Check emails for PDF attachments
 */
async function checkEmails(
  config: EmailConfig,
  outputFolder: string,
  mainWindow?: Electron.BrowserWindow | null
): Promise<void> {
  if (!imapClient) {
    return;
  }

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
                    // Save PDF attachment
                    const filename = attachment.filename || `attachment_${Date.now()}.pdf`;
                    const filePath = path.join(outputFolder, filename);

                    // Ensure output folder exists
                    await fs.mkdir(outputFolder, { recursive: true });

                    // Handle filename conflicts
                    let finalPath = filePath;
                    let counter = 1;
                    while (await fileExists(finalPath)) {
                      const ext = path.extname(filename);
                      const nameWithoutExt = path.basename(filename, ext);
                      finalPath = path.join(outputFolder, `${nameWithoutExt}_${counter}${ext}`);
                      counter++;
                    }

                    // Write attachment to file
                    if (Buffer.isBuffer(attachment.content)) {
                      await fs.writeFile(finalPath, attachment.content);
                    } else if (attachment.content) {
                      // Handle Readable stream
                      const { Readable } = await import('stream');
                      if (attachment.content instanceof Readable) {
                        const chunks: Buffer[] = [];
                        for await (const chunk of attachment.content) {
                          chunks.push(Buffer.from(chunk));
                        }
                        await fs.writeFile(finalPath, Buffer.concat(chunks));
                      } else {
                        await fs.writeFile(finalPath, attachment.content as Buffer);
                      }
                    }

                    await addLogEntry('info', 'PDF attachment saved from email', {
                      filename,
                      filePath: finalPath,
                      from: parsed.from?.text,
                      subject: parsed.subject,
                    });

                    // Send event to renderer
                    if (mainWindow && !mainWindow.isDestroyed()) {
                      mainWindow.webContents.send('file:new-file-detected', {
                        originalPath: finalPath,
                        newPath: finalPath,
                        source: 'email',
                      });
                    }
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
 * Check if file exists
 */
async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
