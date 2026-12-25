import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Text } from '../../components/common/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassButton } from '../../components/glass/GlassButton';
import { GlassInput } from '../../components/glass/GlassInput';
import { AmountDisplay, formatCurrency } from '../../components/common/AmountDisplay';
import { StatusBadge } from '../../components/common/StatusBadge';
import { getErrorMessage } from '../../domain/errors';
import { useShop } from '../../hooks/useShop';
import { api } from '../../services/api';
import { PrintService } from '../../services/printService';
import { useTr } from '../../i18n/useTr';

export default function EstimateDetailScreen() {
  const tr = useTr();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const shopName = useShop()?.name;

  // Convert Modal State
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [cashPaidRupees, setCashPaidRupees] = useState('0');
  const [upiPaidRupees, setUpiPaidRupees] = useState('0');
  const [converting, setConverting] = useState(false);

  const {
    data: estimate,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['estimate', id],
    queryFn: () => api.getEstimateById(id as string),
    enabled: !!id,
  });

  if (isLoading || !estimate) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlassHeader title={tr('Estimate')} showBack onBackPress={() => router.back()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{tr('Loading...')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isConverted = estimate.status === 'CONVERTED';

  const handleWhatsAppShare = () => {
    const itemsLines = (estimate.items || [])
      .map(
        (i: any) =>
          `• ${tr(i.materialName)}: ${i.quantity} ${tr(i.unit)} @ ${formatCurrency(i.rate)} = ${formatCurrency(i.lineTotal)}`
      )
      .join('\n');

    const msg = `*${shopName}*\n` +
      `📋 *${tr('Estimate')}: #${estimate.estimateNumber}*\n` +
      `📅 ${tr('Date')}: ${new Date(estimate.estimateDate).toLocaleDateString(tr.locale)}\n` +
      `👤 ${tr('Customer')}: ${estimate.customerName} (${estimate.customerMobile})\n\n` +
      `*${tr('Materials')}:*\n${itemsLines}\n\n` +
      `*${tr('Estimate total')}: ${formatCurrency(estimate.grandTotal)}*\n\n` +
      tr('These rates are valid for 7 days. 🙏');

    const cleanMobile = estimate.customerMobile?.replace(/\D/g, '') || '';
    const phone = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
    Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`);
  };

  const handleConvert = async () => {
    setConverting(true);
    try {
      const payments = [];
      const cash = parseFloat(cashPaidRupees) || 0;
      const upi = parseFloat(upiPaidRupees) || 0;
      if (cash > 0) payments.push({ amount: Math.round(cash * 100), method: 'CASH' });
      if (upi > 0) payments.push({ amount: Math.round(upi * 100), method: 'UPI' });

      const res = await api.convertEstimate(id as string, {
        payments,
        autoStockDeduction: true,
      });

      setShowConvertModal(false);
      await refetch();
      router.replace(`/sales/${res.sale._id}`);
    } catch (err: any) {
      Alert.alert(tr('Not saved'), tr(getErrorMessage(err, 'The bill was not made')));
    } finally {
      setConverting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={`${tr('Estimate')} #${estimate.estimateNumber}`}
        showBack
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.container}>
        {/* Status Card */}
        <GlassCard style={styles.sectionCard}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.estimateTitle}>#{estimate.estimateNumber}</Text>
              <Text style={styles.estimateDate}>
                {new Date(estimate.estimateDate).toLocaleDateString(tr.locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </View>
            <StatusBadge
              status={isConverted ? 'COMPLETED' : 'PENDING'}
              label={isConverted ? tr('Bill made') : tr(estimate.status)}
            />
          </View>
        </GlassCard>

        {/* Customer Card */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Customer')}</Text>
          <Text style={styles.customerName}>{estimate.customerName}</Text>
          <Text style={styles.customerMobile}>{estimate.customerMobile}</Text>
          {estimate.village && <Text style={styles.customerVillage}>📍 {estimate.village}</Text>}
        </GlassCard>

        {/* Itemized Table */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Materials')} ({estimate.items?.length || 0})</Text>
          {(estimate.items || []).map((item: any, idx: number) => (
            <View key={idx} style={styles.itemRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{tr(item.materialName)}</Text>
                <Text style={styles.itemMeta}>
                  {item.quantity} {tr(item.unit)} × {formatCurrency(item.rate)}
                </Text>
              </View>
              <Text style={styles.itemLineTotal}>{formatCurrency(item.lineTotal)}</Text>
            </View>
          ))}
        </GlassCard>

        {/* Financials */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Total')}</Text>
          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>{tr('Subtotal')}</Text>
            <Text style={styles.calcValue}>{formatCurrency(estimate.subtotal)}</Text>
          </View>
          {estimate.transportCharges > 0 && (
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>{tr('Transport')}</Text>
              <Text style={styles.calcValue}>{formatCurrency(estimate.transportCharges)}</Text>
            </View>
          )}
          {estimate.discount > 0 && (
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>{tr('Discount')}</Text>
              <Text style={[styles.calcValue, { color: Colors.success }]}>
                -{formatCurrency(estimate.discount)}
              </Text>
            </View>
          )}
          <View style={[styles.calcRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>{tr('Estimate total')}</Text>
            <AmountDisplay amount={estimate.grandTotal} size="lg" />
          </View>
        </GlassCard>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          {!isConverted ? (
            <GlassButton
              title={tr('Make bill')}
              variant="primary"
              size="lg"
              icon={<Ionicons name="receipt-outline" size={20} color={Colors.onGold} />}
              onPress={() => setShowConvertModal(true)}
              style={styles.actionBtn}
            />
          ) : (
            <GlassButton
              title={tr('Open the bill')}
              variant="secondary"
              size="md"
              onPress={() => router.push(`/sales/${estimate.convertedSaleId}`)}
              style={styles.actionBtn}
            />
          )}

          <GlassButton
            title={tr('Share PDF')}
            variant="secondary"
            size="md"
            icon={<Ionicons name="document-text-outline" size={18} color={Colors.textPrimary} />}
            onPress={() => PrintService.printEstimate(id as string, 'share')}
            style={styles.actionBtn}
          />

          <GlassButton
            title={tr('Send on WhatsApp')}
            variant="secondary"
            size="md"
            icon={<Ionicons name="logo-whatsapp" size={18} color={Colors.success} />}
            onPress={handleWhatsAppShare}
            style={styles.actionBtn}
          />
        </View>
      </ScrollView>

      {/* Convert to Bill Modal */}
      {showConvertModal && (
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{tr('Make bill')}</Text>
              <TouchableOpacity onPress={() => setShowConvertModal(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              {tr('Total bill:')} {formatCurrency(estimate.grandTotal)}
            </Text>

            <GlassInput
              label={tr('Cash paid (₹)')}
              placeholder="0"
              value={cashPaidRupees}
              onChangeText={setCashPaidRupees}
              keyboardType="decimal-pad"
            />
            <GlassInput
              label={tr('UPI paid (₹)')}
              placeholder="0"
              value={upiPaidRupees}
              onChangeText={setUpiPaidRupees}
              keyboardType="decimal-pad"
            />

            <View style={styles.modalActions}>
              <GlassButton
                title={tr('Cancel')}
                variant="secondary"
                size="md"
                onPress={() => setShowConvertModal(false)}
                style={{ flex: 1 }}
              />
              <GlassButton
                title={tr('Make bill')}
                variant="primary"
                size="md"
                loading={converting}
                onPress={handleConvert}
                style={{ flex: 1 }}
              />
            </View>
          </GlassCard>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { padding: Spacing.md, paddingBottom: 60 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: Colors.textSecondary, marginTop: Spacing.md, fontSize: 16 },
  sectionCard: { padding: Spacing.md, marginBottom: Spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  estimateTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '700' },
  estimateDate: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  customerName: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  customerMobile: { color: Colors.textSecondary, fontSize: 15, marginTop: 2 },
  customerVillage: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
  },
  itemName: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  itemMeta: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  itemLineTotal: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700' },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  calcLabel: { color: Colors.textSecondary, fontSize: 15 },
  calcValue: { color: Colors.textPrimary, fontSize: 16, fontWeight: '600' },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceBorder,
    paddingTop: Spacing.sm,
    marginTop: Spacing.xs,
  },
  grandTotalLabel: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  actionsContainer: { gap: Spacing.sm, marginTop: Spacing.sm },
  actionBtn: { width: '100%' },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: { backgroundColor: '#FFFFFF', width: '100%', padding: Spacing.lg },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  modalTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  modalSubtitle: { color: Colors.primaryLight, fontSize: 16, fontWeight: '700', marginBottom: Spacing.md },
  modalActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
});
