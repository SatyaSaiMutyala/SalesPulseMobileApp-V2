import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {colors, ms, s, vs} from '../../theme';
import {AppText} from './AppText';
import {Icon} from './Icon';

type Props = {
  /** Ionicons name, shown in a soft square tile. */
  icon?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  /** Adds a chevron and press feedback. */
  onPress?: () => void;
  /** Background of the icon tile. */
  tint?: string;
};

/** A line in a list card: icon tile, title, subtitle, optional right slot. */
export function ListRow({icon, title, subtitle, right, onPress, tint}: Props) {
  return (
    <Pressable
      onPress={onPress}
      style={({pressed}) => [
        styles.row,
        {backgroundColor: pressed ? colors.pressed : colors.white},
      ]}>
      {!!icon && (
        <View style={[styles.tile, {backgroundColor: tint || colors.okBg}]}>
          <Icon name={icon} size={20} color={colors.green} />
        </View>
      )}
      <View style={styles.body}>
        <AppText bold>{title}</AppText>
        {!!subtitle && (
          <AppText sm muted>
            {subtitle}
          </AppText>
        )}
      </View>
      {right}
      {!!onPress && (
        <Icon name="chevron-forward" size={18} color={colors.mute} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    paddingVertical: vs(13),
    paddingHorizontal: s(14),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  tile: {
    width: s(40),
    height: s(40),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {flex: 1},
});
