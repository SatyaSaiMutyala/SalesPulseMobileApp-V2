import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {ApiError} from '../../api/types';
import {AppText, Button, Card, Field, Pill, Screen, showSnack, Skeleton} from '../../components/ui';
import {useCreditRequestQuery, useDecideCreditMutation} from '../../features/credit/creditApi';
import {colors, ms, vs} from '../../theme';
import {CreditFigures, CreditHistoryRow, inr} from '../pipeline/record/CreditLimitCard';

/**
 * One credit limit request (route 'CreditLimit', params {id}): who asked for what and why, the client's
 * credit figures and limit history, and — for whoever may decide it — Approve / Decline with a note.
 * The rules are the server's (the website's CreditLimitRequestResource).
 */
export default function CreditLimitScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id: string = route.params?.id || '';
  const {data, error, isLoading, refetch} = useCreditRequestQuery(id, {skip: !id});
  const [decide, {isLoading: deciding}] = useDecideCreditMutation();
  const [note, setNote] = useState('');

  const send = (st: 'Approved' | 'Declined') => {
    if (deciding) {
      return;
    }
    decide({id, st, an: note.trim() || undefined})
      .unwrap()
      .then(result => {
        showSnack(result.message);
        setNote('');
      })
      .catch(() => {}); // the snackbar has said why
  };

  if (!data) {
    const failure = error as ApiError | undefined;
    return (
      <Screen title="Credit limit request" subtitle={id} back onBack={() => navigation.goBack()} sample={false}>
        {isLoading || !failure ? (
          <Skeleton kind="detail" />
        ) : (
          <Card>
            <AppText bold>{failure.message}</AppText>
            <View style={styles.row}>
              <Button small variant="outline" icon="refresh" title="Try again" onPress={refetch} />
            </View>
          </Card>
        )}
      </Screen>
    );
  }

  const {request: r, card} = data;
  const tone = r.st === 'Approved' ? 'ok' : r.st === 'Declined' ? 'bad' : 'warn';
  return (
    <Screen
      title={r.cust}
      subtitle={`${r.id} · ${r.code}`}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={refetch}
      refreshing={false}>
      <Card>
        <View style={styles.top}>
          <AppText bold style={styles.flex}>
            {`${inr(r.from)} → ${inr(r.to)}`}
          </AppText>
          <Pill label={r.st === 'Pending approval' ? 'PENDING' : r.st.toUpperCase()} tone={tone} />
        </View>
        <AppText sm muted>
          {`${inr(r.to - r.from)} added · ${r.st === 'Pending approval' ? 'with the ' + r.ap : r.st.toLowerCase() + ' by ' + (r.dby || r.ap)}`}
        </AppText>
        <AppText sm style={styles.gap}>
          {'Why: ' + r.why}
        </AppText>
        <AppText sm muted>
          {`Raised by ${r.by} · ${r.d}`}
        </AppText>
        {!!r.an && (
          <AppText sm style={styles.gap}>
            {'Approver note: ' + r.an}
          </AppText>
        )}
      </Card>

      {r.can?.decide && (
        <Card>
          <AppText bold>Decide</AppText>
          <Field label="Approver note" value={note} onChangeText={setNote} multiline placeholder="Optional: why, or conditions" />
          <View style={styles.row}>
            <Button variant="outline" title="Decline" loading={deciding} onPress={() => send('Declined')} />
            <Button variant="gold" title="Approve" loading={deciding} onPress={() => send('Approved')} />
          </View>
        </Card>
      )}

      {card && (
        <Card>
          <CreditFigures card={card} />
          <View style={styles.facts}>
            <AppText sm muted>
              {`Average monthly billing ${inr(card.avg)} · average days to pay ${card.dtp == null ? '—' : card.dtp + ' days'}`}
            </AppText>
          </View>
          <AppText mono sm muted bold style={styles.section}>
            LIMIT HISTORY
          </AppText>
          {card.history.map((row, index) => (
            <CreditHistoryRow key={(row.id || 'policy') + index} row={row} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  top: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(4)},
  gap: {marginTop: vs(8)},
  row: {flexDirection: 'row', gap: ms(10), marginTop: vs(10)},
  facts: {marginTop: vs(8)},
  section: {marginTop: vs(12), marginBottom: vs(4), color: colors.mute},
});
