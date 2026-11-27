import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Pill, Screen} from '../../components/ui';
import {EMPS} from '../../data/seed';

export function EmpScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen
      title="Employee Master"
      subtitle={`${EMPS.length} employees`}
      back
      onBack={() => navigation.goBack()}>
      {EMPS.map((emp: any) => (
        <Card key={emp.id}>
          <View style={styles.head}>
            <AppText bold>{emp.n}</AppText>
            <Pill label={emp.on ? 'Login on' : 'Login off'} tone={emp.on ? 'ok' : 'neutral'} />
          </View>
          <AppText sm muted>
            {emp.id} · {emp.pos} · {emp.area}
          </AppText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {flexDirection: 'row', justifyContent: 'space-between'},
});
