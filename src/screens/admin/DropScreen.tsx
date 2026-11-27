import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Pill, Screen} from '../../components/ui';
import {DROP} from '../../data/seed';
import {ms, vs} from '../../theme';

export function DropScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen title="Dropdown Master" back onBack={() => navigation.goBack()}>
      {DROP.map((list: any, index: number) => (
        <Card key={list.n} tint={index}>
          <AppText bold>{list.n}</AppText>
          <View style={styles.pills}>
            {list.v.map((value: string) => (
              <Pill key={value} label={value} />
            ))}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6), marginTop: vs(8)},
});
