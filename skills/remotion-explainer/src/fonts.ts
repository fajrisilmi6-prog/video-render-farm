import {loadFont as loadJakarta} from '@remotion/google-fonts/PlusJakartaSans';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';
import {loadFont as loadJetBrainsMono} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as loadCaveat} from '@remotion/google-fonts/Caveat';

export const {fontFamily: jakarta} = loadJakarta('normal', {
  weights: ['400', '600', '700', '800'],
  subsets: ['latin'],
});

export const {fontFamily: manrope} = loadManrope('normal', {
  weights: ['400', '600', '800'],
  subsets: ['latin'],
});

export const {fontFamily: jetbrainsMono} = loadJetBrainsMono('normal', {
  weights: ['500', '600'],
  subsets: ['latin'],
});

// Handwritten marker untuk mode notebook. Weight terverifikasi dari
// @remotion/google-fonts 4.0.547: Caveat hanya 400/500/600/700 (latin-ext ikut).
// Jangan pakai 800/900 — sumber tidak menyediakannya (pelajaran font flat_vector).
export const {fontFamily: caveat} = loadCaveat('normal', {
  weights: ['400', '600', '700'],
  subsets: ['latin', 'latin-ext'],
});
