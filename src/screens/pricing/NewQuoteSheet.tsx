import React, {useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, SearchBar, Sheet, showSnack} from '../../components/ui';
import {useCreateQuoteMutation, usePricingCustomersInfiniteQuery} from '../../features/quotes/quotesApi';
import type {QuoteCustomer} from '../../features/quotes/quotesApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, fs, ms, vs} from '../../theme';
import {OptionChips} from './PricingControls';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Called with the new quote's number once the server has started the draft. */
  onStarted: (quoteNo: string) => void;
};

/**
 * "New special price request": who it is for and what kind of price. The customer list is the
 * person's own leads and accounts, searched on the server. "Start quote" creates the draft on
 * the server, which gives it its number.
 */
export function NewQuoteSheet({visible, onClose, onStarted}: Props) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<QuoteCustomer | null>(null);
  const [subject, setSubject] = useState('Test');
  const [error, setError] = useState('');
  const [createQuote, {isLoading: starting}] = useCreateQuoteMutation();

  const search = useDebounced(query.trim(), 350);
  const list = usePagedList<QuoteCustomer>(
    // The website's "New request" list: every customer with a client code.
    usePricingCustomersInfiniteQuery as any,
    {search, per_page: 8},
    {skip: !visible || !!picked},
  );

  const start = () => {
    if (starting) {
      return;
    }
    if (!picked) {
      setError('Choose the customer.');
      return;
    }
    createQuote(picked.lead ? {lead: picked.lead, sub: subject} : {code: picked.code, sub: subject})
      .unwrap()
      .then(result => {
        showSnack(result.message);
        setQuery('');
        setPicked(null);
        setSubject('Test');
        setError('');
        onStarted(result.data.id);
      })
      .catch(() => {}); // the snackbar has said why
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="New special price request"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" title={starting ? 'Starting…' : 'Start quote'} loading={starting} onPress={start} />
        </>
      }>
      <AppText bold style={styles.label}>
        1. Customer *
      </AppText>
      {picked ? (
        <Pressable onPress={() => setPicked(null)} style={styles.picked}>
          <View style={styles.flex}>
            <AppText bold>{picked.name}</AppText>
            <AppText sm muted>
              {picked.is_account ? picked.code : picked.lead + ' · lead'}
              {picked.place ? ' · ' + picked.place : ''}
            </AppText>
          </View>
          <AppText sm bold color={colors.green}>
            Change
          </AppText>
        </Pressable>
      ) : (
        <>
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search name or client code" />
          <View style={styles.results}>
            {list.isLoading ? (
              <View style={styles.noMatch}>
                <ActivityIndicator color={colors.green} />
              </View>
            ) : (
              list.rows.map((entry, index) => (
                <Pressable
                  key={entry.code || entry.lead}
                  onPress={() => {
                    setPicked(entry);
                    setError('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={entry.name}
                  style={[styles.result, {borderTopWidth: index ? 1 : 0}]}>
                  <AppText bold sm>
                    {entry.name}
                  </AppText>
                  <AppText sm muted>
                    {entry.is_account ? entry.code : entry.lead + ' · lead'}
                    {entry.place ? ' · ' + entry.place : ''}
                  </AppText>
                </Pressable>
              ))
            )}
            {!list.isLoading && !list.rows.length && (
              <View style={styles.noMatch}>
                <AppText sm muted>
                  {list.error ? list.error.message : 'No customer with a client code matches.'}
                </AppText>
              </View>
            )}
          </View>
          <AppText sm muted style={styles.note}>
            {list.total > list.rows.length
              ? `Showing ${list.rows.length} of ${list.total.toLocaleString('en-IN')}. Type to narrow.`
              : `${list.total} customers with a client code`}
          </AppText>
        </>
      )}
      {!!picked && !picked.is_account && (
        <AppText sm muted style={styles.note}>
          This is a prospect, so there is no client code yet. Once the contract is signed and a client code is
          created, the approved prices are applied to that code.
        </AppText>
      )}
      <OptionChips
        label="2. Price request for"
        value={subject}
        onChange={setSubject}
        options={[
          ['Test', 'Test'],
          ['Package', 'Package'],
          ['Profile', 'Profile'],
        ]}
      />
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
