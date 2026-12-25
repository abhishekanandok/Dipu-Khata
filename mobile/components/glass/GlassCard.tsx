import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { BorderRadius, Colors } from '../../constants/theme';

interface GlassCardProps extends ViewProps {
  variant?: 'default' | 'highlight' | 'accent' | 'danger';
}

const BORDER = {
  default: '#FFFFFF',
  highlight: 'rgba(7, 80, 95, 0.30)',
  accent: Colors.primary,
  danger: 'rgba(184, 31, 23, 0.45)',
};

/** Plain and cheap to draw, because lists hold hundreds of these. Use Glass over pictures. */
export const GlassCard = ({ variant = 'default', style, ...props }: GlassCardProps) => (
  <View {...props} style={[styles.card, { borderColor: BORDER[variant] }, style]} />
);

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    boxShadow: '0 3px 12px rgba(7, 38, 47, 0.08)',
  },
});
