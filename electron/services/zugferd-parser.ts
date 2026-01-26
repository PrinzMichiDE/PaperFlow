import { parseStringPromise } from 'xml2js';
import { promises as fs } from 'fs';
import { addLogEntry } from './ipc-handlers';

export interface ZUGFeRDData {
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  amount?: string;
  currency?: string;
  supplier?: {
    name?: string;
    taxId?: string;
  };
  buyer?: {
    name?: string;
  };
  lineItems?: Array<{
    description?: string;
    quantity?: string;
    unitPrice?: string;
    total?: string;
  }>;
}

/**
 * Check if PDF contains ZUGFeRD data
 */
export async function hasZUGFeRDData(pdfPath: string): Promise<boolean> {
  try {
    const buffer = await fs.readFile(pdfPath);
    const pdfContent = buffer.toString('binary');
    
    // ZUGFeRD XML is embedded in PDF as attachment
    // Look for XML markers
    return pdfContent.includes('ZUGFeRD') || pdfContent.includes('zugferd');
  } catch (error) {
    return false;
  }
}

/**
 * Extract ZUGFeRD XML from PDF
 */
async function extractZUGFeRDXML(pdfPath: string): Promise<string | null> {
  try {
    const buffer = await fs.readFile(pdfPath);
    const pdfContent = buffer.toString('binary');
    
    // ZUGFeRD XML is typically embedded between XML markers
    // This is a simplified extraction - production would need proper PDF parsing
    const xmlStart = pdfContent.indexOf('<?xml');
    const xmlEnd = pdfContent.lastIndexOf('</CrossIndustryDocument>') + '</CrossIndustryDocument>'.length;
    
    if (xmlStart === -1 || xmlEnd === -1) {
      return null;
    }
    
    return pdfContent.substring(xmlStart, xmlEnd);
  } catch (error) {
    await addLogEntry('error', 'Failed to extract ZUGFeRD XML', {
      pdfPath,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

/**
 * Parse ZUGFeRD XML data
 */
export async function parseZUGFeRD(pdfPath: string): Promise<ZUGFeRDData | null> {
  try {
    const xmlContent = await extractZUGFeRDXML(pdfPath);
    
    if (!xmlContent) {
      return null;
    }

    const result = await parseStringPromise(xmlContent, {
      explicitArray: false,
      mergeAttrs: true,
    });

    const zugferdData: ZUGFeRDData = {};

    // Extract invoice number
    if (result.CrossIndustryDocument?.SpecifiedExchangedDocument?.ID) {
      zugferdData.invoiceNumber = result.CrossIndustryDocument.SpecifiedExchangedDocument.ID;
    }

    // Extract invoice date
    if (result.CrossIndustryDocument?.SpecifiedExchangedDocument?.IssueDateTime?.DateTimeString) {
      zugferdData.invoiceDate = result.CrossIndustryDocument.SpecifiedExchangedDocument.IssueDateTime.DateTimeString;
    }

    // Extract amount and currency
    if (result.CrossIndustryDocument?.SpecifiedSupplyChainTradeTransaction?.SpecifiedSupplyChainTradeSettlement) {
      const settlement = result.CrossIndustryDocument.SpecifiedSupplyChainTradeTransaction.SpecifiedSupplyChainTradeSettlement;
      
      if (settlement.MonetarySummation?.GrandTotalAmount) {
        zugferdData.amount = settlement.MonetarySummation.GrandTotalAmount;
      }
      
      if (settlement.MonetarySummation?.GrandTotalAmount?.currencyID) {
        zugferdData.currency = settlement.MonetarySummation.GrandTotalAmount.currencyID;
      }
    }

    // Extract supplier information
    if (result.CrossIndustryDocument?.SpecifiedSupplyChainTradeTransaction?.ApplicableSupplyChainTradeAgreement?.SellerTradeParty) {
      const seller = result.CrossIndustryDocument.SpecifiedSupplyChainTradeTransaction.ApplicableSupplyChainTradeAgreement.SellerTradeParty;
      
      zugferdData.supplier = {
        name: seller.Name,
        taxId: seller.SpecifiedTaxRegistration?.ID,
      };
    }

    // Extract buyer information
    if (result.CrossIndustryDocument?.SpecifiedSupplyChainTradeTransaction?.ApplicableSupplyChainTradeAgreement?.BuyerTradeParty) {
      const buyer = result.CrossIndustryDocument.SpecifiedSupplyChainTradeTransaction.ApplicableSupplyChainTradeAgreement.BuyerTradeParty;
      
      zugferdData.buyer = {
        name: buyer.Name,
      };
    }

    await addLogEntry('info', 'ZUGFeRD data parsed successfully', {
      pdfPath,
      invoiceNumber: zugferdData.invoiceNumber,
    });

    return zugferdData;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Failed to parse ZUGFeRD data', {
      pdfPath,
      error: errorMessage,
    });
    return null;
  }
}

/**
 * Generate filename from ZUGFeRD data
 */
export function generateFilenameFromZUGFeRD(data: ZUGFeRDData): string {
  const parts: string[] = [];

  if (data.invoiceDate) {
    // Format date (assuming ISO format)
    const date = new Date(data.invoiceDate);
    const formattedDate = date.toISOString().split('T')[0].replace(/-/g, '-');
    parts.push(formattedDate);
  }

  if (data.invoiceNumber) {
    parts.push(data.invoiceNumber);
  } else if (data.supplier?.name) {
    parts.push(data.supplier.name.substring(0, 20).replace(/[^a-zA-Z0-9]/g, '_'));
  }

  const filename = parts.join('_') || 'zugferd_invoice';
  
  return sanitizeFilename(filename);
}

/**
 * Sanitize filename
 */
function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_{2,}/g, '_')
    .trim()
    .substring(0, 255);
}
