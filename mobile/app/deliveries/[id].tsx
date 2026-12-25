import React, { useState } from 'react';
import {
  Alert,
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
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
import { StatusBadge } from '../../components/common/StatusBadge';
import { useShop } from '../../hooks/useShop';
import { getErrorMessage } from '../../domain/errors';
import { api } from '../../services/api';
import { PrintService } from '../../services/printService';
import { useTr } from '../../i18n/useTr';

export default function DeliveryChallanDetailScreen() {
  const tr = useTr();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const shopName = useShop()?.name;
  const [saving, setSaving] = useState(false);

  const {
    data: delivery,
    isLoading,
  } = useQuery({
    queryKey: ['delivery', id],
    queryFn: () => api.getDeliveryById(id as string),
    enabled: !!id,
  });

  if (isLoading || !delivery) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <GlassHeader title={tr('Delivery challan')} showBack onBackPress={() => router.back()} />
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{tr('Loading...')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isDelivered = delivery.status === 'DELIVERED';

  const handleDelivered = async () => {
    setSaving(true);
    try {
      await api.markDelivered(id as string);
    } catch (error) {
      Alert.alert(tr('Not saved'), tr(getErrorMessage(error, 'Could not update this challan.')));
    } finally {
      setSaving(false);
    }
  };

  const handleWhatsAppNotification = () => {
    const itemsList = (delivery.items || [])
      .map((i: any) => `• ${tr(i.materialName)}: ${i.quantity} ${tr(i.unit)}`)
      .join('\n');

    const msg = `*${shopName}*\n` +
      `🚚 *${tr('Delivery challan')}: #${delivery.challanNumber}*\n` +
      `${tr('Bill')}: #${delivery.invoiceNumber}\n` +
      `${tr('Date')}: ${new Date(delivery.dispatchDate).toLocaleDateString(tr.locale)}\n\n` +
      (delivery.vehicleNumber ? `${tr('Vehicle')}: ${delivery.vehicleNumber}\n` : '') +
      (delivery.driverName ? `${tr('Driver')}: ${delivery.driverName} ${delivery.driverMobile || ''}\n` : '') +
      `${tr('Delivery address')}: ${delivery.deliveryAddress}\n\n` +
      `*${tr('Goods sent')}:*\n${itemsList}\n\n` +
      tr('Please check the goods when they arrive. Thank you! 🙏');

    const cleanMobile = delivery.customerMobile?.replace(/\D/g, '') || '';
    const phone = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
    Linking.openURL(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`);
  };

  const handleCallDriver = () => {
    if (delivery.driverMobile) {
      Linking.openURL(`tel:${delivery.driverMobile}`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={`${tr('Challan')} #${delivery.challanNumber}`}
        showBack
        onBackPress={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.container}>
        {/* Header Status Card */}
        <GlassCard style={styles.sectionCard}>
          <View style={styles.topRow}>
            <View>
              <Text style={styles.challanTitle}>#{delivery.challanNumber}</Text>
              <Text style={styles.dateMeta}>
                {tr('Sent on:')}{' '}
                {new Date(delivery.dispatchDate).toLocaleDateString(tr.locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </View>
            <StatusBadge
              status={isDelivered ? 'COMPLETED' : 'WARNING'}
              label={isDelivered ? tr('Delivered') : tr('On the way')}
            />
          </View>
        </GlassCard>

        {/* Customer & Destination Card */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Customer and address')}</Text>
          <Text style={styles.customerName}>{delivery.customerName}</Text>
          <Text style={styles.customerPhone}>📞 {delivery.customerMobile}</Text>
          <View style={styles.addressBox}>
            <Ionicons name="location" size={16} color={Colors.primaryLight} />
            <Text style={styles.addressText}>{delivery.deliveryAddress}</Text>
          </View>
        </GlassCard>

        {/* Transport & Driver Card */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Vehicle and driver')}</Text>
          <View style={styles.driverBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.driverVehicle}>
                {tr('Vehicle:')} {delivery.vehicleNumber || tr('Not chosen')}
              </Text>
              <Text style={styles.driverName}>
                {tr('Driver:')} {delivery.driverName || tr('Not chosen')}
              </Text>
              {delivery.driverMobile && (
                <Text style={styles.driverPhone}>{tr('Mobile:')} {delivery.driverMobile}</Text>
              )}
            </View>
            {delivery.driverMobile && (
              <TouchableOpacity onPress={handleCallDriver} style={styles.callDriverBtn}>
                <Ionicons name="call" size={18} color={Colors.primaryLight} />
              </TouchableOpacity>
            )}
          </View>
        </GlassCard>

        {/* Dispatched Materials Table */}
        <GlassCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr('Goods sent')} ({delivery.items?.length || 0})</Text>
          {(delivery.items || []).map((item: any, idx: number) => (
            <View key={idx} style={styles.itemRow}>
              <Text style={styles.itemName}>{tr(item.materialName)}</Text>
              <Text style={styles.itemQty}>
                {item.quantity} {tr(item.unit)}
              </Text>
            </View>
          ))}
        </GlassCard>

        {/* Notes */}
        {delivery.notes && (
          <GlassCard style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{tr('Notes')}</Text>
            <Text style={styles.notesText}>{delivery.notes}</Text>
          </GlassCard>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          {delivery.status === 'DISPATCHED' && (
            <GlassButton
              title={tr('Mark delivered')}
              variant="primary"
              size="md"
              loading={saving}
              onPress={handleDelivered}
              style={styles.actionBtn}
            />
          )}
          <GlassButton
            title={tr('Share PDF')}
            variant="secondary"
            size="md"
            icon={<Ionicons name="document-text-outline" size={18} color={Colors.textPrimary} />}
            onPress={() => PrintService.printChallan(id as string, 'share')}
            style={styles.actionBtn}
          />

          <GlassButton
            title={tr('Print')}
            variant="secondary"
            size="md"
            icon={<Ionicons name="print-outline" size={18} color={Colors.textPrimary} />}
            onPress={() => PrintService.printChallan(id as string, 'print')}
            style={styles.actionBtn}
          />

          <GlassButton
            title={tr('Send on WhatsApp')}
            variant="outline"
            size="md"
            icon={<Ionicons name="logo-whatsapp" size={18} color={Colors.success} />}
            onPress={handleWhatsAppNotification}
            style={styles.actionBtn}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { padding: Spacing.md, paddingBottom: 60 },
  loadingBox: { alignItems: 'center', paddingVertical: 60 },
  loadingText: { color: Colors.textSecondary, marginTop: Spacing.md, fontSize: 16 },
  sectionCard: { padding: Spacing.md, marginBottom: Spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  challanTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: '700' },
  dateMeta: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: Spacing.sm,
  },
  customerName: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  customerPhone: { color: Colors.textSecondary, fontSize: 15, marginTop: 2 },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceLight,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
  },
  addressText: { color: Colors.primaryLight, fontSize: 15, fontWeight: '600', flex: 1 },
  driverBox: { flexDirection: 'row', alignItems: 'center' },
  driverVehicle: { color: Colors.textPrimary, fontSize: 16, fontWeight: '700' },
  driverName: { color: Colors.textSecondary, fontSize: 15, marginTop: 2 },
  driverPhone: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  callDriverBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
  itemQty: { color: Colors.primaryLight, fontSize: 16, fontWeight: '700' },
  notesText: { color: Colors.textSecondary, fontSize: 15, fontStyle: 'italic' },
  actionsContainer: { gap: Spacing.sm, marginTop: Spacing.sm },
  actionBtn: { width: '100%' },
});
