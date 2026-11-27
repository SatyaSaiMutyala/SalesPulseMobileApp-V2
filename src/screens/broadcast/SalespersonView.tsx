import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Pill,
} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {
  fmtAgo,
  fmtDateTime,
  lastMessage,
  threadOf,
  unseenFromSender,
} from './helpers';
import {MessageCard, Thread} from './parts';
import type {BroadcastState} from './useBroadcast';

/** The "Salesperson view" tab: the inbox as one recipient sees it. */
export default function SalespersonView({b}: {b: BroadcastState}) {
  const {viewerId, draft, patch} = b;

  if (!viewerId) {
    return (
      <EmptyState text="No messages yet. Send a broadcast from Compose, then preview it here." />
    );
  }

  const viewer = b.viewerMap.get(viewerId);
  // Most recent activity first: the last thread message, else the send time.
  const inbox = b.sent
    .filter(m => !m.later && m.rec.some((rec: any) => rec.id === viewerId))
    .sort(
      (x, y) =>
        (lastMessage(y, viewerId) || {ts: y.at}).ts -
        (lastMessage(x, viewerId) || {ts: x.at}).ts,
    );
  const msg = inbox.find(m => m.id === b.viewMessageId);

  if (msg) {
    const thread = threadOf(msg, viewerId);
    const acked = msg.acks.includes(viewerId);
    return (
      <>
        <Pressable onPress={() => b.setViewMessageId(null)}>
          <AppText sm bold color={colors.green} style={styles.mb8}>
            ← All messages for {viewer.name}
          </AppText>
        </Pressable>
        <AppText bold lg>
          {msg.subject}
        </AppText>
        <AppText sm muted style={styles.mb8}>
          From {msg.from.name}, {msg.from.role} · {fmtDateTime(msg.at)}
        </AppText>
        <MessageCard msg={msg} label={'MESSAGE FROM ' + msg.from.name.toUpperCase()} />
        {msg.rem.ids.includes(viewerId) && !acked && (
          <View style={styles.mb8}>
            <Pill label="Reminder from sender" tone="warn" />
          </View>
        )}
        {msg.ack && (
          <>
            <Button
              small
              variant={acked ? 'outline' : 'gold'}
              disabled={acked}
              title={acked ? 'Acknowledged' : 'Got it'}
              onPress={() =>
                patch(msg.id, m => ({...m, acks: [...m.acks, viewerId]}))
              }
            />
            <View style={styles.gap10} />
          </>
        )}
        {msg.reply && (
          <>
            <AppText bold sm>
              Your private conversation with {msg.from.name}
            </AppText>
            <AppText sm muted style={styles.mb6}>
              Only you and {msg.from.name.split(' ')[0]} can see this. Other
              salespeople never can.
            </AppText>
            {thread.length ? (
              <Thread list={thread} mine="sales" who={msg.from.name} />
            ) : (
              <AppText sm muted>
                No replies yet. Write the first one below.
              </AppText>
            )}
          </>
        )}
        {msg.reply ? (
          msg.closed ? (
            <Card style={styles.mt10}>
              <AppText sm muted>
                {msg.from.name} has closed replies on this message.
              </AppText>
            </Card>
          ) : (
            <Card style={styles.replyCard}>
              <Field
                label=""
                value={draft}
                onChangeText={b.setDraft}
                multiline
                placeholder={'Reply to ' + msg.from.name}
              />
              <Button
                small
                title="Send"
                disabled={!draft.trim()}
                onPress={() => {
                  patch(msg.id, m => ({
                    ...m,
                    th: {
                      ...m.th,
                      [viewerId]: [
                        ...threadOf(m, viewerId),
                        {from: 'sales', text: draft.trim(), ts: Date.now(), seen: false},
                      ],
                    },
                  }));
                  b.setDraft('');
                  b.toast('Reply sent to ' + msg.from.name + ' only');
                }}
              />
            </Card>
          )
        ) : (
          <Card style={styles.mt10}>
            <AppText sm muted>
              Replies are barred for this message. You can read it
              {msg.ack ? ' and tap Got it' : ''}.
            </AppText>
          </Card>
        )}
      </>
    );
  }

  return (
    <>
      <Pressable onPress={() => b.setViewAsSheet(true)}>
        <Card style={styles.pad12}>
          <AppText mono sm muted bold>
            VIEW AS
          </AppText>
          <View style={styles.viewAsRow}>
            <AppText bold style={styles.flex}>
              {viewer.name} · {viewer.role}
            </AppText>
            <Icon name="chevron-down" size={20} />
          </View>
        </Card>
      </Pressable>
      <Card tint={1} style={styles.pad10}>
        <AppText sm>
          You are previewing as{' '}
          <AppText sm bold>
            {viewer.name}
          </AppText>
          . This person sees only messages sent to them and their own private
          conversation with each sender. Opening a message marks it as read.
        </AppText>
      </Card>
      {inbox.map(m => {
        const last = lastMessage(m, viewerId);
        const unread = !m.read.includes(viewerId) || unseenFromSender(m, viewerId) > 0;
        const preview = last
          ? (last.from === 'sales' ? 'You: ' : m.from.name.split(' ')[0] + ': ') +
            last.text
          : m.body;
        return (
          <Card key={m.id} onPress={() => b.openAsViewer(m.id)} style={styles.pad12}>
            <View style={styles.inboxHead}>
              {unread && <View style={styles.dot} />}
              <AppText bold style={styles.flex}>
                {m.subject}
              </AppText>
              <AppText sm muted>
                {fmtAgo(last ? last.ts : m.at)}
              </AppText>
            </View>
            <AppText sm muted>
              From {m.from.name}
            </AppText>
            <AppText sm muted>
              {preview}
            </AppText>
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad10: {padding: ms(10)},
  pad12: {padding: ms(12)},
  mb6: {marginBottom: vs(6)},
  mb8: {marginBottom: vs(8)},
  mt10: {marginTop: vs(10)},
  gap10: {height: vs(10)},
  replyCard: {padding: ms(12), marginTop: vs(10)},
  viewAsRow: {flexDirection: 'row', justifyContent: 'space-between'},
  inboxHead: {flexDirection: 'row', gap: ms(8), alignItems: 'center'},
  dot: {
    width: s(10),
    height: s(10),
    borderRadius: s(10) / 2,
    backgroundColor: colors.gold,
  },
});
