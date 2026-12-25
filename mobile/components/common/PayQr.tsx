import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../../constants/theme';
import { qrPath, upiLink } from '../../domain/upi';
import { useShop } from '../../hooks/useShop';
import { useTr } from '../../i18n/useTr';
import { GlassButton } from '../glass/GlassButton';
import { formatCurrency } from './AmountDisplay';
import { Text } from './Text';

interface PayQrProps {
  /** In paise. Without it, the customer types the amount. */
  amount?: number;
  /** Shown to the customer in their UPI app. */
  note?: string;
}

/** The shop's payment QR. The app cannot see the bank account, so the shopkeeper confirms the money came. */
export const PayQr = ({ amount = 0, note }: PayQrProps) => {
  const tr = useTr();
  const router = useRouter();
  const shop = useShop();
  const link = shop?.upiId ? upiLink(shop, amount, note) : '';
  const qr = React.useMemo(() => (link ? qrPath(link) : null), [link]);

  if (!shop || !qr) {
    return (
      <View style={styles.box}>
        <Text style={styles.text}>{tr('Add your UPI ID to show a payment QR.')}</Text>
        <GlassButton title={tr('Add UPI ID')} variant="secondary" size="md" onPress={() => router.push('/settings/shop')} />
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <Text style={styles.shop} numberOfLines={2}>{shop.name}</Text>
      <View accessible accessibilityRole="image" accessibilityLabel={tr('Payment QR')} style={styles.code}>
        <Svg width={232} height={232} viewBox={`0 0 ${qr.size} ${qr.size}`}>
          <Path d={qr.path} fill="#000000" />
        </Svg>
      </View>
      {amount > 0 && <Text style={styles.amount}>{formatCurrency(amount)}</Text>}
      <Text style={styles.text} selectable>{shop.upiId}</Text>
      <Text style={styles.text}>{tr('Check that the money has come before you save.')}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  code: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 4 },
  shop: { fontSize: 20, lineHeight: 26, fontWeight: '700', textAlign: 'center' },
  amount: { fontSize: 30, lineHeight: 40, fontWeight: '700', color: Colors.primary },
  text: { fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
