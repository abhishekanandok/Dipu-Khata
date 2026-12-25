import React from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Colors } from '../../constants/theme';
import { Press, type PressProps } from '../common/Press';
import { Text } from '../common/Text';
import { GlassFill } from './Glass';

interface GlassButtonProps extends Omit<PressProps, 'children'> {
  title: string;
  /** `glass` is for dark pictures; the rest are for light screens. */
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'glass';
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const HEIGHT = { sm: 42, md: 50, lg: 58 };
const FONT = { sm: 16, md: 17, lg: 20 };
const INK = {
  primary: Colors.onGold,
  secondary: Colors.textPrimary,
  danger: '#FFFFFF',
  outline: Colors.primary,
  glass: '#FFFFFF',
};

export const GlassButton = ({
  title,
  variant = 'primary',
  loading = false,
  size = 'md',
  icon,
  disabled,
  style,
  ...props
}: GlassButtonProps) => {
  const radius = HEIGHT[size] / 2;
  const material = variant === 'primary' ? 'gold' : variant === 'glass' ? 'dark' : null;
  const off = !!disabled && !loading;
  const color = off ? Colors.textMuted : INK[variant];
  return (
    <Press
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled || loading, busy: loading }}
      {...props}
      disabled={disabled || loading}
      style={[
        styles.button,
        { minHeight: HEIGHT[size], borderRadius: radius, paddingHorizontal: size === 'sm' ? 16 : 20 },
        off ? styles.off : variant === 'primary' ? styles.gold : variant !== 'glass' && styles[variant],
        style,
      ]}
    >
      {material && !off && <GlassFill tone={material} radius={radius} />}
      {loading ? (
        <ActivityIndicator color={color} size="small" />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ color, fontSize: FONT[size], fontWeight: '600', textAlign: 'center', flexShrink: 1 }}>
            {title}
          </Text>
        </View>
      )}
    </Press>
  );
};

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  gold: { boxShadow: '0 6px 16px rgba(120,55,0,0.26)' },
  off: { backgroundColor: 'rgba(7, 38, 47, 0.10)' },
  secondary: { backgroundColor: 'rgba(7, 80, 95, 0.12)' },
  danger: { backgroundColor: Colors.danger },
  outline: { borderWidth: 1.5, borderColor: Colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
