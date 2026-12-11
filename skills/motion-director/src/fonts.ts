import {loadFont as loadJakarta} from '@remotion/google-fonts/PlusJakartaSans';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';
import {loadFont as loadJetBrainsMono} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as loadPatrickHand} from '@remotion/google-fonts/PatrickHand';
import {loadFont as loadCaveat} from '@remotion/google-fonts/Caveat';

export const {fontFamily: jakarta} = loadJakarta('normal', {
  weights: ['400', '600', '700', '800'],
  subsets: ['latin'],
});

export const {fontFamily: manrope} = loadManrope('normal', {
  weights: ['400', '600', '700'],
  subsets: ['latin'],
});

export const {fontFamily: jetbrainsMono} = loadJetBrainsMono('normal', {
  weights: ['500', '600', '700'],
  subsets: ['latin'],
});

/** Handwriting untuk tema buku_sketcha; fallback aman bila subset gagal dimuat. */
export const {fontFamily: patrickHand} = loadPatrickHand('normal', {
  weights: ['400'],
  subsets: ['latin'],
});

export const {fontFamily: caveat} = loadCaveat('normal', {
  weights: ['600', '700'],
  subsets: ['latin'],
});
