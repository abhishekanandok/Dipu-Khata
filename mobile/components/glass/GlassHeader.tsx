import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors, Spacing } from '../../constants/theme';
import { Icon } from '../common/Icon';
import { Press } from '../common/Press';
import { Text } from '../common/Text';

interface GlassHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
}

export const GlassHeader = ({ title, subtitle, showBack, onBackPress, rightAction }: GlassHeaderProps) => (
  <View style={styles.header}>
    {showBack && onBackPress && (
      <Press onPress={onBackPress} style={styles.back} accessibilityLabel="Back">
        <Icon name="back" size={22} />
      </Press>
    )}
    <View style={styles.titles}>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      {!!subtitle && (
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      )}
    </View>
    {rightAction}
  </View>
);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
  },
  back: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    boxShadow: '0 3px 10px rgba(7, 38, 47, 0.12)',
  },
  titles: { flex: 1 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '600' },
  subtitle: { color: Colors.textSecondary, fontSize: 15 },
});
