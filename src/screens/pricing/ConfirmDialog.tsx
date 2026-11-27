import React from 'react';
import {Modal, StyleSheet, View} from 'react-native';
import {AppText, Button} from '../../components/ui';
import {colors, ms, s} from '../../theme';
import {ConfirmSpec} from './pricingHelpers';

type Props = {
  /** Dialog content, or null when closed. */
  spec: ConfirmSpec | null;
  onClose: () => void;
};

/** Centred confirmation dialog with stacked buttons. */
export function ConfirmDialog({spec, onClose}: Props) {
  return (
    <Modal visible={!!spec} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.box}>
          {spec && (
            <>
              <AppText lg>{spec.t}</AppText>
              <AppText muted style={styles.message}>
                {spec.m}
              </AppText>
              <View style={styles.buttons}>
                {spec.b.map(([label, kind, handler]) => (
                  <Button
                    key={label}
                    variant={kind === 'p' ? 'gold' : kind === 'd' ? 'danger' : 'outline'}
                    title={label}
                    onPress={() => {
                      onClose();
                      handler();
                    }}
                  />
                ))}
              </View>
            </>
          )}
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
  box: {
    width: '100%',
    maxWidth: s(360),
    backgroundColor: colors.white,
    borderRadius: ms(20),
    padding: ms(18),
  },
  message: {marginVertical: ms(10)},
  buttons: {gap: ms(8)},
});
