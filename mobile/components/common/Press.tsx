import React, { useRef } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const DOUBLE_TAP_MS = 600;

export interface PressProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Ignore a second tap right after the first, so nothing is saved twice. Off for keypads. */
  once?: boolean;
}

/** A button that gives under the finger and clicks. */
export const Press = ({ style, onPress, once = true, children, ...props }: PressProps) => {
  const pressed = useSharedValue(0);
  const last = useRef(0);
  const shrink = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * 0.05 }] }));

  const handlePress = (event: GestureResponderEvent) => {
    const time = Date.now();
    if (once && Math.abs(time - last.current) < DOUBLE_TAP_MS) return;
    last.current = time;
    Haptics.selectionAsync().catch(() => {});
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPress={handlePress}
      onPressIn={() => (pressed.value = withSpring(1, { damping: 20, stiffness: 400 }))}
      onPressOut={() => (pressed.value = withSpring(0, { damping: 9, stiffness: 260 }))}
      style={[style, shrink]}
    >
      {children}
    </AnimatedPressable>
  );
};
