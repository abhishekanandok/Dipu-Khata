import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { Store } from '../database/store';
import type { Db } from '../database/types';
import * as customers from '../domain/customers';
import * as deliveries from '../domain/deliveries';
import * as documents from '../domain/documents';
import { AppError } from '../domain/errors';
import * as expenses from '../domain/expenses';
import * as inventory from '../domain/inventory';
import * as materials from '../domain/materials';
import * as payments from '../domain/payments';
import * as purchases from '../domain/purchases';
import * as reports from '../domain/reports';
import * as sales from '../domain/sales';
import * as shop from '../domain/shop';
import { billAmountToCollect, qrPath, upiLink } from '../domain/upi';
import { openTestStore } from './db';

let store: Store;
let db: Db;

beforeEach(async () => {
  ({ store, db } = await openTestStore());
});

/** Holds for every test: stored balances and stock always match their history. */
afterEach(async () => {
  for (const c of await db.all('SELECT * FROM customers')) {
    const entries = await db.all('SELECT * FROM ledger_entries WHERE customerId = ? ORDER BY seq', [c._id]);
    let balance = 0;
    for (const e of entries) {
      balance += e.debit - e.credit;
      assert.equal(e.runningBalance, balance, `running balance of ${c.name}`);
    }
    assert.equal(c.currentBalance, balance, `balance of ${c.name}`);
  }
  for (const m of await db.all('SELECT * FROM materials')) {
    const moves = await db.all('SELECT * FROM stock_movements WHERE materialId = ? ORDER BY seq', [m._id]);
    let stock = 0;
    for (const v of moves) {
      assert.equal(v.previousStock, stock, `movement chain of ${m.name}`);
      stock = v.newStock;
    }
    assert.equal(m.currentStock, stock, `stock of ${m.name}`);
  }
});

const addCustomer = async (over: object = {}) =>
  (await store.write((d) => customers.createCustomer(d, { name: 'Ramesh Yadav', mobile: '9000000001', ...over })))
    .customer;

const addMaterial = (over: object = {}) =>
  store.write((d) =>
    materials.createMaterial(d, {
      name: 'Balu',
      categoryName: 'Balu',
      defaultUnit: 'CFT',
      purchaseRate: 3000,
      sellingRate: 4500,
      currentStock: 1000,
      ...over,
    })
  );

const bill = (customer: any, material: any, quantity: number, over: object = {}) =>
  store.write((d) =>
    sales.createSale(d, {
      customerId: customer._id,
      items: [{ materialId: material._id, quantity, unit: material.defaultUnit, rate: material.sellingRate }],
      ...over,
    })
  );

const customer = (id: string) => store.read((d) => customers.getCustomerById(d, id));
const material = (id: string) => store.read((d) => materials.getMaterialById(d, id));
const cash = (amount: number) => [{ amount, method: 'CASH' }];

test('opening balance starts the khata, owed or advance', async () => {
  const owes = await addCustomer({ openingBalance: 250000 });
  const advance = await addCustomer({ openingBalance: 100000, openingBalanceType: 'PAYABLE' });
  assert.equal(owes.currentBalance, 250000);
  assert.equal(advance.currentBalance, -100000);
  const { entries } = await store.read((d) => customers.getCustomerLedger(d, owes._id));
  assert.equal(entries[0].entryType, 'OPENING_BALANCE');
});

test('adjustments move the balance both ways', async () => {
  const c = await addCustomer();
  await store.write((d) => customers.addAdjustment(d, c._id, { amount: 5000, type: 'DEBIT', description: 'Labour' }));
  await store.write((d) => customers.addAdjustment(d, c._id, { amount: 2000, type: 'CREDIT', description: 'Round off' }));
  assert.equal((await customer(c._id)).currentBalance, 3000);
});

test('customer search, filters and Hindi text; % is not a wildcard', async () => {
  await addCustomer({ openingBalance: 100 });
  await addCustomer({ name: 'सुरेश कुमार', mobile: '9000000002', village: '100% Tola' });
  const find = async (q: object) =>
    (await store.read((d) => customers.getCustomers(d, q))).customers.map((c) => c.name);
  assert.deepEqual(await find({ search: 'सुरेश' }), ['सुरेश कुमार']);
  assert.deepEqual(await find({ search: 'ramesh' }), ['Ramesh Yadav']);
  assert.deepEqual(await find({ search: '%' }), ['सुरेश कुमार']);
  assert.deepEqual(await find({ filter: 'with_dues' }), ['Ramesh Yadav']);
  assert.deepEqual(await find({ filter: 'zero_balance' }), ['सुरेश कुमार']);
});

test('estimate converts to a part-paid bill with stock and khata', async () => {
  const balu = await addMaterial();
  const cement = await addMaterial({ name: 'Cement', defaultUnit: 'BAG', sellingRate: 38000, currentStock: 200 });
  const estimate = await store.write((d) =>
    sales.createEstimate(d, {
      customerName: 'Mohan Singh',
      customerMobile: '9000000003',
      items: [
        { materialId: balu._id, quantity: 100, unit: 'CFT', rate: 4500 },
        { materialId: cement._id, quantity: 20, unit: 'BAG', rate: 38000 },
      ],
      discount: 10000,
      transportCharges: 50000,
    })
  );
  assert.match(estimate.estimateNumber, /^EST-\d{4}-0001$/);
  assert.equal(estimate.grandTotal, 1250000);

  const { sale, estimate: done } = await store.write((d) =>
    sales.convertEstimate(d, estimate._id, { payments: cash(750000), autoStockDeduction: true })
  );
  assert.match(sale.invoiceNumber, /^DK-\d{4}-0001$/);
  assert.equal(sale.paymentStatus, 'PARTIAL');
  assert.equal(sale.balanceDue, 500000);
  assert.equal(done.status, 'CONVERTED');
  assert.equal(done.convertedSaleId, sale._id);
  assert.equal(sale.customerId!.currentBalance, 500000);
  assert.equal((await material(balu._id)).currentStock, 900);
  assert.equal((await material(cement._id)).currentStock, 180);
  await assert.rejects(store.write((d) => sales.convertEstimate(d, estimate._id, {})), /already been converted/);
});

test('cancelling a bill restores balance and stock, once', async () => {
  const c = await addCustomer({ openingBalance: 500000 });
  const m = await addMaterial();
  const sale = await bill(c, m, 10, { autoStockDeduction: true, payments: cash(20000) });
  await store.write((d) => sales.cancelSale(d, sale._id, 'Wrong entry'));
  assert.equal((await customer(c._id)).currentBalance, 500000);
  assert.equal((await material(m._id)).currentStock, 1000);
  await assert.rejects(store.write((d) => sales.cancelSale(d, sale._id, 'Again please')), /already cancelled/);
});

test('cancelling an overpaid bill leaves no phantom advance', async () => {
  const c = await addCustomer();
  const sale = await bill(c, await addMaterial(), 10, { payments: cash(60000) });
  assert.equal((await customer(c._id)).currentBalance, -15000);
  await store.write((d) => sales.cancelSale(d, sale._id, 'Wrong entry'));
  assert.equal((await customer(c._id)).currentBalance, 0);
});

test('money collected later stays with the customer when the bill is cancelled', async () => {
  const c = await addCustomer();
  const sale = await bill(c, await addMaterial(), 10); // 45,000 paise
  await store.write((d) =>
    payments.createPayment(d, { customerId: c._id, amount: 30000, relatedSaleId: sale._id })
  );
  await store.write((d) => sales.cancelSale(d, sale._id, 'Order dropped'));
  assert.equal((await customer(c._id)).currentBalance, -30000);
  const book = await store.read((d) => payments.getCashBook(d));
  assert.equal(book.cashDrawer.netCashInDrawer, 30000);
});

test('a payment linked to a bill updates it and is counted once everywhere', async () => {
  const c = await addCustomer();
  const sale = await bill(c, await addMaterial(), 100, { payments: cash(50000) }); // 4,50,000 paise
  await store.write((d) =>
    payments.createPayment(d, { customerId: c._id, amount: 100000, paymentMethod: 'UPI', relatedSaleId: sale._id })
  );
  const after = await store.read((d) => sales.getSaleById(d, sale._id));
  assert.equal(after.amountPaid, 150000);
  assert.equal(after.balanceDue, 300000);
  assert.deepEqual(after.payments.map((p: any) => p.amount), [50000, 100000]);

  const book = await store.read((d) => payments.getCashBook(d));
  const flow = await store.read((d) => reports.getCashFlow(d));
  const home = await store.read((d) => reports.getDashboard(d));
  assert.equal(book.summary.totalInflow, 150000);
  assert.equal(book.cashDrawer.cashSales, 50000);
  assert.equal(book.digitalAccounts.upiCollections, 100000);
  assert.equal(flow.inflows.totalInflow, 150000);
  assert.equal(home.collections.totalCollections, 150000);
});

test('a payment cannot be linked to a cancelled bill or another customer', async () => {
  const a = await addCustomer();
  const b = await addCustomer({ name: 'Other', mobile: '9000000009' });
  const sale = await bill(a, await addMaterial(), 1);
  const pay = (id: string) =>
    store.write((d) => payments.createPayment(d, { customerId: id, amount: 100, relatedSaleId: sale._id }));
  await assert.rejects(pay(b._id), /Bill not found/);
  await store.write((d) => sales.cancelSale(d, sale._id, 'Wrong entry'));
  await assert.rejects(pay(a._id), /cancelled/);
});

test('double taps save one bill, one payment and one expense', async () => {
  const c = await addCustomer();
  const m = await addMaterial();
  const bills = await Promise.all([1, 2, 3].map(() => bill(c, m, 1, { idempotencyKey: 'sale-1' })));
  assert.equal(new Set(bills.map((b) => b.invoiceNumber)).size, 1);
  const pay = () =>
    store.write((d) => payments.createPayment(d, { customerId: c._id, amount: 500, idempotencyKey: 'pay-1' }));
  const paid = await Promise.all([pay(), pay(), pay()]);
  assert.equal(new Set(paid.map((p) => p.paymentNumber)).size, 1);
  const spend = () =>
    store.write((d) => expenses.createExpense(d, { category: 'FUEL', amount: 900, idempotencyKey: 'exp-1' }));
  await Promise.all([spend(), spend()]);
  assert.equal((await store.read((d) => expenses.getExpenses(d))).summary.totalExpenses, 900);
  assert.equal((await customer(c._id)).currentBalance, 4000);
});

test('challans in two trips take stock out and finish the bill', async () => {
  const c = await addCustomer();
  const m = await addMaterial({ currentStock: 500 });
  const sale = await bill(c, m, 300);
  assert.equal(sale.deliveryStatus, 'PENDING');
  assert.equal((await material(m._id)).currentStock, 500);
  const send = () =>
    store.write((d) =>
      deliveries.createDelivery(d, {
        saleId: sale._id,
        driverName: 'Raju',
        vehicleNumber: 'BR01GB1234',
        deliveryAddress: 'Site 4',
        items: [{ materialId: m._id, quantity: 150, unit: 'CFT' }],
      })
    );
  const first = await send();
  assert.match(first.challanNumber, /^CH-\d{4}-0001$/);
  assert.equal(first.saleId!.deliveryStatus, 'PARTIAL');
  assert.equal((await material(m._id)).currentStock, 350);
  assert.equal((await send()).saleId!.deliveryStatus, 'DELIVERED');
  assert.equal((await material(m._id)).currentStock, 200);

  // Reaching the site changes only the status, and happens once.
  const arrive = () => store.write((d) => deliveries.markDelivered(d, first._id));
  assert.equal((await arrive()).status, 'DELIVERED');
  assert.equal((await material(m._id)).currentStock, 200);
  await assert.rejects(arrive, /not on the way/);
});

test('a challan for a bill that already took stock does not take it twice', async () => {
  const c = await addCustomer();
  const m = await addMaterial();
  const sale = await bill(c, m, 100, { autoStockDeduction: true });
  await store.write((d) =>
    deliveries.createDelivery(d, {
      saleId: sale._id,
      deliveryAddress: 'Site 4',
      items: [{ materialId: m._id, quantity: 100, unit: 'CFT' }],
    })
  );
  assert.equal((await material(m._id)).currentStock, 900);
});

test('two lines of the same material need the full quantity delivered', async () => {
  const c = await addCustomer();
  const m = await addMaterial();
  const line = { materialId: m._id, quantity: 10, unit: 'CFT', rate: 4500 };
  const sale = await bill(c, m, 1, { items: [line, line] });
  const delivery = await store.write((d) =>
    deliveries.createDelivery(d, {
      saleId: sale._id,
      deliveryAddress: 'Site',
      items: [{ materialId: m._id, quantity: 10, unit: 'CFT' }],
    })
  );
  assert.equal(delivery.saleId!.deliveryStatus, 'PARTIAL');
});

test('purchase adds stock and supplier dues; damage takes stock out', async () => {
  const m = await addMaterial({ name: 'Cement', defaultUnit: 'BAG', currentStock: 20 });
  const supplier = await store.write((d) => purchases.createSupplier(d, { name: 'Gupta', mobile: '9000000004' }));
  const purchase = await store.write((d) =>
    purchases.createPurchase(d, {
      invoiceNumber: 'G-77',
      supplierId: supplier._id,
      items: [{ materialId: m._id, quantity: 100, unit: 'BAG', rate: 32000 }],
      transportCharges: 0,
      amountPaid: 1000000,
      paymentMethod: 'BANK',
    })
  );
  assert.equal(purchase.balanceDue, 2200000);
  assert.equal(purchase.paymentStatus, 'PARTIAL');
  assert.equal((await store.read((d) => purchases.getSuppliers(d)))[0].currentBalance, 2200000);
  assert.equal((await material(m._id)).currentStock, 120);
  await store.write((d) =>
    inventory.adjustStock(d, { materialId: m._id, type: 'DAMAGE', quantity: 5, reason: 'Rain' })
  );
  assert.equal((await material(m._id)).currentStock, 115);
});

test('editing a material records the stock change and the new price', async () => {
  const m = await addMaterial();
  await store.write((d) => materials.updateMaterial(d, m._id, { currentStock: 990.5, sellingRate: 4700 }));
  const { movements } = await store.read((d) => inventory.getStockMovements(d, { materialId: m._id }));
  assert.equal(movements[0].movementType, 'ADJUSTMENT_SUB');
  assert.equal(movements[0].quantity, 9.5);
  const history = await store.read((d) => materials.getPriceHistory(d, m._id));
  assert.deepEqual(history.map((h) => h.newSellingRate), [4700, 4500]);
});

test('many small sales do not drift stock', async () => {
  const c = await addCustomer();
  const m = await addMaterial({ currentStock: 1 });
  for (let i = 0; i < 10; i++) await bill(c, m, 0.1, { autoStockDeduction: true });
  assert.equal((await material(m._id)).currentStock, 0);
});

test('cash book, profit and expenses agree; cancelled bills count nowhere', async () => {
  const c = await addCustomer();
  const m = await addMaterial({ purchaseRate: 30000, sellingRate: 38000, defaultUnit: 'BAG' });
  await bill(c, m, 10, { payments: cash(200000) });
  const wrong = await bill(c, m, 5, { payments: cash(190000) });
  await store.write((d) => sales.cancelSale(d, wrong._id, 'Wrong entry'));
  await store.write((d) => expenses.createExpense(d, { category: 'FUEL', amount: 50000 }));
  await store.write((d) => expenses.createExpense(d, { category: 'LABOUR', amount: 80000, paymentMethod: 'UPI' }));

  const book = await store.read((d) => payments.getCashBook(d));
  assert.equal(book.cashDrawer.netCashInDrawer, 150000);
  assert.equal(book.summary.netCashFlow, 70000);
  const pl = await store.read((d) => reports.getProfitLoss(d));
  assert.equal(pl.revenue.totalRevenue, 380000);
  assert.equal(pl.cogs.totalCogs, 300000);
  assert.equal(pl.netProfit, -50000);
  const flow = await store.read((d) => reports.getCashFlow(d));
  assert.equal(flow.netCashFlow, 70000);
  const summary = await store.read((d) => reports.getSalesSummary(d));
  assert.equal(summary.summary.totalBills, 1);
  assert.equal(summary.materialBreakdown[0].totalQuantity, 10);
  const home = await store.read((d) => reports.getDashboard(d));
  assert.equal(home.sales.totalSales, 380000);
  assert.equal(home.sales.salesCount, 1);
  const week = await store.read((d) => reports.getWeekSales(d));
  assert.equal(week.length, 7);
  assert.equal(week[6].total, 380000);
});

test('profit uses the average purchase price', async () => {
  const c = await addCustomer();
  const m = await addMaterial({ purchaseRate: 99999 });
  const s = await store.write((d) => purchases.createSupplier(d, { name: 'Gupta', mobile: '9000000004' }));
  for (const [quantity, rate] of [[100, 2000], [300, 3000]]) {
    await store.write((d) =>
      purchases.createPurchase(d, {
        invoiceNumber: 'X',
        supplierId: s._id,
        items: [{ materialId: m._id, quantity, unit: 'CFT', rate }],
      })
    );
  }
  await bill(c, m, 10);
  assert.equal((await store.read((d) => reports.getProfitLoss(d))).cogs.totalCogs, 27500);
});

test('a day in the cash book is a local day', async () => {
  const c = await addCustomer();
  const late = new Date(2026, 2, 5, 23, 50);
  const early = new Date(2026, 2, 5, 0, 10);
  for (const at of [late, early]) {
    await store.write((d) =>
      payments.createPayment(d, { customerId: c._id, amount: 100, paymentDate: at.toISOString() })
    );
  }
  const day = (date: string) => store.read((d) => payments.getCashBook(d, { date }));
  assert.equal((await day('2026-03-05')).summary.totalInflow, 200);
  assert.equal((await day('2026-03-04')).summary.totalInflow, 0);
  assert.equal((await day('2026-03-06')).summary.totalInflow, 0);
});

test('outstanding dues are grouped by age', async () => {
  const c = await addCustomer({ openingBalance: 7000 });
  const old = new Date(Date.now() - 45 * 86_400_000).toISOString();
  await db.run('UPDATE customers SET lastTransactionDate = ? WHERE _id = ?', [old, c._id]);
  const dues = await store.read((d) => customers.getOutstandingDues(d));
  assert.equal(dues.summary.agingBrackets.bracket31To60, 7000);
  assert.equal(dues.customers[0].bracket, '31-60');
});

test('a write that fails halfway saves nothing', async () => {
  const c = await addCustomer();
  const m = await addMaterial();
  await assert.rejects(
    store.write(async (d) => {
      await sales.createSale(d, {
        customerId: c._id,
        items: [{ materialId: m._id, quantity: 5, unit: 'CFT', rate: 4500 }],
        payments: cash(1000),
        autoStockDeduction: true,
      });
      throw new Error('battery died');
    }),
    /battery died/
  );
  assert.equal((await customer(c._id)).currentBalance, 0);
  assert.equal((await material(m._id)).currentStock, 1000);
  assert.equal((await store.read((d) => sales.getSales(d))).pagination.total, 0);
  // The number was not used up, and the store still works.
  assert.match((await bill(c, m, 1)).invoiceNumber, /-0001$/);
});

test('parallel bills for one customer lose nothing', async () => {
  const c = await addCustomer();
  const m = await addMaterial();
  const all = await Promise.all(Array.from({ length: 20 }, () => bill(c, m, 1, { autoStockDeduction: true })));
  assert.equal(new Set(all.map((s) => s.invoiceNumber)).size, 20);
  assert.equal((await customer(c._id)).currentBalance, 90000);
  assert.equal((await material(m._id)).currentStock, 980);
});

test('history cannot be edited or deleted', async () => {
  await addCustomer({ openingBalance: 100 });
  await addMaterial();
  await assert.rejects(db.run('UPDATE ledger_entries SET debit = 1'), /cannot be changed/);
  await assert.rejects(db.run('DELETE FROM stock_movements'), /cannot be deleted/);
});

test('bad input is refused with a readable message', async () => {
  const c = await addCustomer();
  const m = await addMaterial();
  await assert.rejects(addCustomer({ mobile: '123' }), (e) => e instanceof AppError && /10 digits/.test(e.message));
  await assert.rejects(bill(c, m, 0), /greater than 0/);
  await assert.rejects(bill(c, m, NaN), AppError);
  await assert.rejects(bill(c, m, 1, { discount: 10000 }), /Discount cannot be more/);
  await assert.rejects(store.write((d) => materials.createCategory(d, { name: 'balu' })), /already exists/);
});

test('printed bill shows the real shop, leaves out blanks and escapes names', async () => {
  const profile = await store.write((d) => shop.saveShop(d, { name: 'Sharma & Sons', mobile: '9000000005' }));
  const c = await addCustomer({ name: '<b>Ramesh</b>' });
  const sale = await bill(c, await addMaterial(), 10);
  const html = documents.generateInvoiceHtml(sale, profile);
  assert.ok(html.includes('Sharma &amp; Sons'));
  assert.ok(html.includes('9000000005'));
  assert.ok(html.includes('&lt;b&gt;Ramesh'));
  assert.ok(!html.includes('GSTIN'));
  assert.ok(!html.includes('XXXXX'));
  assert.ok(html.includes('Four Hundred Fifty Rupees Only'));
  assert.equal(documents.formatPaise(-12500), '-₹125');
  assert.equal(documents.formatPaise(1234567850), '₹1,23,45,678.50');
});

test('shop details can be saved again and are checked', async () => {
  assert.equal(await store.read(shop.getShop), null);
  await store.write((d) => shop.saveShop(d, { name: 'Old name', gstin: '10abcde1234f1z5' }));
  const saved = await store.write((d) => shop.saveShop(d, { name: 'New name', language: 'hi' }));
  assert.deepEqual(saved, { name: 'New name', language: 'hi' });
  await assert.rejects(store.write((d) => shop.saveShop(d, { name: 'Shop', gstin: '123' })), /GSTIN/);
});

test('first setup saves the shop and its materials together, or nothing', async () => {
  const balu = { name: 'Balu', categoryName: 'Balu', purchaseRate: 0, sellingRate: 0 };
  await assert.rejects(store.write((d) => shop.setUpShop(d, { name: 'Shop' }, [balu, { ...balu, name: 'x' }])), AppError);
  assert.equal(await store.read(shop.getShop), null);
  assert.equal((await db.all('SELECT * FROM materials')).length, 0);

  await store.write((d) => shop.setUpShop(d, { name: 'Shop', language: 'hi' }, [balu]));
  assert.equal((await store.read(shop.getShop))?.language, 'hi');
  assert.equal((await db.all('SELECT * FROM materials')).length, 1);
});

test('opening stock sets stock and rates for several materials at once', async () => {
  const blank = { currentStock: 0, purchaseRate: 0, sellingRate: 0 };
  const a = await addMaterial(blank);
  const b = await addMaterial({ ...blank, name: 'Gitti' });
  await store.write((d) =>
    materials.addOpeningStock(d, [
      { materialId: a._id, quantity: 850.5, purchaseRate: 3000, sellingRate: 4500 },
      { materialId: b._id, quantity: 0, sellingRate: 6000 },
    ])
  );
  const [balu, gitti] = [await materials.getMaterialById(db, a._id), await materials.getMaterialById(db, b._id)];
  assert.equal(balu.currentStock, 850.5);
  assert.equal(balu.purchaseRate, 3000);
  assert.equal(gitti.currentStock, 0);
  assert.equal(gitti.sellingRate, 6000);
  await assert.rejects(store.write((d) => materials.addOpeningStock(d, [{ materialId: a._id, quantity: NaN }])), AppError);
});

test('payment QR names the shop and asks for what is really due', async () => {
  await assert.rejects(store.write((d) => shop.saveShop(d, { name: 'Shop', upiId: 'not an id' })), /UPI ID/);
  const profile = await store.write((d) => shop.saveShop(d, { name: 'Sharma & Sons', upiId: ' shop.test@okbank ' }));
  assert.equal(
    upiLink(profile, 150050, 'Bill DK-1'),
    'upi://pay?pa=shop.test@okbank&pn=Sharma%20%26%20Sons&am=1500.50&cu=INR&tn=Bill%20DK-1'
  );
  assert.equal(upiLink(profile), 'upi://pay?pa=shop.test@okbank&pn=Sharma%20%26%20Sons&cu=INR');
  assert.ok(qrPath(upiLink(profile)).path.startsWith('M4 4h1v1h-1z'));

  const c = await addCustomer();
  const sold = await bill(c, await addMaterial(), 10);
  const read = () => store.read((d) => sales.getSaleById(d, sold._id));
  assert.equal(billAmountToCollect(await read()), sold.grandTotal);
  assert.ok(documents.generateInvoiceHtml(await read(), profile).includes('Scan to pay'));

  // Paid into the khata without naming the bill: only the rest may be asked for.
  await store.write((d) => payments.createPayment(d, { customerId: c._id, amount: 10000 }));
  assert.equal(billAmountToCollect(await read()), sold.grandTotal - 10000);

  const pay = { customerId: c._id, relatedSaleId: sold._id, amount: sold.grandTotal - 10000, paymentMethod: 'UPI', idempotencyKey: 'qr-1' };
  await store.write((d) => payments.createPayment(d, pay));
  await store.write((d) => payments.createPayment(d, pay));
  const after = await read();
  assert.equal(after.amountPaid, sold.grandTotal - 10000);
  assert.equal(billAmountToCollect(after), 0);
  assert.ok(!documents.generateInvoiceHtml(after, profile).includes('Scan to pay'));
});
