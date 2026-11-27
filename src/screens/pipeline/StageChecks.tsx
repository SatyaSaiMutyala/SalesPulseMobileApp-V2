import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {colors, ms, vs} from '../../theme';

/** Read-only rule line: green tick when met, empty circle when not. */
export function RuleRow({ok, text, sub}: {ok: boolean; text: string; sub?: string}) {
  return (
    <View style={styles.rule}>
      <Icon name={ok ? 'checkmark-circle' : 'ellipse-outline'} color={ok ? colors.ok : colors.mute} size={22} />
      <View style={styles.flex}>
        <AppText>{text}</AppText>
        {!!sub && (
          <AppText sm muted>
            {sub}
          </AppText>
        )}
      </View>
    </View>
  );
}

/** Tappable checkbox line. */
export function CheckRow({on, text, onToggle}: {on: boolean; text: string; onToggle: () => void}) {
  return (
    <Pressable onPress={onToggle} style={styles.check}>
      <Icon name={on ? 'checkbox' : 'square-outline'} color={on ? colors.green : colors.mute} size={24} />
      <AppText style={styles.flex}>{text}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  rule: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(7), alignItems: 'flex-start'},
  check: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(8), alignItems: 'center'},
});
