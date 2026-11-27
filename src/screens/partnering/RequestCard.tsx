import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Pill} from '../../components/ui';
import {calc, fm, inrL, POL, score} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {STATUS_TONE} from './helpers';

/** One request in the list or the approval queue. */
export default function RequestCard({request, onOpen}: {request: any; onOpen: (request: any) => void}) {
  const result = calc(request);
  const scored = score(request, result);
  const format: any[] = fm(request.f) as any[];
  const figures: [string, string][] = [
    ['Investment', inrL(result.inv)],
    ['Payback', result.pay === null ? 'Never' : result.pay + ' mo'],
  ];

  return (
    <Card onPress={() => onOpen(request)} style={styles.card}>
      <View style={styles.head}>
        <AppText bold style={styles.flex}>
          {request.title || 'Untitled request'}
        </AppText>
        <Pill label={request.st} tone={STATUS_TONE[request.st]} />
      </View>
      <AppText sm mono muted>
        {request.id}
      </AppText>
      {!!request.loc && (
        <AppText sm muted>
          {request.loc}
        </AppText>
      )}
      <AppText sm style={styles.formatLine}>
        <AppText sm bold color={colors.green}>
          {format[0]}
        </AppText>{' '}
        {format[1]} · {request.city}
        {request.state ? ', ' + request.state : ''}
      </AppText>
      <View style={styles.figures}>
        {figures.map(([label, value]) => (
          <View key={label} style={styles.flex}>
            <AppText sm muted>
              {label}
            </AppText>
            <AppText sm bold>
              {value}
            </AppText>
          </View>
        ))}
        <View style={styles.score}>
          <AppText sm muted>
            Score
          </AppText>
          <Pill label={String(scored.tot)} tone={scored.tot >= 75 ? 'ok' : scored.tot >= POL.min ? 'warn' : 'bad'} />
        </View>
        <Button small variant="outline" title="Open" onPress={() => onOpen(request)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(14)},
  head: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  formatLine: {marginTop: vs(2)},
  figures: {flexDirection: 'row', gap: ms(10), marginTop: vs(8), alignItems: 'center'},
  score: {alignItems: 'center'},
});
