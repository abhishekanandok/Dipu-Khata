import type { Db } from './types';

/**
 * Conventions: money is integer paise, dates are ISO-8601 UTC text, booleans are 0/1.
 * Column names match the field names the screens read. `seq` is the insert order.
 *
 * Never edit a migration that has shipped. Add a new one to the end of the list.
 */
const V1 = `
CREATE TABLE shop_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  mobile TEXT,
  address TEXT,
  gstin TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  updatedAt TEXT NOT NULL
);

CREATE TABLE document_sequences (
  sequenceType TEXT NOT NULL,
  yearMonth TEXT NOT NULL,
  lastSequence INTEGER NOT NULL,
  PRIMARY KEY (sequenceType, yearMonth)
);

CREATE TABLE customers (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  village TEXT,
  address TEXT,
  notes TEXT,
  openingBalance INTEGER NOT NULL DEFAULT 0,
  openingBalanceType TEXT NOT NULL DEFAULT 'RECEIVABLE' CHECK (openingBalanceType IN ('RECEIVABLE','PAYABLE')),
  currentBalance INTEGER NOT NULL DEFAULT 0,
  lastTransactionDate TEXT NOT NULL,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX idx_customers_balance ON customers (isActive, currentBalance);
CREATE INDEX idx_customers_mobile ON customers (mobile);

CREATE TABLE ledger_entries (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  customerId TEXT NOT NULL REFERENCES customers(_id),
  date TEXT NOT NULL,
  entryType TEXT NOT NULL CHECK (entryType IN ('OPENING_BALANCE','SALE','PAYMENT','SALES_RETURN','ADJUSTMENT')),
  referenceType TEXT NOT NULL CHECK (referenceType IN ('SALE','PAYMENT','RETURN','MANUAL')),
  referenceId TEXT,
  description TEXT NOT NULL,
  debit INTEGER NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit INTEGER NOT NULL DEFAULT 0 CHECK (credit >= 0),
  runningBalance INTEGER NOT NULL,
  notes TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX idx_ledger_customer ON ledger_entries (customerId, date, seq);

CREATE TABLE categories (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hindiName TEXT,
  description TEXT,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE materials (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  hindiName TEXT,
  categoryId TEXT REFERENCES categories(_id),
  categoryName TEXT NOT NULL,
  sku TEXT,
  brand TEXT,
  description TEXT,
  defaultUnit TEXT NOT NULL DEFAULT 'CFT',
  alternativeUnits TEXT NOT NULL DEFAULT '[]',
  purchaseRate INTEGER NOT NULL DEFAULT 0 CHECK (purchaseRate >= 0),
  sellingRate INTEGER NOT NULL DEFAULT 0 CHECK (sellingRate >= 0),
  currentStock REAL NOT NULL DEFAULT 0,
  minimumStockAlert REAL NOT NULL DEFAULT 10,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE price_history (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  materialId TEXT NOT NULL REFERENCES materials(_id),
  effectiveDate TEXT NOT NULL,
  oldSellingRate INTEGER NOT NULL,
  newSellingRate INTEGER NOT NULL,
  oldPurchaseRate INTEGER NOT NULL,
  newPurchaseRate INTEGER NOT NULL,
  reason TEXT
);
CREATE INDEX idx_price_history_material ON price_history (materialId, seq);

CREATE TABLE stock_movements (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  materialId TEXT NOT NULL REFERENCES materials(_id),
  materialName TEXT NOT NULL,
  date TEXT NOT NULL,
  movementType TEXT NOT NULL CHECK (movementType IN (
    'OPENING_STOCK','PURCHASE','SALE_DISPATCH','PURCHASE_RETURN','SALE_RETURN',
    'ADJUSTMENT_ADD','ADJUSTMENT_SUB','DAMAGE','WASTAGE')),
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  referenceType TEXT NOT NULL CHECK (referenceType IN ('PURCHASE','SALE','DELIVERY','MANUAL')),
  referenceId TEXT,
  previousStock REAL NOT NULL,
  newStock REAL NOT NULL,
  reason TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX idx_movements_material ON stock_movements (materialId, date, seq);

CREATE TABLE suppliers (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  companyName TEXT,
  mobile TEXT NOT NULL,
  address TEXT,
  notes TEXT,
  currentBalance INTEGER NOT NULL DEFAULT 0,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE purchases (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  invoiceNumber TEXT NOT NULL,
  supplierId TEXT NOT NULL REFERENCES suppliers(_id),
  supplierName TEXT NOT NULL,
  purchaseDate TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  transportCharges INTEGER NOT NULL DEFAULT 0,
  otherCharges INTEGER NOT NULL DEFAULT 0,
  totalAmount INTEGER NOT NULL,
  amountPaid INTEGER NOT NULL DEFAULT 0,
  balanceDue INTEGER NOT NULL DEFAULT 0,
  paymentStatus TEXT NOT NULL CHECK (paymentStatus IN ('PAID','PARTIAL','UNPAID')),
  paymentMethod TEXT NOT NULL CHECK (paymentMethod IN ('CASH','BANK','UPI','CREDIT')),
  notes TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX idx_purchases_date ON purchases (purchaseDate, seq);

CREATE TABLE purchase_items (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  purchaseId TEXT NOT NULL REFERENCES purchases(_id),
  materialId TEXT NOT NULL REFERENCES materials(_id),
  materialName TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  rate INTEGER NOT NULL,
  lineTotal INTEGER NOT NULL
);
CREATE INDEX idx_purchase_items ON purchase_items (purchaseId);

CREATE TABLE estimates (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  estimateNumber TEXT NOT NULL UNIQUE,
  customerId TEXT REFERENCES customers(_id),
  customerName TEXT NOT NULL,
  customerMobile TEXT NOT NULL,
  village TEXT,
  estimateDate TEXT NOT NULL,
  validUntil TEXT,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  transportCharges INTEGER NOT NULL DEFAULT 0,
  grandTotal INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SENT','CONVERTED','EXPIRED','REJECTED')),
  convertedSaleId TEXT,
  convertedAt TEXT,
  notes TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX idx_estimates_date ON estimates (estimateDate, seq);

CREATE TABLE estimate_items (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  estimateId TEXT NOT NULL REFERENCES estimates(_id),
  materialId TEXT NOT NULL REFERENCES materials(_id),
  materialName TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  rate INTEGER NOT NULL,
  lineTotal INTEGER NOT NULL
);
CREATE INDEX idx_estimate_items ON estimate_items (estimateId);

CREATE TABLE sales (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  invoiceNumber TEXT NOT NULL UNIQUE,
  customerId TEXT NOT NULL REFERENCES customers(_id),
  customerName TEXT NOT NULL,
  customerMobile TEXT NOT NULL,
  saleDate TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  transportCharges INTEGER NOT NULL DEFAULT 0,
  grandTotal INTEGER NOT NULL,
  amountPaid INTEGER NOT NULL DEFAULT 0,
  balanceDue INTEGER NOT NULL DEFAULT 0,
  paymentStatus TEXT NOT NULL CHECK (paymentStatus IN ('PAID','PARTIAL','UNPAID')),
  deliveryStatus TEXT NOT NULL DEFAULT 'PENDING' CHECK (deliveryStatus IN ('PENDING','PARTIAL','DELIVERED')),
  estimateId TEXT REFERENCES estimates(_id),
  autoStockDeduction INTEGER NOT NULL DEFAULT 0,
  isCancelled INTEGER NOT NULL DEFAULT 0,
  cancelledAt TEXT,
  cancelReason TEXT,
  notes TEXT,
  idempotencyKey TEXT UNIQUE,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
CREATE INDEX idx_sales_date ON sales (isCancelled, saleDate, seq);
CREATE INDEX idx_sales_customer ON sales (customerId, saleDate);

CREATE TABLE sale_items (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  saleId TEXT NOT NULL REFERENCES sales(_id),
  materialId TEXT NOT NULL REFERENCES materials(_id),
  materialName TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  rate INTEGER NOT NULL,
  lineTotal INTEGER NOT NULL
);
CREATE INDEX idx_sale_items ON sale_items (saleId);

-- Only money taken while making the bill. Later collections live in payments, so
-- each rupee received is stored in exactly one place.
CREATE TABLE sale_payments (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  saleId TEXT NOT NULL REFERENCES sales(_id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('CASH','UPI','BANK')),
  referenceNumber TEXT,
  date TEXT NOT NULL
);
CREATE INDEX idx_sale_payments ON sale_payments (saleId);

CREATE TABLE payments (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  paymentNumber TEXT NOT NULL UNIQUE,
  customerId TEXT NOT NULL REFERENCES customers(_id),
  customerName TEXT NOT NULL,
  customerMobile TEXT NOT NULL,
  paymentDate TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  paymentMethod TEXT NOT NULL CHECK (paymentMethod IN ('CASH','UPI','BANK','CHEQUE')),
  referenceNumber TEXT,
  relatedSaleId TEXT REFERENCES sales(_id),
  notes TEXT,
  idempotencyKey TEXT UNIQUE,
  createdAt TEXT NOT NULL
);
CREATE INDEX idx_payments_date ON payments (paymentDate, seq);
CREATE INDEX idx_payments_customer ON payments (customerId, paymentDate);
CREATE INDEX idx_payments_sale ON payments (relatedSaleId);

CREATE TABLE drivers (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  licenseNumber TEXT,
  address TEXT,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL
);

CREATE TABLE vehicles (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  vehicleNumber TEXT NOT NULL UNIQUE,
  vehicleType TEXT NOT NULL DEFAULT 'TRACTOR',
  capacity TEXT,
  notes TEXT,
  isActive INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL
);

CREATE TABLE deliveries (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  challanNumber TEXT NOT NULL UNIQUE,
  saleId TEXT NOT NULL REFERENCES sales(_id),
  invoiceNumber TEXT NOT NULL,
  customerId TEXT NOT NULL REFERENCES customers(_id),
  customerName TEXT NOT NULL,
  customerMobile TEXT NOT NULL,
  driverId TEXT REFERENCES drivers(_id),
  driverName TEXT,
  driverMobile TEXT,
  vehicleId TEXT REFERENCES vehicles(_id),
  vehicleNumber TEXT,
  deliveryAddress TEXT NOT NULL,
  dispatchDate TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DISPATCHED' CHECK (status IN ('DISPATCHED','DELIVERED','CANCELLED')),
  notes TEXT,
  createdAt TEXT NOT NULL
);
CREATE INDEX idx_deliveries_date ON deliveries (dispatchDate, seq);
CREATE INDEX idx_deliveries_sale ON deliveries (saleId);

CREATE TABLE delivery_items (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  deliveryId TEXT NOT NULL REFERENCES deliveries(_id),
  materialId TEXT NOT NULL REFERENCES materials(_id),
  materialName TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL
);
CREATE INDEX idx_delivery_items ON delivery_items (deliveryId);

CREATE TABLE expenses (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  _id TEXT NOT NULL UNIQUE,
  expenseNumber TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('TRANSPORT','FUEL','LABOUR','MAINTENANCE','SHOP','MISC')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  date TEXT NOT NULL,
  paymentMethod TEXT NOT NULL CHECK (paymentMethod IN ('CASH','UPI','BANK')),
  paidTo TEXT,
  notes TEXT,
  isCancelled INTEGER NOT NULL DEFAULT 0,
  idempotencyKey TEXT UNIQUE,
  createdAt TEXT NOT NULL
);
CREATE INDEX idx_expenses_date ON expenses (isCancelled, date, seq);

-- History is append-only: fix a mistake with a new reversing entry.
CREATE TRIGGER ledger_no_update BEFORE UPDATE ON ledger_entries
  BEGIN SELECT RAISE(ABORT, 'Ledger entries cannot be changed'); END;
CREATE TRIGGER ledger_no_delete BEFORE DELETE ON ledger_entries
  BEGIN SELECT RAISE(ABORT, 'Ledger entries cannot be deleted'); END;
CREATE TRIGGER movement_no_update BEFORE UPDATE ON stock_movements
  BEGIN SELECT RAISE(ABORT, 'Stock movements cannot be changed'); END;
CREATE TRIGGER movement_no_delete BEFORE DELETE ON stock_movements
  BEGIN SELECT RAISE(ABORT, 'Stock movements cannot be deleted'); END;
`;

const V2 = `ALTER TABLE shop_profile ADD COLUMN upiId TEXT;`;

export const MIGRATIONS: string[] = [V1, V2];

export async function migrate(db: Db): Promise<void> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) {
    throw new Error('This data was saved by a newer version of the app. Please update the app.');
  }
  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.exec('BEGIN IMMEDIATE');
    try {
      await db.exec(MIGRATIONS[version]);
      await db.exec(`PRAGMA user_version = ${version + 1}`);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK').catch(() => undefined);
      throw error;
    }
  }
}
