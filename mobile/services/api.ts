import { getStore } from '../database/client';
import type { Db } from '../database/types';
import * as customers from '../domain/customers';
import * as deliveries from '../domain/deliveries';
import * as expenses from '../domain/expenses';
import * as inventory from '../domain/inventory';
import * as materials from '../domain/materials';
import * as payments from '../domain/payments';
import * as purchases from '../domain/purchases';
import * as reports from '../domain/reports';
import * as sales from '../domain/sales';
import * as shop from '../domain/shop';
import { queryClient } from './queryClient';

async function read<T>(work: (db: Db) => Promise<T>): Promise<T> {
  return (await getStore()).read(work);
}

/** Saves in one transaction, then refreshes every screen that is showing data. */
async function write<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const result = await (await getStore()).write(work);
  void queryClient.invalidateQueries();
  return result;
}

/** List screens read `response.data` for the rows and `response.meta.pagination` for the count. */
const page = <T, P>(data: T, pagination: P) => ({ success: true, data, meta: { pagination } });

/** The one place screens go for data. Everything is stored on this phone. */
export const api = {
  // Shop
  getShop: () => read(shop.getShop),
  saveShop: (data: unknown) => write((db) => shop.saveShop(db, data)),
  setUpShop: (details: unknown, sells: unknown[]) => write((db) => shop.setUpShop(db, details, sells)),

  // Home
  getDashboardSummary: (filter = 'today', startDate?: string, endDate?: string) =>
    read((db) => reports.getDashboard(db, filter, startDate, endDate)),
  getWeekSales: () => read(reports.getWeekSales),

  // Customers and khata
  getCustomers: async (search?: string, filter = 'all', pageNumber = 1, limit?: number) => {
    const r = await read((db) => customers.getCustomers(db, { search, filter, page: pageNumber, limit }));
    return page(r.customers, r.pagination);
  },
  getCustomerById: (id: string) => read((db) => customers.getCustomerById(db, id)),
  createCustomer: (data: unknown) => write((db) => customers.createCustomer(db, data)),
  updateCustomer: (id: string, data: unknown) => write((db) => customers.updateCustomer(db, id, data)),
  getCustomerLedger: async (id: string, pageNumber = 1, limit?: number) => {
    const r = await read((db) => customers.getCustomerLedger(db, id, { page: pageNumber, limit }));
    return page(r.entries, r.pagination);
  },
  getCustomerSummary: (id: string) => read((db) => customers.getCustomerSummary(db, id)),
  addCustomerAdjustment: (id: string, data: unknown) => write((db) => customers.addAdjustment(db, id, data)),
  getOutstandingDues: () => read(customers.getOutstandingDues),

  // Materials
  getCategories: () => read(materials.getCategories),
  createCategory: (data: unknown) => write((db) => materials.createCategory(db, data)),
  getMaterials: async (search?: string, category?: string, lowStockOnly?: boolean) => {
    const r = await read((db) =>
      materials.getMaterials(db, {
        search,
        category: category === 'All' ? undefined : category,
        lowStockOnly,
      })
    );
    return page(r.materials, r.pagination);
  },
  getMaterialById: (id: string) => read((db) => materials.getMaterialById(db, id)),
  createMaterial: (data: unknown) => write((db) => materials.createMaterial(db, data)),
  updateMaterial: (id: string, data: unknown) => write((db) => materials.updateMaterial(db, id, data)),
  addOpeningStock: (data: unknown) => write((db) => materials.addOpeningStock(db, data)),
  getPriceHistory: (id: string) => read((db) => materials.getPriceHistory(db, id)),

  // Suppliers and purchases
  getSuppliers: () => read(purchases.getSuppliers),
  createSupplier: (data: unknown) => write((db) => purchases.createSupplier(db, data)),
  getPurchases: async (search?: string, supplierId?: string) => {
    const r = await read((db) => purchases.getPurchases(db, { search, supplierId }));
    return page(r.purchases, r.pagination);
  },
  getPurchaseById: (id: string) => read((db) => purchases.getPurchaseById(db, id)),
  createPurchase: (data: unknown) => write((db) => purchases.createPurchase(db, data)),

  // Bills and estimates
  getSales: async (query?: sales.SaleQuery) => {
    const r = await read((db) => sales.getSales(db, query));
    return page({ sales: r.sales, summary: r.summary }, r.pagination);
  },
  getSaleById: (id: string) => read((db) => sales.getSaleById(db, id)),
  createSale: (data: unknown) => write((db) => sales.createSale(db, data)),
  cancelSale: (id: string, reason: string) => write((db) => sales.cancelSale(db, id, reason)),
  getEstimates: async (query?: Parameters<typeof sales.getEstimates>[1]) => {
    const r = await read((db) => sales.getEstimates(db, query));
    return page(r.estimates, r.pagination);
  },
  getEstimateById: (id: string) => read((db) => sales.getEstimateById(db, id)),
  createEstimate: (data: unknown) => write((db) => sales.createEstimate(db, data)),
  convertEstimate: (id: string, data: unknown) => write((db) => sales.convertEstimate(db, id, data)),

  // Payments and cash book
  createPayment: (data: unknown) => write((db) => payments.createPayment(db, data)),
  getPayments: async (query?: payments.PaymentQuery) => {
    const r = await read((db) => payments.getPayments(db, query));
    return page({ payments: r.payments, summary: r.summary }, r.pagination);
  },
  getPaymentById: (id: string) => read((db) => payments.getPaymentById(db, id)),
  getCashBook: (query?: Parameters<typeof payments.getCashBook>[1]) =>
    read((db) => payments.getCashBook(db, query)),

  // Deliveries
  getDrivers: () => read(deliveries.getDrivers),
  createDriver: (data: unknown) => write((db) => deliveries.createDriver(db, data)),
  getVehicles: () => read(deliveries.getVehicles),
  createVehicle: (data: unknown) => write((db) => deliveries.createVehicle(db, data)),
  getDeliveries: async (query?: deliveries.DeliveryQuery) => {
    const r = await read((db) => deliveries.getDeliveries(db, query));
    return page(r.deliveries, r.pagination);
  },
  getDeliveryById: (id: string) => read((db) => deliveries.getDeliveryById(db, id)),
  markDelivered: (id: string) => write((db) => deliveries.markDelivered(db, id)),
  createDelivery: (data: unknown) => write((db) => deliveries.createDelivery(db, data)),

  // Expenses
  getExpenses: async (query?: expenses.ExpenseQuery) => {
    const r = await read((db) => expenses.getExpenses(db, query));
    return page({ expenses: r.expenses, summary: r.summary }, r.pagination);
  },
  createExpense: (data: unknown) => write((db) => expenses.createExpense(db, data)),
  cancelExpense: (id: string) => write((db) => expenses.cancelExpense(db, id)),

  // Reports
  getSalesSummaryReport: (query?: reports.ReportQuery) => read((db) => reports.getSalesSummary(db, query)),
  getCashFlowReport: (query?: reports.ReportQuery) => read((db) => reports.getCashFlow(db, query)),
  getProfitLossReport: (query?: reports.ReportQuery) => read((db) => reports.getProfitLoss(db, query)),
  getStockValuationReport: () => read(reports.getStockValuation),

  // Stock
  getStockOverview: () => read(inventory.getStockOverview),
  getStockMovements: async (materialId?: string, movementType?: string) => {
    const r = await read((db) => inventory.getStockMovements(db, { materialId, movementType }));
    return page(r.movements, r.pagination);
  },
  adjustStock: (data: unknown) => write((db) => inventory.adjustStock(db, data)),
};
