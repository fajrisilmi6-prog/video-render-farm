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

// Safe zone tunggal untuk semua explainer 1080x1920 (SSOT).
// DESIGN.md §11: konten penting x 48..880, y 180..1600. Handle/CTA di y>1444
// (zona subtitle + UI platform) dilarang. y 1600..1728 adalah zona tertutup UI
// TikTok/Reels (progress bar + tombol aksi).
export const SAFE_ZONE = {
  left: 48,
  right: 880,
  top: 180,
  bottom: 1600,
} as const;

// Satu-satunya sumber posisi subtitle + pill atas untuk template flat_vector/explainer.
// Subtitle minHeight 128 + padding: top 1462 -> bawah 1462+128+~36 = 1626, MELEBIHI
// SAFE_ZONE.bottom 1600. Jadi subtitle dikunci di sini dan tidak boleh diubah per job.
export const SUBTITLE_TOP = 1444;
export const TOP_PILL_TOP = 196;
export const TOP_PILL_LEFT = 64;
export const TOP_PILL_RIGHT = 64;

// Kartu konten: 452..880 (kanan = SAFE_ZONE.right). Maskot 64..444, jadi tidak
// ada tabrakan maskot-kartu; lebar 428 menjaga teks tetap di dalam safe zone.
export const CARD_LEFT = 452;
export const CARD_WIDTH = SAFE_ZONE.right - CARD_LEFT;
export const CARD_TOP = 575;

// Notebook palette (SSOT mode notebook, gaya Buku Sketsa).
// Kertas krem + tinta hitam + highlighter kuning adalah satu-satunya aksen.
export const NOTEBOOK = {
  paper: '#F6F2E9',
  ink: '#111111',
  highlighter: '#FDE27A',
  ruledLine: '#C5CBD1',
  marginLine: '#E5A3A3',
  hairRed: '#E0632A',
  grey: '#8A8D93',
} as const;

// Posisi notebook: semua elemen di dalam SAFE_ZONE, subtitle persis sama
// dengan flat_vector (SUBTITLE_TOP) agar satu kontrak layout untuk dua engine.
export const NOTEBOOK_LAYOUT = {
  marginX: 86, // garis margin merah dari tepi kiri (referensi notebook)
  tapeTop: 200,
  titleTop: 252,
  figureTop: 1010,
  figureLeft: 110,
  pageNumberRight: 880,
  pageNumberBottom: 1420, // di bawah subtitle? tidak — di atas bar subtitle, tetap di dalam zona aman
} as const;
