/** Colours and sizes for the river-bank glass theme. Every pair used for text passes 4.5:1. */
export const Colors = {
  background: '#E6F0F1',
  surface: 'rgba(255, 255, 255, 0.86)',
  surfaceLight: 'rgba(255, 255, 255, 0.96)',
  surfaceBorder: 'rgba(7, 38, 47, 0.13)',
  surfaceBorderStrong: 'rgba(7, 38, 47, 0.40)',
  tint: 'rgba(7, 80, 95, 0.07)',

  primary: '#07505F',
  primaryLight: '#07505F',
  primaryDark: '#04303C',
  primaryGlass: 'rgba(7, 80, 95, 0.12)',

  success: '#00583B',
  successGlass: 'rgba(0, 88, 59, 0.12)',
  danger: '#B81F17',
  dangerGlass: 'rgba(196, 35, 26, 0.10)',
  warning: '#7A4A00',
  warningGlass: 'rgba(255, 177, 43, 0.28)',
  info: '#07505F',
  infoGlass: 'rgba(7, 80, 95, 0.12)',

  textPrimary: '#07262F',
  textSecondary: '#33464C',
  textMuted: '#4F636A',
  textInverse: '#FFFFFF',

  gold: '#FFC24A',
  onGold: '#2B1503',
  deep: '#04303C',
};

export const Gradients = {
  gold: ['#FFD873', '#FFBC40', '#FFC04A'] as const,
  sheet: ['rgba(4,58,72,0.80)', '#05404E', '#04303C'] as const,
  clear: ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.16)'] as const,
  dark: ['rgba(5,34,42,0.42)', 'rgba(5,34,42,0.50)', 'rgba(5,34,42,0.58)'] as const,
  light: ['rgba(255,255,255,0.97)', 'rgba(247,251,251,0.95)', 'rgba(238,248,249,0.93)'] as const,
};

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const BorderRadius = { sm: 12, md: 17, lg: 24, xl: 30, full: 9999 };
