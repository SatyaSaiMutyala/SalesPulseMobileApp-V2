import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Screen} from '../../components/ui';
import {CATALOG} from '../../data/seed';
import {ms} from '../../theme';
import {INR} from '../../utils/format';

export function BPMScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen
      title="Price Master"
      subtitle="Base price by approver"
      back
      onBack={() => navigation.goBack()}>
      {/* Catalogue rows are [test name, test code, listed price]. */}
      {CATALOG.map(([name, code, price]: [string, string, number], index: number) => (
        <Card key={code} tint={index} style={styles.card}>
          <View style={styles.head}>
            <AppText bold>
              <AppText mono sm color="#5B4A12">
                {code}
                {'  '}
              </AppText>
              {name}
            </AppText>
          </View>
          <AppText sm muted>
            Listed {INR(price)}
          </AppText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(14)},
  head: {flexDirection: 'row', justifyContent: 'space-between'},
});
