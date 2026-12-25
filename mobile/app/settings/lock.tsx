import React, { useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Press } from '../../components/common/Press';
import { Text } from '../../components/common/Text';
import { GlassButton } from '../../components/glass/GlassButton';
import { GlassCard } from '../../components/glass/GlassCard';
import { GlassHeader } from '../../components/glass/GlassHeader';
import { ChoosePin } from '../../components/lock/ChoosePin';
import { Sky } from '../../components/yard/Sky';
import { Colors } from '../../constants/theme';
import { getErrorMessage } from '../../domain/errors';
import { useTr } from '../../i18n/useTr';
import { useCopy } from '../../i18n/useCopy';
import { canUseFingerprint, useLockStore } from '../../store/lockStore';

export default function LockSettingsScreen() {
  const t = useCopy();
  const tr = useTr();
  const router = useRouter();
  const { hasPin, fingerprint, setPin, setFingerprint, removePin } = useLockStore();
  const [choosing, setChoosing] = useState(false);
  const [canScan, setCanScan] = useState(false);
  useEffect(() => {
    canUseFingerprint().then(setCanScan, () => setCanScan(false));
  }, []);

  const attempt = (work: Promise<void>) =>
    work.catch((e) => Alert.alert(t.appLock, tr(getErrorMessage(e, t.genericError))));

  const toggle = (on: boolean) => {
    if (on) {
      setChoosing(true);
      return;
    }
    Alert.alert(t.turnOff, t.turnOffBody, [
      { text: t.cancel, style: 'cancel' },
      { text: t.turnOffYes, style: 'destructive', onPress: () => void attempt(removePin()) },
    ]);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <GlassHeader title={t.appLock} showBack onBackPress={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <GlassCard style={{ gap: 6 }}>
          <Row label={t.usePin} value={hasPin} onChange={toggle} />
          {hasPin && canScan && (
            <Row label={t.fingerprint} value={fingerprint} onChange={(on) => void attempt(setFingerprint(on))} />
          )}
          <Text style={styles.note}>{t.appLockSub}</Text>
        </GlassCard>
        {hasPin && <GlassButton title={t.changePin} variant="outline" onPress={() => setChoosing(true)} />}
      </ScrollView>
      <Modal visible={choosing} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setChoosing(false)}>
        <SafeAreaProvider>
          <NewPin
            onCancel={() => setChoosing(false)}
            onSave={async (pin, finger) => {
              await attempt(setPin(pin, finger));
              setChoosing(false);
            }}
          />
        </SafeAreaProvider>
      </Modal>
    </SafeAreaView>
  );
}

const Row = ({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: Colors.primary, false: '#9FB2B7' }} thumbColor="#FFFFFF" />
  </View>
);

const NewPin = ({ onCancel, onSave }: { onCancel: () => void; onSave: (pin: string, fingerprint: boolean) => Promise<void> }) => {
  const t = useCopy();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<{ pin: string; fingerprint: boolean } | null>(null);
  return (
    <View style={styles.night}>
      <StatusBar style="light" />
      <Sky time="dusk" night={!chosen} />
      <View style={[styles.newPin, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 8 }]}>
        <ChoosePin onChosen={(pin, fingerprint) => setChosen(pin ? { pin, fingerprint } : null)} />
        <View style={{ paddingHorizontal: 18 }}>
          <GlassButton
            title={t.save}
            size="lg"
            disabled={!chosen}
            onPress={() => chosen && onSave(chosen.pin, chosen.fingerprint)}
            style={!chosen && { backgroundColor: 'rgba(255,255,255,0.55)' }}
          />
          <Press onPress={onCancel} style={styles.cancel}>
            <Text style={styles.cancelText}>{t.cancel}</Text>
          </Press>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12 },
  label: { flex: 1, fontSize: 18, fontWeight: '600' },
  note: { fontSize: 16, lineHeight: 23, color: Colors.textSecondary },
  night: { flex: 1, backgroundColor: Colors.deep },
  newPin: { flex: 1, gap: 14 },
  cancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
});
