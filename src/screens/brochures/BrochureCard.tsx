import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Logo} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {Brochure, coverColor, formatDate, formatSize} from './brochureHelpers';

type Props = {
  brochure: Brochure;
  /** The PDF is being fetched to open. */
  opening: boolean;
  onDetails: () => void;
  onOpen: () => void;
  onEmail: () => void;
  onRemove: () => void;
};

/** One brochure in the library: coloured cover, details and its actions. */
export function BrochureCard({brochure, opening, onDetails, onOpen, onEmail, onRemove}: Props) {
  return (
    <Card style={styles.card}>
      <Pressable onPress={onDetails} style={[styles.cover, {backgroundColor: coverColor(brochure.cat)}]}>
        <AppText mono sm bold color={colors.white}>
          {brochure.cat.toUpperCase()}
        </AppText>
        <AppText bold lg color={colors.white}>
          {brochure.title.replace(/ Brochure$/, '')}
        </AppText>
        <View style={styles.logoChip}>
          <Logo height={20} />
        </View>
      </Pressable>
      <View style={styles.body}>
        <AppText bold>{brochure.title}</AppText>
        {!!brochure.desc && (
          <AppText sm muted>
            {brochure.desc}
          </AppText>
        )}
        <AppText sm muted>
          {['PDF', formatSize(brochure.size), formatDate(brochure.date), brochure.by].filter(Boolean).join(' · ')}
        </AppText>
        {brochure.has_file ? (
          <View style={styles.buttons}>
            <Button small title="Open PDF" icon="document-text" loading={opening} onPress={onOpen} />
            <Button small variant="outline" title="Email" icon="mail" onPress={onEmail} />
          </View>
        ) : (
          <AppText sm color={colors.warn} style={styles.noFile}>
            No file was attached to this brochure.
          </AppText>
        )}
        <View style={styles.links}>
          <Pressable onPress={onDetails}>
            <AppText sm bold color={colors.green}>
              Details
            </AppText>
          </Pressable>
          {brochure.can.remove && (
            <Pressable onPress={onRemove} accessibilityLabel={`Remove ${brochure.title}`}>
              <AppText sm bold color={colors.bad}>
                Remove
              </AppText>
            </Pressable>
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {padding: 0, overflow: 'hidden'},
  cover: {height: vs(110), padding: ms(14), justifyContent: 'space-between'},
  logoChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderRadius: ms(8),
    paddingHorizontal: s(8),
    paddingVertical: vs(4),
  },
  body: {padding: ms(12)},
  buttons: {flexDirection: 'row', gap: ms(8), marginTop: vs(10)},
  noFile: {marginTop: vs(8)},
  links: {flexDirection: 'row', justifyContent: 'space-between', marginTop: vs(8)},
});
