import React, { useEffect, useRef } from 'react';
import { AppState, Modal, StyleSheet, View } from 'react-native';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Text } from '../components/common/Text';
import { GlassButton } from '../components/glass/GlassButton';
import { LockScreen } from '../components/lock/LockScreen';
import { Colors } from '../constants/theme';
import { shopQuery } from '../hooks/useShop';
import { COPY } from '../i18n/copy';
import { queryClient } from '../services/queryClient';
import { useLockStore } from '../store/lockStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Locks again once the app has been away for a minute. */
function useLockWhenAway() {
  const leftAt = useRef<number | null>(null);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active' && leftAt.current !== null) {
        useLockStore.getState().returned(Date.now() - leftAt.current);
        leftAt.current = null;
      }
    });
    return () => subscription.remove();
  }, []);
}

function Root() {
  const shop = useQuery(shopQuery);
  const { ready, locked, load } = useLockStore();
  const opened = useRef(false);
  const [lockFailed, setLockFailed] = React.useState(false);
  useLockWhenAway();

  const loadLock = () => {
    setLockFailed(false);
    load().catch((error) => {
      console.error('App lock could not be read', error);
      setLockFailed(true);
    });
  };
  useEffect(loadLock, []);

  // Never mistake a khata that will not open for a new shop.
  const failed = lockFailed || (shop.isError && !shop.data);
  const loading = !failed && (!ready || shop.isPending);
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  if (loading) return <View style={styles.blank} />;
  if (failed) {
    return (
      <View style={styles.failed}>
        <Text style={styles.failedTitle}>{`${COPY.hi.openFailed}\n${COPY.en.openFailed}`}</Text>
        <Text style={styles.failedText}>{`${COPY.hi.openFailedSub}\n${COPY.en.openFailedSub}`}</Text>
        <GlassButton
          title={`${COPY.hi.retry} / ${COPY.en.retry}`}
          onPress={() => {
            loadLock();
            void shop.refetch();
          }}
        />
      </View>
    );
  }

  const lock = locked && !!shop.data;
  if (lock && !opened.current) return <LockScreen />;
  opened.current = true;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }} />
      {/* A modal, so that it also covers any pop-up that was open. */}
      <Modal visible={lock} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
        <SafeAreaProvider>
          <LockScreen />
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Root />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: Colors.deep },
  failed: { flex: 1, justifyContent: 'center', gap: 16, padding: 28, backgroundColor: Colors.background },
  failedTitle: { fontSize: 26, lineHeight: 36, fontWeight: '600' },
  failedText: { fontSize: 17, lineHeight: 26, color: Colors.textSecondary },
});
