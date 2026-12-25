import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Logo } from '../../components/common/Logo';
import { Press } from '../../components/common/Press';
import { Text } from '../../components/common/Text';
import { GlassFill } from '../../components/glass/Glass';
import { Sky } from '../../components/yard/Sky';
import { Colors } from '../../constants/theme';
import { COPY, type Language } from '../../i18n/copy';
import { useSetupStore } from '../../store/setupStore';

/** The sun comes up over the yard while the sand heap in the logo builds. */
export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const set = useSetupStore((s) => s.set);
  const [night, setNight] = useState(!still);
  const ink = useSharedValue(still ? 1 : 0);

  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setNight(false), 900);
    ink.value = withDelay(1100, withTiming(1, { duration: 2000 }));
    return () => clearTimeout(timer);
  }, [still, ink]);
  const color = useAnimatedStyle(() => ({ color: interpolateColor(ink.value, [0, 1], ['#FFFFFF', '#07262F']) }));

  const choose = (language: Language) => {
    set({ language });
    router.push('/setup/shop');
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={night ? 'light' : 'dark'} />
      <Sky time="dawn" night={night} duration={2400} />
      <LinearGradient colors={['rgba(40,20,6,0)', 'rgba(40,20,6,0.74)']} style={styles.shade} />
      <View style={{ paddingTop: insets.top + 30, paddingHorizontal: 28 }}>
        <View style={styles.logo}>
          <Logo size={92} animated />
        </View>
        <Animated.Text style={[styles.name, color]} accessibilityRole="header" maxFontSizeMultiplier={1.1}>
          {'GittiBalu\nDepo'}
        </Animated.Text>
        <Animated.Text style={[styles.promise, color]} maxFontSizeMultiplier={1.2}>
          {`${COPY.hi.welcome}\n${COPY.en.welcome}`}
        </Animated.Text>
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 26 }]}>
        <Text style={styles.ask}>भाषा चुनें / Choose language</Text>
        <View style={styles.row}>
          {(['hi', 'en'] as const).map((language) => (
            <Press key={language} onPress={() => choose(language)} style={styles.language} accessibilityLanguage={language}>
              <GlassFill tone="gold" radius={33} />
              <Text style={styles.languageText}>{language === 'hi' ? 'हिन्दी' : 'English'}</Text>
            </Press>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'space-between', backgroundColor: Colors.deep },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 300 },
  logo: { marginLeft: -6, marginBottom: 12 },
  name: { fontFamily: 'Anek', fontWeight: '700', fontSize: 56, lineHeight: 54, letterSpacing: -1.6 },
  promise: { fontFamily: 'Anek', fontWeight: '500', fontSize: 19, lineHeight: 27, marginTop: 10, maxWidth: 310 },
  bottom: { paddingHorizontal: 18 },
  ask: { color: '#FFFFFF', fontSize: 18, fontWeight: '500', textAlign: 'center', marginBottom: 12 },
  row: { flexDirection: 'row', gap: 12 },
  language: { flex: 1, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  languageText: { color: Colors.onGold, fontSize: 23, fontWeight: '600' },
});
