/**
 * Responsive sizing, built on react-native-size-matters.
 *
 * The design was drawn on a 390 × 844 phone. size-matters scales from its own
 * 350 × 680 guideline, so every helper first converts a design value to that
 * guideline. The result: on a 390-wide phone a value renders exactly as
 * designed, and on anything else it scales in proportion.
 *
 *   s(n)   horizontal sizes: widths, icon sizes, horizontal padding/margin
 *   vs(n)  vertical sizes: heights, vertical padding/margin
 *   ms(n)  "moderate" sizes that should grow gently: radius, gaps, borders,
 *          paddings that apply to both axes
 *   fs(n)  font sizes (gentler still, so text never balloons on tablets)
 */
import {
  moderateScale,
  scale,
  verticalScale,
} from 'react-native-size-matters';

const DESIGN_WIDTH = 390;
const DESIGN_HEIGHT = 844;
const GUIDELINE_WIDTH = 350;
const GUIDELINE_HEIGHT = 680;

const W = GUIDELINE_WIDTH / DESIGN_WIDTH;
const H = GUIDELINE_HEIGHT / DESIGN_HEIGHT;

export const s = (size: number): number => scale(size * W);
export const vs = (size: number): number => verticalScale(size * H);
export const ms = (size: number, factor = 0.5): number =>
  moderateScale(size * W, factor);
export const fs = (size: number): number => moderateScale(size * W, 0.35);
