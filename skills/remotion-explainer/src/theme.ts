export const SAFE = {
  left: 47,
  top: 114,
  right: 880,
  bottom: 1543,
  width: 833,
  height: 1429,
} as const;

export const COLORS = {
  cream: '#FAF7F2',
  dark: '#18181B',
  accent: '#E0632A',
  ink: '#1F1B17',
  muted: '#8A817A',
  card: '#FFFFFF',
  cardDark: '#232329',
  success: '#2E9E68',
  fail: '#D64545',
} as const;

export const themeColors = (theme: 'light' | 'dark') =>
  theme === 'dark'
    ? {
        background: COLORS.dark,
        foreground: COLORS.cream,
        card: COLORS.cardDark,
        border: 'rgba(255,255,255,0.12)',
        muted: '#A9A2B0',
      }
    : {
        background: COLORS.cream,
        foreground: COLORS.ink,
        card: COLORS.card,
        border: 'rgba(31,27,23,0.10)',
        muted: COLORS.muted,
      };
