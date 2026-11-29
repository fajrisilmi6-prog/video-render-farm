import {loadFont as loadJakarta} from '@remotion/google-fonts/PlusJakartaSans';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';

export const {fontFamily: jakarta} = loadJakarta('normal', {
  weights: ['400', '600', '800'],
  subsets: ['latin'],
});

export const {fontFamily: manrope} = loadManrope('normal', {
  weights: ['400', '600'],
  subsets: ['latin'],
});
