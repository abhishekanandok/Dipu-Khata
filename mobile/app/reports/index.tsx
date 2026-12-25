import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Text } from '../../components/common/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassCard } from '../../components/glass/GlassCard';
import { formatCurrency } from '../../components/common/AmountDisplay';
import { api } from '../../services/api';
import { useTr } from '../../i18n/useTr';

type ReportTab = 'PL' | 'SALES' | 'CASHFLOW' | 'STOCK';
type DatePreset = 'TODAY' | 'WEEK' | 'MONTH' | 'ALL';

export default function FinancialReportsScreen() {
  const tr = useTr();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ReportTab>('PL');
  const [datePreset, setDatePreset] = useState<DatePreset>('MONTH');

  const dateParams = useMemo(() => {
    const now = new Date();
    const endDate = now.toISOString().split('T')[0];

    if (datePreset === 'ALL') return {};
    if (datePreset === 'TODAY') return { startDate: endDate, endDate };
    if (datePreset === 'WEEK') {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      return { startDate: d.toISOString().split('T')[0], endDate };
    }
    // MONTH
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: firstDay.toISOString().split('T')[0], endDate };
  }, [datePreset]);

  const plQuery = useQuery({
    queryKey: ['reportPL', dateParams],
    queryFn: () => api.getProfitLossReport(dateParams),
    enabled: activeTab === 'PL',
  });

  const salesQuery = useQuery({
    queryKey: ['reportSales', dateParams],
    queryFn: () => api.getSalesSummaryReport(dateParams),
    enabled: activeTab === 'SALES',
  });

  const cashFlowQuery = useQuery({
    queryKey: ['reportCashFlow', dateParams],
    queryFn: () => api.getCashFlowReport(dateParams),
    enabled: activeTab === 'CASHFLOW',
  });

  const stockQuery = useQuery({
    queryKey: ['reportStock'],
    queryFn: api.getStockValuationReport,
    enabled: activeTab === 'STOCK',
  });

  const isLoading =
    (activeTab === 'PL' && plQuery.isLoading) ||
    (activeTab === 'SALES' && salesQuery.isLoading) ||
    (activeTab === 'CASHFLOW' && cashFlowQuery.isLoading) ||
    (activeTab === 'STOCK' && stockQuery.isLoading);

  const handleRefresh = () => {
    if (activeTab === 'PL') plQuery.refetch();
    else if (activeTab === 'SALES') salesQuery.refetch();
    else if (activeTab === 'CASHFLOW') cashFlowQuery.refetch();
    else stockQuery.refetch();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={tr('Reports')}
        showBack
        onBackPress={() => router.back()}
      />

      <View style={styles.container}>
        {/* Report Type Tabs */}
        <View style={styles.tabsRow}>
          {(
            [
              { id: 'PL', label: tr('Profit') },
              { id: 'SALES', label: tr('Sales') },
              { id: 'CASHFLOW', label: tr('Cash flow') },
              { id: 'STOCK', label: tr('Stock value') },
            ] as const
          ).map((t) => (
            <TouchableOpacity
              key={t.id}
              onPress={() => setActiveTab(t.id)}
              style={[styles.tabBtn, activeTab === t.id && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, activeTab === t.id && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Date Filter Pills (not shown for Stock Valuation) */}
        {activeTab !== 'STOCK' && (
          <View style={styles.dateRow}>
            {(
              [
                { id: 'TODAY', label: tr('Today') },
                { id: 'WEEK', label: tr('7 days') },
                { id: 'MONTH', label: tr('This month') },
                { id: 'ALL', label: tr('All time') },
              ] as const
            ).map((d) => (
              <TouchableOpacity
                key={d.id}
                onPress={() => setDatePreset(d.id)}
                style={[styles.dateChip, datePreset === d.id && styles.dateChipActive]}
              >
                <Text style={[styles.dateChipText, datePreset === d.id && styles.dateChipTextActive]}>
                  {d.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={false} onRefresh={handleRefresh} tintColor={Colors.primary} />
          }
        >
          {isLoading ? (
            <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
          ) : (
            <View>
              {/* TAB 1: PROFIT & LOSS */}
              {activeTab === 'PL' && plQuery.data && (
                <View>
                  <GlassCard variant="highlight" style={styles.heroCard}>
                    <Text style={styles.heroLabel}>{tr('Profit')}</Text>
                    <Text
                      style={[
                        styles.heroValue,
                        { color: plQuery.data.netProfit >= 0 ? Colors.success : Colors.danger },
                      ]}
                    >
                      {formatCurrency(plQuery.data.netProfit)}
                    </Text>
                    <Text style={styles.heroSub}>
                      {tr('Net margin:')} {plQuery.data.netMarginPercent}% • {tr('Gross margin:')}{' '}
                      {plQuery.data.grossMarginPercent}%
                    </Text>
                  </GlassCard>

                  <GlassCard style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{tr('How profit is made')}</Text>
                    <View style={styles.row}>
                      <Text style={styles.rowLabel}>{tr('Total sales')} ({plQuery.data.revenue.billsCount} {tr(plQuery.data.revenue.billsCount === 1 ? 'bill' : 'bills')})</Text>
                      <Text style={styles.rowVal}>{formatCurrency(plQuery.data.revenue.totalRevenue)}</Text>
                    </View>
                    <View style={styles.row}>
                      <Text style={styles.rowLabel}>{tr('Cost of goods sold')}</Text>
                      <Text style={[styles.rowVal, { color: Colors.danger }]}>
                        -{formatCurrency(plQuery.data.cogs.totalCogs)}
                      </Text>
                    </View>
                    <View style={[styles.row, styles.dividerRow]}>
                      <Text style={styles.rowLabelBold}>{tr('Gross profit')}</Text>
                      <Text style={[styles.rowValBold, { color: Colors.primaryLight }]}>
                        {formatCurrency(plQuery.data.grossProfit)}
                      </Text>
                    </View>
                    <View style={styles.row}>
                      <Text style={styles.rowLabel}>{tr('Expenses')}</Text>
                      <Text style={[styles.rowVal, { color: Colors.danger }]}>
                        -{formatCurrency(plQuery.data.operatingExpenses.totalOperatingExpenses)}
                      </Text>
                    </View>
                  </GlassCard>

                  {plQuery.data.operatingExpenses.byCategory.length > 0 && (
                    <GlassCard style={styles.sectionCard}>
                      <Text style={styles.sectionTitle}>{tr('Expenses by category')}</Text>
                      {plQuery.data.operatingExpenses.byCategory.map((c: any) => (
                        <View key={tr(c.category)} style={styles.row}>
                          <Text style={styles.rowLabel}>{tr(c.category)}</Text>
                          <Text style={styles.rowVal}>{formatCurrency(c.amount)}</Text>
                        </View>
                      ))}
                    </GlassCard>
                  )}
                </View>
              )}

              {/* TAB 2: SALES & MATERIAL VOLUME */}
              {activeTab === 'SALES' && salesQuery.data && (
                <View>
                  <GlassCard variant="highlight" style={styles.heroCard}>
                    <Text style={styles.heroLabel}>
                      {tr('Total sales')} ({salesQuery.data.summary.totalBills} {tr(salesQuery.data.summary.totalBills === 1 ? 'bill' : 'bills')})
                    </Text>
                    <Text style={styles.heroValue}>
                      {formatCurrency(salesQuery.data.summary.totalRevenue)}
                    </Text>
                    <Text style={styles.heroSub}>
                      {tr('Collected:')} {formatCurrency(salesQuery.data.summary.totalCollected)} • {tr('Due:')}{' '}
                      {formatCurrency(salesQuery.data.summary.totalDue)}
                    </Text>
                  </GlassCard>

                  <GlassCard style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{tr('Sales by material')}</Text>
                    {salesQuery.data.materialBreakdown.length === 0 ? (
                      <Text style={styles.emptyText}>{tr('No material sales in this period.')}</Text>
                    ) : (
                      salesQuery.data.materialBreakdown.map((m: any, idx: number) => (
                        <View key={idx} style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowLabelBold}>{tr(m.materialName)}</Text>
                            <Text style={styles.rowSub}>
                              {m.totalQuantity} {tr(m.unit)} {tr('sold')} ({m.billCount} {tr(m.billCount === 1 ? 'bill' : 'bills')})
                            </Text>
                          </View>
                          <Text style={styles.rowValBold}>{formatCurrency(m.totalRevenue)}</Text>
                        </View>
                      ))
                    )}
                  </GlassCard>
                </View>
              )}

              {/* TAB 3: CASH FLOW */}
              {activeTab === 'CASHFLOW' && cashFlowQuery.data && (
                <View>
                  <GlassCard variant="highlight" style={styles.heroCard}>
                    <Text style={styles.heroLabel}>{tr('Money in minus money out')}</Text>
                    <Text
                      style={[
                        styles.heroValue,
                        {
                          color:
                            cashFlowQuery.data.netCashFlow >= 0 ? Colors.success : Colors.danger,
                        },
                      ]}
                    >
                      {formatCurrency(cashFlowQuery.data.netCashFlow)}
                    </Text>
                    <Text style={styles.heroSub}>
                      {tr('Cash in hand:')} {formatCurrency(cashFlowQuery.data.netCashInHand)} • {tr('Digital:')}{' '}
                      {formatCurrency(cashFlowQuery.data.netDigitalFlow)}
                    </Text>
                  </GlassCard>

                  <GlassCard style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{tr('Money in and out')}</Text>
                    <View style={styles.row}>
                      <Text style={styles.rowLabel}>{tr('Cash received')}</Text>
                      <Text style={[styles.rowVal, { color: Colors.success }]}>
                        +{formatCurrency(cashFlowQuery.data.inflows.cashInflow)}
                      </Text>
                    </View>
                    <View style={styles.row}>
                      <Text style={styles.rowLabel}>{tr('UPI and bank received')}</Text>
                      <Text style={[styles.rowVal, { color: Colors.info }]}>
                        +{formatCurrency(cashFlowQuery.data.inflows.digitalInflow)}
                      </Text>
                    </View>
                    <View style={[styles.row, styles.dividerRow]}>
                      <Text style={styles.rowLabel}>{tr('Paid for purchases')}</Text>
                      <Text style={[styles.rowVal, { color: Colors.danger }]}>
                        -{formatCurrency(cashFlowQuery.data.outflows.purchaseOutflow)}
                      </Text>
                    </View>
                    <View style={styles.row}>
                      <Text style={styles.rowLabel}>{tr('Paid for expenses')}</Text>
                      <Text style={[styles.rowVal, { color: Colors.danger }]}>
                        -{formatCurrency(cashFlowQuery.data.outflows.expenseOutflow)}
                      </Text>
                    </View>
                  </GlassCard>
                </View>
              )}

              {/* TAB 4: STOCK VALUATION */}
              {activeTab === 'STOCK' && stockQuery.data && (
                <View>
                  <GlassCard variant="highlight" style={styles.heroCard}>
                    <Text style={styles.heroLabel}>{tr('Stock value at selling rate')}</Text>
                    <Text style={styles.heroValue}>
                      {formatCurrency(stockQuery.data.summary.totalRetailValue)}
                    </Text>
                    <Text style={styles.heroSub}>
                      {tr('Cost value:')} {formatCurrency(stockQuery.data.summary.totalCostValue)} • {tr('Projected profit:')} {formatCurrency(stockQuery.data.summary.projectedProfit)}
                    </Text>
                  </GlassCard>

                  <GlassCard style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>{tr('Value by category')}</Text>
                    {stockQuery.data.byCategory.map((cat: any) => (
                      <View key={tr(cat.category)} style={styles.row}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowLabelBold}>{tr(cat.category)}</Text>
                          <Text style={styles.rowSub}>
                            {tr('Materials')}: {cat.itemCount} • {tr('Cost value:')} {formatCurrency(cat.costValue)}
                          </Text>
                        </View>
                        <Text style={styles.rowValBold}>{formatCurrency(cat.retailValue)}</Text>
                      </View>
                    ))}
                  </GlassCard>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, paddingHorizontal: Spacing.md },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderColor: Colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: 4,
    marginTop: Spacing.sm,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
  },
  tabBtnActive: { backgroundColor: Colors.primaryGlass },
  tabText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: Colors.primaryLight, fontWeight: '700' },
  dateRow: { flexDirection: 'row', gap: Spacing.xs, marginTop: Spacing.sm },
  dateChip: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderColor: Colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.full,
  },
  dateChipActive: { backgroundColor: Colors.primaryGlass, borderColor: Colors.primary },
  dateChipText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500' },
  dateChipTextActive: { color: Colors.primaryLight, fontWeight: '700' },
  scrollContent: { paddingTop: Spacing.md, paddingBottom: 60 },
  heroCard: { padding: Spacing.lg, alignItems: 'center', marginBottom: Spacing.md },
  heroLabel: { color: Colors.textSecondary, fontSize: 14, fontWeight: '600', },
  heroValue: { color: Colors.textPrimary, fontSize: 28, fontWeight: '800', marginVertical: 4 },
  heroSub: { color: Colors.textMuted, fontSize: 14, textAlign: 'center' },
  sectionCard: { padding: Spacing.md, marginBottom: Spacing.md },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  dividerRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceBorder,
    marginTop: 4,
    paddingTop: 8,
  },
  rowLabel: { color: Colors.textSecondary, fontSize: 15 },
  rowLabelBold: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowSub: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  rowVal: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  rowValBold: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700' },
  emptyText: { color: Colors.textMuted, fontSize: 15, textAlign: 'center', paddingVertical: 12 },
});
