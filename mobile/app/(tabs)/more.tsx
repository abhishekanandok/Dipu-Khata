import React from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Text } from '../../components/common/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassCard } from '../../components/glass/GlassCard';
import { Logo } from '../../components/common/Logo';
import { useShop } from '../../hooks/useShop';
import { useTr } from '../../i18n/useTr';

export default function MoreTab() {
  const tr = useTr();
  const router = useRouter();
  const shop = useShop();

  const menuSections = [
    {
      title: tr('Daily work'),
      items: [
        { icon: 'wallet-outline', label: tr('Receive payment'), route: '/payments/receive' },
        { icon: 'qr-code-outline', label: tr('Shop QR'), route: '/payments/qr' },
        { icon: 'document-text-outline', label: tr('Estimates'), route: '/estimates' },
        { icon: 'newspaper-outline', label: tr('Delivery challans'), route: '/deliveries' },
        { icon: 'car-outline', label: tr('Vehicles and drivers'), route: '/drivers' },
        { icon: 'trending-down-outline', label: tr('Daily expenses'), route: '/expenses' },
      ],
    },
    {
      title: tr('Accounts and reports'),
      items: [
        { icon: 'book-outline', label: tr('Daily cash book'), route: '/accounting/cash-book' },
        { icon: 'alert-circle-outline', label: tr('Money to collect'), route: '/accounting/outstanding' },
        { icon: 'bar-chart-outline', label: tr('Reports'), route: '/reports' },
      ],
    },
    {
      title: tr('Settings'),
      items: [
        { icon: 'storefront-outline', label: tr('Shop details'), route: '/settings/shop' },
        { icon: 'lock-closed-outline', label: tr('App lock'), route: '/settings/lock' },
      ],
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <GlassHeader
        title={tr('More')}
      />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Shop */}
        <GlassCard variant="highlight" style={styles.userCard}>
          <Logo size={48} flat={Colors.primary} />
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{shop?.name}</Text>
            <Text style={styles.userEmail}>{[shop?.address, shop?.mobile].filter(Boolean).join(', ')}</Text>
          </View>
        </GlassCard>

        {/* Menu Sections */}
        {menuSections.map((sec, secIdx) => (
          <View key={secIdx} style={styles.section}>
            <Text style={styles.sectionTitle}>{sec.title}</Text>
            <GlassCard style={styles.menuCard}>
              {sec.items.map((item, itemIdx) => (
                <TouchableOpacity
                  key={itemIdx}
                  style={[styles.menuItem, itemIdx > 0 && styles.menuItemDivider]}
                  onPress={() => router.push(item.route as any)}
                  activeOpacity={0.7}
                >
                  <Ionicons name={item.icon as any} size={20} color={Colors.primaryLight} style={styles.itemIcon} />
                  <View style={styles.itemTextContainer}>
                    <Text style={styles.itemLabel}>{item.label}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
                </TouchableOpacity>
              ))}
            </GlassCard>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  container: { padding: Spacing.lg, paddingBottom: 100 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  userInfo: { flex: 1, marginLeft: Spacing.md },
  userName: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  userEmail: { color: Colors.textSecondary, fontSize: 14, marginTop: 2 },
  section: { marginBottom: Spacing.lg },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  menuCard: { padding: 0, overflow: 'hidden' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuItemDivider: {
    borderTopWidth: 1,
    borderTopColor: Colors.tint,
  },
  itemIcon: { marginRight: 12 },
  itemTextContainer: { flex: 1 },
  itemLabel: { color: Colors.textPrimary, fontSize: 16, fontWeight: '500' },
  itemHindi: { color: Colors.textMuted, fontSize: 13, marginTop: 1 },
});
