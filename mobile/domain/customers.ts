import { z } from 'zod';
import type { Db } from '../database/types';
import { AppError } from './errors';
import {
  dateInput,
  findById,
  fromRow,
  insert,
  now,
  optionalText,
  parse,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const name = z.string().trim().min(2, 'Customer name must be at least 2 characters');
const mobile = z.string().trim().min(10, 'Mobile number must be at least 10 digits');

const createCustomerSchema = z.object({
  name,
  mobile,
  village: optionalText,
  address: optionalText,
  notes: optionalText,
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').default(0),
  openingBalanceType: z.enum(['RECEIVABLE', 'PAYABLE']).default('RECEIVABLE'),
});

const updateCustomerSchema = z.object({
  name: name.optional(),
  mobile: mobile.optional(),
  village: z.string().trim().optional(),
  address: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

const adjustmentSchema = z.object({
  amount: z.coerce.number().min(1, 'Amount must be greater than zero'),
  type: z.enum(['DEBIT', 'CREDIT']),
  description: z.string().trim().min(3, 'Reason / description must be at least 3 characters'),
});

export interface LedgerPost {
  customerId: string;
  date?: string;
  entryType: 'OPENING_BALANCE' | 'SALE' | 'PAYMENT' | 'SALES_RETURN' | 'ADJUSTMENT';
  referenceType: 'SALE' | 'PAYMENT' | 'RETURN' | 'MANUAL';
  referenceId?: string;
  description: string;
  /** Paise. Positive means the customer owes more, negative means they owe less. */
  change: number;
  notes?: string;
}

/**
 * The only way a customer balance changes: adds a ledger entry and moves the stored
 * balance by the same amount, so the two always agree.
 */
export async function postLedger(db: Db, post: LedgerPost): Promise<any> {
  const customer = await findById(db, 'customers', post.customerId);
  if (!customer) throw new AppError('Customer not found', 404);
  const timestamp = now();
  const date = post.date ?? timestamp;
  const entry = {
    _id: db.newId(),
    customerId: post.customerId,
    date,
    entryType: post.entryType,
    referenceType: post.referenceType,
    referenceId: post.referenceId,
    description: post.description,
    debit: Math.max(0, post.change),
    credit: Math.max(0, -post.change),
    runningBalance: customer.currentBalance + post.change,
    notes: post.notes,
    createdAt: timestamp,
  };
  await insert(db, 'ledger_entries', entry);
  await update(db, 'customers', post.customerId, {
    currentBalance: entry.runningBalance,
    // A back-dated bill must not make an active customer look dormant.
    lastTransactionDate: date > customer.lastTransactionDate ? date : customer.lastTransactionDate,
    updatedAt: timestamp,
  });
  return entry;
}

export async function createCustomer(db: Db, data: unknown) {
  const input = parse(createCustomerSchema, data);
  const openingBalance = Math.round(input.openingBalance);
  const timestamp = now();
  const _id = db.newId();
  await insert(db, 'customers', {
    _id,
    ...input,
    openingBalance,
    currentBalance: 0,
    lastTransactionDate: timestamp,
    isActive: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  let initialEntry: any;
  if (openingBalance > 0) {
    const owes = input.openingBalanceType === 'RECEIVABLE';
    initialEntry = await postLedger(db, {
      customerId: _id,
      entryType: 'OPENING_BALANCE',
      referenceType: 'MANUAL',
      description: owes
        ? 'Old balance'
        : 'Old advance',
      change: owes ? openingBalance : -openingBalance,
    });
  }
  return { customer: await getCustomerById(db, _id), initialEntry };
}

export async function getCustomers(
  db: Db,
  query: PageQuery & { search?: string; filter?: string } = {}
) {
  const where = new Where().add('isActive = 1').search(['name', 'mobile', 'village'], query.search);
  if (query.filter === 'with_dues') where.add('currentBalance > 0');
  else if (query.filter === 'zero_balance') where.add('currentBalance = 0');
  else if (query.filter === 'advance') where.add('currentBalance < 0');

  const { rows, pagination } = await selectPage(
    db,
    'customers',
    where,
    'currentBalance DESC, lastTransactionDate DESC, seq DESC',
    query
  );
  return { customers: rows, pagination };
}

export async function getCustomerById(db: Db, id: string) {
  const customer = await findById(db, 'customers', id);
  if (!customer?.isActive) throw new AppError('Customer not found', 404);
  return customer;
}

export async function updateCustomer(db: Db, id: string, data: unknown) {
  const input = parse(updateCustomerSchema, data);
  await getCustomerById(db, id);
  const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  await update(db, 'customers', id, { ...changes, updatedAt: now() });
  return getCustomerById(db, id);
}

const ledgerRangeSchema = z.object({ startDate: dateInput, endDate: dateInput });

export async function getCustomerLedger(
  db: Db,
  id: string,
  query: PageQuery & { startDate?: string; endDate?: string } = {}
) {
  await getCustomerById(db, id);
  const { startDate, endDate } = parse(ledgerRangeSchema, query);
  const where = new Where()
    .equals('customerId', id)
    .between('date', { start: startDate, end: endDate });
  // Entry order, not date order: running balances only make sense in the order posted.
  const { rows, pagination } = await selectPage(db, 'ledger_entries', where, 'seq DESC', query);
  return { entries: rows, pagination };
}

export async function getCustomerSummary(db: Db, id: string) {
  const customer = await getCustomerById(db, id);
  // Cancelled bills are left out of lifetime sales, as is the money returned with them.
  const totals = (await db.get(
    `SELECT COALESCE(SUM(l.debit), 0) AS totalDebit,
            COALESCE(SUM(l.credit), 0) AS totalCredit,
            COALESCE(SUM(CASE WHEN l.entryType = 'SALE' AND s.isCancelled IS NOT 1 THEN l.debit END), 0) AS totalSales,
            COALESCE(SUM(CASE WHEN l.entryType = 'PAYMENT' AND s.isCancelled IS NOT 1 THEN l.credit END), 0) AS totalPayments
     FROM ledger_entries l
     LEFT JOIN sales s ON l.referenceType = 'SALE' AND s.invoiceNumber = l.referenceId
     WHERE l.customerId = ?`,
    [id]
  ))!;
  return {
    customer: {
      id: customer._id,
      name: customer.name,
      mobile: customer.mobile,
      village: customer.village,
      address: customer.address,
      openingBalance: customer.openingBalance,
      openingBalanceType: customer.openingBalanceType,
      currentBalance: customer.currentBalance,
    },
    financials: {
      currentBalance: customer.currentBalance,
      totalSales: totals.totalSales,
      totalPaymentsReceived: totals.totalPayments,
      totalDebit: totals.totalDebit,
      totalCredit: totals.totalCredit,
    },
  };
}

export async function addAdjustment(db: Db, customerId: string, data: unknown) {
  const input = parse(adjustmentSchema, data);
  await getCustomerById(db, customerId);
  const amount = Math.round(input.amount);
  return postLedger(db, {
    customerId,
    entryType: 'ADJUSTMENT',
    referenceType: 'MANUAL',
    description: `Adjustment: ${input.description}`,
    change: input.type === 'DEBIT' ? amount : -amount,
  });
}

export async function getOutstandingDues(db: Db) {
  const rows = (
    await db.all('SELECT * FROM customers WHERE isActive = 1 AND currentBalance > 0 ORDER BY currentBalance DESC')
  ).map(fromRow);
  const agingBrackets = { bracket0To30: 0, bracket31To60: 0, bracket61Plus: 0 };
  let totalOutstanding = 0;
  const customers = rows.map((c) => {
    const ageDays = Math.floor((Date.now() - new Date(c.lastTransactionDate).getTime()) / 86_400_000);
    totalOutstanding += c.currentBalance;
    const bracket = ageDays <= 30 ? '0-30' : ageDays <= 60 ? '31-60' : '61+';
    if (bracket === '0-30') agingBrackets.bracket0To30 += c.currentBalance;
    else if (bracket === '31-60') agingBrackets.bracket31To60 += c.currentBalance;
    else agingBrackets.bracket61Plus += c.currentBalance;
    return {
      _id: c._id,
      name: c.name,
      mobile: c.mobile,
      village: c.village,
      currentBalance: c.currentBalance,
      ageDays,
      bracket,
      lastTransactionDate: c.lastTransactionDate,
    };
  });
  return {
    summary: { totalOutstanding, totalCustomersWithDues: customers.length, agingBrackets },
    customers,
  };
}
