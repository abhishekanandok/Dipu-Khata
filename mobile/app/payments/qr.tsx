import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PayQr } from '../../components/common/PayQr';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassInput } from '../../components/glass/GlassInput';
import { Colors } from '../../constants/theme';
import { useTr } from '../../i18n/useTr';

/** The shop's QR for the counter, with or without an amount. */
export default function ShopQrScreen() {
  const tr = useTr();
  const router = useRouter();
  const [rupees, setRupees] = useState('');

  return (
    <SafeAreaView style={styles.screen}>
      <GlassHeader title={tr('Shop QR')} showBack onBackPress={() => router.back()} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <GlassCard>
            <PayQr amount={Math.round((parseFloat(rupees) || 0) * 100)} />
          </GlassCard>
          <GlassCard>
            <GlassInput label={tr('Amount (₹)')} placeholder="0" value={rupees} onChangeText={setRupees} keyboardType="decimal-pad" />
          </GlassCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
});
