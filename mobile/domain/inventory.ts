import { z } from 'zod';
import type { Db } from '../database/types';
import { AppError } from './errors';
import {
  findById,
  fromRow,
  insert,
  now,
  parse,
  round2,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const STOCK_IN = ['OPENING_STOCK', 'PURCHASE', 'SALE_RETURN', 'ADJUSTMENT_ADD'] as const;
const STOCK_OUT = ['SALE_DISPATCH', 'PURCHASE_RETURN', 'ADJUSTMENT_SUB', 'DAMAGE', 'WASTAGE'] as const;

export interface StockMove {
  materialId: string;
  movementType: (typeof STOCK_IN)[number] | (typeof STOCK_OUT)[number];
  /** Always positive. The movement type decides the direction. */
  quantity: number;
  unit?: string;
  date?: string;
  referenceType: 'PURCHASE' | 'SALE' | 'DELIVERY' | 'MANUAL';
  referenceId?: string;
  reason: string;
}

/**
 * The only way stock changes: adds a movement and sets the stored stock to match.
 * Stock may go below zero, because goods are often sold before the purchase is entered.
 */
export async function moveStock(db: Db, move: StockMove): Promise<any> {
  const material = await findById(db, 'materials', move.materialId);
  if (!material) throw new AppError('Material not found', 404);
  const quantity = round2(move.quantity);
  if (quantity <= 0) throw new AppError('Quantity must be at least 0.01');
  const isIn = (STOCK_IN as readonly string[]).includes(move.movementType);
  const newStock = round2(material.currentStock + (isIn ? quantity : -quantity));
  const timestamp = now();
  const movement = {
    _id: db.newId(),
    materialId: move.materialId,
    materialName: material.name,
    date: move.date ?? timestamp,
    movementType: move.movementType,
    quantity,
    unit: move.unit || material.defaultUnit,
    referenceType: move.referenceType,
    referenceId: move.referenceId,
    previousStock: material.currentStock,
    newStock,
    reason: move.reason,
    createdAt: timestamp,
  };
  await insert(db, 'stock_movements', movement);
  await update(db, 'materials', move.materialId, { currentStock: newStock, updatedAt: timestamp });
  return movement;
}

const adjustmentSchema = z.object({
  materialId: z.string().min(1, 'Please choose a material'),
  type: z.enum(['ADD', 'SUBTRACT', 'DAMAGE', 'WASTAGE']),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  reason: z.string().trim().min(3, 'Please write a reason (at least 3 letters)'),
});

export async function adjustStock(db: Db, data: unknown) {
  const input = parse(adjustmentSchema, data);
  const movementType = (
    { ADD: 'ADJUSTMENT_ADD', SUBTRACT: 'ADJUSTMENT_SUB', DAMAGE: 'DAMAGE', WASTAGE: 'WASTAGE' } as const
  )[input.type];
  return moveStock(db, {
    materialId: input.materialId,
    movementType,
    quantity: input.quantity,
    referenceType: 'MANUAL',
    reason: input.reason,
  });
}

/** What the stock on hand cost to buy. Stock below zero counts as nothing, not as a debt. */
export const STOCK_VALUE_SQL = 'COALESCE(SUM(ROUND(MAX(currentStock, 0) * purchaseRate)), 0)';

export async function getStockOverview(db: Db) {
  const totals = (await db.get(
    `SELECT COUNT(*) AS totalItems, ${STOCK_VALUE_SQL} AS totalValuation,
            COALESCE(SUM(currentStock <= minimumStockAlert), 0) AS lowStockCount
     FROM materials WHERE isActive = 1`
  ))!;
  const lowStock = await db.all(
    `SELECT _id, name, hindiName, categoryName, currentStock, defaultUnit, minimumStockAlert, purchaseRate
     FROM materials WHERE isActive = 1 AND currentStock <= minimumStockAlert ORDER BY currentStock LIMIT 20`
  );
  return { ...totals, lowStockAlerts: lowStock.map(fromRow) };
}

export async function getStockMovements(
  db: Db,
  query: PageQuery & { materialId?: string; movementType?: string } = {}
) {
  const where = new Where()
    .equals('materialId', query.materialId)
    .equals('movementType', query.movementType);
  const { rows, pagination } = await selectPage(db, 'stock_movements', where, 'seq DESC', query, 100);
  return { movements: rows, pagination };
}
