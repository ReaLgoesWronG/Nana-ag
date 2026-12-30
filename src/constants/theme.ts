import type { TextStyle } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Strict 3-radius system: cards/modals (20), controls/panels (12), pills (999) */
export const radius = {
  sm: 12,
  md: 12,
  lg: 12,
  card: 20,
  pill: 999,
} as const;

export const tabularNums: Pick<TextStyle, 'fontVariant'> = {
  fontVariant: ['tabular-nums'],
};

/** Single-grotesk typography scale (DM Sans only, 11px hard floor) */
export const typography = {
  caption: {
    size: 11,
    weight: '400' as const,
    lineHeight: 15,
    fontFamily: 'DMSans_400Regular',
  },
  captionMed: {
    size: 11,
    weight: '500' as const,
    lineHeight: 15,
    fontFamily: 'DMSans_500Medium',
  },
  meta: {
    size: 12,
    weight: '500' as const,
    lineHeight: 16,
    fontFamily: 'DMSans_500Medium',
  },
  body: {
    size: 14,
    weight: '400' as const,
    lineHeight: 20,
    fontFamily: 'DMSans_400Regular',
  },
  bodyMed: {
    size: 14,
    weight: '500' as const,
    lineHeight: 20,
    fontFamily: 'DMSans_500Medium',
  },
  subhead: {
    size: 16,
    weight: '600' as const,
    lineHeight: 22,
    fontFamily: 'DMSans_600SemiBold',
  },
  headline: {
    size: 20,
    weight: '700' as const,
    lineHeight: 26,
    fontFamily: 'DMSans_700Bold',
  },
  display: {
    size: 28,
    weight: '700' as const,
    lineHeight: 34,
    fontFamily: 'DMSans_700Bold',
  },
} as const;

/** True-black-flat palette with 2 WCAG 4.5:1+ greys */
export const colors = {
  background: '#000000',
  surface: '#141416',
  surfaceAlt: '#0D0D0F',
  surfaceElevated: '#222226',
  tabBar: '#08080A',

  textPrimary: '#FFFFFF',
  textSecondary: '#B4B4B4',
  textTertiary: '#8E8E93',
  textDisabled: '#5A5A5E',

  border: '#222226',
  borderSubtle: '#161618',
  borderStrong: '#34343A',

  accent: '#FF385C',
  accentLight: '#FF6B7A',
  accentDark: '#E82A4B',
  accentSoft: 'rgba(255, 56, 92, 0.16)',

  secondary: '#17A697',
  success: '#3FC07A',
  warning: '#FF9500',
  error: '#E5566F',
} as const;
