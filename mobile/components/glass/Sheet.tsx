import React, { useContext } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Gradients } from '../../constants/theme';
import { GlassBackdrop } from './Glass';

/** Deep teal glass that slides up over the yard; the yard shows through its top edge. */
export const Sheet = ({ style, children, ...props }: ViewProps) => {
  const backdrop = useContext(GlassBackdrop);
  return (
    <View {...props} style={[styles.sheet, style]}>
      <View style={styles.fill}>
        {backdrop && (
          <BlurView
            blurTarget={backdrop}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={45}
            tint="dark"
            style={styles.blur}
          />
        )}
        <LinearGradient colors={[Gradients.sheet[0], Gradients.sheet[1]]} style={styles.melt} />
        <LinearGradient colors={[Gradients.sheet[1], Gradients.sheet[2]]} style={styles.deep} />
      </View>
      {children}
    </View>
  );
};

const RADIUS = { borderTopLeftRadius: 40, borderTopRightRadius: 40 };
const styles = StyleSheet.create({
  sheet: { ...RADIUS, boxShadow: '0 -12px 30px rgba(30,12,0,0.26)' },
  fill: {
    ...StyleSheet.absoluteFill,
    ...RADIUS,
    overflow: 'hidden',
    pointerEvents: 'none',
    borderTopWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  blur: { position: 'absolute', left: 0, right: 0, top: 0, height: 130 },
  melt: { height: 130 },
  deep: { flex: 1, marginTop: -1 },
});
