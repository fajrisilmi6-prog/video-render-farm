import type {ThemeId} from './types';

export type MotionTheme = {
  id: ThemeId;
  bg: string;
  bg2: string;
  card: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  accent2: string;
  border: string;
  soft: string;
  shadow: string;
  dark: boolean;
};

export const THEMES: Record<ThemeId, MotionTheme> = {
  brand_lime: {
    id: 'brand_lime',
    bg: '#F6F4EF',
    bg2: '#E9EEE2',
    card: '#FFFFFF',
    ink: '#151515',
    muted: '#5D625A',
    accent: '#B8F266',
    accentInk: '#151515',
    accent2: '#7DD3FC',
    border: '#151515',
    soft: '#E9F6D8',
    shadow: '8px 8px 0 #151515',
    dark: false,
  },
  midnight_lime: {
    id: 'midnight_lime',
    bg: '#080B12',
    bg2: '#101827',
    card: '#111827',
    ink: '#F5F7F2',
    muted: '#AAB4C2',
    accent: '#C8F751',
    accentInk: '#0A0D12',
    accent2: '#7DD3FC',
    border: '#2B3545',
    soft: '#172314',
    shadow: '0 20px 70px rgba(0,0,0,0.38)',
    dark: true,
  },
  candy_pop: {
    id: 'candy_pop',
    bg: '#FFF3F8',
    bg2: '#EDE7FF',
    card: '#FFFFFF',
    ink: '#261936',
    muted: '#74677F',
    accent: '#FF7AB8',
    accentInk: '#261936',
    accent2: '#8B7CFF',
    border: '#261936',
    soft: '#FFE0EE',
    shadow: '8px 8px 0 #261936',
    dark: false,
  },
  mono_editorial: {
    id: 'mono_editorial',
    bg: '#F4F1EA',
    bg2: '#E8E3D9',
    card: '#FAF8F3',
    ink: '#191816',
    muted: '#6A655D',
    accent: '#E7683C',
    accentInk: '#FFFFFF',
    accent2: '#D7C7A3',
    border: '#292621',
    soft: '#EFE7DA',
    shadow: '7px 7px 0 #292621',
    dark: false,
  },
  buku_sketcha: {
    id: 'buku_sketcha',
    bg: '#F7F2E7',
    bg2: '#F1EAD9',
    card: '#FFFFFF',
    ink: '#26221C',
    muted: '#8A8478',
    accent: '#FFE84A',
    accentInk: '#26221C',
    accent2: '#E86C6C',
    border: '#26221C',
    soft: '#FBF6EA',
    shadow: '6px 6px 0 #26221C',
    dark: false,
  },
};

export const resolveTheme = (id?: ThemeId): MotionTheme => THEMES[id ?? 'brand_lime'] ?? THEMES.brand_lime;
