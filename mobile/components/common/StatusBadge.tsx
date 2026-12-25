import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { Text } from './Text';
import { Colors, BorderRadius } from '../../constants/theme';

export type BadgeVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  hindiLabel?: string;
  variant?: BadgeVariant;
  status?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  hindiLabel,
  variant,
  status,
}) => {
  const resolveVariant = (): BadgeVariant => {
    if (variant) return variant;
    if (status) {
      const s = status.toUpperCase();
      if (['COMPLETED', 'PAID', 'DELIVERED', 'CONVERTED'].includes(s)) return 'success';
      if (['CANCELLED', 'REJECTED', 'FAILED', 'UNPAID'].includes(s)) return 'danger';
      if (['PENDING', 'PARTIAL', 'DRAFT', 'SENT'].includes(s)) return 'warning';
      if (['INFO', 'PROCESSING'].includes(s)) return 'info';
    }
    return 'neutral';
  };

  const activeVariant = resolveVariant();

  const getBadgeColors = () => {
    switch (activeVariant) {
      case 'success':
        return { bg: Colors.successGlass, border: Colors.success, text: Colors.success };
      case 'danger':
        return { bg: Colors.dangerGlass, border: Colors.danger, text: Colors.danger };
      case 'warning':
        return { bg: Colors.warningGlass, border: Colors.warning, text: Colors.warning };
      case 'info':
        return { bg: Colors.infoGlass, border: Colors.info, text: Colors.info };
      default:
        return {
          bg: Colors.tint,
          border: Colors.surfaceBorder,
          text: Colors.textSecondary,
        };
    }
  };

  const colors = getBadgeColors();

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors.bg,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.text, { color: colors.text }]}>
        {label}
        {hindiLabel ? ` (${hindiLabel})` : ''}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
