import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Icon, Screen, Sheet, Skeleton, showSnack} from '../../components/ui';
import {
  useDeleteNotificationMutation,
  useDeleteNotificationsMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsInfiniteQuery,
} from '../../features/notifications/notificationsApi';
import type {AppNotification} from '../../features/notifications/notificationsApi';
import {usePagedList} from '../../hooks/usePagedList';
import {openNotification} from '../../navigation/openNotification';
import {useAppDispatch} from '../../store/hooks';
import {GUTTER, colors, fonts, fs, ms, s, vs} from '../../theme';

/** What each kind of notification looks like. Where it leads comes from the server (`route`). */
const KINDS: Record<string, {icon: string; label: string; bubble: string; tone: string}> = {
  camp: {icon: 'flask', label: 'Camp request', bubble: '#F3E9F8', tone: '#6A3A8C'},
  pricing: {icon: 'pricetag', label: 'Special pricing', bubble: colors.blueBg, tone: colors.blue},
  test: {icon: 'beaker', label: 'Test request', bubble: colors.okBg, tone: colors.ok},
  partner: {icon: 'hand-left', label: 'Partnering request', bubble: '#FBEFE2', tone: '#A4571A'},
  proposal: {icon: 'document-text', label: 'Proposal', bubble: colors.goldSoft, tone: '#8A5A00'},
  credit: {icon: 'card', label: 'Credit limit', bubble: colors.blueBg, tone: colors.blue},
  dcr: {icon: 'document-text', label: 'Daily call report', bubble: colors.okBg, tone: colors.ok},
  bcast: {icon: 'megaphone', label: 'Broadcast', bubble: colors.goldSoft, tone: '#8A5A00'},
};
const kindOf = (kind: string) => KINDS[kind] || KINDS.bcast;

const two = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const isToday = (iso: string) => dayKey(new Date(iso)) === dayKey(new Date());
/** "10:12" for today, "27 Nov, 10:12" for an earlier day. */
const timeOf = (iso: string) => {
  const date = new Date(iso);
  const time = `${two(date.getHours())}:${two(date.getMinutes())}`;
  return isToday(iso) ? time : `${date.getDate()} ${MONTHS[date.getMonth()]}, ${time}`;
};

type RowProps = {
  notif: AppNotification;
  /** Choosing rows to delete: a tap ticks the row instead of opening it. */
  selecting: boolean;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onDelete: () => void;
};

function NotificationRow({notif, selecting, selected, onPress, onLongPress, onDelete}: RowProps) {
  const kind = kindOf(notif.kind);
  const unread = !notif.read;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${notif.title}${unread ? '. Unread' : ''}${selecting ? (selected ? '. Selected' : '. Not selected') : ''}`}
      style={({pressed}) => [styles.row, unread && styles.rowUnread, selected && styles.rowSelected, pressed && styles.rowPressed]}>
      {/* Unread messages carry a teal edge down the left side. */}
      {unread && <View style={styles.unreadEdge} />}
      {selecting ? (
        <View style={styles.tick}>
          <Icon name={selected ? 'checkbox' : 'square-outline'} size={24} color={selected ? colors.green : colors.mute} />
        </View>
      ) : (
        <View style={[styles.bubble, {backgroundColor: kind.bubble}]}>
          <Icon name={kind.icon} size={20} color={kind.tone} />
        </View>
      )}
      <View style={styles.body}>
        <View style={styles.topLine}>
          <AppText sm bold color={kind.tone} style={styles.kind} numberOfLines={1}>
            {kind.label}
          </AppText>
          <AppText sm muted style={styles.time}>
            {timeOf(notif.at)}
          </AppText>
        </View>
        <AppText style={[styles.title, {fontFamily: unread ? fonts.bold : fonts.regular}]} color={unread ? colors.ink : colors.mute}>
          {notif.title}
        </AppText>
        {!!notif.body && (
          <AppText sm muted numberOfLines={3}>
            {notif.body}
          </AppText>
        )}
      </View>
      {!selecting && (
        <Pressable onPress={onDelete} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Delete ${notif.title}`} style={styles.trash}>
          <Icon name="trash-outline" size={20} color={colors.mute} />
        </Pressable>
      )}
    </Pressable>
  );
}

/**
 * The bell: everything the server has told the signed-in person, newest first.
 * A tap opens the screen it is about and marks it read. A row is deleted with its bin, or
 * several at once with "Select" (long-press a row to start), which also offers "Select all".
 */
export function NotificationsScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const list = usePagedList<AppNotification>(useNotificationsInfiniteQuery as any, {per_page: 30});
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const [deleteOne] = useDeleteNotificationMutation();
  const [deleteMany, {isLoading: deleting}] = useDeleteNotificationsMutation();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  // "Select all" means every notification, including the ones not loaded on the phone yet.
  const [everything, setEverything] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const counts = list.counts || {all: 0, unread: 0};
  const total = counts.all || 0;
  const rows = list.rows;
  const chosen = everything ? total : selected.length;

  const stopSelecting = () => {
    setSelecting(false);
    setSelected([]);
    setEverything(false);
  };

  const toggle = (id: number) => {
    setEverything(false);
    setSelected(current => (current.includes(id) ? current.filter(one => one !== id) : [...current, id]));
  };

  const selectAll = () => {
    if (everything) {
      setEverything(false);
      setSelected([]);
    } else {
      setEverything(true);
      setSelected(rows.map(row => row.id));
    }
  };

  const open = (notif: AppNotification) => {
    if (!notif.read) {
      markRead(notif.id);
    }
    // The record it is about: the quote, the camp, the request, the chat (navigation/openNotification).
    if (notif.route) {
      openNotification({route: notif.route, ref: notif.ref}, dispatch);
    } else {
      showSnack('This notification has nothing to open.');
    }
  };

  const removeOne = (notif: AppNotification) => {
    deleteOne(notif.id)
      .unwrap()
      .then(done => showSnack(done.message))
      .catch(() => {});
  };

  const removeChosen = async () => {
    try {
      const done = await deleteMany(everything ? {all: true} : {ids: selected}).unwrap();
      showSnack(done.message);
      stopSelecting();
    } catch {
      // The snackbar has said why.
    }
    setConfirm(false);
  };

  const group = (title: string, items: AppNotification[]) =>
    items.length ? (
      <View key={title}>
        <AppText mono sm bold muted style={styles.groupTitle}>
          {title.toUpperCase()}
        </AppText>
        <View style={styles.list}>
          {items.map((notif, index) => (
            <View key={notif.id}>
              {index > 0 && <View style={styles.divider} />}
              <NotificationRow
                notif={notif}
                selecting={selecting}
                selected={everything || selected.includes(notif.id)}
                onPress={() => (selecting ? toggle(notif.id) : open(notif))}
                onLongPress={() => {
                  setSelecting(true);
                  toggle(notif.id);
                }}
                onDelete={() => removeOne(notif)}
              />
            </View>
          ))}
        </View>
      </View>
    ) : null;

  return (
    <Screen
      title="Notifications"
      subtitle={selecting ? `${chosen} selected` : `${counts.unread || 0} unread`}
      back
      // The messages run edge to edge, so the page itself has no side padding.
      padded={false}
      sample={false}
      onBack={() => (selecting ? stopSelecting() : navigation.goBack())}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      right={
        selecting ? (
          <Pressable onPress={stopSelecting} hitSlop={10} accessibilityRole="button">
            <AppText sm bold color="#F5C879">
              Cancel
            </AppText>
          </Pressable>
        ) : total ? (
          <Pressable onPress={() => setSelecting(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Select notifications">
            <AppText sm bold color="#F5C879">
              Select
            </AppText>
          </Pressable>
        ) : undefined
      }>
      {selecting ? (
        <View style={styles.bar}>
          <Pressable onPress={selectAll} style={styles.selectAll} accessibilityRole="button" accessibilityLabel="Select all">
            <Icon name={everything ? 'checkbox' : 'square-outline'} size={22} color={everything ? colors.green : colors.mute} />
            <AppText bold sm>
              {`Select all (${total})`}
            </AppText>
          </Pressable>
          <Button small variant="danger" icon="trash" title={chosen ? `Delete ${chosen}` : 'Delete'} disabled={!chosen} onPress={() => setConfirm(true)} />
        </View>
      ) : (
        !!counts.unread && (
          <View style={styles.bar}>
            <AppText sm muted>
              {`${counts.unread} unread of ${total}`}
            </AppText>
            <Pressable
              onPress={() =>
                markAllRead()
                  .unwrap()
                  .then(done => showSnack(done.message))
                  .catch(() => {})
              }
              hitSlop={10}
              accessibilityRole="button">
              <AppText sm bold color={colors.green}>
                Mark all read
              </AppText>
            </Pressable>
          </View>
        )
      )}

      {list.isLoading ? (
        <View style={styles.loading}>
          <Skeleton kind="rows" count={6} />
        </View>
      ) : rows.length ? (
        <>
          {group(
            'Today',
            rows.filter(row => isToday(row.at)),
          )}
          {group(
            'Earlier',
            rows.filter(row => !isToday(row.at)),
          )}
          {list.hasMore && (
            <View style={styles.more}>
              <Button variant="outline" title="Show more" loading={list.isLoadingMore} onPress={list.loadMore} />
            </View>
          )}
        </>
      ) : (
        <View style={styles.empty}>
          <Icon name="notifications-off-outline" size={34} color={colors.mute} />
          <AppText bold style={styles.emptyTitle}>
            No notifications
          </AppText>
          <AppText sm muted>
            You are all caught up.
          </AppText>
        </View>
      )}

      <Sheet
        visible={confirm}
        onClose={() => setConfirm(false)}
        title={everything ? 'Delete all notifications?' : `Delete ${chosen} notification${chosen === 1 ? '' : 's'}?`}
        footer={
          <>
            <Button variant="outline" title="Keep" onPress={() => setConfirm(false)} />
            <Button variant="danger" title="Delete" loading={deleting} onPress={removeChosen} />
          </>
        }>
        <AppText>
          {everything
            ? `All ${total} notifications will be removed from your list. They cannot be brought back.`
            : 'They will be removed from your list. They cannot be brought back.'}
        </AppText>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: s(GUTTER),
    paddingTop: vs(12),
    gap: ms(10),
  },
  selectAll: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  loading: {paddingHorizontal: s(GUTTER), paddingTop: vs(14)},
  more: {paddingHorizontal: s(GUTTER), paddingTop: vs(14)},

  groupTitle: {paddingHorizontal: s(GUTTER), paddingTop: vs(16), paddingBottom: vs(8), letterSpacing: 1},
  // Full-width list: no card, no rounded corners.
  list: {backgroundColor: colors.white, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line},
  // The rule starts under the text, not under the icon.
  divider: {height: 1, backgroundColor: colors.line, marginLeft: s(66)},

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    paddingVertical: vs(14),
    paddingHorizontal: s(GUTTER),
    backgroundColor: colors.white,
  },
  rowUnread: {backgroundColor: '#F4FAF8'},
  rowSelected: {backgroundColor: '#E6F4F1'},
  rowPressed: {backgroundColor: colors.pressed},
  unreadEdge: {position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: colors.green},
  bubble: {width: s(44), height: s(44), borderRadius: 99, alignItems: 'center', justifyContent: 'center'},
  tick: {width: s(44), height: s(44), alignItems: 'center', justifyContent: 'center'},
  body: {flex: 1},
  topLine: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ms(8)},
  kind: {flex: 1, fontSize: fs(11.5), letterSpacing: 0.3},
  time: {fontSize: fs(11.5)},
  title: {fontSize: fs(14.5), lineHeight: fs(20), marginTop: vs(2)},
  trash: {padding: ms(4)},

  empty: {alignItems: 'center', paddingVertical: vs(60), gap: ms(4)},
  emptyTitle: {marginTop: vs(8)},
});
