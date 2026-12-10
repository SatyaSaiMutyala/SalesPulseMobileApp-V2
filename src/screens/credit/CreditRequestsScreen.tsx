import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Card, EmptyState, Icon, Pill, Screen, SearchBar, Segmented, Skeleton} from '../../components/ui';
import {useCreditRequestsInfiniteQuery} from '../../features/credit/creditApi';
import type {CreditRequest} from '../../features/credit/creditApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {RaiseCreditSheet, inr} from '../pipeline/record/CreditLimitCard';

/** [tab, the server's status, or '' for all] */
const TABS: [string, string][] = [
  ['All', ''],
  ['Pending', 'Pending approval'],
  ['Approved', 'Approved'],
  ['Declined', 'Declined'],
];

const TONE: Record<string, 'ok' | 'bad' | 'warn'> = {Approved: 'ok', Declined: 'bad', 'Pending approval': 'warn'};

/**
 * Requests → Credit Limit (route 'CreditRequests', params {view?: 'mine' | 'todo'}): the credit limit increases
 * this person raised, or that were raised on their own clients, with where each one is; "New request" raises
 * another for one of their postpaid clients. Approvers (management, Area / Regional Managers) also get
 * "Waiting for me": the pending requests they may decide. Tapping a request opens it (route 'CreditLimit').
 */
export default function CreditRequestsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [view, setView] = useState<'mine' | 'todo'>(route.params?.view === 'todo' ? 'todo' : 'mine');
  const [tab, setTab] = useState(route.params?.view === 'todo' ? 'Pending' : 'All');
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const search = useDebounced(query.trim(), 400);
  const status = TABS.find(entry => entry[0] === tab)![1];
  const list = usePagedList<CreditRequest>(useCreditRequestsInfiniteQuery as any, {
    per_page: 20,
    search,
    filter: {view, status: status || undefined},
  });
  const counts = list.counts || {};
  const countOf = (key: string) => (key ? counts[key] : counts.all) ?? 0;
  const rows = list.rows;
  const left = Math.max(0, list.total - rows.length);
  const approver = !!counts.can_decide;
  const todo = view === 'todo';
  const switchView = (next: 'mine' | 'todo') => {
    setView(next);
    setTab(next === 'todo' ? 'Pending' : 'All');
  };

  return (
    <Screen
      title="Credit limit increase"
      subtitle={
        list.isLoading
          ? 'Loading requests'
          : todo
          ? `${counts.todo ?? 0} waiting for you`
          : `${countOf('Pending approval')} pending · ${countOf('')} raised`
      }
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      right={
        <Pressable onPress={() => setAsking(true)} accessibilityLabel="New credit limit request">
          <View style={styles.newButton}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              New request
            </AppText>
          </View>
        </Pressable>
      }>
      {(approver || todo) && (
        <View style={styles.views}>
          {(
            [
              ['mine', 'Raised by me', undefined],
              ['todo', 'Waiting for me', counts.todo],
            ] as const
          ).map(([key, label, count]) => (
            <Pressable
              key={key}
              onPress={() => switchView(key)}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={[styles.view, view === key && styles.viewOn]}>
              <AppText sm bold color={view === key ? colors.white : colors.ink}>
                {label + (count ? ` (${count})` : '')}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
      <Segmented
        value={tab}
        onChange={setTab}
        options={TABS.map(([key, value]) => ({key, label: key, count: countOf(value)}))}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search client, client code or request no." />
      {list.isLoading ? (
        <Skeleton kind="cards" style={styles.loading} />
      ) : list.error && !rows.length ? (
        <View style={styles.failed}>
          <Icon name="cloud-offline-outline" size={30} color={colors.mute} />
          <AppText bold style={styles.center}>
            {list.error.message}
          </AppText>
          <View style={styles.retry}>
            <Button small variant="outline" icon="refresh" title="Try again" onPress={list.refresh} />
          </View>
        </View>
      ) : rows.length ? (
        <View style={list.isSearching && styles.dimmed}>
          {rows.map(row => (
            <Card key={row.id} onPress={() => navigation.navigate('CreditLimit', {id: row.id})} style={styles.card}>
              <View style={styles.top}>
                <AppText bold style={styles.flex} numberOfLines={1}>
                  {row.cust}
                </AppText>
                <Pill label={row.st === 'Pending approval' ? 'PENDING' : row.st.toUpperCase()} tone={TONE[row.st] || 'neutral'} />
              </View>
              <AppText sm muted>
                {`${row.id} · ${row.code} · ${row.d}` + (todo ? ` · raised by ${row.by}` : '')}
              </AppText>
              <AppText sm bold style={styles.amount}>
                {`${inr(row.from)} → ${inr(row.to)}`}
              </AppText>
              <AppText sm muted numberOfLines={2}>
                {row.why}
              </AppText>
              <AppText sm muted>
                {row.st === 'Pending approval'
                  ? 'With the ' + row.ap
                  : row.st + ' by ' + (row.dby || row.ap) + (row.dd ? ' · ' + row.dd : '') + (row.an ? ' · “' + row.an + '”' : '')}
              </AppText>
            </Card>
          ))}
          {list.hasMore && (
            <View style={styles.more}>
              <Button
                variant="outline"
                title={list.isLoadingMore ? 'Loading…' : `Show more (${left} left)`}
                loading={list.isLoadingMore}
                onPress={list.loadMore}
              />
            </View>
          )}
        </View>
      ) : (
        <EmptyState
          text={
            query || tab !== 'All'
              ? 'No requests match. Try another tab or clear the search.'
              : todo
              ? 'Nothing is waiting for your decision.'
              : 'No credit limit requests yet. Tap New request to ask for a higher limit for a postpaid client.'
          }
        />
      )}
      <RaiseCreditSheet visible={asking} onClose={() => setAsking(false)} onSent={() => switchView('mine')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  card: {marginBottom: vs(10), gap: vs(2)},
  views: {flexDirection: 'row', gap: ms(6), marginBottom: vs(10)},
  view: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: vs(36),
    borderRadius: ms(10),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  viewOn: {backgroundColor: colors.green, borderColor: colors.green},
  top: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  amount: {marginTop: vs(2)},
  loading: {paddingVertical: vs(40)},
  failed: {alignItems: 'center', padding: ms(24), gap: ms(6)},
  center: {textAlign: 'center'},
  retry: {flexDirection: 'row', width: s(170), marginTop: vs(8)},
  dimmed: {opacity: 0.5},
  more: {flexDirection: 'row'},
});
