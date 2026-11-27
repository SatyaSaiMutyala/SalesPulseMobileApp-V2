import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Logo} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {Brochure, CATEGORY_COLORS, formatDate, formatSize} from './brochureHelpers';

type Props = {
  brochure: Brochure;
  canUpload: boolean;
  onPreview: () => void;
  onDownload: () => void;
  onEmail: () => void;
  onRemove: () => void;
};

/** One brochure in the library: coloured cover, details and its actions. */
export function BrochureCard({
  brochure,
  canUpload,
  onPreview,
  onDownload,
  onEmail,
  onRemove,
}: Props) {
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={onPreview}
        style={[styles.cover, {backgroundColor: CATEGORY_COLORS[brochure.cat][0]}]}>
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
          PDF · {formatSize(brochure.size)} · {formatDate(brochure.date)}
          {brochure.by ? ' · ' + brochure.by : ''}
        </AppText>
        <View style={styles.buttons}>
          <Button small title="Download" icon="download" onPress={onDownload} />
          <Button small variant="outline" title="Email" icon="mail" onPress={onEmail} />
        </View>
        <View style={styles.links}>
          <Pressable onPress={onPreview}>
            <AppText sm bold color={colors.green}>
              Preview
            </AppText>
          </Pressable>
          {canUpload && (
            <Pressable onPress={onRemove}>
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
  links: {flexDirection: 'row', justifyContent: 'space-between', marginTop: vs(8)},
});
