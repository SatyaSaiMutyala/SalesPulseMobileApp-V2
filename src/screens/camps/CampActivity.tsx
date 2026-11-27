import React, {useState} from 'react';
import {Pressable, StyleSheet, TextInput, View} from 'react-native';
import {AppText, Button, useToast} from '../../components/ui';
import {CHATR, nowS, RN, ROLES} from '../../services/camps';
import {colors, fonts, fs, ms, s, vs} from '../../theme';
import {ActionButton, ChipChoice, SectionCard} from './CampParts';
import {campView} from './campHelpers';

type Props = {
  camp: any;
  isApprover: boolean;
  /** Updates the salesperson has not acknowledged yet */
  unacked: number;
  /** Applies a change to a copy of the camp and stores it */
  mutate: (change: (camp: any) => void) => void;
  /** Re-renders the screen after the shared view state changes */
  refresh: () => void;
  onAcknowledgeAll: () => void;
};

/** "Activity" card: the trail, the chat with the fulfilment teams, and updates to acknowledge. */
export function CampActivityCard({camp, isApprover, unacked, mutate, refresh, onAcknowledgeAll}: Props) {
  const {toast} = useToast();
  const [message, setMessage] = useState('');

  const trail: any[] = camp.trail.slice().reverse();
  const chat: any[] = camp.chat || [];
  const updates: any[] = camp.nt || [];
  const acknowledged = updates.filter(update => update.ack).length;
  const tab = campView.atab;
  const writingAs = campView.nas;
  const canWrite = CHATR.includes(writingAs);
  // Chat opens once the camp is approved.
  const chatOpen = camp.st === 'Approved';

  const tabs: [string, string, number][] = [
    ['trail', 'Trail', trail.length],
    ['chat', 'Chat', chat.length],
    ['upd', 'Updates', unacked],
  ];

  const send = () => {
    const text = message.trim();
    if (!text) {
      toast('Write a message first.');
      return;
    }
    mutate(draft => {
      draft.chat = draft.chat || [];
      draft.chat.push({by: writingAs, text, at: nowS()});
      // Messages from the teams also reach the salesperson as an update to acknowledge.
      if (writingAs !== 'Salesperson') {
        draft.nt = draft.nt || [];
        draft.nt.push({
          to: 'Salesperson',
          by: writingAs,
          msg: 'Message: ' + (text.length > 90 ? text.slice(0, 90) + '…' : text),
          at: nowS(),
          ack: null,
        });
      }
    });
    setMessage('');
    toast('Message sent.');
  };

  return (
    <SectionCard title="Activity" icon="pulse">
      <View style={styles.tabs}>
        {tabs.map(([key, label, count]) => {
          const on = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => {
                campView.atab = key;
                refresh();
              }}
              style={[
                styles.tab,
                {
                  backgroundColor: on ? colors.green : colors.white,
                  borderColor: on ? colors.green : colors.fieldBorder,
                },
              ]}>
              <AppText sm bold color={on ? colors.white : colors.ink}>
                {label}
              </AppText>
              {count > 0 && (
                <View
                  style={[
                    styles.count,
                    {backgroundColor: key === 'upd' ? '#C0392B' : on ? '#FFFFFF33' : colors.neutralPill},
                  ]}>
                  <AppText sm bold color={key === 'upd' || on ? colors.white : colors.ink} style={styles.countText}>
                    {count}
                  </AppText>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      {tab === 'trail' &&
        trail.map((entry, index) => (
          <View key={index} style={[styles.entry, {borderTopWidth: index ? 1 : 0}]}>
            <AppText sm muted style={styles.meta}>
              {entry[0]} · {entry[1]}
            </AppText>
            <AppText sm>{entry[2]}</AppText>
          </View>
        ))}

      {tab === 'chat' && (
        <>
          <AppText sm muted style={styles.intro}>
            {camp.by} raised this camp. The Auditor, Procurement and Material Management can message them here about
            the camp's requirements. Each message is also sent as a notification to be acknowledged.
          </AppText>
          {chat.length ? (
            chat.map((entry, index) => {
              const mine = entry.by === 'Salesperson';
              return (
                <View
                  key={index}
                  style={[
                    styles.bubble,
                    {
                      alignSelf: mine ? 'flex-end' : 'flex-start',
                      backgroundColor: mine ? '#E6F1EA' : '#F6F1E3',
                    },
                  ]}>
                  <AppText sm muted bold style={styles.meta}>
                    {entry.by}
                    {RN[entry.by] ? ' · ' + RN[entry.by] : ''} · {entry.at}
                  </AppText>
                  <AppText sm>{entry.text}</AppText>
                </View>
              );
            })
          ) : (
            <AppText sm muted style={styles.none}>
              No messages yet.
            </AppText>
          )}
          {chatOpen ? (
            <>
              <ChipChoice
                label="Writing as"
                value={writingAs}
                onChange={role => {
                  campView.nas = role;
                  refresh();
                }}
                options={ROLES.map(role => [role, role])}
              />
              {canWrite ? (
                <>
                  <TextInput
                    value={message}
                    onChangeText={setMessage}
                    multiline
                    accessibilityLabel="Message"
                    placeholder={
                      writingAs === 'Salesperson'
                        ? 'Reply to the team'
                        : 'Ask the originator about the camp requirements'
                    }
                    placeholderTextColor={colors.placeholder}
                    style={styles.input}
                  />
                  <Button variant="gold" title="Send" onPress={send} />
                </>
              ) : (
                <AppText sm muted>
                  {writingAs} can read this chat but not write in it.
                </AppText>
              )}
            </>
          ) : (
            <AppText sm muted>
              Chat opens once the camp is approved.
            </AppText>
          )}
        </>
      )}

      {tab === 'upd' && (
        <>
          <AppText sm muted style={styles.intro}>
            Each time a department completes its work, {camp.by} is told, so they know the camp is being fulfilled.
            They acknowledge each update to confirm they have read it.{' '}
            <AppText sm bold>
              {acknowledged} of {updates.length}
            </AppText>{' '}
            acknowledged.
          </AppText>
          {!isApprover && unacked > 0 && (
            <View style={styles.ackAll}>
              <Button variant="gold" title={'Acknowledge all ' + unacked} onPress={onAcknowledgeAll} />
            </View>
          )}
          {updates.length ? (
            updates
              .slice()
              .reverse()
              .map(update => {
                const index = updates.indexOf(update);
                return (
                  <View key={index} style={styles.update}>
                    <AppText sm bold>
                      {update.msg}
                    </AppText>
                    <AppText sm muted>
                      From {update.by} · sent {update.at}
                    </AppText>
                    <View style={styles.ack}>
                      {update.ack ? (
                        <AppText sm bold color={colors.ok}>
                          ✓ {update.ack.at}
                        </AppText>
                      ) : isApprover ? (
                        <AppText sm bold color={colors.bad}>
                          Awaiting salesperson
                        </AppText>
                      ) : (
                        <ActionButton
                          title="Acknowledge"
                          onPress={() => {
                            mutate(draft => {
                              draft.nt[index].ack = {at: nowS()};
                            });
                            toast('Acknowledged.');
                          }}
                        />
                      )}
                    </View>
                  </View>
                );
              })
          ) : (
            <AppText sm muted>
              No updates yet.
            </AppText>
          )}
        </>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  tabs: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  tab: {
    flex: 1,
    flexDirection: 'row',
    gap: ms(6),
    height: vs(38),
    borderRadius: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  count: {
    minWidth: s(20),
    height: s(20),
    borderRadius: 99,
    paddingHorizontal: s(5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {fontSize: fs(11)},
  entry: {paddingVertical: vs(8), borderColor: colors.line},
  meta: {fontSize: fs(11.5)},
  intro: {marginBottom: vs(10)},
  bubble: {maxWidth: '86%', borderRadius: ms(16), padding: ms(10), marginBottom: vs(8)},
  none: {marginBottom: vs(8)},
  input: {
    minHeight: vs(72),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: ms(12),
    padding: ms(12),
    fontFamily: fonts.regular,
    fontSize: fs(15),
    color: colors.ink,
    backgroundColor: colors.white,
    textAlignVertical: 'top',
    marginBottom: vs(8),
  },
  ackAll: {marginBottom: vs(10)},
  update: {paddingVertical: vs(10), borderTopWidth: 1, borderColor: colors.line},
  ack: {marginTop: vs(4), alignItems: 'flex-start'},
});
