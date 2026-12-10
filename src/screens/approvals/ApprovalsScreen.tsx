import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Card, EmptyState, Icon, Pill, Screen, SearchBar, Skeleton} from '../../components/ui';
import {useApprovalsInfiniteQuery} from '../../features/approvals/approvalsApi';
import type {ApprovalCounts, ApprovalItem} from '../../features/approvals/approvalsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, fs, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import {setProposalsState} from '../proposals/proposalsStore';

const TABS: [string, string][] = [
  ['', 'All'],
  ['quote', 'Special pricing'],
  ['camp', 'Camp requests'],
  ['lead', 'Pipeline'],
  ['proposal', 'Proposals'],
  ['credit', 'Credit limit'],
];
const NO_COUNTS: ApprovalCounts = {all: 0, decide: 0, answer: 0, quote: 0, camp: 0, lead: 0, proposal: 0, credit: 0};
const KIND: Record<string, {icon: string; label: string; route: string; amount: string}> = {
  quote: {icon: 'pricetag', label: 'Special pricing', route: 'Quote', amount: 'a month'},
  camp: {icon: 'medkit', label: 'Camp request', route: 'Camp', amount: 'cost'},
  lead: {icon: 'briefcase', label: 'Pipeline', route: 'Lead', amount: 'value'},
  proposal: {icon: 'document-text', label: 'Proposal', route: 'PSaved', amount: 'value'},
  credit: {icon: 'card', label: 'Credit limit', route: 'CreditLimit', amount: 'new limit'},
};

/** "2026-11-26" → "26 Nov" */
const shortDay = (date: string) => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [, month, day] = date.split('-').map(Number);
  return month ? `${day} ${months[month - 1]}` : '';
};

/**
 * Approvals inbox: everything waiting for the signed-in person, in one list.
 * The server reads it from the modules themselves (price quotes, camp requests, pipeline
 * leads), so an item is here exactly when its own screen would offer the action. Tapping an
 * item opens that screen, where the decision is made.
 */
export function ApprovalsScreen() {
  const navigation = useNavigation<any>();
  // Opened on one tab when asked (Requests → Credit Limit opens the Credit limit tab).
  const route = useRoute<any>();
  const [kind, setKind] = useState<string>(route.params?.kind || '');
  const [query, setQuery] = useState('');

  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<ApprovalItem>(useApprovalsInfiniteQuery as any, {
    per_page: 20,
    search,
    filter: {kind: kind || undefined},
  });
  const counts = (list.counts as ApprovalCounts | undefined) || NO_COUNTS;
  const left = Math.max(0, list.total - list.rows.length);
  const countOf = (key: string) => (key ? (counts as any)[key] || 0 : counts.all);

  return (
    <Screen
      title="Approvals"
      subtitle={list.isLoading ? 'Checking what is waiting for you' : `${counts.all} waiting for you`}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}>
      <View style={styles.tiles}>
        <View style={[styles.tile, styles.tileHot]}>
          <AppText mono sm muted style={styles.tileLabel}>
            TO DECIDE
          </AppText>
          <AppText lg>{String(counts.decide)}</AppText>
          <AppText sm muted style={styles.tileSub}>
            approvals waiting for you
          </AppText>
        </View>
        <View style={styles.tile}>
          <AppText mono sm muted style={styles.tileLabel}>
            TO ANSWER
          </AppText>
          <AppText lg>{String(counts.answer)}</AppText>
          <AppText sm muted style={styles.tileSub}>
            your requests waiting for you
          </AppText>
        </View>
      </View>

      <ScrollView
        bounces={false}
        overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}>
        {TABS.map(([key, label]) => (
          <Pressable
            key={label}
            onPress={() => setKind(key)}
            accessibilityRole="button"
            accessibilityLabel={label + ' tab'}
            style={[styles.tab, {backgroundColor: kind === key ? colors.white : 'transparent'}]}>
            <AppText sm bold color={colors.goldInk}>
              {label}
            </AppText>
            <AppText sm bold color={colors.goldInk}>
              {String(countOf(key))}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search number, customer or camp" />

      {list.isLoading ? (
        <Skeleton kind="rows" count={4} />
      ) : list.error && !list.rows.length ? (
        <Card style={styles.failed}>
          <AppText bold>{list.error.message}</AppText>
          <View style={styles.more}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={list.refresh} />
          </View>
        </Card>
      ) : list.rows.length ? (
        list.rows.map(item => {
          const about = KIND[item.kind];
          return (
            <Card
              key={item.kind + item.id}
              onPress={() => {
                if (item.kind !== 'proposal') {
                  navigation.navigate(about.route, {id: item.id});
                } else if (item.action === 'decide') {
                  // Decided from the saved list, where it sits under "Waiting for me".
                  navigation.navigate('PSaved', {tab: 'Wait'});
                } else {
                  // Returned to me: it reopens in the editor.
                  setProposalsState({open: Number(item.id)});
                  navigation.navigate('PSetup');
                }
              }}
              style={styles.card}>
              <View style={styles.row}>
                <View style={styles.icon}>
                  <Icon name={about.icon as any} size={20} color={colors.green} />
                </View>
                <View style={styles.flex}>
                  <AppText bold>{item.title}</AppText>
                  <AppText sm muted>
                    {item.sub}
                  </AppText>
                </View>
                <Icon name="chevron-forward" size={20} color={colors.mute} />
              </View>
              <View style={styles.foot}>
                <Pill label={item.need} tone={item.action === 'decide' ? 'warn' : 'blue'} />
                <AppText sm muted style={styles.meta}>
                  {[
                    about.label,
                    item.amount ? INR(item.amount) + ' ' + about.amount : '',
                    item.since ? 'since ' + shortDay(item.since) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>
            </Card>
          );
        })
      ) : (
        <EmptyState text={search || kind ? 'Nothing waiting matches.' : 'Nothing is waiting for you. All caught up.'} />
      )}

      {left > 0 && (
        <View style={styles.more}>
          <Button
            variant="outline"
            title={list.isLoadingMore ? 'Loading…' : `Show more (${left} left)`}
            disabled={list.isLoadingMore}
            onPress={list.loadMore}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  tiles: {flexDirection: 'row', gap: ms(10), marginBottom: vs(12)},
  tile: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: ms(16),
    padding: ms(12),
    backgroundColor: colors.white,
  },
  tileHot: {borderColor: colors.gold, backgroundColor: colors.goldSoft},
  tileLabel: {fontSize: fs(10.5)},
  tileSub: {fontSize: fs(11.5)},
  tabsScroll: {flexGrow: 0, marginBottom: vs(10)},
  tabs: {gap: ms(6), backgroundColor: colors.gold, borderRadius: ms(14), padding: ms(4)},
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(6),
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(10),
  },
  card: {padding: ms(12)},
  row: {flexDirection: 'row', alignItems: 'center', gap: ms(10)},
  icon: {
    width: s(40),
    height: s(40),
    borderRadius: 99,
    backgroundColor: '#E3EFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: {marginTop: vs(8), gap: ms(4)},
  meta: {fontSize: fs(11.5)},
  failed: {alignItems: 'center', padding: ms(22), gap: ms(6)},
  more: {flexDirection: 'row', marginTop: vs(8)},
});
