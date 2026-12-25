import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShop } from '../../hooks/useShop';
import { useCopy } from '../../i18n/useCopy';
import { FREE_TRIES, useLockStore } from '../../store/lockStore';
import { Icon } from '../common/Icon';
import { Logo } from '../common/Logo';
import { Press } from '../common/Press';
import { Text } from '../common/Text';
import { Sky } from '../yard/Sky';
import { PIN_LENGTH, PinPad } from './PinPad';

export const LockScreen = () => {
  const t = useCopy();
  const shop = useShop();
  const insets = useSafeAreaInsets();
  const { fingerprint, tries, waitUntil, unlock, unlockWithFingerprint } = useLockStore();
  const [value, setValue] = useState('');
  const [checking, setChecking] = useState(false);
  const [shake, setShake] = useState(0);
  const [now, setNow] = useState(Date.now());

  const wait = Math.ceil((waitUntil - now) / 1000);
  useEffect(() => {
    setNow(Date.now());
    if (waitUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [waitUntil]);

  const scan = useCallback(() => {
    unlockWithFingerprint(shop?.name ?? 'GittiBalu Depo', t.cancel).catch(() => {});
  }, [unlockWithFingerprint, shop?.name, t.cancel]);
  useEffect(() => {
    if (fingerprint) scan();
    // Ask once when the lock appears; the button asks again.
  }, []);

  const change = async (next: string) => {
    if (checking) return;
    setValue(next);
    if (next.length < PIN_LENGTH) return;
    setChecking(true);
    try {
      if (!(await unlock(next))) {
        setShake((n) => n + 1);
        setValue('');
      }
    } finally {
      setChecking(false);
    }
  };

  const message = wait > 0 ? t.wait(wait) : tries > 0 && tries < FREE_TRIES ? t.wrongPin(FREE_TRIES - tries) : ' ';

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Sky time="dusk" night />
      <LinearGradient colors={['rgba(2,30,40,0.45)', 'rgba(2,20,28,0.12)', 'rgba(20,10,4,0.55)']} style={StyleSheet.absoluteFill} />
      <View style={[styles.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 18 }]}>
        <View style={styles.head}>
          <Logo size={64} />
          <Text style={styles.shop} numberOfLines={1}>{shop?.name}</Text>
          <Text style={styles.title} accessibilityRole="header">{t.enterPin}</Text>
          <Text style={styles.message} accessibilityLiveRegion="polite">{message}</Text>
        </View>
        <PinPad
          value={value}
          onChange={change}
          shake={shake}
          disabled={wait > 0}
          extra={
            fingerprint ? (
              <Press onPress={scan} accessibilityLabel={t.fingerprint} style={styles.scan}>
                <Icon name="finger" size={34} color="#FFC24A" />
              </Press>
            ) : null
          }
        />
        <Press onPress={() => Alert.alert(t.forgot, t.forgotBody)} style={styles.forgot}>
          <Text style={styles.forgotText}>{t.forgot}</Text>
        </Press>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#04303C' },
  content: { flex: 1, justifyContent: 'space-between' },
  head: { alignItems: 'center', paddingHorizontal: 24 },
  shop: { color: '#FFFFFF', fontSize: 18, fontWeight: '500', marginTop: 10 },
  title: { color: '#FFFFFF', fontSize: 30, lineHeight: 40, fontWeight: '600' },
  message: { color: '#FFE0A0', fontSize: 17, fontWeight: '500', textAlign: 'center', minHeight: 26 },
  scan: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  forgot: { alignSelf: 'center', height: 48, paddingHorizontal: 20, justifyContent: 'center' },
  forgotText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
