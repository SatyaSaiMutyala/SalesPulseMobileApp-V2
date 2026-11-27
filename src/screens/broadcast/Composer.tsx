import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Field, Icon} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {GEO_KEYS, TPL, senderLabel} from './helpers';
import {CheckRow, Chip} from './parts';
import RecipientPicker from './RecipientPicker';
import type {BroadcastState} from './useBroadcast';

const STEPS: [number, string][] = [
  [1, '1 Audience'],
  [2, '2 Message'],
];

/** The Compose tab: who is sending, then audience (step 1) and message (step 2). */
export default function Composer({b}: {b: BroadcastState}) {
  const {sender, step} = b;
  return (
    <>
      <Pressable onPress={() => b.setSenderSheet(true)}>
        <Card style={styles.pad12}>
          <AppText mono sm muted bold>
            SENDING AS (DEMO ROLE SWITCH)
          </AppText>
          <View style={styles.senderRow}>
            <AppText bold style={styles.flex}>
              {senderLabel(sender)}
            </AppText>
            <Icon name="chevron-down" size={20} />
          </View>
          <AppText sm muted>
            {sender.cmd
              ? 'You can broadcast to anyone in the country.'
              : `Scope: ${GEO_KEYS.slice(0, b.senderDepth)
                  .map(k => sender[k])
                  .join(' › ')}. You can only reach people inside it.`}
          </AppText>
        </Card>
      </Pressable>

      <View style={styles.steps}>
        {STEPS.map(([n, label]) => (
          <Pressable
            key={n}
            onPress={() => b.setStep(n)}
            style={[
              styles.step,
              {backgroundColor: step === n ? colors.gold : colors.white},
            ]}>
            <AppText sm bold color={step === n ? colors.goldInk : colors.ink}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      {step === 1 && <RecipientPicker b={b} />}
      {step === 2 && <MessageForm b={b} />}
    </>
  );
}

/** Compose step 2: template, subject, body, options, preview. */
function MessageForm({b}: {b: BroadcastState}) {
  const {subject, body, priority, canReply, scheduled} = b;
  return (
    <>
      <AppText sm muted style={styles.mb4}>
        Start from a template
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.templates}
        contentContainerStyle={styles.gap6}>
        {Object.keys(TPL).map(name => (
          <Chip
            key={name}
            on={false}
            label={name}
            onPress={() => {
              b.setSubject(TPL[name][0]);
              b.setBody(TPL[name][1]);
            }}
          />
        ))}
      </ScrollView>
      <Field
        label={`Subject ${subject.length}/80`}
        value={subject}
        onChangeText={text => b.setSubject(text.slice(0, 80))}
        placeholder="e.g. Month-end target reminder"
      />
      <Field
        label={`Message ${body.length}/1000`}
        value={body}
        onChangeText={text => b.setBody(text.slice(0, 1000))}
        multiline
        placeholder="Type your message"
      />

      <AppText sm muted style={styles.mb4}>
        Priority
      </AppText>
      <View style={styles.rowMb12}>
        {['Normal', 'Important', 'Urgent'].map(p => (
          <Chip key={p} on={priority === p} label={p} onPress={() => b.setPriority(p)} />
        ))}
      </View>

      <AppText sm muted style={styles.mb4}>
        Replies
      </AppText>
      <View style={styles.rowMb4}>
        <Chip on={canReply} label="Can reply" onPress={() => b.setCanReply(true)} />
        <Chip
          on={!canReply}
          label="Replies barred"
          onPress={() => b.setCanReply(false)}
        />
      </View>
      <AppText sm muted style={styles.mb10}>
        {canReply
          ? "Each person can reply only to you. They cannot see each other's replies or chat with each other."
          : 'Recipients can read this message but cannot reply.'}
      </AppText>

      <CheckRow
        on={b.needAck}
        label="Ask each person to acknowledge (Got it)"
        onPress={() => b.setNeedAck(!b.needAck)}
      />

      <AppText sm muted style={styles.mt6}>
        Channels
      </AppText>
      <CheckRow on label="In-app (always)" onPress={() => {}} />
      <CheckRow on={b.push} label="Push notification" onPress={() => b.setPush(!b.push)} />
      <CheckRow on={b.email} label="Email" onPress={() => b.setEmail(!b.email)} />

      <AppText sm muted style={styles.whenLabel}>
        When
      </AppText>
      <View style={styles.rowMb10}>
        <Chip on={!scheduled} label="Send now" onPress={() => b.setScheduled(false)} />
        <Chip on={scheduled} label="Schedule" onPress={() => b.setScheduled(true)} />
      </View>
      {scheduled && (
        <Field
          label="Date and time"
          value={b.when}
          onChangeText={b.setWhen}
          hint="YYYY-MM-DD HH:MM"
        />
      )}

      <Card tint={1} style={styles.pad12}>
        <AppText mono sm muted bold>
          PREVIEW · {priority.toUpperCase()}
        </AppText>
        <AppText bold>{subject || 'Subject'}</AppText>
        <AppText sm>{body || 'Your message will appear here.'}</AppText>
        <AppText sm muted style={styles.mt4}>
          From {senderLabel(b.sender)} · to {b.target.ok ? b.recipients.length : 0}{' '}
          people
        </AppText>
      </Card>

      {!!b.error && (
        <AppText color={colors.bad} style={styles.mb8}>
          {b.error}
        </AppText>
      )}
      <View style={styles.actions}>
        <Button variant="outline" title="← Audience" onPress={() => b.setStep(1)} />
        <Button variant="gold" title="Review and send" onPress={b.review} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  gap6: {gap: ms(6)},
  mb4: {marginBottom: vs(4)},
  mb8: {marginBottom: vs(8)},
  mb10: {marginBottom: vs(10)},
  mt4: {marginTop: vs(4)},
  mt6: {marginTop: vs(6)},
  senderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  steps: {flexDirection: 'row', gap: ms(8), marginBottom: vs(10)},
  step: {
    flex: 1,
    height: vs(38),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  templates: {flexGrow: 0, marginBottom: vs(10)},
  rowMb4: {flexDirection: 'row', gap: ms(6), marginBottom: vs(4)},
  rowMb10: {flexDirection: 'row', gap: ms(6), marginBottom: vs(10)},
  rowMb12: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  whenLabel: {marginTop: vs(6), marginBottom: vs(4)},
  actions: {flexDirection: 'row', gap: ms(8)},
});
