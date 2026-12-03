export const SAFE = {
  left: 100, // (1080 - 880) / 2 -> centered, 100px safe margin left & right
  top: 180, // Safe zone top: 180px
  bottom: 1600, // 1920 - 320 -> Safe zone bottom: 320px
  width: 880, // Max width: 880px
  height: 1420, // 1920 - 180 - 320
} as const;

// Neobrutalism palette (SSOT untuk job berita neobrutalism)
export const COLORS = {
  cream: '#F6F4EF',
  dark: '#111111',
  accent: '#B8F266',
  ink: '#1A1A1A',
  muted: '#555555',
  card: '#FFFFFF',
  cardDark: '#1A1A1A',
  codeCard: '#101014',

  success: '#27C93F',
  fail: '#FF5F56',

  hero: '#B8F266',
  grid: '#E2DFD7',
  gridDark: '#262626',
  lavender: '#E9D5FF',
  coral: '#FF8A65',
  sky: '#7DD3FC',
  paper: '#F6F4EF',

  hardShadowInk: '#1A1A1A',
} as const;

// Dynamic colors contract per Guardrail #1:
// isDark === true: Background #111111, Main Text #FFFFFF, Secondary Text #D4D4D4, Border #333333
// isDark === false: Background #F6F4EF, Main Text #1A1A1A, Secondary Text #555555, Border #1A1A1A
export interface DynamicTheme {
  isDark: boolean;
  background: string;
  mainText: string;
  secondaryText: string;
  border: string;
  cardBg: string;
  shadow: string;
  gridColor: string;
}

export const getThemeColors = (theme?: 'light' | 'dark'): DynamicTheme => {
  const isDark = theme === 'dark';
  return {
    isDark,
    background: isDark ? '#111111' : '#F6F4EF',
    mainText: isDark ? '#FFFFFF' : '#1A1A1A',
    secondaryText: isDark ? '#D4D4D4' : '#555555',
    border: isDark ? '#333333' : '#1A1A1A',
    cardBg: isDark ? '#111111' : '#FFFFFF',
    shadow: isDark ? '4px 4px 0px #000000' : '4px 4px 0px #1A1A1A',
    gridColor: isDark ? 'rgba(255,255,255,0.06)' : '#E2DFD7',
  };
};

export const themeColors = (theme: 'light' | 'dark') => {
  const dt = getThemeColors(theme);
  return {
    background: dt.background,
    foreground: dt.mainText,
    card: dt.cardBg,
    border: dt.border,
    muted: dt.secondaryText,
    grid: dt.gridColor,
    grainOpacity: 0.02,
    vignette: dt.isDark
      ? 'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.30) 100%)'
      : 'radial-gradient(circle at 50% 42%, rgba(24,24,27,0) 48%, rgba(24,24,27,0.08) 100%)',
    subtitlePill: dt.isDark ? 'rgba(0,0,0,0.65)' : 'rgba(24,24,27,0.86)',
  };
};

// Layout constants centered within 880px
export const LAYOUT = {
  hudHeight: 56,
  headlineContextTop: 76,
  headlineKeywordTop: 122,
  headlineHeight: 180,
  cardTop: 270,
} as const;
