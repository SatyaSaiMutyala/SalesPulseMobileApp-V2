import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {fieldError} from '../../../api/types';
import {AppText, Button, Card, Field, Pill, SelectField, Sheet, showSnack} from '../../../components/ui';
import {useCreditAccountsInfiniteQuery, useCreditCardQuery, useRaiseCreditMutation} from '../../../features/credit/creditApi';
import type {CreditAccount, CreditCard, CreditRequest} from '../../../features/credit/creditApi';
import {usePagedList} from '../../../hooks/usePagedList';
import {colors, ms, vs} from '../../../theme';

export const inr = (n: number | null | undefined) => '₹' + Math.round(+(n || 0)).toLocaleString('en-IN');

const STATUS_TONE: Record<string, 'ok' | 'bad' | 'warn'> = {Approved: 'ok', Declined: 'bad', 'Pending approval': 'warn'};

/** One line of a client's limit history. */
export function CreditHistoryRow({row}: {row: CreditRequest}) {
  return (
    <View style={styles.hist}>
      <View style={styles.histTop}>
        <AppText sm bold style={styles.flex}>
          {inr(row.to) + (row.from ? '  from ' + inr(row.from) : '')}
        </AppText>
        <Pill label={row.st === 'Pending approval' ? 'PENDING' : row.st.toUpperCase()} tone={STATUS_TONE[row.st] || 'neutral'} />
      </View>
      <AppText sm muted>
        {[row.d, row.why, row.by ? 'raised by ' + row.by : ''].filter(Boolean).join(' · ')}
      </AppText>
      {row.st !== 'Pending approval' && row.ap !== 'Policy' && (
        <AppText sm muted>
          {row.st + ' by ' + (row.dby || row.ap) + (row.dd ? ' · ' + row.dd : '') + (row.an ? ' · “' + row.an + '”' : '')}
        </AppText>
      )}
      {row.st === 'Pending approval' && (
        <AppText sm muted>
          {'With the ' + row.ap}
        </AppText>
      )}
    </View>
  );
}

/** The limit, what is used of it, and the policy (shared by the customer card and the request screen). */
export function CreditFigures({card}: {card: CreditCard}) {
  const colour = card.used >= 90 ? colors.bad : card.used >= 70 ? colors.gold : colors.green;
  return (
    <>
      <AppText sm muted>
        Credit limit
      </AppText>
      <AppText bold style={styles.limit}>
        {inr(card.limit)}
      </AppText>
      <AppText sm>
        {`Postpaid client · ${inr(card.out)} outstanding (${card.used}% used)`}
        {card.od ? (
          <AppText sm bold color={colors.bad}>
            {' · ' + inr(card.od) + ' overdue'}
          </AppText>
        ) : null}
      </AppText>
      <View style={styles.track}>
        <View style={[styles.fill, {width: `${card.used}%`, backgroundColor: colour}]} />
      </View>
      <AppText sm muted style={styles.policy}>
        {`POLICY · Every client code starts with ${inr(card.start)}. Anything above that is a limit-increase request from the salesperson, approved on the client's billing and payment record. Up to ₹50,000 added goes to the Area Manager; ₹50,000 or more to the Regional Manager.`}
      </AppText>
    </>
  );
}

/**
 * The Credit limit card on a postpaid customer (the website's crBlock): the limit, outstanding and
 * overdue, the usage bar, the policy, the limit history, and "↑ Request limit increase".
 */
export function CreditLimitCard({lead}: {lead: {id: string}}) {
  const {data: card} = useCreditCardQuery(lead.id);
  const [asking, setAsking] = useState(false);
  if (!card || !card.postpaid) {
    return null;
  }
  return (
    <Card>
      <CreditFigures card={card} />
      {card.pending ? (
        <View style={styles.pending}>
          <AppText sm bold color="#6B4200">
            {`Increase to ${inr(card.pending.to)} pending · with the ${card.pending.ap}`}
          </AppText>
        </View>
      ) : (
        card.can_request && (
          <View style={styles.button}>
            <Button variant="outline" small title="↑ Request limit increase" onPress={() => setAsking(true)} />
          </View>
        )
      )}
      <AppText mono sm muted bold style={styles.section}>
        LIMIT HISTORY
      </AppText>
      {card.history.map((row, index) => (
        <CreditHistoryRow key={(row.id || 'policy') + index} row={row} />
      ))}
      <RaiseCreditSheet visible={asking} onClose={() => setAsking(false)} card={card} />
    </Card>
  );
}

/**
 * "Request limit increase": the new limit, why, and a note for the approver (as the website's form).
 * Opened from a client's card it is for that client; opened from Requests → Credit Limit Increase
 * (no `card`) it first asks which of the person's postpaid clients it is for.
 */
export function RaiseCreditSheet({
  visible,
  onClose,
  card: given,
  onSent,
}: {
  visible: boolean;
  onClose: () => void;
  card?: CreditCard;
  onSent?: (id: string) => void;
}) {
  const [picked, setPicked] = useState<CreditAccount | null>(null);
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [local, setLocal] = useState('');
  const [raise, {isLoading, error}] = useRaiseCreditMutation();
  // Only this person's own postpaid clients (the server decides), all in one list for the dropdown.
  const accounts = usePagedList<CreditAccount>(useCreditAccountsInfiniteQuery as any, {per_page: 100}, {
    skip: !visible || !!given,
  });
  const fetched = useCreditCardQuery(picked?.lead || '', {skip: !!given || !picked});
  const card = given || (picked ? fetched.data : undefined);
  const added = card ? Math.max(0, (+to || 0) - card.limit) : 0;

  const reset = () => {
    setPicked(null);
    setTo('');
    setReason('');
    setNote('');
    setLocal('');
  };
  const close = () => {
    reset();
    onClose();
  };

  const send = () => {
    if (!card) {
      return setLocal('Choose the client.');
    }
    if (card.pending) {
      return setLocal(`An increase to ${inr(card.pending.to)} is already pending for this client.`);
    }
    if (!(+to > card.limit)) {
      return setLocal(`The new limit must be more than the current limit of ${inr(card.limit)}.`);
    }
    if (!reason) {
      return setLocal('Select a reason.');
    }
    setLocal('');
    raise({lead: card.lead, to: +to, rs: reason, nt: note.trim() || undefined})
      .unwrap()
      .then(result => {
        showSnack(result.message);
        reset();
        onClose();
        onSent?.(result.data.request.id);
      })
      .catch(() => {}); // the snackbar has said why
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title="Request limit increase"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={close} />
          <Button variant="gold" title={isLoading ? 'Sending…' : 'Send for approval'} loading={isLoading} onPress={send} />
        </>
      }>
      {!given && (
        <>
          <SelectField
            label="Client *"
            value={picked?.lead || ''}
            options={accounts.rows.map(entry => ({
              label: entry.cust,
              value: entry.lead,
              note:
                [entry.code, entry.city, 'limit ' + inr(entry.limit)].filter(Boolean).join(' · ') +
                (entry.pending != null ? ` · increase to ${inr(entry.pending)} pending` : ''),
            }))}
            onChange={lead => {
              setPicked(accounts.rows.find(entry => entry.lead === lead) || null);
              setTo('');
              setLocal('');
            }}
            placeholder={
              accounts.isLoading
                ? 'Loading your clients…'
                : accounts.rows.length
                ? `Select one of your ${accounts.rows.length} postpaid clients`
                : 'No postpaid clients'
            }
            clearable={false}
          />
          {!accounts.isLoading && !accounts.rows.length && (
            <AppText sm muted style={styles.section}>
              {accounts.error ? accounts.error.message : 'You have no postpaid clients with a client code yet.'}
            </AppText>
          )}
          {!picked && !!accounts.rows.length && (
            <AppText sm muted style={styles.section}>
              Only your postpaid clients with a client code are listed: they are the ones with a credit limit.
            </AppText>
          )}
        </>
      )}
      {(given || picked) && (
        <>
          {!card ? (
            <View style={styles.noMatch}>
              {fetched.isError ? (
                <AppText sm muted>
                  This client's credit limit could not be loaded. Choose it again.
                </AppText>
              ) : (
                <ActivityIndicator color={colors.green} />
              )}
            </View>
          ) : card.pending ? (
            <View style={styles.pending}>
              <AppText sm bold color="#6B4200">
                {`Increase to ${inr(card.pending.to)} is already pending · with the ${card.pending.ap}. Only one request per client at a time.`}
              </AppText>
            </View>
          ) : (
            <>
              <AppText sm muted style={styles.section}>
                {`${card.cust} · ${card.code} · current limit ${inr(card.limit)}`}
              </AppText>
              <Field
                label="New limit (₹) *"
                value={to}
                onChangeText={text => setTo(text.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                placeholder={'More than ' + inr(card.limit)}
                error={fieldError(error, 'to')}
              />
              {added > 0 && (
                <AppText sm muted style={styles.section}>
                  {`${inr(added)} added · goes to the ${added >= 50000 ? 'Regional Manager' : 'Area Manager'}`}
                </AppText>
              )}
              <SelectField
                label="Why *"
                value={reason}
                options={card.reasons}
                onChange={setReason}
                placeholder="Select a reason"
                error={fieldError(error, 'rs')}
              />
              <Field
                label="Note for the approver"
                value={note}
                onChangeText={setNote}
                multiline
                placeholder="What has changed in the client's business"
              />
              {card.avg > card.limit && (
                <AppText sm muted>
                  {`Billing averages ${inr(card.avg)} a month, above the current limit.`}
                </AppText>
              )}
            </>
          )}
        </>
      )}
      {!!local && (
        <AppText sm bold color={colors.bad}>
          {local}
        </AppText>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  limit: {fontSize: 22, marginVertical: vs(2)},
  track: {height: 8, borderRadius: 4, backgroundColor: colors.line, marginTop: vs(8), overflow: 'hidden'},
  fill: {height: 8, borderRadius: 4},
  policy: {marginTop: vs(8)},
  pending: {backgroundColor: '#FCEBC8', borderRadius: ms(10), padding: ms(10), marginTop: vs(10)},
  button: {flexDirection: 'row', marginTop: vs(10)},
  section: {marginTop: vs(12), marginBottom: vs(4)},
  hist: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(8), gap: vs(2)},
  histTop: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  noMatch: {padding: ms(14), alignItems: 'center'},
});
