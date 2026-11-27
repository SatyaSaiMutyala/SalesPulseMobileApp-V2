import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {AVATAR_COLORS, initialsOf} from './tourHelpers';

type StatTileProps = {
  label: string;
  value: string;
  sub: string;
  /** Gold-outlined tile (the "Needs attention" toggle). */
  hot?: boolean;
  on?: boolean;
  onPress?: () => void;
};

/** Half-width headline tile on the Tour plan screen. */
export function StatTile({label, value, sub, hot, on, onPress}: StatTileProps) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityLabel={label}
      style={[
        styles.tile,
        {
          backgroundColor: on
            ? colors.gold
            : hot
            ? colors.goldSoft
            : colors.white,
          borderColor: hot ? colors.gold : colors.line,
        },
      ]}>
      <AppText
        mono
        sm
        muted
        color={on ? colors.goldInk : undefined}
        style={styles.tileLabel}>
        {label.toUpperCase()}
      </AppText>
      <AppText lg color={on ? colors.goldInk : colors.ink}>
        {value}
      </AppText>
      <AppText
        sm
        muted
        color={on ? colors.goldInk : undefined}
        style={styles.tileSub}>
        {sub}
      </AppText>
    </Pressable>
  );
}

/** Published / Draft marker. */
export function StatusBadge({plan}: {plan: any}) {
  const fg = plan.pub ? colors.ok : '#4F5B54';
  return (
    <View
      style={[
        styles.badge,
        {backgroundColor: plan.pub ? '#DDF1E6' : '#ECEBE4'},
      ]}>
      <View style={[styles.badgeDot, {backgroundColor: fg}]} />
      <AppText sm bold color={fg} style={styles.badgeText}>
        {plan.pub ? 'Published' : 'Draft'}
      </AppText>
    </View>
  );
}

/** Round initials avatar, coloured per employee. */
export function Avatar({name, size = 40}: {name: string; size?: number}) {
  return (
    <View
      style={[
        styles.avatar,
        {
          width: s(size),
          height: s(size),
          borderRadius: s(size) / 2,
          backgroundColor: AVATAR_COLORS[name] || '#6B4FB8',
        },
      ]}>
      <AppText
        bold
        color={colors.white}
        style={{fontSize: fs(size > 36 ? 14 : 11)}}>
        {initialsOf(name)}
      </AppText>
    </View>
  );
}

type ChipProps = {on: boolean; label: string; onPress: () => void};

/** Selectable filter chip. */
export function Chip({on, label, onPress}: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{selected: on}}
      style={[
        styles.chip,
        {
          backgroundColor: on ? colors.green : colors.white,
          borderColor: on ? colors.green : colors.fieldBorder,
        },
      ]}>
      <AppText sm bold color={on ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: '48.5%',
    borderWidth: 1.5,
    borderRadius: ms(16),
    padding: ms(12),
    marginBottom: vs(10),
  },
  tileLabel: {fontSize: fs(10.5)},
  tileSub: {fontSize: fs(11.5)},
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(5),
    paddingHorizontal: s(9),
    paddingVertical: vs(4),
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  badgeDot: {width: s(7), height: s(7), borderRadius: 99},
  badgeText: {fontSize: fs(12)},
  avatar: {alignItems: 'center', justifyContent: 'center'},
  chip: {
    paddingHorizontal: s(12),
    height: vs(38),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
