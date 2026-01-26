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
  type?: 'ZUGFeRD' | 'XRechnung';
}

/**
 * Check if PDF contains ZUGFeRD or XRechnung data
 */
export async function hasZUGFeRDData(pdfPath: string): Promise<{ hasZUGFeRD: boolean; hasXRechnung: boolean }> {
  try {
    const buffer = await fs.readFile(pdfPath);
    const pdfContent = buffer.toString('binary');
    
    // ZUGFeRD XML is embedded in PDF as attachment
    // Look for XML markers
    const hasZUGFeRD = pdfContent.includes('ZUGFeRD') || pdfContent.includes('zugferd') || pdfContent.includes('Factur-X');
    const hasXRechnung = pdfContent.includes('XRechnung') || pdfContent.includes('xrechnung') || pdfContent.includes('urn:cen.eu:en16931:2017');
    
    return { hasZUGFeRD, hasXRechnung };
  } catch (error) {
    return { hasZUGFeRD: false, hasXRechnung: false };
  }
}

/**
 * Check if PDF contains any structured invoice data (ZUGFeRD or XRechnung)
 */
export async function hasStructuredInvoiceData(pdfPath: string): Promise<boolean> {
  const result = await hasZUGFeRDData(pdfPath);
  return result.hasZUGFeRD || result.hasXRechnung;
}

/**
 * Extract ZUGFeRD or XRechnung XML from PDF
 */
async function extractInvoiceXML(pdfPath: string): Promise<{ xml: string | null; type: 'ZUGFeRD' | 'XRechnung' | null }> {
  try {
    const buffer = await fs.readFile(pdfPath);
    const pdfContent = buffer.toString('binary');
    
    // Try to find XML content
    const xmlStart = pdfContent.indexOf('<?xml');
    if (xmlStart === -1) {
      return { xml: null, type: null };
    }
    
    // Try ZUGFeRD/Factur-X format first
    const zugferdEnd = pdfContent.indexOf('</CrossIndustryDocument>', xmlStart);
    if (zugferdEnd !== -1) {
      const xml = pdfContent.substring(xmlStart, zugferdEnd + '</CrossIndustryDocument>'.length);
      // Determine type based on content
      const type = xml.includes('urn:cen.eu:en16931:2017') ? 'XRechnung' : 'ZUGFeRD';
      return { xml, type };
    }
    
    // Try alternative XML structures
    const alternativeEnds = [
      '</Invoice>',
      '</InvoiceType>',
      '</ubl:Invoice>',
    ];
    
    for (const endTag of alternativeEnds) {
      const endPos = pdfContent.indexOf(endTag, xmlStart);
      if (endPos !== -1) {
        const xml = pdfContent.substring(xmlStart, endPos + endTag.length);
        const type = xml.includes('urn:cen.eu:en16931:2017') || xml.includes('XRechnung') ? 'XRechnung' : 'ZUGFeRD';
        return { xml, type };
      }
    }
    
    return { xml: null, type: null };
  } catch (error) {
    await addLogEntry('error', 'Failed to extract invoice XML', {
      pdfPath,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return { xml: null, type: null };
  }
}

/**
 * Parse ZUGFeRD or XRechnung XML data
 */
export async function parseZUGFeRD(pdfPath: string): Promise<ZUGFeRDData | null> {
  try {
    const { xml: xmlContent, type } = await extractInvoiceXML(pdfPath);
    
    if (!xmlContent) {
      return null;
    }

    const result = await parseStringPromise(xmlContent, {
      explicitArray: false,
      mergeAttrs: true,
    });

    const zugferdData: ZUGFeRDData = {
      type: type || undefined,
    };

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

    await addLogEntry('info', `${type || 'ZUGFeRD'} data parsed successfully`, {
      pdfPath,
      invoiceNumber: zugferdData.invoiceNumber,
      type: type || 'ZUGFeRD',
    });

    return zugferdData;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await addLogEntry('error', 'Failed to parse invoice XML data', {
      pdfPath,
      error: errorMessage,
    });
    return null;
  }
}

/**
 * Generate filename from ZUGFeRD/XRechnung data using naming pattern
 */
export function generateFilenameFromZUGFeRD(
  data: ZUGFeRDData,
  namingPattern?: string
): string {
  // Parse invoice date
  let normalizedDate = '';
  let dateParts = { year: '', month: '', day: '' };
  
  if (data.invoiceDate) {
    try {
      const date = new Date(data.invoiceDate);
      if (!isNaN(date.getTime())) {
        normalizedDate = date.toISOString().split('T')[0];
        dateParts = {
          year: date.getFullYear().toString(),
          month: (date.getMonth() + 1).toString().padStart(2, '0'),
          day: date.getDate().toString().padStart(2, '0'),
        };
      }
    } catch {
      // If date parsing fails, use current date
      const now = new Date();
      normalizedDate = now.toISOString().split('T')[0];
      dateParts = {
        year: now.getFullYear().toString(),
        month: (now.getMonth() + 1).toString().padStart(2, '0'),
        day: now.getDate().toString().padStart(2, '0'),
      };
    }
  } else {
    // Use current date if no date in data
    const now = new Date();
    normalizedDate = now.toISOString().split('T')[0];
    dateParts = {
      year: now.getFullYear().toString(),
      month: (now.getMonth() + 1).toString().padStart(2, '0'),
      day: now.getDate().toString().padStart(2, '0'),
    };
  }

  // Extract supplier/vendor information
  const supplierName = data.supplier?.name || '';
  const supplierShort = supplierName
    ? supplierName
        .replace(/^(GmbH|AG|Ltd|Inc|Corp|Co\.|Company)\s*/i, '')
        .trim()
        .split(/\s+/)[0]
        .substring(0, 5)
        .toUpperCase()
    : 'unknown';

  const vendorName = sanitizeVendorName(supplierName || 'unknown');

  // Extract invoice number
  const invoiceNumber = data.invoiceNumber || 'document';

  // Extract amount
  const amount = data.amount || '0';
  const amountValue = amount.replace(/[€\s]/g, '').replace(',', '.');

  // Extract currency
  const currency = data.currency || 'EUR';

  // Extract buyer name
  const buyerName = data.buyer?.name || '';
  const buyerShort = buyerName
    ? buyerName
        .replace(/^(GmbH|AG|Ltd|Inc|Corp|Co\.|Company)\s*/i, '')
        .trim()
        .split(/\s+/)[0]
        .substring(0, 5)
        .toUpperCase()
    : '';

  // Use naming pattern if provided
  if (namingPattern) {
    let filename = namingPattern
      // Date placeholders
      .replace(/{date}/g, normalizedDate)
      .replace(/{year}/g, dateParts.year)
      .replace(/{month}/g, dateParts.month)
      .replace(/{day}/g, dateParts.day)
      .replace(/{yearMonth}/g, `${dateParts.year}-${dateParts.month}`)
      // Invoice placeholders
      .replace(/{invoice}/g, invoiceNumber)
      // Vendor/Supplier placeholders
      .replace(/{vendor}/g, vendorName)
      .replace(/{vendorShort}/g, supplierShort)
      .replace(/{supplier}/g, vendorName)
      .replace(/{supplierShort}/g, supplierShort)
      // Amount placeholders
      .replace(/{amount}/g, amountValue)
      .replace(/{currency}/g, currency)
      // Buyer placeholders
      .replace(/{buyer}/g, buyerName || 'unknown')
      .replace(/{buyerShort}/g, buyerShort || 'unk')
      // Type placeholder
      .replace(/{type}/g, data.type || 'ZUGFeRD');
    
    // Remove any remaining placeholders that weren't replaced
    filename = filename.replace(/{[^}]+}/g, '');
    
    return sanitizeFilename(filename);
  }

  // Fallback to default pattern if no naming pattern provided
  const parts: string[] = [];
  if (normalizedDate) {
    parts.push(normalizedDate);
  }
  if (invoiceNumber) {
    parts.push(invoiceNumber);
  } else if (supplierName) {
    parts.push(vendorName);
  }

  const filename = parts.join('_') || 'zugferd_invoice';
  
  return sanitizeFilename(filename);
}

/**
 * Sanitize vendor name for filename
 */
function sanitizeVendorName(vendor: string): string {
  return vendor
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[<>:"/\\|?*]/g, '')
    .substring(0, 50);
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
