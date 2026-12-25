import React, { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import type { HeapKey } from '../../constants/materials';

export type Light = 'dawn' | 'dusk' | 'night';

/** The yard is lit as it is outside right now. */
export function lightNow(hour = new Date().getHours()): Light {
  if (hour >= 5 && hour < 16) return 'dawn';
  return hour >= 16 && hour < 20 ? 'dusk' : 'night';
}

export const SCENE = { width: 390, height: 600 };

const PICTURES = {
  dawn: {
    yard: require('../../assets/yard/bgd.webp'),
    balu: require('../../assets/yard/d0.webp'),
    gitti: require('../../assets/yard/d1.webp'),
    char: require('../../assets/yard/d2.webp'),
    cement: require('../../assets/yard/d3.webp'),
  },
  dusk: {
    yard: require('../../assets/yard/bg.webp'),
    balu: require('../../assets/yard/l0.webp'),
    gitti: require('../../assets/yard/l1.webp'),
    char: require('../../assets/yard/l2.webp'),
    cement: require('../../assets/yard/l3.webp'),
  },
};
const SARIYA = require('../../assets/materials/sariya.png');
const EENT = require('../../assets/materials/eent.png');

/** Foot of each heap in the 390 x 600 scene, and its full height above that. */
const FEET: Record<HeapKey, { x: number; y: number; height: number }> = {
  balu: { x: 85, y: 440, height: 113 },
  gitti: { x: 180, y: 402, height: 85 },
  char: { x: 258, y: 420, height: 66 },
  cement: { x: 317, y: 400, height: 82 },
  sariya: { x: 203, y: 450, height: 55 },
  eent: { x: 340, y: 446, height: 54 },
};
const SPRITES = { sariya: { x: 144, y: 371, width: 118 }, eent: { x: 292, y: 381, width: 96 } };
/** Furthest first, so nearer heaps cover the ones behind. */
const DEPTH: HeapKey[] = ['cement', 'gitti', 'char', 'balu', 'sariya', 'eent'];

/** Top of a heap in scene units; labels hang from here. */
export const heapTop = (key: HeapKey, scale: number) => ({
  x: FEET[key].x,
  y: FEET[key].y - FEET[key].height * scale,
});

interface YardSceneProps {
  width: number;
  light: Light;
  /** 0 hides a heap, 1 is its full size. */
  heaps: Partial<Record<HeapKey, number>>;
  top?: number;
  children?: ReactNode;
}

export const YardScene = ({ width, light, heaps, top = 0, children }: YardSceneProps) => {
  const k = width / SCENE.width;
  const pictures = PICTURES[light === 'dawn' ? 'dawn' : 'dusk'];
  const box = { width, height: SCENE.height * k };
  return (
    <View style={[styles.scene, box, { top: top * k }]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Image source={pictures.yard} style={box} contentFit="fill" />
      {DEPTH.map((key, order) => {
        const sprite = key === 'sariya' || key === 'eent' ? SPRITES[key] : null;
        const height = sprite ? sprite.width * 0.8333 : 0;
        return (
          <Heap
            key={key}
            scale={heaps[key] ?? 0}
            delay={150 + order * 110}
            origin={[FEET[key].x * k, FEET[key].y * k, 0]}
            box={box}
          >
            {sprite ? (
              <Image
                source={key === 'sariya' ? SARIYA : EENT}
                contentFit="fill"
                style={{ position: 'absolute', left: sprite.x * k, top: sprite.y * k, width: sprite.width * k, height: height * k }}
              />
            ) : (
              <Image source={pictures[key as 'balu']} style={box} contentFit="fill" />
            )}
          </Heap>
        );
      })}
      {light === 'night' && (
        <LinearGradient colors={['rgba(2,18,34,0.62)', 'rgba(2,18,34,0.34)']} style={StyleSheet.absoluteFill} />
      )}
      {children}
    </View>
  );
};

interface HeapProps {
  scale: number;
  delay: number;
  origin: [number, number, number];
  box: { width: number; height: number };
  children: ReactNode;
}

const Heap = ({ scale, delay, origin, box, children }: HeapProps) => {
  const still = useReducedMotion();
  const size = useSharedValue(0);
  const first = useSharedValue(true);
  useEffect(() => {
    if (still) {
      size.value = scale;
      return;
    }
    const wait = first.value ? delay : 0;
    first.value = false;
    size.value = withDelay(wait, scale > 0 ? withSpring(scale, { damping: 15, stiffness: 120 }) : withTiming(0, { duration: 260 }));
  }, [scale, delay, still, size, first]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, size.value * 4),
    transform: [{ scale: Math.max(0.001, size.value) }],
  }));
  return <Animated.View style={[styles.layer, box, { transformOrigin: origin }, style]}>{children}</Animated.View>;
};

const styles = StyleSheet.create({
  scene: { position: 'absolute', left: 0, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
});
