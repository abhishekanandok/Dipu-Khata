import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const HEAP =
  'M35 47c2.5 0 4.2 1.4 6 4L61.5 80c1.6 2.4.4 4.5-2.5 4.5H9c-2.9 0-4.1-2.1-2.5-4.5L29 51c1.8-2.6 3.5-4 6-4z';
const SHADE = 'M35 47c2.5 0 4.2 1.4 6 4L61.5 80c1.6 2.4.4 4.5-2.5 4.5H42C43 70 40 56 35 47z';
const LETTER =
  'M10 14H90a4 4 0 0 1 4 4V23a4 4 0 0 1-4 4H83.5V80.5a4 4 0 0 1-4 4H74.5a4 4 0 0 1-4-4V27H41.5V49a4 4 0 0 1-4 4H32.5a4 4 0 0 1-4-4V27H10a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z';

interface LogoProps {
  size: number;
  /** One flat colour for the letter; use it below about 50 px. */
  flat?: string;
  /** Let the sand heap rise once when the logo appears. */
  animated?: boolean;
}

/** The letter ग standing over a heap of sand. */
export const Logo = ({ size, flat, animated = false }: LogoProps) => {
  const still = useReducedMotion() || !animated;
  const rise = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) rise.value = withDelay(900, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
  }, [still, rise]);
  const heapStyle = useAnimatedStyle(() => ({
    opacity: rise.value > 0 ? 1 : 0,
    transform: [{ scaleX: 0.55 + 0.45 * rise.value }, { scaleY: rise.value }],
  }));

  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [size * 0.34, size * 0.845, 0] }, heapStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="sand" x1="0" y1="0" x2="1" y2="0.25">
              <Stop offset="0" stopColor="#FFE3A3" />
              <Stop offset="0.45" stopColor="#F6B347" />
              <Stop offset="1" stopColor="#B5651A" />
            </LinearGradient>
          </Defs>
          <Path d={HEAP} fill={flat ? '#FFB43A' : 'url(#sand)'} />
          {!flat && <Path d={SHADE} fill="#7A3C0C" opacity={0.34} />}
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="glass" x1="0" y1="0" x2="0.7" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.98} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.66} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.88} />
          </LinearGradient>
        </Defs>
        <Path d={LETTER} fill={flat ?? 'url(#glass)'} stroke={flat ? 'none' : '#FFFFFF'} strokeWidth={0.9} />
      </Svg>
    </View>
  );
};
