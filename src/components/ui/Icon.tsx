import React from 'react';
import {Ionicons} from '@react-native-vector-icons/ionicons/static';
import {colors, s} from '../../theme';

type Props = {
  /** Any Ionicons glyph name, e.g. "home", "chevron-forward". */
  name: string;
  /** Design size in px (scaled for the device). Default 22. */
  size?: number;
  color?: string;
};

export function Icon({name, size = 22, color = colors.ink}: Props) {
  return <Ionicons name={name as never} size={s(size)} color={color} />;
}
