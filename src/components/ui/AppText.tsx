import React from 'react';
import {StyleProp, Text, TextProps, TextStyle} from 'react-native';
import {colors, fonts, fs, monoFont} from '../../theme';

type Props = TextProps & {
  /** Bold (700). `lg` and `xl` are always bold. */
  bold?: boolean;
  /** Muted grey-green instead of ink. */
  muted?: boolean;
  /** 12.5px */
  sm?: boolean;
  /** 19px, bold */
  lg?: boolean;
  /** 28px, bold */
  xl?: boolean;
  /** Explicit colour; wins over `muted`. */
  color?: string;
  /** Label look: medium weight with wider tracking, for small-caps labels and codes. */
  mono?: boolean;
  style?: StyleProp<TextStyle>;
};

/** The app's text. Default is 15px ink. */
export function AppText({
  children,
  style,
  bold,
  muted,
  sm,
  lg,
  xl,
  color,
  mono,
  ...rest
}: Props) {
  return (
    <Text
      {...rest}
      style={[
        {
          color: color || (muted ? colors.mute : colors.ink),
          fontSize: fs(xl ? 28 : lg ? 19 : sm ? 12.5 : 15),
          fontFamily: bold || xl || lg ? fonts.bold : fonts.regular,
        },
        mono && {
          fontFamily: bold ? fonts.semibold : monoFont,
          letterSpacing: 0.8,
        },
        style,
      ]}>
      {children}
    </Text>
  );
}
