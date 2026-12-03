export const SAFE = {
  left: 56,
  top: 180,
  right: 920,
  bottom: 1520,
  width: 864,
  height: 1340,
} as const;

export const COLORS = {
  cream: '#FAF7F2',
  dark: '#18181B',
  accent: '#E0632A',
  ink: '#1F1B17',
  muted: '#8A817A',
  card: '#FFFFFF',
  cardDark: '#232329',
  codeCard: '#101014',
  success: '#2E9E68',
  fail: '#D64545',
} as const;

export const SUBTITLE = {
  base: '#FFFDF4',
  active: '#FACC15',
  pillLight: 'rgba(24,24,27,0.86)',
  pillDark: 'rgba(39,39,42,0.82)',
} as const;

/** Jangkar layout, relatif terhadap SAFE.top (180px). */
export const LAYOUT = {
  hudHeight: 48,
  titleTop: 64,
  titleHeight: 120,
  cardTop: 210,
  cardHeight: 640,
  mascotTop: 760,
  mascotSize: 140,
  subtitleTop: 1040,
  subtitleHeight: 270,
} as const;

export const themeColors = (theme: 'light' | 'dark') =>
  theme === 'dark'
    ? {
        background: COLORS.dark,
        foreground: COLORS.cream,
        card: COLORS.cardDark,
        border: 'rgba(255,255,255,0.12)',
        muted: '#A9A2B0',
        grid: 'rgba(255,255,255,0.04)',
        grain: 0.045,
        vignette:
          'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 44%, rgba(0,0,0,0.46) 100%)',
        subtitlePill: SUBTITLE.pillDark,
      }
    : {
        background: COLORS.cream,
        foreground: COLORS.ink,
        card: COLORS.card,
        border: 'rgba(31,27,23,0.10)',
        muted: COLORS.muted,
        grid: 'rgba(31,27,23,0.045)',
        grain: 0.035,
        vignette:
          'radial-gradient(circle at 50% 42%, rgba(24,24,27,0) 48%, rgba(24,24,27,0.11) 100%)',
        subtitlePill: SUBTITLE.pillLight,
      };
