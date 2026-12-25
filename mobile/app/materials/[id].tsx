import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Text } from '../../components/common/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassInput } from '../../components/glass/GlassInput';
import { GlassButton } from '../../components/glass/GlassButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatCurrency } from '../../components/common/AmountDisplay';
import { getErrorMessage } from '../../domain/errors';
import { api } from '../../services/api';
import { useTr } from '../../i18n/useTr';

export default function MaterialDetailScreen() {
  const tr = useTr();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [modalVisible, setModalVisible] = useState(false);
  const [newSellingRate, setNewSellingRate] = useState('');
  const [newPurchaseRate, setNewPurchaseRate] = useState('');
  const [reason, setReason] = useState('');
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // 1. Fetch Material Profile
  const {
    data: material,
    isLoading: materialLoading,
    refetch: refetchMaterial,
  } = useQuery({
    queryKey: ['materialDetail', id],
    queryFn: () => api.getMaterialById(id!),
    enabled: !!id,
  });

  // 2. Fetch Price History
  const {
    data: priceHistory = [],
    isLoading: historyLoading,
    refetch: refetchHistory,
    isRefetching,
  } = useQuery({
    queryKey: ['materialPriceHistory', id],
    queryFn: () => api.getPriceHistory(id!),
    enabled: !!id,
  });

  const onRefresh = async () => {
    await Promise.all([refetchMaterial(), refetchHistory()]);
  };

  const openUpdateModal = () => {
    if (material) {
      setNewSellingRate((material.sellingRate / 100).toString());
      setNewPurchaseRate((material.purchaseRate / 100).toString());
      setReason('');
      setUpdateError(null);
      setModalVisible(true);
    }
  };

  const handleUpdatePrice = async () => {
    const sell = parseFloat(newSellingRate) || 0;
    const buy = parseFloat(newPurchaseRate) || 0;

    if (sell <= 0 || buy <= 0) {
      setUpdateError(tr('Rates must be more than zero'));
      return;
    }

    setUpdating(true);
    setUpdateError(null);
    try {
      await api.updateMaterial(id!, {
        sellingRate: Math.round(sell * 100),
        purchaseRate: Math.round(buy * 100),
        priceChangeReason: reason.trim() || 'Manual Rate Adjustment',
      });

      setModalVisible(false);
      await onRefresh();
    } catch (err: any) {
      setUpdateError(tr(getErrorMessage(err, 'The rates were not saved')));
    } finally {
      setUpdating(false);
    }
  };

  if (materialLoading || historyLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlassHeader title={tr('Material')} />
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={Colors.primaryLight} />
        </View>
      </SafeAreaView>
    );
  }

  const isLowStock = (material?.currentStock || 0) <= (material?.minimumStockAlert || 0);

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={tr.material(material) || tr('Material')}
        subtitle={`${tr(material?.categoryName)} • ${tr(material?.defaultUnit)}`}
        showBack
        onBackPress={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor={Colors.primaryLight}
          />
        }
      >
        {/* Profile Card */}
        <GlassCard variant="highlight" style={styles.profileCard}>
          <View style={styles.topRow}>
            <View style={styles.nameCol}>
              <Text style={styles.titleText}>{material?.name}</Text>
              {material?.hindiName && (
                <Text style={styles.hindiSubtitle}>{material?.hindiName}</Text>
              )}
              <View style={styles.badgesRow}>
                <StatusBadge label={tr(material?.categoryName)} variant="info" />
                {material?.brand && (
                  <StatusBadge label={material.brand} variant="neutral" />
                )}
                {material?.sku && (
                  <StatusBadge label={`${tr('Item code')}: ${material.sku}`} variant="neutral" />
                )}
              </View>
            </View>
          </View>
        </GlassCard>

        {/* Rates & Stock Overview */}
        <View style={styles.gridRow}>
          {/* Selling Rate Card */}
          <GlassCard style={styles.metricCard}>
            <Text style={styles.metricLabel}>{tr('Selling rate')}</Text>
            <Text style={styles.sellingRateValue}>
              {formatCurrency(material?.sellingRate || 0)}
            </Text>
            <Text style={styles.metricUnit}>{tr('per')} {tr(material?.defaultUnit)}</Text>
          </GlassCard>

          {/* Purchase Rate Card */}
          <GlassCard style={styles.metricCard}>
            <Text style={styles.metricLabel}>{tr('Buying rate')}</Text>
            <Text style={styles.purchaseRateValue}>
              {formatCurrency(material?.purchaseRate || 0)}
            </Text>
            <Text style={styles.metricUnit}>{tr('per')} {tr(material?.defaultUnit)}</Text>
          </GlassCard>
        </View>

        {/* Stock Level Card */}
        <GlassCard style={styles.stockCard}>
          <View style={styles.stockRow}>
            <View>
              <Text style={styles.metricLabel}>{tr('Current stock')}</Text>
              <Text style={styles.stockNumber}>
                {material?.currentStock} {tr(material?.defaultUnit)}
              </Text>
              <Text style={styles.minAlertText}>
                {tr('Warn below:')} {material?.minimumStockAlert} {tr(material?.defaultUnit)}
              </Text>
            </View>

            <StatusBadge
              label={isLowStock ? tr('Low') : tr('In stock')}
              variant={isLowStock ? 'danger' : 'success'}
            />
          </View>
        </GlassCard>

        {/* Update Price Action Button */}
        <GlassButton
          title={tr('Change rates')}
          variant="primary"
          size="lg"
          onPress={openUpdateModal}
          style={styles.updatePriceBtn}
        />

        {/* Historical Price Audit Timeline */}
        <Text style={styles.sectionHeading}>{tr('Rate history')}</Text>
        <GlassCard style={styles.historyCard}>
          {priceHistory.length > 0 ? (
            priceHistory.map((item: any, idx: number) => {
              const dateStr = new Date(item.effectiveDate).toLocaleDateString(tr.locale, {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });

              const sellDelta = item.newSellingRate - item.oldSellingRate;

              return (
                <View
                  key={item._id}
                  style={[styles.historyRow, idx > 0 && styles.historyDivider]}
                >
                  <View style={styles.historyDateCol}>
                    <Text style={styles.historyDateText}>{dateStr}</Text>
                    <Ionicons name="time-outline" size={14} color={Colors.textMuted} />
                  </View>

                  <View style={styles.historyDescCol}>
                    <Text style={styles.historyReason}>
                      {tr(item.reason || 'Rate changed')}
                    </Text>
                    <Text style={styles.historyRateFlow}>
                      {tr('Sell:')} {formatCurrency(item.oldSellingRate)} → {formatCurrency(item.newSellingRate)}
                    </Text>
                    <Text style={styles.historyBuyRate}>
                      {tr('Buy:')} {formatCurrency(item.oldPurchaseRate)} → {formatCurrency(item.newPurchaseRate)}
                    </Text>
                  </View>

                  <View style={styles.historyDeltaCol}>
                    <Text
                      style={[
                        styles.deltaText,
                        sellDelta >= 0 ? { color: Colors.danger } : { color: Colors.success },
                      ]}
                    >
                      {sellDelta >= 0 ? `+${formatCurrency(sellDelta)}` : formatCurrency(sellDelta)}
                    </Text>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyHistory}>
              <Ionicons name="receipt-outline" size={32} color={Colors.textMuted} />
              <Text style={styles.emptyHistoryText}>{tr('No rate changes yet')}</Text>
            </View>
          )}
        </GlassCard>
      </ScrollView>

      {/* Update Rate Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <GlassCard variant="highlight" style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{tr('Change rates')}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={20} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {updateError && (
              <View style={styles.modalError}>
                <Ionicons name="alert-circle" size={16} color={Colors.danger} />
                <Text style={styles.modalErrorText}>{updateError}</Text>
              </View>
            )}

            <GlassInput
              label={`${tr('Selling rate')} (₹ / ${tr(material?.defaultUnit)})`}
              placeholder="0.00"
              keyboardType="numeric"
              prefix="₹"
              value={newSellingRate}
              onChangeText={setNewSellingRate}
            />

            <GlassInput
              label={`${tr('Buying rate')} (₹ / ${tr(material?.defaultUnit)})`}
              placeholder="0.00"
              keyboardType="numeric"
              prefix="₹"
              value={newPurchaseRate}
              onChangeText={setNewPurchaseRate}
            />

            <GlassInput
              label={tr('Reason')}
              placeholder={tr('e.g. Factory price increase, transport cost hike')}
              value={reason}
              onChangeText={setReason}
            />

            <GlassButton
              title={tr('Save rates')}
              variant="primary"
              size="lg"
              loading={updating}
              onPress={handleUpdatePrice}
              style={{ marginTop: Spacing.sm }}
            />
          </GlassCard>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { padding: Spacing.lg, paddingBottom: 60 },
  centerLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  profileCard: { padding: Spacing.lg, marginBottom: Spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  nameCol: { flex: 1 },
  titleText: { color: Colors.textPrimary, fontSize: 18, fontWeight: '700' },
  hindiSubtitle: { color: Colors.textSecondary, fontSize: 16, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  gridRow: { flexDirection: 'row', gap: Spacing.md, marginBottom: Spacing.md },
  metricCard: { flex: 1, padding: 14 },
  metricLabel: { color: Colors.textSecondary, fontSize: 14, marginBottom: 4 },
  sellingRateValue: { color: Colors.textPrimary, fontSize: 20, fontWeight: '800' },
  purchaseRateValue: { color: Colors.textSecondary, fontSize: 18, fontWeight: '700' },
  metricUnit: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  stockCard: { padding: 14, marginBottom: Spacing.md },
  stockRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stockNumber: { color: Colors.textPrimary, fontSize: 22, fontWeight: '800', marginTop: 2 },
  minAlertText: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  updatePriceBtn: { marginBottom: Spacing.lg },
  sectionHeading: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  historyCard: { padding: 0, overflow: 'hidden' },
  historyRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  historyDivider: { borderTopWidth: 1, borderTopColor: Colors.tint },
  historyDateCol: { width: 90 },
  historyDateText: { color: Colors.textSecondary, fontSize: 13, marginBottom: 2 },
  historyDescCol: { flex: 1, paddingHorizontal: 8 },
  historyReason: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  historyRateFlow: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  historyBuyRate: { color: Colors.textMuted, fontSize: 13, marginTop: 1 },
  historyDeltaCol: { alignItems: 'flex-end', minWidth: 60 },
  deltaText: { fontSize: 15, fontWeight: '700' },
  emptyHistory: { alignItems: 'center', justifyContent: 'center', paddingVertical: 32, gap: 8 },
  emptyHistoryText: { color: Colors.textMuted, fontSize: 15 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: { backgroundColor: '#FFFFFF', padding: Spacing.xl },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  modalError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dangerGlass,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: BorderRadius.md,
    padding: 8,
    marginBottom: Spacing.sm,
    gap: 6,
  },
  modalErrorText: { color: Colors.danger, fontSize: 14, flex: 1 },
});
