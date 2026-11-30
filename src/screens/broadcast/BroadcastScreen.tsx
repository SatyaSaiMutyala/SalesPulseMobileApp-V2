import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Icon, PagedList, Pill, Screen, SearchBar, Segmented} from '../../components/ui';
import {useBroadcastsInfiniteQuery} from '../../features/broadcast/broadcastApi';
import type {Broadcast, BroadcastListArg} from '../../features/broadcast/broadcastApi';
import {useAskEvery} from '../../features/broadcast/liveState';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedQuery} from '../../hooks/usePagedList';
import {GUTTER, colors, ms, s, vs} from '../../theme';
import {PRIO_TONE, listTime} from './chatHelpers';
import {Avatar, UnreadDot} from './chatParts';

type Box = 'inbox' | 'sent';

/**
 * Broadcast. Route 'Broadcast'.
 *
 * Inbox: the broadcasts sent to me; each opens my private chat with its sender. Management
 * also has Sent (what they sent, with who read it) and the "+" to send a new one.
 * Rows update by themselves while the live line is up; without it the list asks again.
 */
export default function BroadcastScreen() {
  const navigation = useNavigation<any>();
  const [box, setBox] = useState<Box>('inbox');
  const [text, setText] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const search = useDebounced(text.trim(), 400);
  const askEvery = useAskEvery(15000);

  const arg: BroadcastListArg = {box, search: search || undefined, state: unreadOnly ? 'unread' : undefined};
  const query = useBroadcastsInfiniteQuery(arg, {pollingInterval: askEvery});
  const list = usePagedQuery<Broadcast>(query);
  // The unread counts and what I may do ride on the first page.
  const counts = query.data?.pages[0]?.counts || {inbox: 0, sent: 0};
  const canSend = !!query.data?.pages[0]?.can.send;

  const open = (b: Broadcast) =>
    b.box === 'inbox' ? navigation.navigate('BroadcastChat', {thread: b.thread}) : navigation.navigate('BroadcastSent', {id: b.id});

  const header = (
    <View style={styles.header}>
      {canSend && (
        <Segmented
          value={box}
          onChange={setBox}
          options={[
            {key: 'inbox', label: 'Inbox', count: counts.inbox || undefined},
            {key: 'sent', label: 'Sent', count: counts.sent || undefined},
          ]}
        />
      )}
      <SearchBar value={text} onChangeText={setText} placeholder={box === 'inbox' ? 'Search subject, message or sender' : 'Search subject, message or audience'} />
      <Pressable onPress={() => setUnreadOnly(v => !v)} style={[styles.chip, unreadOnly && styles.chipOn]} accessibilityRole="button">
        <Icon name={unreadOnly ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={unreadOnly ? colors.white : colors.mute} />
        <AppText sm bold color={unreadOnly ? colors.white : colors.ink}>
          Unread only
        </AppText>
      </Pressable>
    </View>
  );

  return (
    <Screen
      title="Broadcast"
      subtitle={canSend ? 'Messages to the sales team' : 'Messages from management'}
      back
      onBack={() => navigation.goBack()}
      scroll={false}
      sample={false}
      padded={false}
      right={
        canSend ? (
          <Pressable onPress={() => navigation.navigate('BroadcastNew')} hitSlop={10} style={styles.add} accessibilityRole="button" accessibilityLabel="New broadcast">
            <Icon name="add" size={24} color={colors.green} />
          </Pressable>
        ) : undefined
      }>
      <PagedList
        list={list}
        header={header}
        keyExtractor={b => `${b.box}-${b.id}`}
        emptyText={
          search || unreadOnly
            ? 'Nothing matches.'
            : box === 'inbox'
            ? 'No broadcasts yet. When management sends one, it shows here.'
            : 'You have not sent a broadcast yet. Tap + to send one.'
        }
        renderItem={({item}) => <Row b={item} onPress={() => open(item)} />}
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function Row({b, onPress}: {b: Broadcast; onPress: () => void}) {
  const inbox = b.box === 'inbox';
  const name = inbox ? b.from.name : b.audience.scope || b.audience.level;
  const unread = b.unread > 0;
  const preview = inbox
    ? `${b.last.mine ? 'You: ' : ''}${b.last.text || b.body}`
    : b.scheduled
    ? `Scheduled for ${listTime(b.at)}`
    : `${b.read}/${b.recipients} read${b.needs_ack ? ` · ${b.acked} acknowledged` : ''}`;

  return (
    <Pressable onPress={onPress} style={({pressed}) => [styles.row, pressed && styles.rowPressed]} accessibilityRole="button">
      {inbox ? (
        <Avatar name={name} />
      ) : (
        <View style={styles.megaphone}>
          <Icon name={b.scheduled ? 'time' : 'megaphone'} size={20} color={colors.green} />
        </View>
      )}
      <View style={styles.flex}>
        <View style={styles.line}>
          <AppText bold numberOfLines={1} style={styles.flex}>
            {name}
          </AppText>
          <AppText sm color={unread ? colors.green2 : colors.mute} bold={unread}>
            {listTime(b.last_at || b.at)}
          </AppText>
        </View>
        <View style={styles.line}>
          <AppText sm bold={unread} numberOfLines={1} style={styles.flex}>
            {b.subject}
          </AppText>
          {b.prio !== 'Normal' && <Pill label={b.prio} tone={PRIO_TONE[b.prio]} />}
        </View>
        <View style={styles.line}>
          <AppText sm muted numberOfLines={1} style={styles.flex}>
            {preview}
          </AppText>
          {inbox && b.can.ack && <Pill label="Needs OK" tone="blue" />}
          {!!b.replies_closed && <Icon name="lock-closed" size={13} color={colors.mute} />}
          <UnreadDot count={b.unread} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  header: {paddingHorizontal: s(GUTTER), paddingTop: ms(12), gap: vs(8), paddingBottom: vs(6)},
  list: {paddingBottom: vs(40)},
  add: {
    width: s(36),
    height: s(36),
    borderRadius: s(18),
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(6),
    alignSelf: 'flex-start',
    paddingHorizontal: s(12),
    height: vs(32),
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  chipOn: {backgroundColor: colors.green, borderColor: colors.green},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    paddingHorizontal: s(GUTTER),
    paddingVertical: vs(11),
    backgroundColor: colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowPressed: {backgroundColor: colors.pressed},
  line: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginTop: vs(2)},
  megaphone: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    backgroundColor: colors.okBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
