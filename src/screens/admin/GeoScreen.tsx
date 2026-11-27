import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Card, Pill, Screen} from '../../components/ui';
import {GEO} from '../../data/seed';
import {ms, vs} from '../../theme';

export function GeoScreen() {
  const navigation = useNavigation<any>();
  return (
    <Screen
      title="Geo Master"
      subtitle="Zone, state, region, area"
      back
      onBack={() => navigation.goBack()}>
      {GEO.map((geo: any, index: number) => (
        <Card key={geo.reg} tint={index}>
          <AppText bold>
            {geo.st} · {geo.reg}
          </AppText>
          <AppText sm muted>
            Zone {geo.z}
          </AppText>
          <View style={styles.pills}>
            {geo.areas.map((area: string) => (
              <Pill key={area} label={area} />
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
