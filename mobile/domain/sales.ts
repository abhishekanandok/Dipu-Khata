import { z } from 'zod';
import type { Db } from '../database/types';
import { createCustomer, postLedger } from './customers';
import { AppError } from './errors';
import { moveStock } from './inventory';
import {
  childrenOf,
  dateInput,
  dayRange,
  findById,
  fromRow,
  insert,
  linked,
  nextDocumentNumber,
  now,
  optionalText,
  parse,
  PAYMENT_METHODS,
  round2,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const itemsSchema = z
  .array(
    z.object({
      materialId: z.string().min(1, 'Please choose a material'),
      quantity: z.number().min(0.01, 'Quantity must be greater than 0'),
      unit: z.string().min(1, 'Unit is required'),
      rate: z.number().nonnegative('Rate cannot be negative'),
    })
  )
  .min(1, 'Add at least one item');

const paymentsSchema = z
  .array(
    z.object({
      amount: z.number().positive('Payment amount must be greater than 0'),
      method: z.enum(PAYMENT_METHODS),
      referenceNumber: optionalText,
    })
  )
  .default([]);

const charge = z.number().nonnegative('Discount and transport cannot be negative');

const createSaleSchema = z.object({
  customerId: z.string().min(1, 'Please choose a customer'),
  saleDate: dateInput,
  items: itemsSchema,
  discount: charge.default(0),
  transportCharges: charge.default(0),
  payments: paymentsSchema,
  estimateId: optionalText,
  autoStockDeduction: z.boolean().default(false),
  notes: optionalText,
  idempotencyKey: optionalText,
});

const createEstimateSchema = z.object({
  customerId: optionalText,
  customerName: z.string().trim().min(2, 'Customer name is required'),
  customerMobile: z.string().trim().min(10, 'Enter a 10-digit mobile number'),
  village: optionalText,
  estimateDate: dateInput,
  validUntil: dateInput,
  items: itemsSchema,
  discount: charge.default(0),
  transportCharges: charge.default(0),
  notes: optionalText,
});

const convertEstimateSchema = z.object({
  customerId: optionalText,
  payments: paymentsSchema,
  discount: charge.optional(),
  transportCharges: charge.optional(),
  autoStockDeduction: z.boolean().default(false),
  notes: optionalText,
});

type Items = z.output<typeof itemsSchema>;

/** Adds names and line totals, then works out the bill total. All amounts are paise. */
async function priceItems(db: Db, items: Items, discountInput: number, transportInput: number) {
  const priced = [];
  for (const item of items) {
    const material = await findById(db, 'materials', item.materialId);
    if (!material) throw new AppError('Material not found', 404);
    const rate = Math.round(item.rate);
    const quantity = round2(item.quantity);
    priced.push({
      materialId: item.materialId,
      materialName: material.name as string,
      quantity,
      unit: item.unit,
      rate,
      lineTotal: Math.round(quantity * rate),
    });
  }
  const subtotal = priced.reduce((sum, item) => sum + item.lineTotal, 0);
  const discount = Math.round(discountInput);
  const transportCharges = Math.round(transportInput);
  if (discount > subtotal + transportCharges) {
    throw new AppError('Discount cannot be more than the bill total');
  }
  return {
    items: priced,
    subtotal,
    discount,
    transportCharges,
    grandTotal: subtotal - discount + transportCharges,
  };
}

/** What a bill still needs after the money received against it. */
export function settle(grandTotal: number, amountPaid: number) {
  const balanceDue = Math.max(0, grandTotal - amountPaid);
  const paymentStatus =
    balanceDue === 0 && grandTotal > 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID';
  return { amountPaid, balanceDue, paymentStatus };
}

export async function createSale(db: Db, data: unknown) {
  const input = parse(createSaleSchema, data);
  if (input.idempotencyKey) {
    const existing = await db.get('SELECT _id FROM sales WHERE idempotencyKey = ?', [input.idempotencyKey]);
    if (existing) return getSaleById(db, existing._id);
  }
  const customer = await findById(db, 'customers', input.customerId);
  if (!customer?.isActive) throw new AppError('Customer not found', 404);

  const { items, ...totals } = await priceItems(db, input.items, input.discount, input.transportCharges);
  const payments = input.payments.map((p) => ({ ...p, amount: Math.round(p.amount) }));
  const amountPaid = payments.reduce((sum, p) => sum + p.amount, 0);

  const timestamp = now();
  const saleDate = input.saleDate ?? timestamp;
  const _id = db.newId();
  const invoiceNumber = await nextDocumentNumber(db, 'SALE');
  await insert(db, 'sales', {
    _id,
    invoiceNumber,
    customerId: customer._id,
    customerName: customer.name,
    customerMobile: customer.mobile,
    saleDate,
    ...totals,
    ...settle(totals.grandTotal, amountPaid),
    estimateId: input.estimateId,
    autoStockDeduction: input.autoStockDeduction,
    notes: input.notes,
    idempotencyKey: input.idempotencyKey,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  for (const item of items) await insert(db, 'sale_items', { saleId: _id, ...item });
  for (const payment of payments) {
    await insert(db, 'sale_payments', { saleId: _id, ...payment, date: saleDate });
  }

  const summary = items.map((i) => `${i.materialName} (${i.quantity} ${i.unit})`).join(', ');
  await postLedger(db, {
    customerId: customer._id,
    date: saleDate,
    entryType: 'SALE',
    referenceType: 'SALE',
    referenceId: invoiceNumber,
    description: `Bill #${invoiceNumber} • ${summary.slice(0, 150)}`,
    change: totals.grandTotal,
  });
  if (amountPaid > 0) {
    await postLedger(db, {
      customerId: customer._id,
      date: saleDate,
      entryType: 'PAYMENT',
      referenceType: 'SALE',
      referenceId: invoiceNumber,
      description: `Payment against #${invoiceNumber} (${payments.map((p) => p.method).join(' + ')})`,
      change: -amountPaid,
    });
  }

  if (input.autoStockDeduction) {
    for (const item of items) {
      await moveStock(db, {
        materialId: item.materialId,
        movementType: 'SALE_DISPATCH',
        quantity: item.quantity,
        unit: item.unit,
        date: saleDate,
        referenceType: 'SALE',
        referenceId: invoiceNumber,
        reason: `Billed & Dispatched #${invoiceNumber}`,
      });
    }
  }
  if (input.estimateId) {
    await update(db, 'estimates', input.estimateId, {
      status: 'CONVERTED',
      convertedSaleId: _id,
      convertedAt: timestamp,
      updatedAt: timestamp,
    });
  }
  return getSaleById(db, _id);
}

export interface SaleQuery extends PageQuery {
  search?: string;
  customerId?: string;
  paymentStatus?: string;
  deliveryStatus?: string;
  startDate?: string;
  endDate?: string;
}

export async function getSales(db: Db, query: SaleQuery = {}) {
  const where = new Where()
    .add('isCancelled = 0')
    .search(['invoiceNumber', 'customerName', 'customerMobile'], query.search)
    .equals('customerId', query.customerId)
    .equals('paymentStatus', query.paymentStatus)
    .equals('deliveryStatus', query.deliveryStatus)
    .between('saleDate', dayRange(query.startDate, query.endDate));
  const { rows, pagination } = await selectPage(db, 'sales', where, 'saleDate DESC, seq DESC', query);
  const summary = await db.get(
    `SELECT COALESCE(SUM(grandTotal), 0) AS totalInvoiced, COALESCE(SUM(amountPaid), 0) AS totalPaid,
            COALESCE(SUM(balanceDue), 0) AS totalDue FROM sales ${where}`,
    where.params
  );
  const items = await childrenOf(db, 'sale_items', 'saleId', rows.map((s) => s._id));
  return { sales: rows.map((s) => ({ ...s, items: items.get(s._id) })), summary, pagination };
}

export async function getSaleById(db: Db, id: string) {
  const sale = await findById(db, 'sales', id);
  if (!sale) throw new AppError('Bill not found', 404);
  const items = await childrenOf(db, 'sale_items', 'saleId', [id]);
  // Money taken at billing and collected later is stored apart, and shown together here.
  const payments = await db.all(
    `SELECT amount, method, referenceNumber, date FROM (
       SELECT amount, method, referenceNumber, date, seq, 0 AS later FROM sale_payments WHERE saleId = ?1
       UNION ALL
       SELECT amount, paymentMethod, referenceNumber, paymentDate, seq, 1 FROM payments WHERE relatedSaleId = ?1
     ) ORDER BY later, seq`,
    [id]
  );
  return {
    ...sale,
    customerId: await linked(db, 'customers', sale.customerId, [
      'name',
      'mobile',
      'village',
      'address',
      'currentBalance',
    ]),
    items: items.get(id),
    payments: payments.map(fromRow),
  };
}

const cancelSchema = z.object({
  reason: z.string().trim().min(3, 'Please write a reason (at least 3 letters)'),
});

/**
 * Reverses a bill and the money taken with it. Money collected later has its own receipt,
 * so it stays on the customer's account as an advance.
 */
export async function cancelSale(db: Db, id: string, reasonInput: string) {
  const { reason } = parse(cancelSchema, { reason: reasonInput });
  const sale = await findById(db, 'sales', id);
  if (!sale) throw new AppError('Bill not found', 404);
  if (sale.isCancelled) throw new AppError('This bill is already cancelled');

  const paidAtBilling = (await db.get<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) AS total FROM sale_payments WHERE saleId = ?',
    [id]
  ))!.total;
  const change = paidAtBilling - sale.grandTotal;
  if (change !== 0) {
    await postLedger(db, {
      customerId: sale.customerId,
      entryType: 'ADJUSTMENT',
      referenceType: 'SALE',
      referenceId: sale.invoiceNumber,
      description: `Cancel Bill #${sale.invoiceNumber} • ${reason}`,
      change,
      notes: `Cancellation of invoice #${sale.invoiceNumber}. Reason: ${reason}`,
    });
  }

  // Goods that left with the bill come back. Goods sent by challan need a stock entry when they return.
  const returned = sale.autoStockDeduction
    ? await db.all('SELECT materialId, quantity, unit FROM sale_items WHERE saleId = ? ORDER BY seq', [id])
    : [];
  for (const item of returned) {
    await moveStock(db, {
      materialId: item.materialId,
      movementType: 'SALE_RETURN',
      quantity: item.quantity,
      unit: item.unit,
      referenceType: 'SALE',
      referenceId: sale.invoiceNumber,
      reason: `Restored from cancelled Bill #${sale.invoiceNumber}: ${reason}`,
    });
  }

  const timestamp = now();
  await update(db, 'sales', id, {
    isCancelled: true,
    cancelledAt: timestamp,
    cancelReason: reason,
    updatedAt: timestamp,
  });
  return getSaleById(db, id);
}

export async function createEstimate(db: Db, data: unknown) {
  const input = parse(createEstimateSchema, data);
  const { items, ...totals } = await priceItems(db, input.items, input.discount, input.transportCharges);
  const timestamp = now();
  const _id = db.newId();
  await insert(db, 'estimates', {
    _id,
    estimateNumber: await nextDocumentNumber(db, 'ESTIMATE'),
    customerId: input.customerId,
    customerName: input.customerName,
    customerMobile: input.customerMobile,
    village: input.village,
    estimateDate: input.estimateDate ?? timestamp,
    validUntil: input.validUntil,
    ...totals,
    notes: input.notes,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  for (const item of items) await insert(db, 'estimate_items', { estimateId: _id, ...item });
  return getEstimateById(db, _id);
}

export async function getEstimates(db: Db, query: PageQuery & { search?: string; status?: string } = {}) {
  const where = new Where()
    .search(['estimateNumber', 'customerName', 'customerMobile'], query.search)
    .equals('status', query.status);
  const { rows, pagination } = await selectPage(db, 'estimates', where, 'estimateDate DESC, seq DESC', query);
  const items = await childrenOf(db, 'estimate_items', 'estimateId', rows.map((e) => e._id));
  return { estimates: rows.map((e) => ({ ...e, items: items.get(e._id) })), pagination };
}

export async function getEstimateById(db: Db, id: string) {
  const estimate = await findById(db, 'estimates', id);
  if (!estimate) throw new AppError('Estimate not found', 404);
  const items = await childrenOf(db, 'estimate_items', 'estimateId', [id]);
  return {
    ...estimate,
    customerId: await linked(db, 'customers', estimate.customerId, ['name', 'mobile', 'village', 'address']),
    items: items.get(id),
  };
}

export async function convertEstimate(db: Db, id: string, data: unknown) {
  const input = parse(convertEstimateSchema, data);
  const estimate = await findById(db, 'estimates', id);
  if (!estimate) throw new AppError('Estimate not found', 404);
  if (estimate.status === 'CONVERTED') {
    throw new AppError('This estimate has already been converted into a bill');
  }

  let customerId: string | undefined = input.customerId || estimate.customerId;
  if (!customerId) {
    const known = await db.get(
      'SELECT _id FROM customers WHERE mobile = ? AND isActive = 1 ORDER BY seq LIMIT 1',
      [estimate.customerMobile]
    );
    customerId =
      known?._id ??
      (
        await createCustomer(db, {
          name: estimate.customerName,
          mobile: estimate.customerMobile,
          village: estimate.village,
        })
      ).customer._id;
  }
  await update(db, 'estimates', id, { customerId });

  const items = (await childrenOf(db, 'estimate_items', 'estimateId', [id])).get(id)!;
  const sale = await createSale(db, {
    customerId,
    items,
    discount: input.discount ?? estimate.discount,
    transportCharges: input.transportCharges ?? estimate.transportCharges,
    payments: input.payments,
    estimateId: id,
    autoStockDeduction: input.autoStockDeduction,
    notes: input.notes || estimate.notes,
  });
  return { estimate: await getEstimateById(db, id), sale };
}
