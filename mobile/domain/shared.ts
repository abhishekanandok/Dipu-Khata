import { z } from 'zod';
import type { Db, SqlValue } from '../database/types';
import { AppError } from './errors';

export const PAYMENT_METHODS = ['CASH', 'UPI', 'BANK'] as const;

/** Checks input against a schema and turns the first problem into a readable error. */
export function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(result.error.issues[0]?.message || 'Please check the details entered');
  }
  return result.data;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A bare YYYY-MM-DD means that day on this phone, not midnight in London. */
export function toDate(value: string | Date): Date {
  const date =
    typeof value === 'string' && DATE_ONLY.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError('Please enter a valid date');
  return date;
}

/** Optional date input, stored as ISO text. */
export const dateInput = z
  .union([z.string(), z.date()])
  .optional()
  .transform((value) => (value ? toDate(value).toISOString() : undefined));

export const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

export const now = () => new Date().toISOString();

/** Stock is kept to two decimals, so repeated additions cannot drift. */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface DateRange {
  start?: string;
  end?: string;
}

/** Whole local days. A missing end leaves that side open. */
export function dayRange(startDate?: string, endDate?: string): DateRange {
  const range: DateRange = {};
  if (startDate) {
    const start = toDate(startDate);
    start.setHours(0, 0, 0, 0);
    range.start = start.toISOString();
  }
  if (endDate) {
    const end = toDate(endDate);
    end.setHours(23, 59, 59, 999);
    range.end = end.toISOString();
  }
  return range;
}

/** Collects AND conditions and their values for a WHERE clause. */
export class Where {
  readonly params: SqlValue[] = [];
  private readonly parts: string[] = [];

  add(condition: string, ...params: SqlValue[]): this {
    this.parts.push(condition);
    this.params.push(...params);
    return this;
  }

  equals(column: string, value?: string | null): this {
    return value ? this.add(`${column} = ?`, value) : this;
  }

  /** Any of the columns contains the text. % and _ are matched literally. */
  search(columns: string[], text?: string): this {
    const term = text?.trim();
    if (!term) return this;
    const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
    return this.add(
      `(${columns.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(' OR ')})`,
      ...columns.map(() => pattern)
    );
  }

  between(column: string, range: DateRange): this {
    if (range.start) this.add(`${column} >= ?`, range.start);
    if (range.end) this.add(`${column} <= ?`, range.end);
    return this;
  }

  toString(): string {
    return this.parts.length ? `WHERE ${this.parts.join(' AND ')}` : '';
  }
}

export interface PageQuery {
  page?: number;
  limit?: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** One page of a table plus the total count. */
export async function selectPage(
  db: Db,
  table: string,
  where: Where,
  orderBy: string,
  query: PageQuery,
  defaultLimit = 500
): Promise<{ rows: any[]; pagination: Pagination }> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.max(1, query.limit ?? defaultLimit);
  const rows = await db.all(`SELECT * FROM ${table} ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [
    ...where.params,
    limit,
    (page - 1) * limit,
  ]);
  const count = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} ${where}`, where.params);
  const total = count?.n ?? 0;
  return { rows: rows.map(fromRow), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

const BOOLEANS = new Set(['isActive', 'isCancelled', 'autoStockDeduction']);
const HIDDEN = new Set(['seq', 'idempotencyKey']);

/** Database row to app object: 0/1 become booleans, NULL fields are left out. */
export function fromRow(row: any): any {
  const result: any = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || HIDDEN.has(key)) continue;
    if (BOOLEANS.has(key)) result[key] = value === 1;
    else if (key === 'alternativeUnits') result[key] = JSON.parse(value as string);
    else result[key] = value;
  }
  return result;
}

function toSql(value: unknown): SqlValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'object') return JSON.stringify(value);
  return value as SqlValue;
}

export async function insert(db: Db, table: string, values: Record<string, unknown>): Promise<void> {
  const columns = Object.keys(values);
  await db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((c) => toSql(values[c]))
  );
}

export async function update(
  db: Db,
  table: string,
  id: string,
  values: Record<string, unknown>
): Promise<void> {
  const columns = Object.keys(values);
  await db.run(`UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE _id = ?`, [
    ...columns.map((c) => toSql(values[c])),
    id,
  ]);
}

export async function findById(db: Db, table: string, id?: string | null): Promise<any | null> {
  if (!id) return null;
  const row = await db.get(`SELECT * FROM ${table} WHERE _id = ?`, [id]);
  return row ? fromRow(row) : null;
}

/** A linked record cut down to a few fields, or undefined when there is no link. */
export async function linked(db: Db, table: string, id: string | undefined, fields: string[]) {
  const record = await findById(db, table, id);
  if (!record) return undefined;
  return Object.fromEntries(['_id', ...fields].map((f) => [f, record[f]]));
}

/** Child rows for many parents at once, grouped by parent id. */
export async function childrenOf(db: Db, table: string, parentColumn: string, parentIds: string[]) {
  const groups = new Map<string, any[]>(parentIds.map((id) => [id, []]));
  // SQLite limits how many values one statement can take.
  for (let i = 0; i < parentIds.length; i += 500) {
    const ids = parentIds.slice(i, i + 500);
    const rows = await db.all(
      `SELECT * FROM ${table} WHERE ${parentColumn} IN (${ids.map(() => '?').join(',')}) ORDER BY seq`,
      ids
    );
    for (const row of rows) {
      const { [parentColumn]: parentId, ...child } = fromRow(row);
      groups.get(parentId)!.push(child);
    }
  }
  return groups;
}

export type DocumentType = 'SALE' | 'ESTIMATE' | 'PAYMENT' | 'CHALLAN' | 'EXPENSE';

const PREFIX: Record<DocumentType, string> = {
  SALE: 'DK',
  ESTIMATE: 'EST',
  PAYMENT: 'PAY',
  CHALLAN: 'CH',
  EXPENSE: 'EXP',
};

/** Next number in this month's series, for example DK-2612-0001. */
export async function nextDocumentNumber(db: Db, type: DocumentType): Promise<string> {
  const today = new Date();
  const yearMonth = `${String(today.getFullYear()).slice(-2)}${String(today.getMonth() + 1).padStart(2, '0')}`;
  await db.run(
    `INSERT INTO document_sequences (sequenceType, yearMonth, lastSequence) VALUES (?, ?, 1)
     ON CONFLICT (sequenceType, yearMonth) DO UPDATE SET lastSequence = lastSequence + 1`,
    [type, yearMonth]
  );
  const row = await db.get<{ lastSequence: number }>(
    'SELECT lastSequence FROM document_sequences WHERE sequenceType = ? AND yearMonth = ?',
    [type, yearMonth]
  );
  return `${PREFIX[type]}-${yearMonth}-${String(row!.lastSequence).padStart(4, '0')}`;
}
