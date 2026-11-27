import React from 'react';
import {StyleSheet, View} from 'react-native';
import {vs} from '../../theme';
import {AppText} from './AppText';

type Props = {title: string; right?: React.ReactNode};

/** Small-caps section label, with an optional control on the right. */
export function SectionHeader({title, right}: Props) {
  return (
    <View style={styles.row}>
      <AppText mono sm muted bold>
        {title.toUpperCase()}
      </AppText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: vs(8),
    marginBottom: vs(8),
  },
});
