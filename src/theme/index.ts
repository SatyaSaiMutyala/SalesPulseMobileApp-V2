import {Platform, ViewStyle} from 'react-native';
import {ms} from './metrics';

export {colors} from './colors';
export {fs, ms, s, vs} from './metrics';

/**
 * The gap on the left and right edge of every screen (design units; `s(GUTTER)` in a style).
 * Change it here and the whole app follows.
 */
export const GUTTER = 10;

/** Corner radii. */
export const radius = {
  card: ms(18),
  pill: 99,
  btn: ms(14),
  field: ms(14),
  sheet: ms(26),
} as const;

/** Soft elevation, so cards lift off the cream background. */
export const shadow = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#1B2A22',
      shadowOpacity: 0.07,
      shadowRadius: 10,
      shadowOffset: {width: 0, height: 4},
    },
    default: {elevation: 2},
  }) as ViewStyle,
  raised: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#1B2A22',
      shadowOpacity: 0.16,
      shadowRadius: 16,
      shadowOffset: {width: 0, height: 8},
    },
    default: {elevation: 6},
  }) as ViewStyle,
} as const;

/**
 * Poppins, one family name per weight.
 *
 * Always set `fontFamily: fonts.xxx` on text instead of `fontWeight`: with a
 * custom font, Android picks the face from the family name, not the weight.
 *   400 → regular · 500 → medium · 600 → semibold · 700 and above → bold
 *
 * Bold is the heaviest weight in the app; headings do not use extra-bold.
 */
export const fonts = {
  regular: 'Poppins-Regular',
  medium: 'Poppins-Medium',
  semibold: 'Poppins-SemiBold',
  bold: 'Poppins-Bold',
} as const;

/** Small-caps "label" look (codes, eyebrow labels): Poppins with wider tracking. */
export const monoFont = fonts.medium;
