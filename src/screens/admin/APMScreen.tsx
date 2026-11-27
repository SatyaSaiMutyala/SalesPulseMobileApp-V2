import React, {useState} from 'react';
import {StyleSheet, Switch, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Screen} from '../../components/ui';
import {colors} from '../../theme';

export function APMScreen() {
  const navigation = useNavigation<any>();
  const [approvers, setApprovers] = useState<Record<string, boolean>>({
    CEO: true,
    'Zonal Manager': true,
    RSM: false,
  });
  return (
    <Screen
      title="Approval Master"
      subtitle="Who can approve camps"
      back
      onBack={() => navigation.goBack()}>
      <Card tint={1}>
        <AppText bold>CMD</AppText>
        <AppText sm muted>
          Always approves. Cannot be turned off.
        </AppText>
      </Card>
      {Object.keys(approvers).map((position, index) => (
        <Card key={position} tint={index}>
          <View style={styles.row}>
            <View>
              <AppText bold>{position}</AppText>
              <AppText sm muted>
                Can approve camp requests
              </AppText>
            </View>
            <Switch
              value={approvers[position]}
              onValueChange={on => setApprovers({...approvers, [position]: on})}
              trackColor={{true: colors.green}}
            />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
