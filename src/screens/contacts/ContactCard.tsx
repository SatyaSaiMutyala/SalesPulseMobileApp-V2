import React from 'react';
import {Linking, Pressable, Share, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {
  authorityTone,
  avatarColor,
  digitsOf,
  initialsOf,
  whatsappUrl,
} from './contactUtils';

type Props = {
  contact: any;
  /** Opens the edit form (card tap, and "+ Add phone"). */
  onEdit: () => void;
};

/** One contact: avatar, business, department, and call / WhatsApp / copy actions. */
export function ContactCard({contact, onEdit}: Props) {
  const whatsapp = whatsappUrl(contact.ph);
  return (
    <Card onPress={onEdit} style={styles.card}>
      <View style={styles.head}>
        <View
          style={[styles.avatar, {backgroundColor: avatarColor(contact.name)}]}>
          <AppText bold color={colors.white}>
            {initialsOf(contact.name)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText bold>
            {contact.sal} {contact.name}
          </AppText>
          <AppText sm muted>
            {contact.biz}
          </AppText>
          <AppText sm muted>
            {[contact.dep, contact.des].filter(Boolean).join(' · ') ||
              'No department or designation'}
          </AppText>
        </View>
        {!!contact.auth && contact.auth !== 'N/A' && (
          <Pill label={contact.auth} tone={authorityTone(contact.auth)} />
        )}
      </View>

      <View style={styles.phoneRow}>
        {contact.ph ? (
          <>
            <AppText bold>{contact.ph}</AppText>
            <View style={styles.actions}>
              <Pressable
                hitSlop={8}
                onPress={() => Linking.openURL('tel:' + digitsOf(contact.ph))}
                accessibilityLabel={'Call ' + contact.name}>
                <Icon name="call" color={colors.green} size={22} />
              </Pressable>
              {!!whatsapp && (
                <Pressable
                  hitSlop={8}
                  onPress={() => Linking.openURL(whatsapp)}
                  accessibilityLabel={'WhatsApp ' + contact.name}>
                  <Icon name="logo-whatsapp" color={colors.green} size={22} />
                </Pressable>
              )}
              {/* "Copy number" opens the share sheet with the number, as in the prototype. */}
              <Pressable
                hitSlop={8}
                onPress={() => {
                  Share.share({message: contact.ph}).catch(() => {});
                }}
                accessibilityLabel="Copy number">
                <Icon name="copy" color={colors.green} size={22} />
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable onPress={onEdit}>
            <AppText bold color={colors.warn}>
              + Add phone
            </AppText>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(14)},
  head: {flexDirection: 'row', gap: ms(12), alignItems: 'center'},
  avatar: {
    width: s(42),
    height: s(42),
    borderRadius: s(21),
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: vs(10),
  },
  actions: {flexDirection: 'row', gap: ms(14)},
});
