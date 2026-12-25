import { z } from 'zod';
import type { Db } from '../database/types';
import { postLedger } from './customers';
import { AppError } from './errors';
import { settle } from './sales';
import {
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
  selectPage,
  update,
  Where,
  type DateRange,
  type PageQuery,
} from './shared';

const createPaymentSchema = z.object({
  customerId: z.string().min(1, 'Please choose a customer'),
  paymentDate: dateInput,
  amount: z.number().min(1, 'Payment amount must be greater than 0'),
  paymentMethod: z.enum(['CASH', 'UPI', 'BANK', 'CHEQUE']).default('CASH'),
  referenceNumber: optionalText,
  relatedSaleId: optionalText,
  notes: optionalText,
  idempotencyKey: optionalText,
});

export async function createPayment(db: Db, data: unknown) {
  const input = parse(createPaymentSchema, data);
  if (input.idempotencyKey) {
    const existing = await db.get('SELECT _id FROM payments WHERE idempotencyKey = ?', [input.idempotencyKey]);
    if (existing) return findById(db, 'payments', existing._id);
  }
  const customer = await findById(db, 'customers', input.customerId);
  if (!customer?.isActive) throw new AppError('Customer not found', 404);

  const amount = Math.round(input.amount);
  let sale: any;
  if (input.relatedSaleId) {
    sale = await findById(db, 'sales', input.relatedSaleId);
    if (!sale || sale.customerId !== customer._id) throw new AppError('Bill not found for this customer', 404);
    if (sale.isCancelled) throw new AppError('This bill is cancelled. Record the payment without a bill.');
  }

  const timestamp = now();
  const paymentDate = input.paymentDate ?? timestamp;
  const _id = db.newId();
  const paymentNumber = await nextDocumentNumber(db, 'PAYMENT');
  await insert(db, 'payments', {
    _id,
    paymentNumber,
    customerId: customer._id,
    customerName: customer.name,
    customerMobile: customer.mobile,
    paymentDate,
    amount,
    paymentMethod: input.paymentMethod,
    referenceNumber: input.referenceNumber,
    relatedSaleId: input.relatedSaleId,
    notes: input.notes,
    idempotencyKey: input.idempotencyKey,
    createdAt: timestamp,
  });
  const reference = input.referenceNumber ? ` • Ref: ${input.referenceNumber}` : '';
  await postLedger(db, {
    customerId: customer._id,
    date: paymentDate,
    entryType: 'PAYMENT',
    referenceType: 'PAYMENT',
    referenceId: paymentNumber,
    description: `Payment Received (${input.paymentMethod})${reference}`,
    change: -amount,
    notes: input.notes,
  });
  if (sale) {
    await update(db, 'sales', sale._id, {
      ...settle(sale.grandTotal, sale.amountPaid + amount),
      updatedAt: timestamp,
    });
  }
  return findById(db, 'payments', _id);
}

export interface PaymentQuery extends PageQuery {
  search?: string;
  customerId?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
}

export async function getPayments(db: Db, query: PaymentQuery = {}) {
  const where = new Where()
    .search(['paymentNumber', 'customerName', 'customerMobile', 'referenceNumber'], query.search)
    .equals('customerId', query.customerId)
    .equals('paymentMethod', query.paymentMethod)
    .between('paymentDate', dayRange(query.startDate, query.endDate));
  const { rows, pagination } = await selectPage(db, 'payments', where, 'paymentDate DESC, seq DESC', query);
  const summary = await db.get(
    `SELECT COALESCE(SUM(amount), 0) AS totalCollected,
            COALESCE(SUM(CASE WHEN paymentMethod = 'CASH' THEN amount END), 0) AS cashCollected,
            COALESCE(SUM(CASE WHEN paymentMethod = 'UPI' THEN amount END), 0) AS upiCollected,
            COALESCE(SUM(CASE WHEN paymentMethod IN ('BANK','CHEQUE') THEN amount END), 0) AS bankCollected
     FROM payments ${where}`,
    where.params
  );
  return { payments: rows, summary, pagination };
}

export async function getPaymentById(db: Db, id: string) {
  const payment = await findById(db, 'payments', id);
  if (!payment) throw new AppError('Payment not found', 404);
  return {
    ...payment,
    customerId: await linked(db, 'customers', payment.customerId, ['name', 'mobile', 'village', 'currentBalance']),
    relatedSaleId: await linked(db, 'sales', payment.relatedSaleId, [
      'invoiceNumber',
      'grandTotal',
      'amountPaid',
      'balanceDue',
    ]),
  };
}

export interface MoneyIn {
  type: 'SALE_PAYMENT' | 'COLLECTION_PAYMENT';
  invoiceNumber?: string;
  paymentNumber?: string;
  customerName: string;
  method: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
  amount: number;
  referenceNumber?: string;
  date: string;
}

/**
 * Every rupee received in a period, each counted once: money taken at billing plus later
 * collections. The cash book, cash flow report and home screen all use this list.
 */
export async function getMoneyIn(db: Db, range: DateRange): Promise<MoneyIn[]> {
  const billed = new Where().add('s.isCancelled = 0').between('s.saleDate', range);
  const collected = new Where().between('paymentDate', range);
  const rows = await db.all(
    `SELECT 'SALE_PAYMENT' AS type, s.invoiceNumber, NULL AS paymentNumber, s.customerName,
            p.method, p.amount, p.referenceNumber, p.date
     FROM sale_payments p JOIN sales s ON s._id = p.saleId ${billed}
     UNION ALL
     SELECT 'COLLECTION_PAYMENT', NULL, paymentNumber, customerName,
            paymentMethod, amount, referenceNumber, paymentDate
     FROM payments ${collected}`,
    [...billed.params, ...collected.params]
  );
  return rows.map(fromRow);
}

const sumOf = (rows: { amount: number }[]) => rows.reduce((sum, row) => sum + row.amount, 0);

export async function getCashBook(
  db: Db,
  query: { date?: string; startDate?: string; endDate?: string } = {}
) {
  const today = new Date().toISOString();
  const range =
    query.startDate && query.endDate
      ? dayRange(query.startDate, query.endDate)
      : dayRange(query.date || today, query.date || today);

  const moneyIn = await getMoneyIn(db, range);
  const total = (type: MoneyIn['type'], ...methods: string[]) =>
    sumOf(moneyIn.filter((m) => m.type === type && methods.includes(m.method)));
  const cashSales = total('SALE_PAYMENT', 'CASH');
  const upiSales = total('SALE_PAYMENT', 'UPI');
  const bankSales = total('SALE_PAYMENT', 'BANK');
  const cashCollections = total('COLLECTION_PAYMENT', 'CASH');
  const upiCollections = total('COLLECTION_PAYMENT', 'UPI');
  const bankCollections = total('COLLECTION_PAYMENT', 'BANK', 'CHEQUE');

  const spent = new Where().add('isCancelled = 0').between('date', range);
  const expenses = await db.all(`SELECT * FROM expenses ${spent}`, spent.params);
  const cashExpenses = sumOf(expenses.filter((e) => e.paymentMethod === 'CASH'));
  const totalExpenses = sumOf(expenses);
  const digitalExpenses = totalExpenses - cashExpenses;

  const totalCashInflow = cashSales + cashCollections;
  const totalDigitalInflow = upiSales + upiCollections + bankSales + bankCollections;
  const totalInflow = totalCashInflow + totalDigitalInflow;

  const transactions = [
    ...moneyIn,
    ...expenses.map((e) => ({
      type: 'EXPENSE_OUTFLOW',
      expenseNumber: e.expenseNumber,
      category: e.category,
      paidTo: e.paidTo,
      method: e.paymentMethod,
      amount: -e.amount,
      date: e.date,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return {
    period: { startDate: range.start, endDate: range.end },
    cashDrawer: {
      cashSales,
      cashCollections,
      totalCashInflow,
      cashExpenses,
      netCashInDrawer: totalCashInflow - cashExpenses,
    },
    digitalAccounts: {
      upiSales,
      upiCollections,
      bankSales,
      bankCollections,
      totalDigitalInflow,
      digitalExpenses,
      netDigitalBalance: totalDigitalInflow - digitalExpenses,
    },
    summary: {
      totalCashInflow,
      totalDigitalInflow,
      totalInflow,
      totalExpenses,
      netCashFlow: totalInflow - totalExpenses,
      transactionsCount: transactions.length,
    },
    transactions,
  };
}
