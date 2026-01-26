// Type declarations for modules without TypeScript definitions

declare module 'pdf-parse' {
  interface PDFInfo {
    Title?: string;
    Author?: string;
    Subject?: string;
    Creator?: string;
    Producer?: string;
    CreationDate?: string;
    ModDate?: string;
  }

  interface PDFData {
    numpages: number;
    numrender: number;
    info: PDFInfo;
    metadata: unknown;
    text: string;
    version: string;
  }

  function pdfParse(dataBuffer: Buffer): Promise<PDFData>;
  export = pdfParse;
}

declare module 'imap' {
  import { EventEmitter } from 'events';

  interface ImapConfig {
    user: string;
    password: string;
    host: string;
    port: number;
    tls: boolean;
    tlsOptions?: {
      rejectUnauthorized?: boolean;
    };
  }

  interface Box {
    name: string;
    readOnly: boolean;
    newKeywords: boolean;
    uidvalidity: number;
    uidnext: number;
    flags: string[];
    permanentFlags: string[];
    messages: {
      total: number;
      new: number;
      unseen: number;
    };
  }

  class Imap extends EventEmitter {
    constructor(config: ImapConfig);
    connect(): void;
    end(): void;
    openBox(boxName: string, readOnly: boolean, callback: (err: Error | null, box: Box) => void): void;
    search(criteria: string[], callback: (err: Error | null, results: number[]) => void): void;
    fetch(source: number[], options: { bodies?: string; struct?: boolean }): EventEmitter;
  }

  export = Imap;
}

declare module 'mailparser' {
  import { Readable } from 'stream';

  interface ParsedMail {
    from?: { text: string };
    subject?: string;
    attachments?: Array<{
      filename?: string;
      contentType: string;
      content: Buffer | Readable | unknown;
    }>;
  }

  export function simpleParser(stream: Readable | NodeJS.ReadableStream | unknown): Promise<ParsedMail>;
}
