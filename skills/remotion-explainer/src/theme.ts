export const SAFE = {
  left: 56,
  top: 180,
  right: 920,
  bottom: 1520,
  width: 864,
  height: 1340,
} as const;

// Neobrutalism palette (SSOT untuk job berita neobrutalism)
export const COLORS = {
  // legacy-ish keys (dipakai komponen lama)
  cream: '#F6F4EF',
  dark: '#111111',
  accent: '#B8F266',
  ink: '#1A1A1A',
  muted: '#8A817A',

  card: '#FFFFFF',
  cardDark: '#232329',
  codeCard: '#101014',

  success: '#27C93F',
  fail: '#FF5F56',

  // neobrutalism additions
  hero: '#B8F266',
  grid: '#E2DFD7',
  lavender: '#E9D5FF',
  coral: '#FF8A65',
  sky: '#7DD3FC',
  paper: '#F6F4EF',

  hardShadowInk: '#1A1A1A',
} as const;

// Legacy subtitle system (tidak dipakai untuk neobrutalism, tapi disimpan
// agar komponen lama tidak error impor)
export const SUBTITLE = {
  base: '#FFFDF4',
  active: '#FACC15',
  pillLight: 'rgba(24,24,27,0.86)',
  pillDark: 'rgba(39,39,42,0.82)',
} as const;

// Layout relatif terhadap SAFE.top (y_safe_min = 180px)
export const LAYOUT = {
  // Persistent Top Bar
  hudHeight: 56,

  // Kinetic headline terintegrasi (Baris 1 & 2)
  headlineContextTop: 84, // abs 264
  headlineKeywordTop: 136, // abs 316
  headlineHeight: 260 - 84 + 50,

  // Content stage
  cardTop: 280, // abs 460
  cardHeight: 900, // abs 1380 (memberi ruang CTA/aksi)

  // Avatar legacy (kalau scene lama dipakai)
  mascotTop: 620,
  mascotSize: 160,
} as const;

export const themeColors = (theme: 'light' | 'dark') => {
  if (theme === 'dark') {
    return {
      background: COLORS.dark,
      foreground: COLORS.paper,
      card: COLORS.dark,
      border: COLORS.ink,
      muted: '#B7B0A6',
      grid: 'rgba(255,255,255,0.07)',
      grainOpacity: 0.03,
      vignette:
        'radial-gradient(circle at 50% 42%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.30) 100%)',
      subtitlePill: 'rgba(0,0,0,0.65)',
    };
  }

  return {
    background: COLORS.paper,
    foreground: COLORS.ink,
    card: COLORS.card,
    border: COLORS.ink,
    muted: COLORS.muted,
    grid: 'rgba(31,27,23,0.08)',
    grainOpacity: 0.03,
    vignette:
      'radial-gradient(circle at 50% 42%, rgba(24,24,27,0) 48%, rgba(24,24,27,0.12) 100%)',
    subtitlePill: 'rgba(24,24,27,0.86)',
  };
};
