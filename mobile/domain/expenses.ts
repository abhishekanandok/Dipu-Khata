import { z } from 'zod';
import type { Db } from '../database/types';
import { AppError } from './errors';
import {
  dateInput,
  dayRange,
  findById,
  insert,
  nextDocumentNumber,
  now,
  optionalText,
  parse,
  PAYMENT_METHODS,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const createExpenseSchema = z.object({
  category: z.enum(['TRANSPORT', 'FUEL', 'LABOUR', 'MAINTENANCE', 'SHOP', 'MISC']),
  amount: z.number().min(1, 'Expense amount must be greater than 0'),
  date: dateInput,
  paymentMethod: z.enum(PAYMENT_METHODS).default('CASH'),
  paidTo: optionalText,
  notes: optionalText,
  idempotencyKey: optionalText,
});

export async function createExpense(db: Db, data: unknown) {
  const input = parse(createExpenseSchema, data);
  if (input.idempotencyKey) {
    const existing = await db.get('SELECT _id FROM expenses WHERE idempotencyKey = ?', [input.idempotencyKey]);
    if (existing) return findById(db, 'expenses', existing._id);
  }
  const timestamp = now();
  const _id = db.newId();
  await insert(db, 'expenses', {
    _id,
    expenseNumber: await nextDocumentNumber(db, 'EXPENSE'),
    ...input,
    amount: Math.round(input.amount),
    date: input.date ?? timestamp,
    createdAt: timestamp,
  });
  return findById(db, 'expenses', _id);
}

export interface ExpenseQuery extends PageQuery {
  search?: string;
  category?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
}

export async function getExpenses(db: Db, query: ExpenseQuery = {}) {
  const where = new Where()
    .add('isCancelled = 0')
    .search(['expenseNumber', 'paidTo', 'notes'], query.search)
    .equals('category', query.category)
    .equals('paymentMethod', query.paymentMethod)
    .between('date', dayRange(query.startDate, query.endDate));
  const { rows, pagination } = await selectPage(db, 'expenses', where, 'date DESC, seq DESC', query);
  const totals = (await db.get(
    `SELECT COALESCE(SUM(amount), 0) AS total,
            COALESCE(SUM(CASE WHEN paymentMethod = 'CASH' THEN amount END), 0) AS cash
     FROM expenses ${where}`,
    where.params
  ))!;
  const byCategory = await db.all(
    `SELECT category, SUM(amount) AS total, COUNT(*) AS count FROM expenses ${where}
     GROUP BY category ORDER BY total DESC`,
    where.params
  );
  return {
    expenses: rows,
    summary: {
      totalExpenses: totals.total,
      cashExpenses: totals.cash,
      digitalExpenses: totals.total - totals.cash,
      byCategory: byCategory.map((c) => ({ ...c })),
    },
    pagination,
  };
}

export async function cancelExpense(db: Db, id: string) {
  const expense = await findById(db, 'expenses', id);
  if (!expense) throw new AppError('Expense not found', 404);
  if (expense.isCancelled) throw new AppError('This expense is already cancelled');
  await update(db, 'expenses', id, { isCancelled: true });
  return findById(db, 'expenses', id);
}
