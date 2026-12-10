import React, {useEffect, useRef, useState} from 'react';
import {AppState, Linking, Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {AppText, Button, Icon} from '../../components/ui';
import {
  type InboxBroadcast,
  type Priority,
  useAckBroadcastMutation,
  usePendingBroadcastsQuery,
} from '../../features/broadcast/broadcastApi';
import {dateTime} from '../broadcast/chatHelpers';
import {colors, ms, s, vs} from '../../theme';

/** The header colour of each priority. */
const TONE: Record<Priority, string> = {Normal: colors.green, Important: colors.gold, Urgent: colors.bad};

/** A popup that has just closed needs this long before the next opens (iOS presents one at a time). */
const GAP_MS = 450;

export type HomePopup = 'none' | 'broadcast' | 'welcome';

/**
 * Which Home popup shows now: a broadcast not yet acknowledged first (it cannot be closed), then the
 * Welcome sheet. Broadcasts are asked for whenever Home opens and whenever the app comes back to the
 * front; one that arrives live shows too. An open Welcome sheet is not interrupted: the broadcast
 * waits until it is closed.
 */
export function useHomePopups(welcomeOpen: boolean) {
  const focused = useIsFocused();
  const pending = usePendingBroadcastsQuery();
  const [ack, {isLoading: saving}] = useAckBroadcastMutation();
  // Acknowledged here, so the next one shows at once without waiting for the list to come back.
  const [done, setDone] = useState<number[]>([]);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<HomePopup>('none');
  const closedAt = useRef(0);

  const queue = (pending.data || []).filter(item => !done.includes(item.id));
  const current: InboxBroadcast | undefined = queue[0];
  // Welcome waits for the first answer (or a failure: broadcasts never block Home).
  const settled = !pending.isLoading;

  const refetch = pending.refetch;
  useEffect(() => {
    const front = AppState.addEventListener('change', state => state === 'active' && refetch());
    return () => front.remove();
  }, [refetch]);

  const want: HomePopup =
    shown === 'welcome' && welcomeOpen
      ? 'welcome'
      : current && focused
        ? 'broadcast'
        : welcomeOpen && settled
          ? 'welcome'
          : 'none';

  useEffect(() => {
    if (want === shown) {
      return;
    }
    if (shown !== 'none') {
      closedAt.current = Date.now();
      setShown('none');
      return;
    }
    const wait = Math.max(0, GAP_MS - (Date.now() - closedAt.current));
    if (!wait) {
      setShown(want);
      return;
    }
    const timer = setTimeout(() => setShown(want), wait);
    return () => clearTimeout(timer);
  }, [want, shown]);

  const gotIt = () => {
    if (!current || saving) {
      return;
    }
    setFailed(false);
    ack({id: current.id, thread: current.thread})
      .unwrap()
      .then(() => setDone(ids => [...ids, current.id]))
      .catch(() => setFailed(true));
  };

  return {
    shown,
    popup: (
      <BroadcastPopup
        show={shown === 'broadcast' && !!current}
        item={current}
        place={done.length + 1}
        total={done.length + queue.length}
        saving={saving}
        failed={failed}
        onGotIt={gotIt}
      />
    ),
  };
}

type Props = {
  show: boolean;
  item?: InboxBroadcast;
  /** Which one this is, and how many in all, when there are several. */
  place: number;
  total: number;
  saving: boolean;
  failed: boolean;
  onGotIt: () => void;
};

/**
 * A broadcast that must be acknowledged: no close button, and Back does nothing. Read it to the end,
 * tick "I have read this", then "Got it" (POST /broadcasts/{id}/ack). As PACE does for announcements.
 */
export function BroadcastPopup({show, item, place, total, saving, failed, onGotIt}: Props) {
  const [readToEnd, setReadToEnd] = useState(false);
  const [ticked, setTicked] = useState(false);
  const box = useRef({view: 0, content: 0});

  // A new broadcast starts unread and unticked.
  const id = item?.id;
  useEffect(() => {
    setReadToEnd(false);
    setTicked(false);
    box.current = {view: 0, content: 0};
  }, [id]);

  // Short enough to see whole: nothing to scroll, so it counts as read.
  const checkFits = () => {
    const {view, content} = box.current;
    if (view > 0 && content > 0 && content <= view + 12) {
      setReadToEnd(true);
    }
  };

  if (!item) {
    return null;
  }
  const tone = TONE[item.prio] || colors.green;

  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <View style={[styles.header, {backgroundColor: tone}]}>
            <Icon name="megaphone" color={colors.white} size={24} />
            <View style={styles.flex}>
              <AppText sm bold color={colors.headerSub} style={styles.eyebrow}>
                {`${item.prio === 'Normal' ? 'NEW' : item.prio.toUpperCase()} BROADCAST${total > 1 ? ` · ${place} OF ${total}` : ''}`}
              </AppText>
              <AppText lg bold color={colors.white}>
                {item.subject || 'Broadcast'}
              </AppText>
            </View>
          </View>
          <View style={[styles.meta, {backgroundColor: tone + '14'}]}>
            <AppText sm bold color={tone}>
              {[item.from.name, item.from.role, dateTime(item.at)].filter(Boolean).join(' · ')}
            </AppText>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            scrollEventThrottle={64}
            onLayout={event => {
              box.current.view = event.nativeEvent.layout.height;
              checkFits();
            }}
            onContentSizeChange={(_w, h) => {
              box.current.content = h;
              checkFits();
            }}
            onScroll={({nativeEvent: {contentOffset, layoutMeasurement, contentSize}}) => {
              if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 12) {
                setReadToEnd(true);
              }
            }}>
            <AppText style={styles.text}>{item.body || '—'}</AppText>
            {!!item.file && (
              <Pressable
                onPress={() => Linking.openURL(item.file!.url).catch(() => {})}
                accessibilityRole="link"
                accessibilityLabel={`Open ${item.file.name}`}
                style={styles.file}>
                <Icon name="document-attach" color={colors.green} size={20} />
                <AppText sm bold color={colors.green} style={styles.flex} numberOfLines={1}>
                  {item.file.name}
                </AppText>
                <Icon name="open-outline" color={colors.green} size={18} />
              </Pressable>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => readToEnd && !saving && setTicked(on => !on)}
              disabled={!readToEnd || saving}
              accessibilityRole="checkbox"
              accessibilityState={{checked: ticked, disabled: !readToEnd}}
              style={styles.tick}>
              <Icon
                name={ticked ? 'checkbox' : 'square-outline'}
                color={readToEnd ? (ticked ? tone : colors.mute) : colors.line}
                size={24}
              />
              <AppText sm muted={!readToEnd} style={styles.flex}>
                {readToEnd ? 'I have read this broadcast.' : 'Scroll down to read the whole broadcast first…'}
              </AppText>
            </Pressable>
            {failed && (
              <AppText sm color={colors.bad} style={styles.failed}>
                Could not save. Check the network and try again.
              </AppText>
            )}
            <Button variant="gold" title="Got it" onPress={onGotIt} disabled={!ticked} loading={saving} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: ms(18),
  },
  panel: {
    width: '100%',
    maxWidth: s(380),
    maxHeight: '86%',
    backgroundColor: colors.white,
    borderRadius: ms(20),
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    paddingVertical: vs(16),
    paddingHorizontal: s(18),
  },
  eyebrow: {letterSpacing: 1.2, marginBottom: vs(2)},
  meta: {paddingVertical: vs(8), paddingHorizontal: s(18)},
  body: {flexGrow: 0, flexShrink: 1},
  bodyContent: {padding: ms(18)},
  text: {lineHeight: ms(22)},
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(8),
    marginTop: vs(14),
    padding: ms(10),
    borderRadius: ms(10),
    borderWidth: 1,
    borderColor: colors.line,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: s(16),
    paddingTop: vs(8),
    paddingBottom: vs(16),
    gap: vs(8),
  },
  tick: {flexDirection: 'row', alignItems: 'center', gap: s(10), paddingVertical: vs(4)},
  failed: {textAlign: 'center'},
});
