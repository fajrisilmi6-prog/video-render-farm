import {loadFont as loadJakarta} from '@remotion/google-fonts/PlusJakartaSans';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';
import {loadFont as loadJetBrainsMono} from '@remotion/google-fonts/JetBrainsMono';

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
