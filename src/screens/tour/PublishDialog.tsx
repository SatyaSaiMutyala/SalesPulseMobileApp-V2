import React from 'react';
import {Modal, StyleSheet, View} from 'react-native';
import {AppText, Button} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';

type Props = {
  visible: boolean;
  /** Unpublished plans in the current view. */
  count: number;
  /** How many of those still have calls that are not named. */
  attentionCount: number;
  /** The server is publishing. */
  busy?: boolean;
  onCancel: () => void;
  onPublish: () => void;
};

/** Centered confirmation before plans are sent to the Daily Call Report. */
export function PublishDialog({
  visible,
  count,
  attentionCount,
  busy,
  onCancel,
  onPublish,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <AppText lg>Publish to DCR?</AppText>
          <AppText muted style={styles.message}>
            {`${count} unpublished plan${count > 1 ? 's' : ''} in the current view will be sent to the Daily Call Report. A published plan can no longer be changed.` +
              (attentionCount
                ? ` ${attentionCount} of them ${attentionCount > 1 ? 'have' : 'has'} calls that are not named and will be published as they are.`
                : '')}
          </AppText>
          <View style={styles.actions}>
            <Button variant="outline" title="Cancel" onPress={onCancel} />
            <Button variant="gold" title="Publish" loading={busy} onPress={onPublish} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ms(24),
  },
  dialog: {
    width: '100%',
    maxWidth: s(360),
    backgroundColor: colors.white,
    borderRadius: ms(20),
    padding: ms(18),
  },
  message: {marginVertical: vs(10)},
  actions: {flexDirection: 'row', gap: ms(10)},
});
