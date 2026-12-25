import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Text } from '../../components/common/Text';
import { GlassButton } from '../../components/glass/GlassButton';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { GlassInput } from '../../components/glass/GlassInput';
import { Colors } from '../../constants/theme';
import { getErrorMessage } from '../../domain/errors';
import { useTr } from '../../i18n/useTr';
import { useCopy, useLanguage } from '../../i18n/useCopy';
import { api } from '../../services/api';

interface Row {
  quantity?: string;
  buy?: string;
  sell?: string;
}

const paise = (rupees?: string) => (rupees?.trim() ? Math.round(Number(rupees) * 100) : undefined);

/** Stock and rates for every material that has none yet, saved together. */
export default function OpeningStockScreen() {
  const t = useCopy();
  const tr = useTr();
  const hindi = useLanguage() === 'hi';
  const router = useRouter();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { data } = useQuery({ queryKey: ['materials'], queryFn: () => api.getMaterials() });
  const materials = (data?.data ?? []).filter((m: any) => m.currentStock === 0 || !m.sellingRate || !m.purchaseRate);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await api.addOpeningStock(
        Object.entries(rows).map(([materialId, row]) => ({
          materialId,
          quantity: Number(row.quantity?.trim() || 0),
          purchaseRate: paise(row.buy),
          sellingRate: paise(row.sell),
        }))
      );
      router.back();
    } catch (e) {
      setError(tr(getErrorMessage(e, t.genericError)));
      setSaving(false);
    }
  };

  const input = (id: string, key: keyof Row, label: string, prefix?: string, placeholder = '0') => (
    <View style={{ flex: 1 }}>
      <GlassInput
        label={label}
        prefix={prefix}
        placeholder={placeholder}
        keyboardType="decimal-pad"
        value={rows[id]?.[key] ?? ''}
        onChangeText={(text) => setRows((old) => ({ ...old, [id]: { ...old[id], [key]: text } }))}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <GlassHeader title={t.openingTitle} subtitle={t.openingSub} showBack onBackPress={() => router.back()} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {data && !materials.length && <Text style={styles.empty}>{t.openingDone}</Text>}
          {materials.map((m: any) => (
            <GlassCard key={m._id} style={styles.card}>
              <Text style={styles.name}>{(hindi && m.hindiName) || m.name}</Text>
              {m.currentStock === 0 && input(m._id, 'quantity', `${t.inYard} (${t.units[m.defaultUnit] ?? m.defaultUnit})`)}
              <View style={styles.rates}>
                {input(m._id, 'buy', t.buyRate, '₹', String(m.purchaseRate / 100))}
                {input(m._id, 'sell', t.sellRate, '₹', String(m.sellingRate / 100))}
              </View>
            </GlassCard>
          ))}
          {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
          {materials.length > 0 && (
            <GlassButton title={t.saveStock} size="lg" loading={saving} disabled={!Object.keys(rows).length} onPress={save} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  list: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { paddingBottom: 4 },
  name: { fontSize: 21, lineHeight: 28, fontWeight: '600', marginBottom: 6 },
  rates: { flexDirection: 'row', gap: 10 },
  empty: { fontSize: 18, textAlign: 'center', paddingVertical: 40 },
  error: { color: Colors.danger, fontSize: 16, fontWeight: '600' },
});
