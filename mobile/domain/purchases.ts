import { z } from 'zod';
import type { Db } from '../database/types';
import { AppError } from './errors';
import { moveStock } from './inventory';
import {
  childrenOf,
  dateInput,
  findById,
  fromRow,
  insert,
  linked,
  now,
  optionalText,
  parse,
  round2,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const createSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name must be at least 2 characters'),
  companyName: optionalText,
  mobile: z.string().trim().min(10, 'Mobile number must be at least 10 digits'),
  address: optionalText,
  notes: optionalText,
});

const charge = z.coerce.number().min(0, 'Charges cannot be negative').default(0);

const createPurchaseSchema = z.object({
  invoiceNumber: z.string().trim().min(1, 'Invoice / bill number is required'),
  supplierId: z.string().min(1, 'Please choose a supplier'),
  purchaseDate: dateInput,
  items: z
    .array(
      z.object({
        materialId: z.string().min(1, 'Please choose a material'),
        quantity: z.coerce.number().min(0.01, 'Quantity must be greater than zero'),
        unit: z.string().min(1, 'Unit is required'),
        rate: z.coerce.number().min(0, 'Rate cannot be negative'),
      })
    )
    .min(1, 'Add at least one material'),
  transportCharges: charge,
  otherCharges: charge,
  amountPaid: charge,
  paymentMethod: z.enum(['CASH', 'BANK', 'UPI', 'CREDIT']).default('CREDIT'),
  notes: optionalText,
});

export async function createSupplier(db: Db, data: unknown) {
  const input = parse(createSupplierSchema, data);
  const timestamp = now();
  const _id = db.newId();
  await insert(db, 'suppliers', { _id, ...input, createdAt: timestamp, updatedAt: timestamp });
  return findById(db, 'suppliers', _id);
}

export async function getSuppliers(db: Db) {
  return (await db.all('SELECT * FROM suppliers WHERE isActive = 1 ORDER BY name COLLATE NOCASE')).map(fromRow);
}

export async function createPurchase(db: Db, data: unknown) {
  const input = parse(createPurchaseSchema, data);
  const supplier = await findById(db, 'suppliers', input.supplierId);
  if (!supplier?.isActive) throw new AppError('Supplier not found', 404);

  const items = [];
  for (const item of input.items) {
    const material = await findById(db, 'materials', item.materialId);
    if (!material) throw new AppError('Material not found', 404);
    const rate = Math.round(item.rate);
    const quantity = round2(item.quantity);
    items.push({
      materialId: item.materialId,
      materialName: material.name,
      quantity,
      unit: item.unit,
      rate,
      lineTotal: Math.round(quantity * rate),
    });
  }
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const transportCharges = Math.round(input.transportCharges);
  const otherCharges = Math.round(input.otherCharges);
  const totalAmount = subtotal + transportCharges + otherCharges;
  const amountPaid = Math.round(input.amountPaid);
  const balanceDue = Math.max(0, totalAmount - amountPaid);

  const timestamp = now();
  const _id = db.newId();
  await insert(db, 'purchases', {
    _id,
    invoiceNumber: input.invoiceNumber,
    supplierId: supplier._id,
    supplierName: supplier.companyName ? `${supplier.name} (${supplier.companyName})` : supplier.name,
    purchaseDate: input.purchaseDate ?? timestamp,
    subtotal,
    transportCharges,
    otherCharges,
    totalAmount,
    amountPaid,
    balanceDue,
    paymentStatus: balanceDue === 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID',
    paymentMethod: input.paymentMethod,
    notes: input.notes,
    createdAt: timestamp,
  });
  for (const item of items) {
    await insert(db, 'purchase_items', { purchaseId: _id, ...item });
    await moveStock(db, {
      materialId: item.materialId,
      movementType: 'PURCHASE',
      quantity: item.quantity,
      unit: item.unit,
      referenceType: 'PURCHASE',
      referenceId: input.invoiceNumber,
      reason: `Inward Stock: Bill #${input.invoiceNumber} from ${supplier.name}`,
    });
  }
  if (balanceDue > 0) {
    await update(db, 'suppliers', supplier._id, {
      currentBalance: supplier.currentBalance + balanceDue,
      updatedAt: timestamp,
    });
  }
  return getPurchaseById(db, _id);
}

export async function getPurchases(db: Db, query: PageQuery & { search?: string; supplierId?: string } = {}) {
  const where = new Where()
    .search(['invoiceNumber', 'supplierName'], query.search)
    .equals('supplierId', query.supplierId);
  const { rows, pagination } = await selectPage(db, 'purchases', where, 'purchaseDate DESC, seq DESC', query);
  const items = await childrenOf(db, 'purchase_items', 'purchaseId', rows.map((p) => p._id));
  return { purchases: rows.map((p) => ({ ...p, items: items.get(p._id) })), pagination };
}

export async function getPurchaseById(db: Db, id: string) {
  const purchase = await findById(db, 'purchases', id);
  if (!purchase) throw new AppError('Purchase record not found', 404);
  const items = await childrenOf(db, 'purchase_items', 'purchaseId', [id]);
  return {
    ...purchase,
    supplierId: await linked(db, 'suppliers', purchase.supplierId, ['name', 'mobile', 'address', 'companyName']),
    items: items.get(id),
  };
}
