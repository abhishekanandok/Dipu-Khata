import { z } from 'zod';
import type { Db } from '../database/types';
import { AppError } from './errors';
import { moveStock } from './inventory';
import {
  findById,
  fromRow,
  insert,
  now,
  optionalText,
  parse,
  round2,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const DEFAULT_CATEGORIES = [
  ['Balu', 'बालू', 'Sand / Coarse sand / Fine sand'],
  ['Char', 'छर', 'Stone dust / 6mm chips'],
  ['Gitti', 'गिट्टी', 'Aggregates / 10mm, 20mm gravel'],
  ['Cement', 'सीमेंट', 'Portland pozzolana & composite cement bags'],
  ['Steel', 'सरिया / लोहा', 'TMT Rods 8mm, 10mm, 12mm, 16mm, binding wire'],
  ['Bricks', 'ईंट', 'Red clay bricks & fly ash blocks'],
  ['Fittings & Misc', 'अन्य सामग्री', 'Pipes, fittings & hardware'],
];

const unit = z.enum(['CFT', 'TON', 'BAG', 'KG', 'PIECE', 'TRIP', 'CUSTOM']);
const alternativeUnits = z.array(
  z.object({ unit: z.string().min(1), conversionFactor: z.number().positive() })
);

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters'),
  hindiName: optionalText,
  description: optionalText,
});

const createMaterialSchema = z.object({
  name: z.string().trim().min(2, 'Material name must be at least 2 characters'),
  hindiName: optionalText,
  categoryId: optionalText,
  categoryName: z.string().trim().min(1, 'Category name is required'),
  sku: optionalText,
  brand: optionalText,
  description: optionalText,
  defaultUnit: unit.default('CFT'),
  alternativeUnits: alternativeUnits.default([]),
  purchaseRate: z.coerce.number().min(0, 'Purchase rate cannot be negative'),
  sellingRate: z.coerce.number().min(0, 'Selling rate cannot be negative'),
  currentStock: z.coerce.number().min(0, 'Opening stock cannot be negative').default(0),
  minimumStockAlert: z.coerce.number().min(0).default(10),
});

const updateMaterialSchema = z.object({
  name: z.string().trim().min(2, 'Material name must be at least 2 characters').optional(),
  hindiName: z.string().trim().optional(),
  categoryName: z.string().trim().min(1).optional(),
  sku: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  description: z.string().trim().optional(),
  defaultUnit: unit.optional(),
  alternativeUnits: alternativeUnits.optional(),
  purchaseRate: z.coerce.number().min(0, 'Purchase rate cannot be negative').optional(),
  sellingRate: z.coerce.number().min(0, 'Selling rate cannot be negative').optional(),
  currentStock: z.coerce.number().optional(),
  minimumStockAlert: z.coerce.number().min(0).optional(),
  isActive: z.boolean().optional(),
  priceChangeReason: optionalText,
});

/** Runs once per empty database, right after it opens. */
export async function seedCategories(db: Db): Promise<void> {
  const row = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM categories');
  if (row!.n > 0) return;
  const timestamp = now();
  for (const [name, hindiName, description] of DEFAULT_CATEGORIES) {
    await insert(db, 'categories', {
      _id: db.newId(),
      name,
      hindiName,
      description,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
}

export async function getCategories(db: Db) {
  return (await db.all('SELECT * FROM categories WHERE isActive = 1 ORDER BY name')).map(fromRow);
}

export async function createCategory(db: Db, data: unknown) {
  const input = parse(createCategorySchema, data);
  if (await db.get('SELECT 1 FROM categories WHERE name = ?', [input.name])) {
    throw new AppError('A category with this name already exists', 409);
  }
  const timestamp = now();
  const _id = db.newId();
  await insert(db, 'categories', { _id, ...input, createdAt: timestamp, updatedAt: timestamp });
  return findById(db, 'categories', _id);
}

export async function createMaterial(db: Db, data: unknown) {
  const { currentStock, ...input } = parse(createMaterialSchema, data);
  const timestamp = now();
  const _id = db.newId();
  const purchaseRate = Math.round(input.purchaseRate);
  const sellingRate = Math.round(input.sellingRate);
  await insert(db, 'materials', {
    _id,
    ...input,
    purchaseRate,
    sellingRate,
    currentStock: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  if (purchaseRate > 0 || sellingRate > 0) {
    await recordPrice(db, _id, [0, sellingRate], [0, purchaseRate], 'Initial Catalog Price Setup');
  }
  if (round2(currentStock) > 0) {
    await moveStock(db, {
      materialId: _id,
      movementType: 'OPENING_STOCK',
      quantity: currentStock,
      referenceType: 'MANUAL',
      reason: 'Opening stock',
    });
  }
  return getMaterialById(db, _id);
}

export async function getMaterials(
  db: Db,
  query: PageQuery & { search?: string; category?: string; lowStockOnly?: boolean } = {}
) {
  const where = new Where()
    .add('isActive = 1')
    .search(['name', 'hindiName', 'brand', 'sku'], query.search);
  if (query.category) where.add('categoryName = ? COLLATE NOCASE', query.category.trim());
  if (query.lowStockOnly) where.add('currentStock <= minimumStockAlert');
  const { rows, pagination } = await selectPage(db, 'materials', where, 'categoryName, name, seq', query);
  return { materials: rows, pagination };
}

export async function getMaterialById(db: Db, id: string) {
  const material = await findById(db, 'materials', id);
  if (!material?.isActive) throw new AppError('Material not found', 404);
  return material;
}

export async function updateMaterial(db: Db, id: string, data: unknown) {
  const { priceChangeReason, currentStock, ...input } = parse(updateMaterialSchema, data);
  const material = await getMaterialById(db, id);
  const sellingRate = Math.round(input.sellingRate ?? material.sellingRate);
  const purchaseRate = Math.round(input.purchaseRate ?? material.purchaseRate);
  const changes = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
  await update(db, 'materials', id, { ...changes, sellingRate, purchaseRate, updatedAt: now() });

  if (sellingRate !== material.sellingRate || purchaseRate !== material.purchaseRate) {
    await recordPrice(
      db,
      id,
      [material.sellingRate, sellingRate],
      [material.purchaseRate, purchaseRate],
      priceChangeReason || 'Manual Price Update'
    );
  }
  const difference = currentStock === undefined ? 0 : round2(currentStock - material.currentStock);
  if (difference !== 0) {
    await moveStock(db, {
      materialId: id,
      movementType: difference > 0 ? 'ADJUSTMENT_ADD' : 'ADJUSTMENT_SUB',
      quantity: Math.abs(difference),
      referenceType: 'MANUAL',
      reason: 'Stock corrected while editing material',
    });
  }
  return findById(db, 'materials', id);
}

const openingStockSchema = z.array(
  z.object({
    materialId: z.string().min(1),
    quantity: z.number().min(0, 'Stock cannot be negative').default(0),
    purchaseRate: z.number().int().min(0, 'Buying rate cannot be negative').optional(),
    sellingRate: z.number().int().min(0, 'Selling rate cannot be negative').optional(),
  })
);

/** First count of the yard, with rates, for several materials at once. */
export async function addOpeningStock(db: Db, data: unknown) {
  for (const { materialId, quantity, ...rates } of parse(openingStockSchema, data)) {
    await updateMaterial(db, materialId, { ...rates, priceChangeReason: 'Opening rates' });
    if (round2(quantity) > 0) {
      await moveStock(db, {
        materialId,
        movementType: 'OPENING_STOCK',
        quantity,
        referenceType: 'MANUAL',
        reason: 'Opening stock',
      });
    }
  }
}

async function recordPrice(
  db: Db,
  materialId: string,
  [oldSellingRate, newSellingRate]: [number, number],
  [oldPurchaseRate, newPurchaseRate]: [number, number],
  reason: string
) {
  await insert(db, 'price_history', {
    _id: db.newId(),
    materialId,
    effectiveDate: now(),
    oldSellingRate,
    newSellingRate,
    oldPurchaseRate,
    newPurchaseRate,
    reason,
  });
}

export async function getPriceHistory(db: Db, materialId: string) {
  await getMaterialById(db, materialId);
  return (
    await db.all('SELECT * FROM price_history WHERE materialId = ? ORDER BY seq DESC', [materialId])
  ).map(fromRow);
}
