import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Field,
  Pill,
  Screen,
  SearchBar,
  Segmented,
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {
  fmtAgo,
  fmtDateTime,
  hasReplied,
  lastMessage,
  levelLabel,
  newReplies,
  placeOf,
  statusOf,
  threadOf,
} from './helpers';
import {Avatar, Chip, MessageCard, ProgressRow, Thread} from './parts';
import type {BroadcastState} from './useBroadcast';

const QUICK_REPLIES = [
  'Thanks, noted',
  'Please call me',
  'Share the details by end of day',
];

/**
 * Sender's view of one broadcast: the master message, delivery bars and the
 * per-recipient list; tapping a recipient opens the private thread with them.
 */
export default function MessageDetail({b}: {b: BroadcastState}) {
  const msg = b.openMessage;
  const {toast, patch, recipientFilter, recipientQuery, threadId, draft} = b;

  const total = msg.rec.length;
  /** Threads exist only when replies are allowed and the message has gone out. */
  const hasThreads = msg.reply && !msg.later;

  const matches = (filter: string, rec: any): boolean =>
    filter === 'new'
      ? !!newReplies(msg, rec.id)
      : filter === 'replied'
      ? hasReplied(msg, rec)
      : filter === 'none'
      ? !hasReplied(msg, rec)
      : !msg.read.includes(rec.id);
  const countOf = (filter: string): number =>
    msg.rec.filter((rec: any) => matches(filter, rec)).length;

  const filters: [string, string, number][] = [
    ['all', 'All', total],
    ...(hasThreads
      ? ([
          ['new', 'New replies', countOf('new')],
          ['replied', 'Replied', countOf('replied')],
          ['none', 'No reply', countOf('none')],
        ] as [string, string, number][])
      : []),
    ['unread', 'Not read', countOf('unread')],
  ];

  let shown: any[] = msg.rec;
  if (
    recipientFilter === 'new' ||
    recipientFilter === 'replied' ||
    recipientFilter === 'none' ||
    recipientFilter === 'unread'
  ) {
    shown = shown.filter(rec => matches(recipientFilter, rec));
  }
  if (recipientQuery) {
    shown = shown.filter(rec =>
      (rec.name + rec.role + placeOf(rec) + rec.code)
        .toLowerCase()
        .includes(recipientQuery.toLowerCase()),
    );
  }

  const threadWith = threadId && msg.rec.find((rec: any) => rec.id === threadId);

  /** Opening a thread marks that person's replies as seen. */
  const openThread = (id: string) => {
    b.setThreadId(id);
    b.setDraft('');
    patch(msg.id, m => ({
      ...m,
      th: {
        ...m.th,
        [id]: threadOf(m, id).map(x =>
          x.from === 'sales' ? {...x, seen: true} : x,
        ),
      },
    }));
  };

  const sendReply = (quick?: string) => {
    const text = (quick || draft).trim();
    if (text && threadId) {
      patch(msg.id, m => ({
        ...m,
        th: {
          ...m.th,
          [threadId]: [
            ...threadOf(m, threadId),
            {from: 'mgmt', text, ts: Date.now(), seen: false},
          ],
        },
      }));
      b.setDraft('');
      toast('Reply sent');
    }
  };

  const toggleClosed = () => {
    patch(msg.id, m => ({...m, closed: !m.closed}));
    toast(
      msg.closed
        ? 'Replies reopened.'
        : 'Replies closed. Nobody can add to the threads.',
    );
  };

  if (threadWith) {
    const thread = threadOf(msg, threadWith.id);
    return (
      <Screen
        title={threadWith.name}
        subtitle={`${threadWith.role} · ${placeOf(threadWith)} · ${threadWith.code}`}
        back
        onBack={() => b.setThreadId('')}>
        <Pill
          label={`Private: only you and ${threadWith.name.split(' ')[0]}`}
          tone="blue"
        />
        <View style={styles.gap8} />
        <MessageCard msg={msg} label={'MASTER MESSAGE · ' + fmtDateTime(msg.at)} />
        {thread.length ? (
          <Thread list={thread} mine="mgmt" who={threadWith.name} />
        ) : (
          <AppText sm muted style={styles.noThread}>
            {msg.read.includes(threadWith.id) ? 'Read, no reply yet.' : 'Not read yet.'}
          </AppText>
        )}
        {hasThreads && !msg.closed ? (
          <Card style={styles.replyCard}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickRow}
              style={styles.quick}>
              {QUICK_REPLIES.map(text => (
                <Chip key={text} on={false} label={text} onPress={() => sendReply(text)} />
              ))}
            </ScrollView>
            <Field
              label=""
              value={draft}
              onChangeText={b.setDraft}
              multiline
              placeholder={'Reply to ' + threadWith.name}
            />
            <Button
              small
              title="Send"
              disabled={!draft.trim()}
              onPress={() => sendReply()}
            />
          </Card>
        ) : (
          <Card style={styles.mt10}>
            <AppText sm muted>
              {msg.reply
                ? msg.closed
                  ? 'Replies are closed for everyone on this broadcast.'
                  : 'Not sent yet.'
                : 'Replies are barred for this message.'}
            </AppText>
            {msg.closed && msg.reply && (
              <>
                <View style={styles.gap8} />
                <Button
                  small
                  variant="outline"
                  title="Reopen replies"
                  onPress={toggleClosed}
                />
              </>
            )}
          </Card>
        )}
      </Screen>
    );
  }

  const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;

  return (
    <Screen
      title={msg.subject}
      subtitle={`${msg.later ? 'Scheduled for ' : 'Sent '}${fmtDateTime(msg.at)} · by ${
        msg.from.name
      }`}
      back
      onBack={() => {
        b.setOpenId(null);
        b.setThreadId('');
      }}>
      <AppText sm muted style={styles.scope}>
        {levelLabel(msg.level)}: {msg.scope}
      </AppText>
      <MessageCard msg={msg} label="MASTER MESSAGE" />
      {hasThreads && (
        <>
          <Button
            small
            variant="outline"
            title={msg.closed ? 'Reopen replies' : 'Close replies'}
            onPress={toggleClosed}
          />
          <View style={styles.gap10} />
        </>
      )}
      {!msg.later && (
        <Card style={styles.pad12}>
          <ProgressRow label="Delivered" count={total} total={total} />
          <ProgressRow label="Read" count={msg.read.length} total={total} />
          {msg.ack && (
            <ProgressRow label="Acknowledged" count={msg.acks.length} total={total} />
          )}
          {hasThreads && (
            <ProgressRow label="Replied" count={countOf('replied')} total={total} />
          )}
        </Card>
      )}
      <Segmented
        value={recipientFilter}
        onChange={b.setRecipientFilter}
        options={filters.map(f => ({key: f[0], label: f[1], count: f[2]}))}
      />
      <SearchBar
        value={recipientQuery}
        onChangeText={b.setRecipientQuery}
        placeholder={`Search these ${total} people`}
      />
      {recipientFilter === 'unread' && shown.length > 0 && (
        <>
          <Button
            small
            variant="gold"
            title={`Remind ${people(shown.length)}`}
            onPress={() => {
              patch(msg.id, m => ({
                ...m,
                rem: {
                  n: m.rem.n + 1,
                  ids: [...new Set([...m.rem.ids, ...shown.map(rec => rec.id)])],
                },
              }));
              toast(`Reminder sent to ${people(shown.length)} (demo)`);
            }}
          />
          <View style={styles.gap10} />
        </>
      )}
      {!msg.reply && (
        <Card tint={1} style={styles.pad10}>
          <AppText sm>
            <AppText sm bold>
              Replies are barred.
            </AppText>
            {
              ' People can read this message but cannot answer it, so there are no threads. You can still see who has read or acknowledged it.'
            }
          </AppText>
        </Card>
      )}
      {shown.length ? (
        <Card style={styles.listCard}>
          {shown.map((rec, i) => {
            const fresh = newReplies(msg, rec.id);
            const last = lastMessage(msg, rec.id);
            const preview = last
              ? (last.from === 'mgmt' ? 'You: ' : '') + last.text
              : msg.later
              ? 'Not sent yet'
              : msg.read.includes(rec.id)
              ? 'Read, no reply yet'
              : 'Delivered, not read yet';
            const status = statusOf(msg, rec);
            return (
              <Pressable
                key={rec.id}
                onPress={() => {
                  if (msg.reply && !msg.later) {
                    openThread(rec.id);
                  }
                }}
                style={[
                  styles.row,
                  {
                    borderTopWidth: i ? 1 : 0,
                    backgroundColor: fresh ? colors.goldSoft : colors.white,
                  },
                ]}>
                <Avatar name={rec.name} />
                <View style={styles.flex}>
                  <AppText bold sm>
                    {rec.name}
                  </AppText>
                  <AppText sm muted>
                    {rec.role} · {placeOf(rec)}
                  </AppText>
                  <AppText sm muted>
                    {preview}
                  </AppText>
                </View>
                <View style={styles.rowRight}>
                  {fresh ? (
                    <Pill label={fresh + ' new'} tone="bad" />
                  ) : (
                    <Pill
                      label={status}
                      tone={
                        status === 'Acknowledged'
                          ? 'ok'
                          : status === 'Replied'
                          ? 'blue'
                          : 'neutral'
                      }
                    />
                  )}
                  <AppText sm muted>
                    {last ? fmtAgo(last.ts) : ''}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </Card>
      ) : (
        <EmptyState text="No one matches." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad10: {padding: ms(10)},
  pad12: {padding: ms(12)},
  gap8: {height: vs(8)},
  gap10: {height: vs(10)},
  mt10: {marginTop: vs(10)},
  scope: {marginBottom: vs(6)},
  noThread: {textAlign: 'center', marginVertical: vs(12)},
  replyCard: {padding: ms(12), marginTop: vs(10)},
  quickRow: {gap: ms(6)},
  quick: {marginBottom: vs(8)},
  listCard: {padding: 0, overflow: 'hidden'},
  row: {
    flexDirection: 'row',
    gap: ms(10),
    padding: ms(12),
    borderColor: colors.line,
    alignItems: 'center',
  },
  rowRight: {alignItems: 'flex-end'},
});
