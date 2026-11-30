import React, {useState} from 'react';
import {Alert, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Card, Icon, PagedList, Pill, Screen, SearchBar, showSnack} from '../../components/ui';
import {
  useRecipientsInfiniteQuery,
  useRemindBroadcastMutation,
  useRemoveBroadcastMutation,
  useSentBroadcastQuery,
  useSetRepliesClosedMutation,
} from '../../features/broadcast/broadcastApi';
import type {Recipient, SentBroadcast} from '../../features/broadcast/broadcastApi';
import {useAskEvery} from '../../features/broadcast/liveState';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedQuery} from '../../hooks/usePagedList';
import {GUTTER, colors, ms, s, vs} from '../../theme';
import {PRIO_TONE, dateTime, listTime} from './chatHelpers';
import {Avatar, FileBox, Ticks, UnreadDot} from './chatParts';

const STATES: [string, string][] = [
  ['all', 'All'],
  ['unread', 'New replies'],
  ['replied', 'Replied'],
  ['unseen', 'Not read'],
  ['read', 'Read'],
  ['pending', 'Not acknowledged'],
  ['acked', 'Acknowledged'],
];

/**
 * A broadcast I sent: how far it has got, what I can do with it, and everyone it went to.
 * Tapping a person opens my private chat with them. Route 'BroadcastSent' with `{id}`.
 */
export default function SentScreen() {
  const navigation = useNavigation<any>();
  const id = Number(useRoute<any>().params?.id) || 0;
  const askEvery = useAskEvery(15000);
  const [text, setText] = useState('');
  const [state, setState] = useState('all');
  const search = useDebounced(text.trim(), 400);

  const {data: b} = useSentBroadcastQuery(id, {skip: !id, pollingInterval: askEvery});
  const query = useRecipientsInfiniteQuery(
    {id, search: search || undefined, state: state === 'all' ? undefined : state},
    {skip: !id, pollingInterval: askEvery},
  );
  const list = usePagedQuery<Recipient>(query);
  const counts = query.data?.pages[0]?.counts || {};

  const [setClosed, {isLoading: closing}] = useSetRepliesClosedMutation();
  const [remind, {isLoading: reminding}] = useRemindBroadcastMutation();
  const [remove, {isLoading: removing}] = useRemoveBroadcastMutation();

  const say = (promise: Promise<{message: string}>) => promise.then(r => showSnack(r.message)).catch(() => {});

  const confirmRemove = () =>
    Alert.alert('Delete this broadcast?', 'It is removed for everyone, with all its chats and files. This cannot be undone.', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          remove(id)
            .unwrap()
            .then(r => {
              showSnack(r.message);
              navigation.goBack();
            })
            .catch(() => {}),
      },
    ]);

  const states = STATES.filter(([key]) => b?.needs_ack || (key !== 'pending' && key !== 'acked'));

  const header = (
    <View style={styles.header}>
      {b && <Summary b={b} />}
      {b && (
        <View style={styles.actions}>
          {!b.scheduled && (
            <Button title="Remind" icon="notifications" small variant="outline" loading={reminding} onPress={() => say(remind(id).unwrap())} />
          )}
          {b.replies_allowed && !b.scheduled && (
            <Button
              title={b.replies_closed ? 'Open replies' : 'Close replies'}
              icon={b.replies_closed ? 'lock-open' : 'lock-closed'}
              small
              variant="outline"
              loading={closing}
              onPress={() => say(setClosed({id, closed: !b.replies_closed}).unwrap())}
            />
          )}
          <Button title="Delete" icon="trash" small variant="danger" loading={removing} onPress={confirmRemove} />
        </View>
      )}
      <SearchBar value={text} onChangeText={setText} placeholder="Search a person" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {states.map(([key, label]) => {
          const on = state === key;
          return (
            <Pressable key={key} onPress={() => setState(key)} style={[styles.chip, on && styles.chipOn]} accessibilityRole="button">
              <AppText sm bold color={on ? colors.white : colors.ink}>
                {`${label}${counts[key] !== undefined ? ` ${counts[key]}` : ''}`}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <Screen title={b?.subject || 'Broadcast'} subtitle={b ? `To ${b.audience.scope || b.audience.level}` : undefined} back onBack={() => navigation.goBack()} scroll={false} sample={false} padded={false}>
      <PagedList
        list={list}
        header={header}
        keyExtractor={r => String(r.thread)}
        emptyText={search || state !== 'all' ? 'Nobody matches.' : 'Nobody received this.'}
        renderItem={({item}) => <Person r={item} needsAck={!!b?.needs_ack} onPress={() => navigation.navigate('BroadcastChat', {thread: item.thread})} />}
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function Summary({b}: {b: SentBroadcast}) {
  const bars: [string, number][] = [
    ['Delivered', b.delivered],
    ['Read', b.read],
    ...(b.needs_ack ? ([['Acknowledged', b.acked]] as [string, number][]) : []),
  ];
  return (
    <Card style={styles.card}>
      <View style={styles.pills}>
        {b.prio !== 'Normal' && <Pill label={b.prio} tone={PRIO_TONE[b.prio]} />}
        {b.scheduled && <Pill label={`Scheduled · ${dateTime(b.at)}`} tone="blue" />}
        {b.replies_closed && <Pill label="Replies closed" tone="neutral" />}
        {!b.replies_allowed && <Pill label="No replies" tone="neutral" />}
        {b.reminders > 0 && <Pill label={`Reminded ${b.reminders}×`} tone="warn" />}
      </View>
      {!!b.body && <AppText style={styles.body}>{b.body}</AppText>}
      {!!b.file && (
        <View style={styles.fileGap}>
          <FileBox file={b.file} />
        </View>
      )}
      <AppText sm muted style={styles.when}>
        {b.scheduled ? 'Not sent yet' : `Sent ${dateTime(b.at)}`} · {b.recipients} {b.recipients === 1 ? 'person' : 'people'}
      </AppText>
      {!b.scheduled &&
        bars.map(([label, n]) => (
          <View key={label} style={styles.bar}>
            <AppText sm style={styles.barLabel}>
              {label}
            </AppText>
            <View style={styles.track}>
              <View style={[styles.fill, {width: `${b.recipients ? (n / b.recipients) * 100 : 0}%`}]} />
            </View>
            <AppText sm bold style={styles.barCount}>
              {n}/{b.recipients}
            </AppText>
          </View>
        ))}
    </Card>
  );
}

function Person({r, needsAck, onPress}: {r: Recipient; needsAck: boolean; onPress: () => void}) {
  const status = r.read ? 'seen' : r.delivered ? 'delivered' : 'sent';
  const line = r.last
    ? `${r.last.mine ? 'You: ' : ''}${r.last.text}`
    : !r.has_login
    ? 'No login yet: this did not reach them'
    : r.read
    ? `Read${r.read_at ? ' ' + listTime(r.read_at) : ''}`
    : r.delivered
    ? 'Delivered, not read yet'
    : 'Not delivered yet';
  return (
    <Pressable onPress={onPress} style={({pressed}) => [styles.row, pressed && styles.rowPressed]} accessibilityRole="button">
      <Avatar name={r.name} size={40} />
      <View style={styles.flex}>
        <View style={styles.line}>
          <AppText bold numberOfLines={1} style={styles.flex}>
            {r.name}
          </AppText>
          {!!r.last && (
            <AppText sm color={r.unread ? colors.green2 : colors.mute} bold={r.unread > 0}>
              {listTime(r.last.at)}
            </AppText>
          )}
        </View>
        <View style={styles.line}>
          {(!r.last || r.last.mine) && r.has_login && <Ticks status={status} />}
          <AppText sm muted={!r.unread} bold={r.unread > 0} numberOfLines={1} style={styles.flex}>
            {line}
          </AppText>
          {needsAck && (r.acked ? <Icon name="checkmark-circle" size={16} color={colors.ok} /> : <Icon name="ellipse-outline" size={15} color={colors.mute} />)}
          <UnreadDot count={r.unread} />
        </View>
        {!!r.role && (
          <AppText muted numberOfLines={1} style={styles.role}>
            {r.role}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  header: {paddingHorizontal: s(GUTTER), paddingTop: ms(12), gap: vs(10), paddingBottom: vs(8)},
  list: {paddingBottom: vs(40)},
  card: {padding: ms(12)},
  pills: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6)},
  body: {marginTop: vs(6), lineHeight: ms(21)},
  fileGap: {marginTop: vs(8)},
  when: {marginTop: vs(8), marginBottom: vs(6)},
  bar: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginTop: vs(4)},
  barLabel: {width: s(104)},
  track: {flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line},
  fill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
  barCount: {minWidth: s(48), textAlign: 'right'},
  actions: {flexDirection: 'row', gap: ms(8)},
  chips: {gap: ms(8), paddingRight: s(GUTTER)},
  chip: {
    paddingHorizontal: s(12),
    height: vs(32),
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  chipOn: {backgroundColor: colors.green, borderColor: colors.green},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    paddingHorizontal: s(GUTTER),
    paddingVertical: vs(10),
    backgroundColor: colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowPressed: {backgroundColor: colors.pressed},
  line: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginTop: vs(1)},
  role: {fontSize: ms(11.5), marginTop: vs(1)},
});
