import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {
  AppText,
  EmptyState,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  useToast,
} from '../../components/ui';
import {INR, ME} from '../../services/pricing';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, s, vs} from '../../theme';
import {NewQuoteSheet} from './NewQuoteSheet';
import {QuoteListCard} from './QuoteListCard';
import {STATUS_FILTERS, timeOf} from './pricingHelpers';

const OWNER_FILTERS: [string, string][] = [
  ['all', 'All requests'],
  ['mine', 'Raised by me'],
  ['others', 'Raised by others'],
];

const SORTS: [string, string][] = [
  ['new', 'Newest first'],
  ['old', 'Oldest first'],
  ['val', 'Value: high to low'],
];

/** "My pricing requests": every special-price quote, with status, owner and sort filters. */
export function PricingScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {pricing, pl} = useAppStore();
  const {toast} = useToast();
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [owner, setOwner] = useState('all');
  const [sort, setSort] = useState('new');
  // Reached through the 'NewQuote' route with no params: open the request sheet straight away.
  const [sheetOpen, setSheetOpen] = useState(route.name === 'NewQuote');

  const countOf = (key: string) =>
    key === 'All' ? pricing.length : pricing.filter((quote: any) => quote.st === key).length;

  const rows = pricing
    .filter(
      (quote: any) =>
        (status === 'All' || quote.st === status) &&
        (!query ||
          (quote.id + ' ' + quote.cust + ' ' + quote.code).toLowerCase().includes(query.trim().toLowerCase())) &&
        (owner === 'all' || (owner === 'mine') === (quote.by === ME)),
    )
    .sort((a: any, b: any) =>
      sort === 'val'
        ? b.val - a.val
        : sort === 'old'
        ? timeOf(a.on) - timeOf(b.on) || a.id.localeCompare(b.id)
        : timeOf(b.on) - timeOf(a.on) || b.id.localeCompare(a.id),
    );

  const pendingValue = pricing
    .filter((quote: any) => quote.st === 'Pending')
    .reduce((sum: number, quote: any) => sum + (quote.val || 0), 0);

  return (
    <Screen
      title="My pricing requests"
      subtitle={`${pricing.length} quotes`}
      back
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={() => setSheetOpen(true)} accessibilityLabel="New quote">
          <View style={styles.newQuote}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              New quote
            </AppText>
          </View>
        </Pressable>
      }>
      <Grid>
        <Kpi
          label="Total quotes"
          value={String(pricing.length)}
          sub="across the network"
          tint={0}
          onPress={() => setStatus('All')}
        />
        <Kpi
          label="Awaiting decision"
          value={String(countOf('Pending'))}
          sub="needs your action"
          tint={1}
          onPress={() => setStatus('Pending')}
        />
        <Kpi
          label="Approved"
          value={String(countOf('Approved'))}
          sub="this view"
          tint={2}
          onPress={() => setStatus('Approved')}
        />
        <Kpi
          label="Countered"
          value={String(countOf('Countered'))}
          sub="awaiting sales"
          tint={3}
          onPress={() => setStatus('Countered')}
        />
        <Kpi label="Value at stake" value={INR(pendingValue)} sub="pending · monthly" tint={1} />
      </Grid>
      <Segmented
        value={status}
        onChange={setStatus}
        options={STATUS_FILTERS.map(key => ({key, label: key, count: countOf(key)}))}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search quote, customer or code" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filters}
        contentContainerStyle={styles.filtersContent}>
        {OWNER_FILTERS.map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setOwner(key)}
            style={[styles.filter, {backgroundColor: owner === key ? colors.green : colors.white}]}>
            <AppText sm bold color={owner === key ? colors.white : colors.ink}>
              {label}
            </AppText>
          </Pressable>
        ))}
        {SORTS.map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setSort(key)}
            style={[styles.filter, {backgroundColor: sort === key ? colors.gold : colors.white}]}>
            <AppText sm bold color={sort === key ? colors.goldInk : colors.ink}>
              {label}
            </AppText>
          </Pressable>
        ))}
        <Pressable
          onPress={() => toast('Bulk upload is a demo, as on the web. No file is read.')}
          style={[styles.filter, styles.filterPlain]}>
          <AppText sm bold>
            ↑ Bulk upload
          </AppText>
        </Pressable>
      </ScrollView>
      {rows.length ? (
        rows.map((quote: any, index: number) => {
          // A date heading starts each day's group (not when sorted by value).
          const previousDate = index ? rows[index - 1].on : '';
          const showDate = sort !== 'val' && quote.on !== previousDate;
          return (
            <View key={quote.id}>
              {showDate && (
                <AppText mono sm muted bold style={styles.dateHead}>
                  {String(quote.on).toUpperCase()} · {rows.filter((other: any) => other.on === quote.on).length}
                </AppText>
              )}
              <QuoteListCard quote={quote} onPress={() => navigation.navigate('Quote', {id: quote.id})} />
            </View>
          );
        })
      ) : (
        <EmptyState text="No quotes match. Try another status or clear the search." />
      )}
      <AppText sm muted style={styles.count}>
        {rows.length} of {pricing.length} quotes · tap a quote to review
      </AppText>
      <NewQuoteSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        pipeline={pl}
        onStart={draft => {
          setSheetOpen(false);
          navigation.navigate('Quote', {draft});
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  newQuote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  filters: {flexGrow: 0, marginBottom: vs(12)},
  filtersContent: {gap: ms(6)},
  filter: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterPlain: {backgroundColor: colors.white},
  dateHead: {marginTop: vs(4), marginBottom: vs(6)},
  count: {textAlign: 'center', marginTop: vs(4)},
});
