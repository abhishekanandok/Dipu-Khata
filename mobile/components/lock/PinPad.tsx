import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useCopy } from '../../i18n/useCopy';
import { Icon } from '../common/Icon';
import { Press } from '../common/Press';
import { Text } from '../common/Text';
import { GlassFill } from '../glass/Glass';

export const PIN_LENGTH = 4;

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Raise this number to shake the dots after a wrong PIN. */
  shake?: number;
  /** Fills the empty key at the bottom left. */
  extra?: ReactNode;
}

export const PinPad = ({ value, onChange, disabled = false, shake = 0, extra }: PinPadProps) => {
  const t = useCopy();
  const x = useSharedValue(0);
  useEffect(() => {
    if (shake > 0) {
      const step = { duration: 60 };
      x.value = withSequence(withTiming(-12, step), withTiming(12, step), withTiming(-8, step), withTiming(0, step));
    }
  }, [shake, x]);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const type = (digit: string) => {
    if (value.length < PIN_LENGTH) onChange(value + digit);
  };
  const key = (digit: string) => (
    <Press key={digit} once={false} disabled={disabled} accessibilityLabel={digit} onPress={() => type(digit)} style={styles.key}>
      <GlassFill tone="clear" radius={38} />
      <Text style={styles.digit}>{digit}</Text>
    </Press>
  );

  return (
    <View style={{ opacity: disabled ? 0.5 : 1 }}>
      <Animated.View
        style={[styles.dots, shaking]}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={t.digits(value.length)}
      >
        {[0, 1, 2, 3].map((i) => (
          <Dot key={i} on={i < value.length} />
        ))}
      </Animated.View>
      <View style={styles.pad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key)}
        <View style={styles.plain}>{extra}</View>
        {key('0')}
        <Press
          once={false}
          disabled={disabled}
          accessibilityLabel={t.delete}
          onPress={() => onChange(value.slice(0, -1))}
          style={styles.plain}
        >
          <Icon name="delete" size={28} color="#FFFFFF" />
        </Press>
      </View>
    </View>
  );
};

const Dot = ({ on }: { on: boolean }) => {
  const size = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    size.value = withSpring(on ? 1 : 0, { damping: 12, stiffness: 300 });
  }, [on, size]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, size.value * 2), transform: [{ scale: size.value }] }));
  return (
    <View style={styles.dot}>
      <Animated.View style={[styles.dotOn, style]} />
    </View>
  );
};

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 26, marginBottom: 26 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#FFFFFF' },
  dotOn: { position: 'absolute', left: -2, top: -2, width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFC24A' },
  pad: { width: 282, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, rowGap: 14 },
  key: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  plain: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  digit: { color: '#FFFFFF', fontSize: 33, lineHeight: 44, fontWeight: '500', textAlign: 'center' },
});
