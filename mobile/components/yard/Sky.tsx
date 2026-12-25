import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const DAWN = require('../../assets/yard/tdawn.webp');
const DUSK = require('../../assets/yard/tdusk.webp');
const NIGHT = require('../../assets/yard/tnight.webp');

interface SkyProps {
  time: 'dawn' | 'dusk';
  /** Covers the scene with night; it fades when this changes. */
  night?: boolean;
  duration?: number;
}

/** Full-screen river-bank scene that can pass from night into light. */
export const Sky = ({ time, night = false, duration = 1400 }: SkyProps) => {
  const still = useReducedMotion();
  const dark = useSharedValue(night ? 1 : 0);
  useEffect(() => {
    dark.value = withTiming(night ? 1 : 0, { duration: still ? 0 : duration });
  }, [night, duration, still, dark]);
  const style = useAnimatedStyle(() => ({ opacity: dark.value }));
  return (
    <View style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
      <Image source={time === 'dawn' ? DAWN : DUSK} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Image source={NIGHT} style={StyleSheet.absoluteFill} contentFit="cover" />
      </Animated.View>
    </View>
  );
};
