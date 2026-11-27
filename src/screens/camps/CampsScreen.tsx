import React, {useEffect, useReducer, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Pill, Screen, SearchBar} from '../../components/ui';
import {calc, INR, NUM, nUn, OWN, stage, stl, TYN} from '../../services/camps';
import {useAppStore} from '../../store/AppStore';
import {colors, fs, ms, s, vs} from '../../theme';
import {RoleSwitch, StatTile} from './CampParts';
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

/** A camp is on a tab when its status matches; "To acknowledge" lists camps with unread updates. */
const onTab = (camp: any, tab: string): boolean =>
  tab === 'all' || (tab === 'To acknowledge' ? nUn(camp) > 0 : camp.st === tab);

/** Camp requests list: totals, status tabs, search and one card per request. */
export function CampsScreen() {
  const navigation = useNavigation<any>();
  const {camps} = useAppStore();
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [query, setQuery] = useState('');

  // The role switch and tab live outside React, so re-read them when coming back to the list.
  useEffect(() => navigation.addListener('focus', () => refresh()), [navigation]);

  const countOn = (tab: string) => camps.filter(camp => onTab(camp, tab)).length;
  const needle = query.toLowerCase();
  const shown = camps.filter(
    camp =>
      onTab(camp, campView.tab) &&
      (!needle || (camp.title + camp.id + camp.org + camp.area).toLowerCase().includes(needle)),
  );
  const expectedBusiness = camps.reduce((sum, camp) => sum + calc(camp).cv + calc(camp).fu, 0);

  return (
    <Screen
      title="Camp requests"
      subtitle="Ask for approval before you run a camp"
      back
      onBack={() => navigation.goBack()}>
      <AppText sm muted style={styles.intro}>
        Give the area, the potential, the packages and price, and what it will cost, so the approver can decide.
      </AppText>
      <RoleSwitch onChange={refresh} />
      <View style={styles.gap10} />
      <Button variant="gold" icon="add" title="New camp request" onPress={() => navigation.navigate('CampNew')} />
      <View style={styles.gap12} />
      <View style={styles.tiles}>
        <StatTile label="All camp requests" value={String(camps.length)} sub="raised so far" />
        <StatTile
          hot
          label="Waiting for a decision"
          value={String(countOn('Pending'))}
          sub={`${countOn('Changes requested')} sent back · ${countOn('Info requested')} asked for info`}
        />
        <StatTile label="Approved camps" value={String(countOn('Approved'))} sub="ready to run" />
        <StatTile label="Expected business" value={INR(expectedBusiness)} sub="camp revenue plus follow-up" />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}>
        {TABS.map(tab => (
          <Pressable
            key={tab}
            onPress={() => {
              campView.tab = tab;
              refresh();
            }}
            style={[styles.tab, {backgroundColor: campView.tab === tab ? colors.white : 'transparent'}]}>
            <AppText sm bold color={colors.goldInk}>
              {tab === 'all' ? 'All' : tab}
            </AppText>
            <AppText sm bold color={colors.goldInk}>
              {countOn(tab)}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search camp, organiser or area" />
      {shown.length ? (
        shown.map(camp => {
          const fin = calc(camp);
          const unacked = nUn(camp);
          const waitingWith =
            camp.st === 'Pending'
              ? 'with ' + stage(camp)
              : camp.st === 'Approved' && camp.fs !== 'done'
              ? 'with ' + OWN[camp.fs]
              : camp.st === 'Info requested' || camp.st === 'Conditionally approved'
              ? 'with salesperson'
              : '';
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
                    {camp.id} · {camp.org}
                  </AppText>
                  {unacked > 0 && (
                    <AppText sm bold color={colors.bad}>
                      {unacked} to acknowledge
                    </AppText>
                  )}
                </View>
                <View style={styles.cardStatus}>
                  <Pill label={stl(camp)} tone={STATUS_TONE[camp.st]} />
                  {!!waitingWith && (
                    <AppText sm muted style={styles.waitingWith}>
                      {waitingWith}
                    </AppText>
                  )}
                </View>
              </View>
              <AppText sm style={styles.cardLine}>
                {dateRange(camp)} · {camp.area}, {camp.state} · {TYN[camp.type]}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(10)},
  gap10: {height: vs(10)},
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
