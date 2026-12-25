import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import * as documents from '../domain/documents';
import { AppError, getErrorMessage } from '../domain/errors';
import type { ShopProfile } from '../domain/shop';
import { translate } from '../i18n/translate';
import { api } from './api';

type Action = 'print' | 'share';

async function output(action: Action, title: string, build: (shop: ShopProfile) => Promise<string>) {
  let hindi = false;
  try {
    const shop = await api.getShop();
    hindi = shop?.language === 'hi';
    if (!shop) throw new AppError('Add your shop details in More > Shop details first.');
    const html = await build(shop);
    if (action === 'print') {
      await Print.printAsync({ html });
      return;
    }
    // A4, in points.
    const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
    await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf', dialogTitle: translate(title, hindi) });
  } catch (error) {
    // Closing the print window also lands here on some phones; that is not a problem to report.
    if (error instanceof Error && /did not complete|cancel/i.test(error.message)) return;
    Alert.alert(
      translate(title, hindi),
      translate(getErrorMessage(error, 'This document could not be made. Please try again.'), hindi)
    );
  }
}

/** Makes bills and other papers on the phone, then prints them or shares a PDF. */
export const PrintService = {
  printInvoice: (id: string, action: Action = 'share') =>
    output(action, 'Bill', async (shop) => documents.generateInvoiceHtml(await api.getSaleById(id), shop)),

  printEstimate: (id: string, action: Action = 'share') =>
    output(action, 'Estimate', async (shop) =>
      documents.generateEstimateHtml(await api.getEstimateById(id), shop)
    ),

  printStatement: (customerId: string, action: Action = 'share') =>
    output(action, 'Khata statement', async (shop) => {
      const customer = await api.getCustomerById(customerId);
      const ledger = await api.getCustomerLedger(customerId, 1, 100_000);
      return documents.generateLedgerStatementHtml(customer, [...ledger.data].reverse(), shop);
    }),

  printReceipt: (id: string, action: Action = 'share') =>
    output(action, 'Receipt', async (shop) =>
      documents.generatePaymentReceiptHtml(await api.getPaymentById(id), shop)
    ),

  printChallan: (id: string, action: Action = 'share') =>
    output(action, 'Challan', async (shop) =>
      documents.generateChallanHtml(await api.getDeliveryById(id), shop)
    ),
};
