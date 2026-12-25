import React from 'react';
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextProps,
} from 'react-native';

/** Anek covers Hindi and English in one family; app.json builds it into the app. */
export const Text = ({ style, ...props }: TextProps) => (
  <NativeText maxFontSizeMultiplier={1.3} {...props} style={[styles.base, style]} />
);

export const TextInput = ({ style, ...props }: React.ComponentProps<typeof NativeTextInput>) => (
  <NativeTextInput maxFontSizeMultiplier={1.3} {...props} style={[styles.base, style]} />
);

const styles = StyleSheet.create({ base: { fontFamily: 'Anek', color: '#07262F', includeFontPadding: false } });
