import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, EmptyState, Pill, Segmented} from '../../components/ui';
import {ms, vs} from '../../theme';
import {
  PRIO_TONE,
  fmtDateTime,
  hasReplied,
  levelLabel,
  totalNewReplies,
} from './helpers';
import type {BroadcastState} from './useBroadcast';

/** The "Sent & replies" tab: every broadcast with its delivery counts. */
export default function SentList({b}: {b: BroadcastState}) {
  return (
    <>
      <Segmented
        value={b.sentFilter}
        onChange={b.setSentFilter}
        options={[
          {key: 'all', label: 'All', count: b.visibleSent.length},
          {key: 'new', label: 'New replies', count: b.withNewReplies},
        ]}
      />
      {b.sentShown.length ? (
        b.sentShown.map(msg => {
          const total = msg.rec.length;
          const fresh = totalNewReplies(msg);
          return (
            <Card key={msg.id} onPress={() => b.openSent(msg.id)} style={styles.card}>
              <View style={styles.pills}>
                <Pill label={msg.prio.toUpperCase()} tone={PRIO_TONE[msg.prio]} />
                {msg.sample && <Pill label="SAMPLE" tone="warn" />}
                {msg.later && <Pill label="Scheduled" tone="blue" />}
                {msg.closed && <Pill label="Replies closed" tone="neutral" />}
                {!msg.reply && <Pill label="Replies barred" tone="neutral" />}
                {fresh > 0 && <Pill label={fresh + ' new'} tone="bad" />}
              </View>
              <AppText bold>{msg.subject}</AppText>
              <AppText sm muted>
                {fmtDateTime(msg.at)} · by {msg.from.name} · {levelLabel(msg.level)}:{' '}
                {msg.scope}
              </AppText>
              <AppText sm style={styles.counts}>
                {total} people · read {msg.read.length}/{total}
                {msg.ack ? ` · acknowledged ${msg.acks.length}/${total}` : ''}
                {msg.reply
                  ? ` · replied ${
                      msg.rec.filter((rec: any) => hasReplied(msg, rec)).length
                    }/${total}`
                  : ''}
              </AppText>
              <AppText sm muted>
                {msg.ch.join(' · ')}
              </AppText>
            </Card>
          );
        })
      ) : (
        <EmptyState
          text={b.sentFilter === 'new' ? 'No new replies.' : 'Nothing sent yet.'}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(14)},
  pills: {
    flexDirection: 'row',
    gap: ms(6),
    flexWrap: 'wrap',
    marginBottom: vs(4),
  },
  counts: {marginTop: vs(6)},
});
