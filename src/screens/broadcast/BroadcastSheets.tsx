import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Icon, Sheet} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {SEND, placeOf} from './helpers';
import {CheckRow} from './parts';
import type {BroadcastState} from './useBroadcast';

/** The three bottom sheets of the Broadcast screen: sender, viewer, confirm send. */
export default function BroadcastSheets({b}: {b: BroadcastState}) {
  const {recipients, scheduled, audience} = b;
  return (
    <>
      <Sheet
        visible={b.senderSheet}
        onClose={() => b.setSenderSheet(false)}
        title="Sending as">
        {SEND.map((who, i) => (
          <Pressable
            key={who.id}
            onPress={() => b.chooseSender(who)}
            style={[styles.option, {borderTopWidth: i ? 1 : 0}]}>
            <Icon
              name={b.sender.id === who.id ? 'radio-button-on' : 'radio-button-off'}
              color={colors.green}
              size={22}
            />
            <View style={styles.flex}>
              <AppText bold sm>
                {who.name}
              </AppText>
              <AppText sm muted>
                {who.role}
                {who.cmd ? '' : ' · ' + placeOf(who)}
              </AppText>
            </View>
          </Pressable>
        ))}
      </Sheet>

      <Sheet
        visible={b.viewAsSheet}
        onClose={() => b.setViewAsSheet(false)}
        title="View as">
        {b.viewers.map((who, i) => (
          <Pressable
            key={who.id}
            onPress={() => {
              b.setViewAs(who.id);
              b.setViewMessageId(null);
              b.setViewAsSheet(false);
            }}
            style={[styles.option, {borderTopWidth: i ? 1 : 0}]}>
            <Icon
              name={b.viewerId === who.id ? 'radio-button-on' : 'radio-button-off'}
              color={colors.green}
              size={22}
            />
            <View style={styles.flex}>
              <AppText bold sm>
                {who.name}
              </AppText>
              <AppText sm muted>
                {who.role} · {placeOf(who)}
              </AppText>
            </View>
          </Pressable>
        ))}
      </Sheet>

      <Sheet
        visible={b.confirmOpen}
        onClose={() => b.setConfirmOpen(false)}
        title={scheduled ? 'Schedule broadcast?' : 'Send broadcast?'}
        footer={
          <>
            <Button
              variant="outline"
              title="Back"
              onPress={() => b.setConfirmOpen(false)}
            />
            <Button
              variant="gold"
              title={scheduled ? 'Schedule' : 'Send'}
              disabled={b.needsConfirm && !b.confirmed}
              onPress={b.send}
            />
          </>
        }>
        <AppText>
          {recipients.length} {recipients.length === 1 ? 'person' : 'people'} in{' '}
          {b.scopeName} (
          {audience === 'Employee' ? 'single employee' : audience.toLowerCase()}) will
          get this {b.priority.toLowerCase()} message (
          {b.canReply ? 'replies allowed' : 'replies barred'})
          {scheduled ? ' on ' + b.when : ' right away'}.
        </AppText>
        <Card tint={1} style={styles.preview}>
          <AppText bold>{b.subject}</AppText>
          <AppText sm style={styles.mt4}>
            {b.body}
          </AppText>
        </Card>
        {b.needsConfirm && (
          <CheckRow
            on={b.confirmed}
            label={`I confirm this goes to ${recipients.length} people.`}
            onPress={() => b.setConfirmed(!b.confirmed)}
          />
        )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  mt4: {marginTop: vs(4)},
  option: {
    paddingVertical: vs(10),
    borderColor: colors.line,
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
  },
  preview: {marginTop: vs(10), padding: ms(12)},
});
