import type { Db } from '../database/types';
import { STOCK_VALUE_SQL } from './inventory';
import { getMoneyIn } from './payments';
import { dayRange, fromRow, Where, type DateRange } from './shared';

export interface ReportQuery {
  startDate?: string;
  endDate?: string;
}

const saleTotals = async (db: Db, range: DateRange) => {
  const where = new Where().add('isCancelled = 0').between('saleDate', range);
  return (await db.get(
    `SELECT COUNT(*) AS totalBills,
            COALESCE(SUM(subtotal), 0) AS totalSubtotal, COALESCE(SUM(discount), 0) AS totalDiscount,
            COALESCE(SUM(transportCharges), 0) AS totalTransport, COALESCE(SUM(grandTotal), 0) AS totalRevenue,
            COALESCE(SUM(amountPaid), 0) AS totalCollected, COALESCE(SUM(balanceDue), 0) AS totalDue
     FROM sales ${where}`,
    where.params
  ))!;
};

export async function getSalesSummary(db: Db, query: ReportQuery = {}) {
  const range = dayRange(query.startDate, query.endDate);
  const where = new Where().add('s.isCancelled = 0').between('s.saleDate', range);
  const materialBreakdown = await db.all(
    `SELECT i.materialId, i.materialName, i.unit, ROUND(SUM(i.quantity), 2) AS totalQuantity,
            SUM(i.lineTotal) AS totalRevenue, COUNT(DISTINCT s._id) AS billCount
     FROM sale_items i JOIN sales s ON s._id = i.saleId ${where}
     GROUP BY i.materialId, i.unit ORDER BY totalRevenue DESC`,
    where.params
  );
  return { summary: { ...(await saleTotals(db, range)) }, materialBreakdown: materialBreakdown.map(fromRow) };
}

export async function getCashFlow(db: Db, query: ReportQuery = {}) {
  const range = dayRange(query.startDate, query.endDate);
  let cashInflow = 0;
  let digitalInflow = 0;
  for (const { method, amount } of await getMoneyIn(db, range)) {
    if (method === 'CASH') cashInflow += amount;
    else digitalInflow += amount;
  }
  const bought = new Where().between('purchaseDate', range);
  const purchases = (await db.get(
    `SELECT COALESCE(SUM(amountPaid), 0) AS total,
            COALESCE(SUM(CASE WHEN paymentMethod = 'CASH' THEN amountPaid END), 0) AS cash
     FROM purchases ${bought}`,
    bought.params
  ))!;
  const spent = new Where().add('isCancelled = 0').between('date', range);
  const expenses = (await db.get(
    `SELECT COALESCE(SUM(amount), 0) AS total,
            COALESCE(SUM(CASE WHEN paymentMethod = 'CASH' THEN amount END), 0) AS cash
     FROM expenses ${spent}`,
    spent.params
  ))!;
  const totalInflow = cashInflow + digitalInflow;
  const totalOutflow = purchases.total + expenses.total;
  const cashOutflow = purchases.cash + expenses.cash;
  const digitalOutflow = totalOutflow - cashOutflow;
  return {
    inflows: { cashInflow, digitalInflow, totalInflow },
    outflows: {
      purchaseOutflow: purchases.total,
      expenseOutflow: expenses.total,
      cashOutflow,
      digitalOutflow,
      totalOutflow,
    },
    netCashFlow: totalInflow - totalOutflow,
    netCashInHand: cashInflow - cashOutflow,
    netDigitalFlow: digitalInflow - digitalOutflow,
  };
}

const percent = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 10000) / 100 : 0;

/** Cost of goods uses each material's average purchase price, or its listed rate if never bought. */
export async function getProfitLoss(db: Db, query: ReportQuery = {}) {
  const range = dayRange(query.startDate, query.endDate);
  const totals = await saleTotals(db, range);
  const sold = new Where().add('s.isCancelled = 0').between('s.saleDate', range);
  const { totalCogs } = (await db.get(
    `WITH average AS (
       SELECT materialId, ROUND(SUM(lineTotal) / SUM(quantity)) AS cost FROM purchase_items GROUP BY materialId
     )
     SELECT COALESCE(SUM(ROUND(i.quantity * COALESCE(a.cost, m.purchaseRate))), 0) AS totalCogs
     FROM sale_items i
     JOIN sales s ON s._id = i.saleId
     JOIN materials m ON m._id = i.materialId
     LEFT JOIN average a ON a.materialId = i.materialId ${sold}`,
    sold.params
  ))!;
  const spent = new Where().add('isCancelled = 0').between('date', range);
  const byCategory = await db.all(
    `SELECT category, SUM(amount) AS amount FROM expenses ${spent} GROUP BY category ORDER BY amount DESC`,
    spent.params
  );
  const totalOperatingExpenses = byCategory.reduce((sum, c) => sum + c.amount, 0);
  const grossProfit = totals.totalRevenue - totalCogs;
  const netProfit = grossProfit - totalOperatingExpenses;
  return {
    revenue: {
      totalRevenue: totals.totalRevenue,
      materialSalesSubtotal: totals.totalSubtotal,
      transportCharged: totals.totalTransport,
      discountGiven: totals.totalDiscount,
      billsCount: totals.totalBills,
    },
    cogs: { totalCogs },
    grossProfit,
    grossMarginPercent: percent(grossProfit, totals.totalRevenue),
    operatingExpenses: { totalOperatingExpenses, byCategory: byCategory.map((c) => ({ ...c })) },
    netProfit,
    netMarginPercent: percent(netProfit, totals.totalRevenue),
  };
}

export async function getStockValuation(db: Db) {
  const materials = (
    await db.all('SELECT * FROM materials WHERE isActive = 1 ORDER BY categoryName, name')
  ).map(fromRow);
  const categories = new Map<
    string,
    { category: string; itemCount: number; costValue: number; retailValue: number }
  >();
  const summary = { totalMaterials: materials.length, lowStockCount: 0, totalCostValue: 0, totalRetailValue: 0 };
  const items = materials.map((m) => {
    const stock = Math.max(0, m.currentStock);
    const costValue = Math.round(stock * m.purchaseRate);
    const retailValue = Math.round(stock * m.sellingRate);
    const isLowStock = m.currentStock <= m.minimumStockAlert;
    summary.totalCostValue += costValue;
    summary.totalRetailValue += retailValue;
    if (isLowStock) summary.lowStockCount += 1;
    const category = categories.get(m.categoryName) ?? {
      category: m.categoryName,
      itemCount: 0,
      costValue: 0,
      retailValue: 0,
    };
    category.itemCount += 1;
    category.costValue += costValue;
    category.retailValue += retailValue;
    categories.set(m.categoryName, category);
    return {
      _id: m._id,
      name: m.name,
      categoryName: m.categoryName,
      defaultUnit: m.defaultUnit,
      currentStock: m.currentStock,
      purchaseRate: m.purchaseRate,
      sellingRate: m.sellingRate,
      costValue,
      retailValue,
      isLowStock,
    };
  });
  return {
    summary: { ...summary, projectedProfit: summary.totalRetailValue - summary.totalCostValue },
    byCategory: [...categories.values()],
    items,
  };
}

function periodRange(filter: string, startDate?: string, endDate?: string): Required<DateRange> {
  const start = new Date();
  const end = new Date();
  if (filter === 'yesterday') {
    start.setDate(start.getDate() - 1);
    end.setDate(end.getDate() - 1);
  } else if (filter === 'this_week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // Weeks start on Monday
  } else if (filter === 'this_month') {
    start.setDate(1);
  }
  const custom = filter === 'custom';
  return dayRange(
    (custom && startDate) || start.toISOString(),
    (custom && endDate) || end.toISOString()
  ) as Required<DateRange>;
}

/** Everything the home screen shows, for one period. */
export async function getDashboard(db: Db, filter = 'today', startDate?: string, endDate?: string) {
  const range = periodRange(filter, startDate, endDate);
  const totals = await saleTotals(db, range);
  const received = await getMoneyIn(db, range);
  const totalCollections = received.reduce((sum, m) => sum + m.amount, 0);
  const cashAmount = received.filter((m) => m.method === 'CASH').reduce((sum, m) => sum + m.amount, 0);
  const outstanding = (await db.get(
    `SELECT COALESCE(SUM(currentBalance), 0) AS totalReceivable, COUNT(*) AS customersWithDuesCount
     FROM customers WHERE isActive = 1 AND currentBalance > 0`
  ))!;
  const stock = (await db.get(
    `SELECT ${STOCK_VALUE_SQL} AS totalAssetValue, COALESCE(SUM(currentStock <= minimumStockAlert), 0) AS lowStockCount
     FROM materials WHERE isActive = 1`
  ))!;
  const lowStockMaterials = await db.all(
    `SELECT _id AS id, name, hindiName, currentStock, defaultUnit AS unit, minimumStockAlert AS minAlert
     FROM materials WHERE isActive = 1 AND currentStock <= minimumStockAlert ORDER BY currentStock LIMIT 10`
  );
  // Bills whose goods have not all gone out, unless the stock left with the bill itself.
  const pending = (await db.get(
    `SELECT COUNT(*) AS n FROM sales
     WHERE isCancelled = 0 AND autoStockDeduction = 0 AND deliveryStatus <> 'DELIVERED'`
  ))!;
  const recentTransactions = await db.all(
    `SELECT * FROM (
       SELECT _id AS id, 'SALE' AS type, 'Bill #' || invoiceNumber AS title, customerName AS description,
              invoiceNumber AS number, customerName, NULL AS method, grandTotal AS amount, saleDate AS date, paymentStatus AS status, createdAt
       FROM sales WHERE isCancelled = 0
       UNION ALL
       SELECT _id, 'PAYMENT', 'Payment #' || paymentNumber, paymentMethod || ' • ' || customerName,
              paymentNumber, customerName, paymentMethod, amount, paymentDate, paymentMethod, createdAt
       FROM payments
     ) ORDER BY date DESC, createdAt DESC LIMIT 8`
  );
  const recentCustomers = await db.all(
    `SELECT _id AS id, name, mobile, village, currentBalance FROM customers
     WHERE isActive = 1 ORDER BY updatedAt DESC, seq DESC LIMIT 5`
  );
  return {
    period: { filter, startDate: range.start, endDate: range.end },
    sales: { totalSales: totals.totalRevenue, salesCount: totals.totalBills, creditSales: totals.totalDue },
    collections: {
      totalCollections,
      cashAmount,
      upiAmount: totalCollections - cashAmount,
      paymentsCount: received.length,
    },
    outstanding: { ...outstanding },
    inventory: { ...stock, lowStockMaterials: lowStockMaterials.map(fromRow) },
    deliveries: { pendingCount: pending.n },
    recentTransactions: recentTransactions.map(fromRow),
    recentCustomers: recentCustomers.map(fromRow),
  };
}

/** Sales for each of the last seven days, oldest first, for the home chart. */
export async function getWeekSales(db: Db): Promise<{ date: string; total: number }[]> {
  const days = [];
  for (let back = 6; back >= 0; back--) {
    const day = new Date();
    day.setDate(day.getDate() - back);
    const range = dayRange(day.toISOString(), day.toISOString());
    days.push({ date: range.start!, total: (await saleTotals(db, range)).totalRevenue });
  }
  return days;
}
