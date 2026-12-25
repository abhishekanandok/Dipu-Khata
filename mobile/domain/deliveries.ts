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
  nextDocumentNumber,
  now,
  optionalText,
  parse,
  round2,
  selectPage,
  update,
  Where,
  type PageQuery,
} from './shared';

const createDriverSchema = z.object({
  name: z.string().trim().min(2, 'Driver name is required'),
  mobile: z.string().trim().min(10, 'Enter a 10-digit mobile number'),
  licenseNumber: optionalText,
  address: optionalText,
});

const createVehicleSchema = z.object({
  vehicleNumber: z
    .string()
    .trim()
    .min(4, 'Vehicle number is required')
    .transform((v) => v.toUpperCase()),
  vehicleType: z.enum(['TRACTOR', 'TIPPER', 'TRUCK_10_WHEELER', 'PICKUP', 'OTHER']).default('TRACTOR'),
  capacity: optionalText,
  notes: optionalText,
});

const createDeliverySchema = z.object({
  saleId: z.string().min(1, 'Please choose a bill'),
  driverId: optionalText,
  driverName: optionalText,
  driverMobile: optionalText,
  vehicleId: optionalText,
  vehicleNumber: optionalText,
  deliveryAddress: z.string().trim().min(2, 'Delivery address is required'),
  items: z
    .array(
      z.object({
        materialId: z.string().min(1, 'Please choose a material'),
        quantity: z.number().min(0.01, 'Quantity must be greater than 0'),
        unit: z.string().min(1, 'Unit is required'),
      })
    )
    .min(1, 'Add at least one item to send'),
  dispatchDate: dateInput,
  notes: optionalText,
});

export async function createDriver(db: Db, data: unknown) {
  const input = parse(createDriverSchema, data);
  const _id = db.newId();
  await insert(db, 'drivers', { _id, ...input, createdAt: now() });
  return findById(db, 'drivers', _id);
}

export async function getDrivers(db: Db) {
  return (await db.all('SELECT * FROM drivers WHERE isActive = 1 ORDER BY name COLLATE NOCASE')).map(fromRow);
}

export async function createVehicle(db: Db, data: unknown) {
  const input = parse(createVehicleSchema, data);
  if (await db.get('SELECT 1 FROM vehicles WHERE vehicleNumber = ?', [input.vehicleNumber])) {
    throw new AppError('This vehicle number is already registered', 409);
  }
  const _id = db.newId();
  await insert(db, 'vehicles', { _id, ...input, createdAt: now() });
  return findById(db, 'vehicles', _id);
}

export async function getVehicles(db: Db) {
  return (await db.all('SELECT * FROM vehicles WHERE isActive = 1 ORDER BY vehicleNumber')).map(fromRow);
}

/** Total quantity per material. The same material can be on more than one line. */
function totalsByMaterial(rows: { materialId: string; quantity: number }[]) {
  const totals = new Map<string, number>();
  for (const { materialId, quantity } of rows) {
    totals.set(materialId, round2((totals.get(materialId) ?? 0) + quantity));
  }
  return totals;
}

export async function createDelivery(db: Db, data: unknown) {
  const input = parse(createDeliverySchema, data);
  const sale = await findById(db, 'sales', input.saleId);
  if (!sale) throw new AppError('Bill not found', 404);
  if (sale.isCancelled) throw new AppError('This bill is cancelled, so goods cannot be sent for it');

  const driver = await findById(db, 'drivers', input.driverId);
  const vehicle = await findById(db, 'vehicles', input.vehicleId);
  const timestamp = now();
  const dispatchDate = input.dispatchDate ?? timestamp;
  const _id = db.newId();
  const challanNumber = await nextDocumentNumber(db, 'CHALLAN');
  await insert(db, 'deliveries', {
    _id,
    challanNumber,
    saleId: sale._id,
    invoiceNumber: sale.invoiceNumber,
    customerId: sale.customerId,
    customerName: sale.customerName,
    customerMobile: sale.customerMobile,
    driverId: driver?._id,
    driverName: driver?.name ?? input.driverName,
    driverMobile: driver?.mobile ?? input.driverMobile,
    vehicleId: vehicle?._id,
    vehicleNumber: vehicle?.vehicleNumber ?? input.vehicleNumber,
    deliveryAddress: input.deliveryAddress,
    dispatchDate,
    notes: input.notes,
    createdAt: timestamp,
  });

  for (const item of input.items) {
    const material = await findById(db, 'materials', item.materialId);
    if (!material) throw new AppError('Material not found', 404);
    const quantity = round2(item.quantity);
    await insert(db, 'delivery_items', {
      deliveryId: _id,
      materialId: item.materialId,
      materialName: material.name,
      quantity,
      unit: item.unit,
    });
    // A bill with automatic stock deduction already took these goods out.
    if (!sale.autoStockDeduction) {
      await moveStock(db, {
        materialId: item.materialId,
        movementType: 'SALE_DISPATCH',
        quantity,
        unit: item.unit,
        date: dispatchDate,
        referenceType: 'DELIVERY',
        referenceId: challanNumber,
        reason: `Challan #${challanNumber} for Sale #${sale.invoiceNumber}`,
      });
    }
  }

  const billed = totalsByMaterial(
    await db.all('SELECT materialId, quantity FROM sale_items WHERE saleId = ?', [sale._id])
  );
  const sent = totalsByMaterial(
    await db.all(
      `SELECT i.materialId, i.quantity FROM delivery_items i
       JOIN deliveries d ON d._id = i.deliveryId WHERE d.saleId = ? AND d.status <> 'CANCELLED'`,
      [sale._id]
    )
  );
  const complete = [...billed].every(([materialId, quantity]) => (sent.get(materialId) ?? 0) >= quantity);
  await update(db, 'sales', sale._id, {
    deliveryStatus: complete ? 'DELIVERED' : 'PARTIAL',
    updatedAt: timestamp,
  });
  return getDeliveryById(db, _id);
}

export interface DeliveryQuery extends PageQuery {
  search?: string;
  saleId?: string;
  customerId?: string;
  status?: string;
}

export async function getDeliveries(db: Db, query: DeliveryQuery = {}) {
  const where = new Where()
    .search(['challanNumber', 'invoiceNumber', 'customerName', 'driverName', 'vehicleNumber'], query.search)
    .equals('saleId', query.saleId)
    .equals('customerId', query.customerId)
    .equals('status', query.status);
  const { rows, pagination } = await selectPage(db, 'deliveries', where, 'dispatchDate DESC, seq DESC', query);
  const items = await childrenOf(db, 'delivery_items', 'deliveryId', rows.map((d) => d._id));
  return { deliveries: rows.map((d) => ({ ...d, items: items.get(d._id) })), pagination };
}

export async function getDeliveryById(db: Db, id: string) {
  const delivery = await findById(db, 'deliveries', id);
  if (!delivery) throw new AppError('Delivery challan not found', 404);
  const items = await childrenOf(db, 'delivery_items', 'deliveryId', [id]);
  return {
    ...delivery,
    customerId: await linked(db, 'customers', delivery.customerId, ['name', 'mobile', 'village', 'address']),
    driverId: await linked(db, 'drivers', delivery.driverId, ['name', 'mobile', 'licenseNumber']),
    vehicleId: await linked(db, 'vehicles', delivery.vehicleId, ['vehicleNumber', 'vehicleType', 'capacity']),
    saleId: await linked(db, 'sales', delivery.saleId, [
      'invoiceNumber',
      'grandTotal',
      'paymentStatus',
      'deliveryStatus',
    ]),
    items: items.get(id),
  };
}

/** Goods have reached the site. Stock already left with the bill or the challan. */
export async function markDelivered(db: Db, id: string) {
  const delivery = await findById(db, 'deliveries', id);
  if (!delivery) throw new AppError('Challan not found', 404);
  if (delivery.status !== 'DISPATCHED') throw new AppError('This challan is not on the way');
  await update(db, 'deliveries', id, { status: 'DELIVERED' });
  return getDeliveryById(db, id);
}
