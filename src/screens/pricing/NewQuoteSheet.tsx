import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, SearchBar, Sheet} from '../../components/ui';
import {CUSTS} from '../../services/pricing';
import {colors, fs, ms, vs} from '../../theme';
import {OptionChips} from './PricingControls';
import {LEAD_STAGE_LABEL} from './pricingHelpers';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Pipeline leads from the store. */
  pipeline: any[];
  /** Called with the draft options once the form is complete. */
  onStart: (draft: any) => void;
};

/** "New special price request": who it is for (customer or lead) and what kind of price. */
export function NewQuoteSheet({visible, onClose, pipeline, onStart}: Props) {
  const [requestFor, setRequestFor] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<any>(null);
  const [subject, setSubject] = useState('Test');
  const [error, setError] = useState('');

  // Active accounts: the customer master plus accounts won in the pipeline that are not in it yet.
  const customers = [
    ...CUSTS.map((customer: any) => ({n: customer[0], code: customer[1], x: customer[1]})),
    ...pipeline
      .filter(
        (lead: any) =>
          lead.st === 'acc' &&
          !CUSTS.some((customer: any) => customer[0].toLowerCase() === String(lead.n).toLowerCase()),
      )
      .map((lead: any) => ({n: lead.n, code: lead.code || lead.id, x: lead.code || lead.id})),
  ];
  const leads = pipeline
    .filter((lead: any) => LEAD_STAGE_LABEL[lead.st])
    .map((lead: any) => ({
      n: lead.n,
      code: lead.id,
      lead: lead.id,
      owner: lead.o,
      x: lead.id + ' · ' + LEAD_STAGE_LABEL[lead.st],
    }));
  const matches = (requestFor === 'Lead' ? leads : customers).filter(
    (entry: any) => !query || (entry.n + ' ' + entry.x).toLowerCase().includes(query.trim().toLowerCase()),
  );

  const start = () => {
    if (!requestFor) {
      setError('Choose whether this is for a customer or a lead.');
      return;
    }
    if (!picked) {
      setError('Choose the ' + requestFor.toLowerCase() + '.');
      return;
    }
    onStart({
      cust: picked.n,
      code: picked.code,
      sub: subject,
      lead: picked.lead || '',
      owner: picked.owner || '',
      reqFor: requestFor,
    });
    setRequestFor('');
    setQuery('');
    setPicked(null);
    setSubject('Test');
    setError('');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="New special price request"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" title="Start quote" onPress={start} />
        </>
      }>
      <OptionChips
        label="1. Request for *"
        value={requestFor}
        onChange={value => {
          setRequestFor(value);
          setPicked(null);
          setQuery('');
          setError('');
        }}
        options={[
          ['Customer', 'Customer'],
          ['Lead', 'Lead'],
        ]}
      />
      {!!requestFor && (
        <>
          <AppText bold style={styles.label}>
            2. {requestFor} *
          </AppText>
          {picked ? (
            <Pressable onPress={() => setPicked(null)} style={styles.picked}>
              <View style={styles.flex}>
                <AppText bold>{picked.n}</AppText>
                <AppText sm muted>
                  {picked.x}
                </AppText>
              </View>
              <AppText sm bold color={colors.green}>
                Change
              </AppText>
            </Pressable>
          ) : (
            <>
              <SearchBar
                value={query}
                onChangeText={setQuery}
                placeholder={
                  requestFor === 'Lead' ? 'Search lead name or number' : 'Search customer name or client code'
                }
              />
              <View style={styles.results}>
                {matches.slice(0, 7).map((entry: any, index: number) => (
                  <Pressable
                    key={entry.code + index}
                    onPress={() => {
                      setPicked(entry);
                      setError('');
                    }}
                    style={[styles.result, {borderTopWidth: index ? 1 : 0}]}>
                    <AppText bold sm>
                      {entry.n}
                    </AppText>
                    <AppText sm muted>
                      {entry.x}
                    </AppText>
                  </Pressable>
                ))}
                {!matches.length && (
                  <View style={styles.noMatch}>
                    <AppText sm muted>
                      No {requestFor.toLowerCase()} matches.
                    </AppText>
                  </View>
                )}
              </View>
              <AppText sm muted style={styles.note}>
                {matches.length > 7
                  ? `Showing 7 of ${matches.length}. Type to narrow.`
                  : `${matches.length} ${requestFor.toLowerCase()}${matches.length === 1 ? '' : 's'}`}
                {requestFor === 'Lead' ? ' · leads up to In Negotiation' : ' · active accounts'}
              </AppText>
            </>
          )}
          {requestFor === 'Lead' && !!picked && (
            <AppText sm muted style={styles.note}>
              This is a prospect, so there is no client code yet. Once the contract is signed and a client code is
              created, the approved prices are applied to that code.
            </AppText>
          )}
          <OptionChips
            label="3. Price request for"
            value={subject}
            onChange={setSubject}
            options={[
              ['Test', 'Test'],
              ['Package', 'Package'],
              ['Profile', 'Profile'],
            ]}
          />
        </>
      )}
      {!!error && (
        <AppText sm bold color={colors.bad}>
          {error}
        </AppText>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  label: {fontSize: fs(14), marginBottom: vs(6)},
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.green,
    borderRadius: ms(14),
    padding: ms(12),
    marginBottom: vs(12),
  },
  results: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    overflow: 'hidden',
    marginBottom: vs(6),
    backgroundColor: colors.white,
  },
  result: {padding: ms(12), borderColor: colors.line},
  noMatch: {padding: ms(14)},
  note: {marginBottom: vs(12)},
});
