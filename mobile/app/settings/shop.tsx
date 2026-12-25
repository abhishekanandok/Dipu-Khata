import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Press } from '../../components/common/Press';
import { BillHead, ShopFields, type ShopForm } from '../../components/common/ShopFields';
import { Text } from '../../components/common/Text';
import { GlassButton } from '../../components/glass/GlassButton';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { Colors } from '../../constants/theme';
import { getErrorMessage } from '../../domain/errors';
import { useShop } from '../../hooks/useShop';
import type { Language } from '../../i18n/copy';
import { useTr } from '../../i18n/useTr';
import { useCopy } from '../../i18n/useCopy';
import { api } from '../../services/api';

export default function ShopSettingsScreen() {
  const t = useCopy();
  const tr = useTr();
  const router = useRouter();
  const shop = useShop();
  const [form, setForm] = useState<ShopForm>({
    name: shop?.name ?? '',
    mobile: shop?.mobile ?? '',
    address: shop?.address ?? '',
    gstin: shop?.gstin ?? '',
    upiId: shop?.upiId ?? '',
  });
  const [language, setLanguage] = useState<Language>(shop?.language ?? 'en');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await api.saveShop({ ...form, language });
      router.back();
    } catch (e) {
      setError(tr(getErrorMessage(e, t.genericError)));
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <GlassHeader title={t.shopTitle} subtitle={t.shopSub} showBack onBackPress={() => router.back()} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ paddingHorizontal: 18 }}>
            <BillHead value={form} />
          </View>
          <GlassCard style={{ marginTop: -38 }}>
            <ShopFields value={form} onChange={setForm} />
            <Text style={styles.label}>{t.language}</Text>
            <View style={styles.row}>
              {(['hi', 'en'] as const).map((l) => (
                <Press key={l} once={false} onPress={() => setLanguage(l)} accessibilityState={{ selected: l === language }} style={[styles.choice, l === language && styles.chosen]}>
                  <Text style={[styles.choiceText, l === language && { color: '#FFFFFF' }]}>{l === 'hi' ? 'हिन्दी' : 'English'}</Text>
                </Press>
              ))}
            </View>
          </GlassCard>
          {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
          <GlassButton title={t.save} size="lg" loading={saving} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  label: { fontSize: 16, fontWeight: '600', marginLeft: 4, marginTop: 14, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryGlass },
  chosen: { backgroundColor: Colors.primary },
  choiceText: { fontSize: 18, fontWeight: '600' },
  error: { color: Colors.danger, fontSize: 16, fontWeight: '600' },
});
