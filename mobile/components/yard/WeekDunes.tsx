import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { formatCurrency } from '../common/AmountDisplay';
import { Text } from '../common/Text';

const HEIGHT = 74;
const PAD = 12;

interface WeekDunesProps {
  days: { date: string; total: number }[];
  label: string;
  locale: string;
}

/** Seven days of sales drawn as a line of sand dunes, today last. */
export const WeekDunes = ({ days, label, locale }: WeekDunesProps) => {
  const [width, setWidth] = useState(0);
  const still = useReducedMotion();
  const rise = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) rise.value = withDelay(500, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [still, rise]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.01, rise.value) }] }));

  const most = Math.max(1, ...days.map((d) => d.total));
  const points = days.map((d, i) => ({
    x: PAD + (i * (width - 2 * PAD)) / Math.max(1, days.length - 1),
    y: HEIGHT - 6 - (d.total / most) * (HEIGHT - 16),
  }));
  const last = points[points.length - 1];
  let line = '';
  if (last) {
    line = `M0 ${points[0].y}L${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const middle = (points[i - 1].x + points[i].x) / 2;
      line += `C${middle} ${points[i - 1].y} ${middle} ${points[i].y} ${points[i].x} ${points[i].y}`;
    }
    line += `L${width} ${last.y}`;
  }
  const dayName = (date: string, weekday: 'short' | 'long') => new Date(date).toLocaleDateString(locale, { weekday });

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${days.map((d) => `${dayName(d.date, 'long')} ${formatCurrency(d.total)}`).join(', ')}`}
    >
      <Animated.View
        style={[{ height: HEIGHT, transformOrigin: 'bottom' }, style]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && last && (
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id="dune" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#F2A83C" />
                <Stop offset="1" stopColor="#F2A83C" stopOpacity={0.12} />
              </LinearGradient>
            </Defs>
            <Path d={`${line}V${HEIGHT}H0Z`} fill="url(#dune)" />
            <Path d={line} fill="none" stroke="#A85A0C" strokeWidth={2.4} strokeLinecap="round" />
            <Circle cx={last.x} cy={last.y} r={5.5} fill="#FFFFFF" stroke="#A85A0C" strokeWidth={3} />
          </Svg>
        )}
      </Animated.View>
      <View style={styles.names}>
        {days.map((d, i) => (
          <Text key={d.date} style={[styles.name, i === days.length - 1 && { fontWeight: '700' }]} maxFontSizeMultiplier={1.1}>
            {dayName(d.date, 'short')}
          </Text>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  names: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 5 },
  name: { fontSize: 15, fontWeight: '500' },
});
