import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Pill, Screen} from '../../components/ui';
import {SETTLE} from '../../data/seed';
import {colors, vs} from '../../theme';
import {INR} from '../../utils/format';

export function SettleScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen title="Customer Settlement" back onBack={() => navigation.goBack()}>
      {SETTLE.map((row: any, index: number) => (
        <Card key={row.c} tint={index}>
          <View style={styles.head}>
            <AppText bold style={styles.flex}>
              {row.c}
            </AppText>
            <Pill
              label={row.st}
              tone={row.st === 'Settled' ? 'ok' : row.st === 'Open' ? 'bad' : 'warn'}
            />
          </View>
          <AppText sm muted>
            {row.period}
          </AppText>
          <AppText style={styles.amounts}>
            Due {INR(row.due)} · Paid {INR(row.paid)}
          </AppText>
          <AppText bold color={row.due - row.paid > 0 ? colors.bad : colors.ok}>
            Outstanding {INR(row.due - row.paid)}
          </AppText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {flexDirection: 'row', justifyContent: 'space-between'},
  amounts: {marginTop: vs(6)},
});
