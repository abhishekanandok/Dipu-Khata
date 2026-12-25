import React, { useEffect, type ComponentProps } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Colors } from '../../constants/theme';
import { useCopy } from '../../i18n/useCopy';
import { Glass, GlassFill } from '../glass/Glass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: IconName[] = ['home', 'bill', 'book', 'stock', 'more'];

/** Floating glass bar; a lens slides to the tab that is open. */
export const TabBar = ({ state, emitter, navigateToTab }: TabBarProps) => {
  const t = useCopy();
  const { width } = useWindowDimensions();
  const slot = (width - 24 - 6) / ICONS.length;
  const x = useSharedValue(state.index * slot);
  useEffect(() => {
    x.value = withTiming(state.index * slot, { duration: 140 });
  }, [state.index, slot, x]);
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Glass tone="light" radius={35} style={[styles.bar, { bottom: useSafeAreaInsets().bottom + 8 }]} accessibilityRole="tablist">
      <Animated.View style={[styles.lens, { width: slot }, lens]}>
        <GlassFill tone="clear" radius={30} />
      </Animated.View>
      {state.routes.map((route, i) => {
        const active = i === state.index;
        const color = active ? Colors.primary : Colors.textSecondary;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t.tabs[i]}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!active && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={[styles.tab, { width: slot }]}
          >
            <Icon name={ICONS[i]} size={24} color={color} />
            <Text style={[styles.label, { color }]} maxFontSizeMultiplier={1.1} numberOfLines={1}>{t.tabs[i]}</Text>
          </Pressable>
        );
      })}
    </Glass>
  );
};

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 12, right: 12, height: 70, flexDirection: 'row', padding: 3, paddingTop: 5 },
  lens: { position: 'absolute', left: 3, top: 5, height: 60, borderRadius: 30, backgroundColor: 'rgba(7,80,95,0.14)' },
  tab: { height: 60, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
});
