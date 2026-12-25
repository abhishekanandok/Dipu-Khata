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
import { PayQr } from '../../components/common/PayQr';
import { useTr } from '../../i18n/useTr';
import { billAmountToCollect } from '../../domain/upi';

export default function SaleDetailScreen() {
  const tr = useTr();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const shop = useShop();
  const shopName = shop?.name;

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  const {
    data: sale,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['sale', id],
    queryFn: () => api.getSaleById(id as string),
    enabled: !!id,
  });

  if (isLoading || !sale) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlassHeader title={tr('Bill')} showBack onBackPress={() => router.back()} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{tr('Loading...')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isPaid = sale.paymentStatus === 'PAID';
  const isPartial = sale.paymentStatus === 'PARTIAL';
  const isCancelled = sale.isCancelled;

  // Handlers
  const handleCall = () => {
    if (sale.customerMobile) {
      Linking.openURL(`tel:${sale.customerMobile}`);
    }
  };

  const handleWhatsAppShare = () => {
    const itemsLines = (sale.items || [])
      .map(
        (i: any) =>
          `• ${tr(i.materialName)}: ${i.quantity} ${tr(i.unit)} @ ${formatCurrency(i.rate)} = ${formatCurrency(i.lineTotal)}`
      )
      .join('\n');

    const msg = `*${shopName}*\n` +
      `🧾 *${tr('Bill')}: #${sale.invoiceNumber}*\n` +
      `📅 ${tr('Date')}: ${new Date(sale.saleDate).toLocaleDateString(tr.locale)}\n` +
      `👤 ${tr('Customer')}: ${sale.customerName} (${sale.customerMobile})\n\n` +
      `*${tr('Materials')}:*\n${itemsLines}\n\n` +
      `${tr('Grand total')}: ${formatCurrency(sale.grandTotal)}\n` +
      `${tr('Paid')}: ${formatCurrency(sale.amountPaid)}\n` +
      `*${tr('Balance due')}: ${formatCurrency(sale.balanceDue)}*\n\n` +
      tr('Thank you! 🙏');

    const cleanMobile = sale.customerMobile?.replace(/\D/g, '') || '';
    const phone = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
    Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`);
  };

  const handleCancelSale = async () => {
    if (!cancelReason.trim()) {
      Alert.alert(tr('Please check'), tr('Please write a reason'));
      return;
    }

    setCancelling(true);
    try {
      await api.cancelSale(id as string, cancelReason.trim());
      setShowCancelModal(false);
      await refetch();
      Alert.alert(tr('Bill cancelled'), tr('The khata and stock have been put back.'));
    } catch (err: any) {
      Alert.alert(tr('Not saved'), tr(getErrorMessage(err, 'The bill was not cancelled')));
    } finally {
      setCancelling(false);
    }
  };

  const toCollect = billAmountToCollect(sale);

  const saveUpiPayment = async () => {
    setSavingPayment(true);
    try {
      await api.createPayment({
        customerId: sale.customerId?._id ?? sale.customerId,
        relatedSaleId: sale._id,
        amount: toCollect,
        paymentMethod: 'UPI',
        // The same QR can only be saved once.
        idempotencyKey: `qr-${sale._id}-${sale.amountPaid}`,
      });
      setShowQr(false);
    } catch (err) {
      Alert.alert(tr('Not saved'), tr(getErrorMessage(err, 'The payment was not saved')));
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={`${tr('Bill')} #${sale.invoiceNumber}`}
        subtitle={
          new Date(sale.saleDate).toLocaleDateString(tr.locale, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        }
        showBack
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.container}>
        {/* Cancellation Notice Banner */}
        {isCancelled && (
          <GlassCard variant="danger" style={styles.cancelledBanner}>
            <View style={styles.cancelledHeader}>
              <Ionicons name="close-circle" size={24} color={Colors.danger} />
              <Text style={styles.cancelledTitle}>{tr('Bill cancelled')}</Text>
            </View>
            <Text style={styles.cancelledReason}>
              {tr('Reason:')} {sale.cancelReason || tr('No reason given')}
            </Text>
            {sale.cancelledAt && (
              <Text style={styles.cancelledDate}>
                {tr('On:')} {new Date(sale.cancelledAt).toLocaleString('en-IN')}
              </Text>
            )}
          </GlassCard>
        )}

        {/* Invoice Summary Header Card */}
        <GlassCard style={styles.sectionCard}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.invoiceTitle}>#{sale.invoiceNumber}</Text>
              <Text style={styles.invoiceSubtitle}></Text>
            </View>
            <StatusBadge
              status={
                isCancelled
                  ? 'CANCELLED'
                  : isPaid
                  ? 'COMPLETED'
                  : isPartial
                  ? 'PARTIAL'
                  : 'PENDING'
              }
              label={
                isCancelled
                  ? tr('Cancelled')
                  : isPaid
                  ? tr('Paid')
                  : isPartial
                  ? tr('Partial')
                  : tr('Unpaid')
              }
            />
          </View>
        </GlassCard>

        {/* Customer Information Card */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Customer')}</Text>
          <View style={styles.customerBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{sale.customerName}</Text>
              <Text style={styles.customerMobile}>{sale.customerMobile}</Text>
              {sale.customerId?.village && (
                <Text style={styles.customerVillage}>📍 {sale.customerId.village}</Text>
              )}
            </View>
            <View style={styles.customerActions}>
              <TouchableOpacity onPress={handleCall} style={styles.iconCircle}>
                <Ionicons name="call" size={18} color={Colors.primaryLight} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleWhatsAppShare} style={styles.iconCircle}>
                <Ionicons name="logo-whatsapp" size={18} color={Colors.success} />
              </TouchableOpacity>
            </View>
          </View>
        </GlassCard>

        {/* Itemized Line Items */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Materials')} ({sale.items?.length || 0})</Text>
          {(sale.items || []).map((item: any, idx: number) => (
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

        {/* Billing Calculations */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Total')}</Text>
          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>{tr('Subtotal')}</Text>
            <Text style={styles.calcValue}>{formatCurrency(sale.subtotal)}</Text>
          </View>
          {sale.transportCharges > 0 && (
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>{tr('Transport')}</Text>
              <Text style={styles.calcValue}>{formatCurrency(sale.transportCharges)}</Text>
            </View>
          )}
          {sale.discount > 0 && (
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>{tr('Discount')}</Text>
              <Text style={[styles.calcValue, { color: Colors.success }]}>
                -{formatCurrency(sale.discount)}
              </Text>
            </View>
          )}
          <View style={[styles.calcRow, styles.grandTotalRow]}>
            <Text style={styles.grandTotalLabel}>{tr('Grand total')}</Text>
            <AmountDisplay amount={sale.grandTotal} size="lg" />
          </View>

          <View style={[styles.calcRow, { marginTop: Spacing.sm }]}>
            <Text style={styles.calcLabel}>{tr('Amount paid')}</Text>
            <AmountDisplay amount={sale.amountPaid} size="md" color={Colors.success} />
          </View>
          <View style={styles.calcRow}>
            <Text style={styles.calcLabel}>{tr('Balance due')}</Text>
            <AmountDisplay
              amount={sale.balanceDue}
              size="md"
              color={sale.balanceDue > 0 ? Colors.danger : Colors.textMuted}
            />
          </View>
        </GlassCard>

        {toCollect > 0 && (
          <GlassCard style={styles.sectionCard}>
            {showQr ? (
              <>
                <PayQr amount={toCollect} note={`Bill ${sale.invoiceNumber}`} />
                {!!shop?.upiId && (
                  <GlassButton title={tr('Money received, save')} size="md" loading={savingPayment} onPress={saveUpiPayment} />
                )}
              </>
            ) : (
              <GlassButton
                title={tr('Show payment QR')}
                size="md"
                icon={<Ionicons name="qr-code-outline" size={18} color={Colors.onGold} />}
                onPress={() => setShowQr(true)}
              />
            )}
          </GlassCard>
        )}

        {/* Payments Made */}
        {(sale.payments || []).length > 0 && (
          <GlassCard style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{tr('Payments')}</Text>
            {sale.payments.map((p: any, idx: number) => (
              <View key={idx} style={styles.paymentRow}>
                <View>
                  <Text style={styles.paymentMethod}>
                    {tr(p.method)} {p.referenceNumber ? `• ${p.referenceNumber}` : ''}
                  </Text>
                  <Text style={styles.paymentDate}>
                    {new Date(p.date || sale.saleDate).toLocaleTimeString(tr.locale, {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
                <AmountDisplay amount={p.amount} size="sm" color={Colors.success} />
              </View>
            ))}
          </GlassCard>
        )}

        {/* Notes */}
        {sale.notes && (
          <GlassCard style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{tr('Notes')}</Text>
            <Text style={styles.notesText}>{sale.notes}</Text>
          </GlassCard>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <GlassButton
            title={tr('Send on WhatsApp')}
            variant="primary"
            size="md"
            icon={<Ionicons name="logo-whatsapp" size={18} color={Colors.onGold} />}
            onPress={handleWhatsAppShare}
            style={styles.actionBtn}
          />

          <GlassButton
            title={tr('Share PDF')}
            variant="secondary"
            size="md"
            icon={<Ionicons name="document-text-outline" size={18} color={Colors.textPrimary} />}
            onPress={() => PrintService.printInvoice(id as string, 'share')}
            style={styles.actionBtn}
          />

          <GlassButton
            title={tr('Print')}
            variant="outline"
            size="md"
            icon={<Ionicons name="print-outline" size={18} color={Colors.primaryLight} />}
            onPress={() => PrintService.printInvoice(id as string, 'print')}
            style={styles.actionBtn}
          />

          {!isCancelled && (
            <GlassButton
              title={tr('Cancel bill')}
              variant="danger"
              size="md"
              icon={<Ionicons name="close-circle-outline" size={18} color="#FFFFFF" />}
              onPress={() => setShowCancelModal(true)}
              style={styles.actionBtn}
            />
          )}
        </View>
      </ScrollView>

      {/* Cancel Modal */}
      {showCancelModal && (
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{tr('Cancel bill')} #{sale.invoiceNumber}</Text>
              <TouchableOpacity onPress={() => setShowCancelModal(false)}>
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              {tr('The amount comes off the khata and the goods go back into stock.')}
            </Text>

            <GlassInput
              label={tr('Reason *')}
              placeholder={tr('e.g. Wrong items billed / customer returned')}
              value={cancelReason}
              onChangeText={setCancelReason}
            />

            <View style={styles.modalActions}>
              <GlassButton
                title={tr('Back')}
                variant="secondary"
                size="md"
                onPress={() => setShowCancelModal(false)}
                style={{ flex: 1 }}
              />
              <GlassButton
                title={tr('Cancel bill')}
                variant="danger"
                size="md"
                loading={cancelling}
                onPress={handleCancelSale}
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
  cancelledBanner: { padding: Spacing.md, marginBottom: Spacing.md },
  cancelledHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cancelledTitle: { color: Colors.danger, fontSize: 17, fontWeight: '700' },
  cancelledReason: { color: Colors.textPrimary, fontSize: 15, marginTop: 4 },
  cancelledDate: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  sectionCard: { padding: Spacing.md, marginBottom: Spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  invoiceTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '700' },
  invoiceSubtitle: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  customerBox: { flexDirection: 'row', alignItems: 'center' },
  customerName: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  customerMobile: { color: Colors.textSecondary, fontSize: 15, marginTop: 2 },
  customerVillage: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  customerActions: { flexDirection: 'row', gap: Spacing.sm },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceLight,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  paymentMethod: { color: Colors.textPrimary, fontSize: 15, fontWeight: '600' },
  paymentDate: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  notesText: { color: Colors.textSecondary, fontSize: 15, fontStyle: 'italic' },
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
  modalSubtitle: { color: Colors.textMuted, fontSize: 14, marginBottom: Spacing.md },
  modalActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
});
