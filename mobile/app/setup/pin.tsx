import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press } from '../../components/common/Press';
import { SetupTop } from '../../components/common/SetupTop';
import { Text } from '../../components/common/Text';
import { GlassButton } from '../../components/glass/GlassButton';
import { ChoosePin } from '../../components/lock/ChoosePin';
import { Sky } from '../../components/yard/Sky';
import { CATALOG } from '../../constants/materials';
import { getErrorMessage } from '../../domain/errors';
import { shopQuery } from '../../hooks/useShop';
import { useTr } from '../../i18n/useTr';
import { useCopy } from '../../i18n/useCopy';
import { api } from '../../services/api';
import { queryClient } from '../../services/queryClient';
import { useLockStore } from '../../store/lockStore';
import { useSetupStore } from '../../store/setupStore';

/** Night, until the PIN is set and the sky lights up. The whole setup is saved from here. */
export default function PinScreen() {
  const t = useCopy();
  const tr = useTr();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { shop, language, picked, custom } = useSetupStore();
  const { setPin, removePin } = useLockStore();
  const [chosen, setChosen] = useState<{ pin: string; fingerprint: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  const finish = async (withPin: boolean) => {
    setSaving(true);
    try {
      // The PIN goes first: a saved khata must never be left without the lock that was asked for.
      if (withPin && chosen) await setPin(chosen.pin, chosen.fingerprint);
      else await removePin();
      const catalog = CATALOG.filter((c) => picked.includes(c.key)).map(
        ({ name, hindiName, categoryName, defaultUnit, minimumStockAlert }) => ({
          name,
          hindiName,
          categoryName,
          defaultUnit,
          minimumStockAlert,
        })
      );
      const others = custom.map((c) => ({ ...c, categoryName: 'Fittings & Misc' }));
      const materials = [...catalog, ...others].map((m) => ({ ...m, purchaseRate: 0, sellingRate: 0 }));
      const saved = await api.setUpShop({ ...shop, language }, materials);
      queryClient.setQueryData(shopQuery.queryKey, saved);
      router.dismissTo('/');
    } catch (error) {
      Alert.alert(t.shopTitle, tr(getErrorMessage(error, t.genericError)));
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Sky time="dusk" night={!chosen} />
      <LinearGradient colors={['rgba(2,30,40,0.45)', 'rgba(2,20,28,0.12)', 'rgba(20,10,4,0.55)']} style={StyleSheet.absoluteFill} />
      <SetupTop step={3} color="#FFFFFF" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ChoosePin onChosen={(pin, fingerprint) => setChosen(pin ? { pin, fingerprint } : null)} />
        <View style={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 6 }}>
          <GlassButton title={t.open} size="lg" disabled={!chosen} loading={saving} onPress={() => finish(true)} style={!chosen && styles.waiting} />
          <Press onPress={() => finish(false)} disabled={saving || !!chosen} style={[styles.skip, chosen && { opacity: 0 }]}>
            <Text style={styles.skipText}>{t.skipPin}</Text>
          </Press>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#04303C' },
  scroll: { flexGrow: 1, paddingTop: 12, gap: 14 },
  waiting: { backgroundColor: 'rgba(255,255,255,0.55)' },
  skip: { height: 48, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
});
