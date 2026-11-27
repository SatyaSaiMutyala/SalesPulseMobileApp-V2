import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Pill, Screen} from '../../components/ui';
import {ACL} from '../../data/seed';
import {ms, vs} from '../../theme';

export function ACLScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen
      title="Access Control Master"
      subtitle="Module access by position"
      back
      onBack={() => navigation.goBack()}>
      {ACL.map((entry: any, index: number) => (
        <Card key={entry.m} tint={index}>
          <AppText bold>{entry.m}</AppText>
          <View style={styles.pills}>
            {Object.entries(entry.roles).map(([position, allowed]) => (
              <Pill key={position} label={position} tone={allowed ? 'ok' : 'neutral'} />
            ))}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: {flexDirection: 'row', gap: ms(6), marginTop: vs(8), flexWrap: 'wrap'},
});
