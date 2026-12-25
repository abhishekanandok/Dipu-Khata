import React from 'react';
import {
  View,
  StyleSheet,
  TextInputProps,
} from 'react-native';
import { TextInput, Text } from '../common/Text';
import { Ionicons } from '@expo/vector-icons';
import { Colors, BorderRadius, Spacing } from '../../constants/theme';

interface GlassInputProps extends TextInputProps {
  label?: string;
  error?: string;
  prefix?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap | string;
}

export const GlassInput: React.FC<GlassInputProps> = ({
  label,
  error,
  prefix,
  leftIcon,
  style,
  ...props
}) => {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.inputWrapper, error ? styles.inputError : null]}>
        {leftIcon && (
          <Ionicons
            name={leftIcon as any}
            size={18}
            color={Colors.textMuted}
            style={styles.leftIcon}
          />
        )}
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          placeholderTextColor={Colors.textMuted}
          style={[styles.input, style]}
          // Typing replaces a number already there, instead of adding digits to it.
          selectTextOnFocus={props.keyboardType === 'numeric' || props.keyboardType === 'decimal-pad'}
          {...props}
        />
      </View>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
    width: '100%',
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorderStrong,
    paddingHorizontal: 12,
  },
  leftIcon: {
    marginRight: 8,
  },
  inputError: {
    borderColor: Colors.danger,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  prefix: {
    color: Colors.textSecondary,
    fontSize: 16,
    marginRight: 6,
  },
  input: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 16,
    paddingVertical: 12,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 14,
    marginTop: 4,
  },
});
