import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, ms, vs} from '../../theme';
import {AppText} from './AppText';
import {Card} from './Card';

type KpiProps = {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  /** Tint index (0-3). */
  tint?: number;
  onPress?: () => void;
};

/** Headline number tile. Two sit side by side inside a <Grid>. */
export function Kpi({label, value, sub, tint = 0, onPress}: KpiProps) {
  return (
    <Card tint={tint} onPress={onPress} style={styles.kpi}>
      <AppText mono sm muted>
        {label.toUpperCase()}
      </AppText>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
        {value}
      </Text>
      {!!sub && (
        <AppText sm muted style={styles.sub}>
          {sub}
        </AppText>
      )}
    </Card>
  );
}

/** Wrapping row with a 10px gap, for KPI tiles and other half-width cards. */
export function Grid({children}: {children?: React.ReactNode}) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  kpi: {flex: 1, minWidth: '46%', marginBottom: 0, padding: ms(14)},
  value: {
    fontSize: fs(22),
    fontFamily: fonts.bold,
    color: colors.ink,
    marginTop: vs(4),
  },
  sub: {marginTop: vs(2)},
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(10),
    marginBottom: vs(12),
  },
});
