import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppText, Button, Icon, Pill, Screen, Skeleton, showSnack, useKeyboardHeight} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useAckBroadcastMutation,
  useChatQuery,
  useChatSeenMutation,
  useChatTypingMutation,
  useOlderMessagesMutation,
  usePostMessageMutation,
} from '../../features/broadcast/broadcastApi';
import type {ChatHead, ChatMessage} from '../../features/broadcast/broadcastApi';
import {onTyping, putMessage, setOpenThread, useAskEvery} from '../../features/broadcast/liveState';
import {pickDocument} from '../../services/filePicker';
import type {PickedFile} from '../../services/filePicker';
import {useAppDispatch} from '../../store/hooks';
import {GUTTER, colors, fonts, fs, ms, s, vs} from '../../theme';
import {PRIO_TONE, dateTime, dayLabel, newClientId, sameDay, timeOf} from './chatHelpers';
import {FileBox, Ticks} from './chatParts';

/** A message still on its way from this phone: what was typed, and the file chosen. */
type Pending = ChatMessage & {localFile?: PickedFile | null};

/** "typing…" is shown this long after the last sign of it. */
const TYPING_SHOWN_MS = 4000;
/** While I type, the other person is told at most this often. */
const TYPING_SENT_EVERY_MS = 3000;

/**
 * One private chat: the broadcast on top, then the messages between its sender and one
 * recipient. Route 'BroadcastChat' with `{thread}`.
 *
 * My messages show at once with a clock, then one tick (sent), two (delivered), two blue
 * (seen). New messages, ticks and "typing…" arrive by themselves over the live line; without
 * it the chat asks the server every few seconds.
 */
export default function ChatScreen() {
  const navigation = useNavigation<any>();
  const thread = Number(useRoute<any>().params?.thread) || 0;
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  // Android: the keyboard covers the navigation bar, so while it is open the composer sits right on it.
  const keyboardOpen = useKeyboardHeight() > 0;
  const bottomInset = Platform.OS === 'android' && keyboardOpen ? 0 : insets.bottom;
  const askEvery = useAskEvery(5000);

  const {data, isLoading, error, refetch} = useChatQuery(thread, {pollingInterval: askEvery, skip: !thread});
  const [loadOlder, {isLoading: loadingOlder}] = useOlderMessagesMutation();
  const [post] = usePostMessageMutation();
  const [markSeen] = useChatSeenMutation();
  const [sayTyping] = useChatTypingMutation();
  const [ack, {isLoading: acking}] = useAckBroadcastMutation();

  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [olderDone, setOlderDone] = useState<boolean | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [text, setText] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [typing, setTyping] = useState(false);

  const head = data?.head;

  // ---- The messages on screen, newest first: being sent, then the server's, then older ones.
  const messages = useMemo(() => {
    const server = data?.messages || [];
    const known = new Set(server.map(m => m.client_id).filter(Boolean));
    const ids = new Set(server.map(m => m.id));
    return [...pending.filter(p => !known.has(p.client_id)), ...server, ...older.filter(m => !ids.has(m.id))];
  }, [data, pending, older]);

  // ---- This chat is the one on screen: say so, and mark what arrives as seen.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setOpenThread(thread);
      setFocused(true);
      return () => {
        setOpenThread(null);
        setFocused(false);
      };
    }, [thread]),
  );

  const newestTheirs = data?.messages.find(m => !m.mine)?.id || 0;
  const loaded = !!data;
  useEffect(() => {
    if (loaded && focused && AppState.currentState !== 'background') {
      markSeen(thread);
    }
  }, [loaded, focused, newestTheirs, thread, markSeen]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && focused && loaded) {
        markSeen(thread);
      }
    });
    return () => listener.remove();
  }, [focused, loaded, thread, markSeen]);

  // ---- "typing…"
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const stop = onTyping(t => {
      if (t !== thread) {
        return;
      }
      setTyping(true);
      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
      }
      typingTimer.current = setTimeout(() => setTyping(false), TYPING_SHOWN_MS);
    });
    return () => {
      stop();
      if (typingTimer.current) {
        clearTimeout(typingTimer.current);
      }
    };
  }, [thread]);
  // A message from them ends their "typing…".
  useEffect(() => setTyping(false), [newestTheirs]);

  const lastTold = useRef(0);
  const onType = (value: string) => {
    setText(value);
    if (value.trim() && Date.now() - lastTold.current > TYPING_SENT_EVERY_MS) {
      lastTold.current = Date.now();
      sayTyping(thread);
    }
  };

  // ---- Sending
  const deliver = async (message: Pending) => {
    try {
      const answer = await post({thread, text: message.text, file: message.localFile, client_id: message.client_id!}).unwrap();
      putMessage(dispatch, thread, answer.data);
      setPending(list => list.filter(p => p.client_id !== message.client_id));
    } catch (e) {
      setPending(list => list.map(p => (p.client_id === message.client_id ? {...p, status: 'failed'} : p)));
      // "Replies are closed" and the like are said once; a lost connection shows on the bubble.
      if (isApiError(e) && e.status > 0) {
        showSnack(e.message, 'error');
        if (e.status === 409 || e.status === 403) {
          setPending(list => list.filter(p => p.client_id !== message.client_id));
          refetch();
        }
      }
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body && !file) {
      return;
    }
    const message: Pending = {
      id: -Date.now(),
      mine: true,
      from: 'You',
      text: body,
      at: new Date().toISOString(),
      status: 'sending',
      file: file ? {name: file.name, mime: file.type, size: file.size || 0, image: file.type.startsWith('image/'), url: ''} : null,
      client_id: newClientId(),
      localFile: file,
    };
    setPending(list => [message, ...list]);
    setText('');
    setFile(null);
    deliver(message);
  };

  const retry = (message: Pending) => {
    setPending(list => list.map(p => (p.client_id === message.client_id ? {...p, status: 'sending'} : p)));
    deliver({...message, status: 'sending'});
  };

  const attach = async () => {
    try {
      const picked = await pickDocument({title: 'Attach to this chat', maxMb: 25});
      if (picked) {
        setFile(picked);
      }
    } catch (e: any) {
      showSnack(e?.message || 'The file could not be attached.', 'error');
    }
  };

  // ---- Older messages
  const hasOlder = olderDone === null ? !!data?.hasMore : !olderDone;
  const more = async () => {
    const oldest = messages[messages.length - 1];
    if (!hasOlder || loadingOlder || !oldest || oldest.id <= 0) {
      return;
    }
    try {
      const page = await loadOlder({thread, before: oldest.id}).unwrap();
      setOlder(list => [...list, ...page.messages.filter(m => !list.some(o => o.id === m.id))]);
      setOlderDone(!page.hasMore);
    } catch {
      // The snackbar has said why; scrolling up again retries.
    }
  };

  const title = head?.peer.name || 'Chat';
  const subtitle = typing ? 'typing…' : head ? head.peer.role || (head.side === 'mgmt' ? 'Recipient' : 'Sender') : undefined;

  return (
    <Screen title={title} subtitle={subtitle} back onBack={() => navigation.goBack()} scroll={false} sample={false} padded={false}>
      <View style={styles.flex}>
        {isLoading || !head ? (
          error ? (
            <View style={styles.center}>
              <Icon name="cloud-offline-outline" size={34} color={colors.mute} />
              <AppText bold style={styles.centerText}>
                {isApiError(error) ? error.message : 'This chat could not be loaded.'}
              </AppText>
              <View style={styles.retryBtn}>
                <Button title="Try again" icon="refresh" small variant="outline" onPress={refetch} />
              </View>
            </View>
          ) : (
            <View style={styles.loading}>
              <Skeleton kind="cards" />
            </View>
          )
        ) : (
          <>
            <FlatList
              inverted
              data={messages}
              keyExtractor={m => (m.id > 0 ? String(m.id) : m.client_id || String(m.id))}
              renderItem={({item, index}) => (
                <Bubble
                  m={item}
                  // In a list drawn newest first, the message "before" this one is the next row.
                  dayAbove={!sameDay(item.at, messages[index + 1]?.at ?? head.broadcast.at)}
                  onRetry={() => retry(item)}
                />
              )}
              // The top of the chat (the end of a list drawn upside down): the broadcast itself.
              ListFooterComponent={
                <View>
                  <BroadcastBubble head={head} />
                  {loadingOlder && <ActivityIndicator color={colors.green} style={styles.olderSpin} />}
                </View>
              }
              ListHeaderComponent={
                head.can.ack ? (
                  <View style={styles.ackBar}>
                    <AppText sm style={styles.flex}>
                      {head.peer.name.split(' ')[0]} asked you to confirm you have read this.
                    </AppText>
                    <View style={styles.ackBtn}>
                      <Button title="Got it" icon="checkmark-circle" small loading={acking} onPress={() => ack({id: head.broadcast.id, thread})} />
                    </View>
                  </View>
                ) : undefined
              }
              onEndReached={more}
              onEndReachedThreshold={0.3}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            />

            {head.can.reply ? (
              <View style={[styles.composer, {paddingBottom: Math.max(bottomInset, vs(8))}]}>
                {!!file && (
                  <View style={styles.attached}>
                    <Icon name={file.type.startsWith('image/') ? 'image' : 'document-text'} size={18} color={colors.green} />
                    <AppText sm numberOfLines={1} style={styles.flex}>
                      {file.name}
                    </AppText>
                    <Pressable onPress={() => setFile(null)} hitSlop={10} accessibilityLabel="Remove the attachment">
                      <Icon name="close-circle" size={20} color={colors.mute} />
                    </Pressable>
                  </View>
                )}
                <View style={styles.inputRow}>
                  <Pressable onPress={attach} hitSlop={8} style={styles.attach} accessibilityRole="button" accessibilityLabel="Attach a file">
                    <Icon name="attach" size={24} color={colors.mute} />
                  </Pressable>
                  <TextInput
                    value={text}
                    onChangeText={onType}
                    placeholder="Message"
                    placeholderTextColor={colors.placeholder}
                    multiline
                    style={styles.input}
                    accessibilityLabel="Message"
                  />
                  <Pressable
                    onPress={send}
                    disabled={!text.trim() && !file}
                    style={[styles.send, !text.trim() && !file && styles.sendOff]}
                    accessibilityRole="button"
                    accessibilityLabel="Send">
                    <Icon name="send" size={19} color={colors.white} />
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={[styles.closed, {paddingBottom: Math.max(bottomInset, vs(10))}]}>
                <Icon name="lock-closed" size={15} color={colors.mute} />
                <AppText sm muted>
                  {head.broadcast.replies_allowed ? 'The sender has closed replies.' : 'Replies are not allowed on this broadcast.'}
                </AppText>
              </View>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

/** The broadcast, as the first thing in the chat. */
function BroadcastBubble({head}: {head: ChatHead}) {
  const b = head.broadcast;
  const mine = head.side === 'mgmt';
  return (
    <View style={styles.broadcastWrap}>
      <View style={styles.dayChip}>
        <AppText style={styles.dayText}>{dayLabel(b.at)}</AppText>
      </View>
      <View style={styles.broadcast}>
        <View style={styles.broadcastTop}>
          <Icon name="megaphone" size={15} color={colors.gold} />
          <AppText mono sm bold color={colors.warn} style={styles.flex}>
            BROADCAST{mine ? ` · ${b.audience.scope || b.audience.level}` : ''}
          </AppText>
          {b.prio !== 'Normal' && <Pill label={b.prio} tone={PRIO_TONE[b.prio]} />}
        </View>
        <AppText bold style={styles.subject}>
          {b.subject}
        </AppText>
        {!!b.body && <AppText style={styles.body}>{b.body}</AppText>}
        {!!b.file && (
          <View style={styles.fileGap}>
            <FileBox file={b.file} />
          </View>
        )}
        <View style={styles.meta}>
          <AppText style={styles.metaText} color={colors.mute}>
            {mine ? 'You' : b.from.name} · {timeOf(b.at)}
          </AppText>
          {mine && <Ticks status={head.broadcast_status} />}
        </View>
      </View>
      {head.acked && (
        <View style={styles.acked}>
          <Icon name="checkmark-circle" size={15} color={colors.ok} />
          <AppText sm color={colors.ok} bold>
            {mine ? `${head.peer.name.split(' ')[0]} acknowledged` : 'You acknowledged'}
            {head.acked_at ? ` · ${dateTime(head.acked_at)}` : ''}
          </AppText>
        </View>
      )}
    </View>
  );
}

const Bubble = React.memo(function Bubble({m, dayAbove, onRetry}: {m: Pending; dayAbove: boolean; onRetry: () => void}) {
  const failed = m.status === 'failed';
  return (
    <View>
      {dayAbove && (
        <View style={styles.dayChip}>
          <AppText style={styles.dayText}>{dayLabel(m.at)}</AppText>
        </View>
      )}
      <Pressable disabled={!failed} onPress={onRetry} style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
        {!!m.file && <FileBox file={m.file} onDark={m.mine} localUri={m.localFile?.uri} />}
        {!!m.text && (
          <AppText color={m.mine ? colors.white : colors.ink} style={m.file ? styles.textUnderFile : undefined}>
            {m.text}
          </AppText>
        )}
        <View style={styles.meta}>
          <AppText style={styles.metaText} color={m.mine ? colors.headerSub : colors.mute}>
            {failed ? 'Not sent · tap to try again' : timeOf(m.at)}
          </AppText>
          {m.mine && <Ticks status={m.status} onDark />}
        </View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {flex: 1},
  loading: {padding: s(GUTTER)},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: ms(6), padding: ms(24)},
  centerText: {textAlign: 'center', marginTop: vs(6)},
  retryBtn: {flexDirection: 'row', width: ms(170), marginTop: vs(10)},
  list: {paddingHorizontal: s(GUTTER), paddingVertical: vs(10)},
  olderSpin: {paddingVertical: vs(10)},

  dayChip: {
    alignSelf: 'center',
    backgroundColor: colors.neutralPill,
    borderRadius: 99,
    paddingHorizontal: s(12),
    paddingVertical: vs(3),
    marginVertical: vs(8),
  },
  dayText: {fontSize: fs(11.5), color: colors.mute, fontFamily: fonts.bold},

  broadcastWrap: {marginBottom: vs(4)},
  broadcast: {
    backgroundColor: colors.goldSoft,
    borderRadius: ms(14),
    borderWidth: 1,
    borderColor: '#F0DCA8',
    padding: ms(12),
  },
  broadcastTop: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginBottom: vs(4)},
  subject: {fontSize: fs(16)},
  body: {marginTop: vs(4), lineHeight: fs(21)},
  fileGap: {marginTop: vs(8)},
  acked: {flexDirection: 'row', alignItems: 'center', gap: ms(5), alignSelf: 'center', marginTop: vs(8)},

  bubble: {maxWidth: '84%', borderRadius: ms(14), paddingHorizontal: ms(10), paddingTop: ms(8), paddingBottom: ms(5), marginVertical: vs(2)},
  mine: {alignSelf: 'flex-end', backgroundColor: colors.green, borderBottomRightRadius: ms(4)},
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderBottomLeftRadius: ms(4),
  },
  textUnderFile: {marginTop: vs(6)},
  meta: {flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: ms(4), marginTop: vs(3)},
  metaText: {fontSize: fs(10.5)},

  ackBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    backgroundColor: colors.blueBg,
    borderRadius: ms(12),
    padding: ms(10),
    marginTop: vs(8),
  },
  ackBtn: {flexDirection: 'row', width: s(120)},

  composer: {
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: s(GUTTER),
    paddingTop: vs(8),
  },
  attached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    backgroundColor: colors.bg,
    borderRadius: ms(10),
    paddingHorizontal: ms(10),
    paddingVertical: vs(7),
    marginBottom: vs(6),
  },
  inputRow: {flexDirection: 'row', alignItems: 'flex-end', gap: ms(8)},
  attach: {height: vs(42), justifyContent: 'center'},
  input: {
    flex: 1,
    minHeight: vs(42),
    maxHeight: vs(120),
    borderRadius: ms(21),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: ms(14),
    paddingTop: vs(10),
    paddingBottom: vs(10),
    fontSize: fs(15),
    fontFamily: fonts.regular,
    color: colors.ink,
  },
  send: {width: s(42), height: s(42), borderRadius: s(21), backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center'},
  sendOff: {opacity: 0.4},
  closed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ms(6),
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: vs(10),
  },
});
