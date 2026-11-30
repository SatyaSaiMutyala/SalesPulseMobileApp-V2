import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text} from 'react-native';
import {colors, fonts, fs, ms, radius, s, shadow, vs} from '../../theme';
import {Icon} from './Icon';

export type ButtonVariant = 'primary' | 'gold' | 'outline' | 'danger';

const BG: Record<ButtonVariant, string> = {
  primary: colors.green,
  gold: colors.gold,
  outline: colors.white,
  danger: colors.bad,
};

type Props = {
  title: React.ReactNode;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** Ionicons name shown before the title. */
  icon?: string;
  disabled?: boolean;
  /** 42px tall instead of 52px. */
  small?: boolean;
  /** Shows a spinner and ignores presses while something is being sent. */
  loading?: boolean;
};

/**
 * Full-width action button. It stretches (`flex: 1`), so two buttons in a row
 * share the width equally.
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  small,
  loading,
}: Props) {
  const fg =
    variant === 'outline'
      ? colors.ink
      : variant === 'gold'
      ? colors.goldInk
      : colors.white;
  const height = vs(small ? 42 : 52);
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{disabled: !!disabled || !!loading, busy: !!loading}}
      style={({pressed}) => [
        styles.btn,
        {
          height,
          minHeight: height,
          backgroundColor: BG[variant],
          borderWidth: variant === 'outline' ? 1.5 : 0,
          opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
        },
        variant !== 'outline' && !disabled && shadow.card,
        pressed && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        !!icon && <Icon name={icon} size={19} color={fg} />
      )}
      <Text style={[styles.text, {color: fg, fontSize: fs(small ? 14 : 16)}]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.btn,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ms(8),
    paddingHorizontal: s(18),
    flex: 1,
    alignSelf: 'stretch',
  },
  pressed: {transform: [{scale: 0.985}]},
  text: {fontFamily: fonts.bold},
});
