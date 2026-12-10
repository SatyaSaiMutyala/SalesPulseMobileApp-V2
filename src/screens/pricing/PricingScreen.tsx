import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {
  AppText,
  Button,
  EmptyState,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  Skeleton,
} from '../../components/ui';
import {useQuotesInfiniteQuery} from '../../features/quotes/quotesApi';
import type {QuoteCard} from '../../features/quotes/quotesApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {NewQuoteSheet} from './NewQuoteSheet';
import {QuoteListCard} from './QuoteListCard';
import {STATUS_FILTERS} from './pricingHelpers';

/** [key, label] */
const OWNER_FILTERS: [string, string][] = [
  ['all', 'All requests'],
  ['mine', 'Raised by me'],
  ['todo', 'Waiting for me'],
];

/** [key, label, what the server is asked to sort by] */
const SORTS: [string, string, string][] = [
  ['new', 'Newest first', '-raised'],
  ['old', 'Oldest first', 'raised'],
  ['val', 'Value: high to low', '-value'],
];

const PAGE_SIZE = 20;

/** "My pricing requests": the special-price quotes this person may see, from the server. */
export function PricingScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [owner, setOwner] = useState('all');
  const [sort, setSort] = useState('new');
  // Reached through the 'NewQuote' route with no params: open the request sheet straight away.
  const [sheetOpen, setSheetOpen] = useState(route.name === 'NewQuote');

  // The server is asked once typing pauses; it searches every quote, not only the ones loaded.
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<QuoteCard>(useQuotesInfiniteQuery as any, {
    per_page: PAGE_SIZE,
    search,
    sort: SORTS.find(entry => entry[0] === sort)![2],
    filter: {
      status: status === 'All' ? undefined : status,
      mine: owner === 'mine' ? true : undefined,
      todo: owner === 'todo' ? true : undefined,
    },
  });

  const rows = list.rows;
  const counts = list.counts || {};
  const countOf = (key: string) => (key === 'All' ? counts.all : counts[key]) ?? 0;
  const left = Math.max(0, list.total - rows.length);
  const filtered = !!query || status !== 'All' || owner !== 'all';

  return (
    <Screen
      title="My pricing requests"
      subtitle={`${countOf('All')} quotes`}
      back
      sample={false}
      // Pull down to fetch the list again.
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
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
          value={list.isLoading ? '…' : String(countOf('All'))}
          sub="in this view"
          tint={0}
          onPress={() => setStatus('All')}
        />
        <Kpi
          label="Awaiting decision"
          value={String(countOf('Pending'))}
          sub="with the approvers"
          tint={1}
          onPress={() => setStatus('Pending')}
        />
        <Kpi
          label="Approved"
          value={String(countOf('Approved') + countOf('Accepted'))}
          sub="approved or accepted"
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
      </Grid>
      <Segmented
        value={status}
        onChange={setStatus}
        // Counts follow the search and the owner filter, so each tab shows what it will list.
        options={STATUS_FILTERS.map(key => ({key, label: key, count: countOf(key)}))}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search quote, customer, code or lead" />
      <ScrollView
        bounces={false}
        overScrollMode="never"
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
      </ScrollView>
      {list.isLoading ? (
        <Skeleton kind="cards" style={styles.loading} />
      ) : list.error && !rows.length ? (
        <View style={styles.failed}>
          <Icon name="cloud-offline-outline" size={30} color={colors.mute} />
          <AppText bold style={styles.failedText}>
            {list.error.message}
          </AppText>
          <View style={styles.retry}>
            <Button small variant="outline" icon="refresh" title="Try again" onPress={list.refresh} />
          </View>
        </View>
      ) : rows.length ? (
        // Dimmed while a new search or filter is on its way.
        <View style={list.isSearching && styles.dimmed}>
          {rows.map((quote, index) => {
            // A date heading starts each day's group (not when sorted by value).
            const showDate = sort !== 'val' && quote.on !== (index ? rows[index - 1].on : '');
            return (
              <View key={quote.id}>
                {showDate && (
                  <AppText mono sm muted bold style={styles.dateHead}>
                    {String(quote.on).toUpperCase()}
                  </AppText>
                )}
                <QuoteListCard quote={quote} onPress={() => navigation.navigate('Quote', {id: quote.id})} />
              </View>
            );
          })}
          {list.hasMore && (
            <View style={styles.more}>
              <Button
                variant="outline"
                title={list.isLoadingMore ? 'Loading…' : `Show more (${left.toLocaleString('en-IN')} left)`}
                loading={list.isLoadingMore}
                onPress={list.loadMore}
              />
            </View>
          )}
        </View>
      ) : (
        <EmptyState
          text={
            filtered
              ? 'No quotes match. Try another status or clear the search.'
              : 'No price quotes yet. Tap New quote to start one.'
          }
        />
      )}
      {!!rows.length && (
        <AppText sm muted style={styles.count}>
          {rows.length} of {list.total} quotes · tap a quote to open it
        </AppText>
      )}
      <NewQuoteSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onStarted={id => {
          setSheetOpen(false);
          navigation.navigate('Quote', {id});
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
  dateHead: {marginTop: vs(4), marginBottom: vs(6)},
  count: {textAlign: 'center', marginTop: vs(4)},
  loading: {paddingVertical: vs(40)},
  failed: {alignItems: 'center', padding: ms(24), gap: ms(6)},
  failedText: {textAlign: 'center'},
  // Button stretches with flex: 1, so it needs a row to size against.
  retry: {flexDirection: 'row', width: s(170), marginTop: vs(8)},
  dimmed: {opacity: 0.5},
  more: {flexDirection: 'row'},
});
