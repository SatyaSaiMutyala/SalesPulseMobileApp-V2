import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, ms, s, vs} from '../../theme';

type Props = {label: React.ReactNode; value: React.ReactNode};

/** One "label — value" line in a details list. */
export function KeyValue({label, value}: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingVertical: vs(9),
    borderTopWidth: 1,
    borderColor: colors.line,
    gap: ms(10),
  },
  label: {
    width: s(112),
    color: colors.mute,
    fontSize: fs(13.5),
    fontFamily: fonts.semibold,
  },
  value: {flex: 1, color: colors.ink, fontSize: fs(15), fontFamily: fonts.semibold},
});
