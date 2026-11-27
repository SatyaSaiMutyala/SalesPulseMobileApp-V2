import React from 'react';
import {StyleSheet, View} from 'react-native';
import {colors, ms} from '../../theme';

/** Sticky action bar at the bottom of a screen; holds one or two Buttons. */
export function BottomBar({children}: {children?: React.ReactNode}) {
  return <View style={styles.bar}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: ms(10),
    padding: ms(12),
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
});
