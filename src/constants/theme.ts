export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  card: 20,
  pill: 999,
} as const;

export const typography = {
  caption: {
    size: 11,
    weight: '400' as const,
    lineHeight: 15,
    fontFamily: 'Montserrat_400Regular',
  },
  captionMed: {
    size: 11,
    weight: '500' as const,
    lineHeight: 15,
    fontFamily: 'Montserrat_500Medium',
  },
  body: {
    size: 13,
    weight: '400' as const,
    lineHeight: 19,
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
    size: 18,
    weight: '700' as const,
    lineHeight: 24,
    fontFamily: 'DMSans_700Bold',
  },
  display: {
    size: 28,
    weight: '700' as const,
    lineHeight: 34,
    fontFamily: 'DMSans_700Bold',
  },
} as const;

export const colors = {
  background: '#000000',
  surface: '#1C1C1E',
  surfaceAlt: '#111111',
  surfaceElevated: '#2C2C2E',
  tabBar: '#0A0A0A',

  textPrimary: '#FFFFFF',
  textSecondary: '#8E8E93',
  textTertiary: '#5E5E60',
  textDisabled: '#3A3A3C',

  border: '#2C2C2E',
  borderSubtle: '#1C1C1E',
  borderStrong: '#3A3A3C',

  accent: '#FF385C',
  accentLight: '#FF6B7A',
  accentDark: '#E82A4B',
  accentSoft: 'rgba(255, 56, 92, 0.18)',

  secondary: '#17A697',
  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',
} as const;
