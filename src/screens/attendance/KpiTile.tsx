import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {AppText} from '../../components/ui';
import {colors, fs, ms, vs} from '../../theme';

type Props = {
  label: string;
  value: string;
  sub: string;
  /** Gold-outlined tile (the "Needs a look" toggle). */
  hot?: boolean;
  /** Toggle is active: solid gold. */
  on?: boolean;
  onPress?: () => void;
};

/** Half-width summary tile; tappable only when `onPress` is given. */
export function KpiTile({label, value, sub, hot, on, onPress}: Props) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityLabel={label}
      style={[
        styles.tile,
        {
          backgroundColor: on ? colors.gold : hot ? colors.goldSoft : colors.white,
          borderColor: hot ? colors.gold : colors.line,
        },
      ]}>
      <AppText mono sm muted color={on ? colors.goldInk : undefined} style={styles.label}>
        {label.toUpperCase()}
      </AppText>
      <AppText lg color={on ? colors.goldInk : colors.ink}>
        {value}
      </AppText>
      <AppText sm muted color={on ? colors.goldInk : undefined} style={styles.sub}>
        {sub}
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
  label: {fontSize: fs(10.5)},
  sub: {fontSize: fs(11.5)},
});
