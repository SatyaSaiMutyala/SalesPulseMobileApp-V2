import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Pill, Screen, SearchBar, Skeleton} from '../../components/ui';
import {useCampOptionsQuery, useCampsInfiniteQuery} from '../../features/camps/campsApi';
import type {CampCard, CampStats} from '../../features/camps/campsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {applyCampOptions, INR, NUM, TYN} from '../../services/camps';
import {colors, fs, ms, s, vs} from '../../theme';
import {StatTile} from './CampParts';
import {campView, dateRange, STATUS_TONE} from './campHelpers';

const TABS = [
  'all',
  'Pending',
  'Info requested',
  'Conditionally approved',
  'Changes requested',
  'Approved',
  'Rejected',
  'To acknowledge',
];
const PAGE_SIZE = 20;
const NO_STATS: CampStats = {all: 0, pending: 0, changes: 0, info: 0, approved: 0, expected: 0, results_due: 0};

/**
 * Camp requests list: totals, status tabs, search and one card per request.
 * Read from the server (features/camps/campsApi.ts); the search and the tabs run there.
 * A salesperson sees their own requests; the approving positions and management see all.
 */
export function CampsScreen() {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(campView.tab);

  const {data: options} = useCampOptionsQuery();
  if (options) {
    applyCampOptions(options);
  }
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<CampCard>(useCampsInfiniteQuery as any, {
    per_page: PAGE_SIZE,
    search,
    filter: {
      status: tab === 'all' || tab === 'To acknowledge' ? undefined : tab,
      ack: tab === 'To acknowledge' ? 1 : undefined,
    },
  });
  const shown = list.rows;
  const counts = list.counts || {};
  const stats = (list.stats as CampStats | undefined) || NO_STATS;
  const countOn = (name: string) => counts[name === 'To acknowledge' ? 'ack' : name] || 0;
  const left = Math.max(0, list.total - shown.length);

  return (
    <Screen
      title="Camp requests"
      subtitle="Ask for approval before you run a camp"
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}>
      <AppText sm muted style={styles.intro}>
        Give the area, the potential, the packages and price, and what it will cost, so the approver can decide.
      </AppText>
      <Button variant="gold" icon="add" title="New camp request" onPress={() => navigation.navigate('CampNew')} />
      <View style={styles.gap12} />
      <View style={styles.tiles}>
        <StatTile label="All camp requests" value={list.isLoading ? '…' : String(stats.all)} sub="raised so far" />
        <StatTile
          hot
          label="Waiting for a decision"
          value={String(stats.pending)}
          sub={`${stats.changes} sent back · ${stats.info} asked for info`}
        />
        <StatTile label="Approved camps" value={String(stats.approved)} sub="ready to run" />
        <StatTile label="Expected business" value={INR(stats.expected)} sub="camp revenue plus follow-up" />
      </View>
      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}>
        {TABS.map(name => (
          <Pressable
            key={name}
            onPress={() => {
              campView.tab = name;
              setTab(name);
            }}
            accessibilityRole="button"
            accessibilityLabel={(name === 'all' ? 'All' : name) + ' tab'}
            style={[styles.tab, {backgroundColor: tab === name ? colors.white : 'transparent'}]}>
            <AppText sm bold color={colors.goldInk}>
              {name === 'all' ? 'All' : name}
            </AppText>
            <AppText sm bold color={colors.goldInk}>
              {countOn(name)}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search camp, organiser or area" />
      {list.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : list.error && !shown.length ? (
        <Card style={styles.none}>
          <AppText bold>{list.error.message}</AppText>
          <View style={styles.more}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={list.refresh} />
          </View>
        </Card>
      ) : shown.length ? (
        shown.map(camp => {
          const fin = camp.calc;
          const unacked = camp.unread;
          const waitingWith = camp.with ? 'with ' + camp.with : '';
          const figures: [string, string][] = [
            ['Footfall', NUM(camp.footfall)],
            ['Expected business', INR(fin.cv + fin.fu)],
            ['Cost', INR(fin.cost)],
            ['ROI', fin.roi + '%'],
          ];
          return (
            <Card
              key={camp.id}
              onPress={() => {
                campView.atab = 'trail';
                navigation.navigate('Camp', {id: camp.id});
              }}
              style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.flex}>
                  <AppText bold>{camp.title}</AppText>
                  <AppText sm muted>
                    {camp.id + ' · ' + camp.org}
                  </AppText>
                  {unacked > 0 && (
                    <AppText sm bold color={colors.bad}>
                      {unacked + ' to acknowledge'}
                    </AppText>
                  )}
                </View>
                <View style={styles.cardStatus}>
                  <Pill label={camp.label} tone={STATUS_TONE[camp.st]} />
                  {!!waitingWith && (
                    <AppText sm muted style={styles.waitingWith}>
                      {waitingWith}
                    </AppText>
                  )}
                </View>
              </View>
              <AppText sm style={styles.cardLine}>
                {`${dateRange(camp)} · ${camp.area}, ${camp.state} · ${TYN[camp.type] || camp.type}`}
              </AppText>
              <View style={styles.figures}>
                {figures.map(([label, value], index) => (
                  <View key={label} style={{flex: index === 1 ? 1.4 : 1}}>
                    <AppText mono sm muted style={styles.figureLabel}>
                      {label.toUpperCase()}
                    </AppText>
                    <AppText sm bold>
                      {value}
                    </AppText>
                  </View>
                ))}
              </View>
            </Card>
          );
        })
      ) : (
        <Card style={styles.none}>
          <AppText muted>No camp requests match.</AppText>
        </Card>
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
  intro: {marginBottom: vs(10)},
  more: {flexDirection: 'row', marginTop: vs(8)},
  gap12: {height: vs(12)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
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
  card: {padding: ms(14)},
  cardHead: {flexDirection: 'row', gap: ms(8), alignItems: 'flex-start'},
  cardStatus: {alignItems: 'flex-end'},
  waitingWith: {fontSize: fs(11.5), marginTop: vs(2)},
  cardLine: {marginTop: vs(6)},
  figures: {flexDirection: 'row', marginTop: vs(8)},
  figureLabel: {fontSize: fs(10)},
  none: {alignItems: 'center', padding: ms(26)},
});
