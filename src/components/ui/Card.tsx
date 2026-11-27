import React from 'react';
import {Pressable, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {colors, ms, radius, shadow} from '../../theme';

type Props = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Index into the soft tint palette (cycles every 4). */
  tint?: number;
};

/** White rounded panel. Pressable when `onPress` is given. */
export function Card({children, style, onPress, tint}: Props) {
  const base: StyleProp<ViewStyle> = [
    styles.card,
    tint !== undefined && {backgroundColor: colors.tint[tint % 4]},
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({pressed}) => [base, pressed && styles.pressed]}>
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: ms(16),
    marginBottom: ms(12),
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow.card,
  },
  pressed: {opacity: 0.85, transform: [{scale: 0.99}]},
});
