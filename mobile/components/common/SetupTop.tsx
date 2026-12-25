import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCopy } from '../../i18n/useCopy';
import { GlassFill } from '../glass/Glass';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

/** Back button and progress for the three setup steps. */
export const SetupTop = ({ step, color }: { step: 1 | 2 | 3; color: string }) => {
  const t = useCopy();
  const router = useRouter();
  return (
    <View style={[styles.top, { marginTop: useSafeAreaInsets().top + 8 }]}>
      <Press onPress={() => router.back()} accessibilityLabel={t.back} style={styles.back}>
        <GlassFill tone="clear" radius={23} />
        <Icon name="back" size={23} color={color} />
      </Press>
      <View style={styles.steps} accessible accessibilityLabel={t.step(step)}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={[styles.dot, { backgroundColor: color, width: n === step ? 28 : 6, opacity: n === step ? 1 : 0.45 }]} />
        ))}
      </View>
    </View>
  );
};

export const SetupHead = ({ title, sub, color }: { title: string; sub: string; color: string }) => (
  <View style={styles.head}>
    <Text style={[styles.title, { color }]} accessibilityRole="header">{title}</Text>
    <Text style={[styles.sub, { color }]}>{sub}</Text>
  </View>
);

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 20 },
  back: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: 6 },
  dot: { height: 6, borderRadius: 3 },
  head: { paddingHorizontal: 24, paddingTop: 12 },
  title: { fontSize: 36, lineHeight: 46, fontWeight: '600', letterSpacing: -0.6 },
  sub: { fontSize: 18, lineHeight: 25, fontWeight: '500' },
});
