import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SetupHead, SetupTop } from '../../components/common/SetupTop';
import { BillHead, ShopFields } from '../../components/common/ShopFields';
import { Text } from '../../components/common/Text';
import { Glass } from '../../components/glass/Glass';
import { GlassButton } from '../../components/glass/GlassButton';
import { Sky } from '../../components/yard/Sky';
import { Colors } from '../../constants/theme';
import { getErrorMessage } from '../../domain/errors';
import { checkShop } from '../../domain/shop';
import { useTr } from '../../i18n/useTr';
import { useCopy } from '../../i18n/useCopy';
import { useSetupStore } from '../../store/setupStore';

export default function ShopScreen() {
  const t = useCopy();
  const tr = useTr();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { shop, language, set } = useSetupStore();
  const [error, setError] = useState('');

  const next = () => {
    try {
      checkShop({ ...shop, language });
      setError('');
      router.push('/setup/materials');
    } catch (e) {
      setError(tr(getErrorMessage(e, t.genericError)));
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Sky time="dawn" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <SetupTop step={1} color={Colors.textPrimary} />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <SetupHead title={t.shopTitle} sub={t.shopSub} color={Colors.textPrimary} />
          <View style={styles.bill}>
            <BillHead value={shop} />
          </View>
          <Glass tone="light" radius={32} style={styles.form}>
            <ShopFields value={shop} onChange={(value) => set({ shop: value })} />
            {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text>}
          </Glass>
          <GlassButton title={t.continue} size="lg" onPress={next} style={[styles.next, { marginBottom: insets.bottom + 24 }]} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#CFE4E6' },
  scroll: { flexGrow: 1 },
  bill: { paddingTop: 16, paddingHorizontal: 34 },
  form: { marginTop: -22, marginHorizontal: 14, padding: 18, paddingBottom: 22 },
  error: { color: Colors.danger, fontSize: 16, fontWeight: '600', marginTop: 12, marginLeft: 4 },
  next: { marginTop: 'auto', marginHorizontal: 18 },
});
