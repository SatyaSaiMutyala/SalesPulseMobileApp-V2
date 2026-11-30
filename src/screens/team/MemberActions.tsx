import React from 'react';
import {Linking, Pressable, Share, StyleSheet, View} from 'react-native';
import {Icon} from '../../components/ui';
import {colors, ms} from '../../theme';

/** Call / WhatsApp / copy-number icons for a team member. */
export function MemberActions({member}: {member: {name: string; ph: string}}) {
  // Nothing to call or message without a number.
  if (!member.ph) {
    return null;
  }
  return (
    <View style={styles.row}>
      <Pressable
        hitSlop={8}
        onPress={() => Linking.openURL('tel:+91' + member.ph)}
        accessibilityLabel={'Call ' + member.name}>
        <Icon name="call" color={colors.green} size={22} />
      </Pressable>
      <Pressable
        hitSlop={8}
        onPress={() => Linking.openURL('https://wa.me/91' + member.ph)}
        accessibilityLabel={'WhatsApp ' + member.name}>
        <Icon name="logo-whatsapp" color={colors.green} size={22} />
      </Pressable>
      {/* "Copy number" opens the share sheet with the number, as in the prototype. */}
      <Pressable
        hitSlop={8}
        onPress={() => {
          Share.share({message: member.ph}).catch(() => {});
        }}
        accessibilityLabel="Copy number">
        <Icon name="copy" color={colors.green} size={22} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: ms(16)},
});
