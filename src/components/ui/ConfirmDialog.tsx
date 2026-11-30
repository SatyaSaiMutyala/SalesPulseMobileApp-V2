import React from 'react';
import {Modal, Pressable, StyleSheet, View} from 'react-native';
import {colors, ms, s, shadow, vs} from '../../theme';
import {AppText} from './AppText';
import {Button} from './Button';
import type {ButtonVariant} from './Button';
import {Icon} from './Icon';

type Props = {
  visible: boolean;
  /** Ionicons name shown in the round badge at the top. */
  icon?: string;
  title: string;
  message?: string;
  /** The button that goes ahead, e.g. "Sign out". */
  confirmText: string;
  cancelText?: string;
  /** "danger" (red) for something that cannot be undone or signs the person out. */
  variant?: ButtonVariant;
  /** The action is on its way: the confirm button spins and the dialog cannot be dismissed. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * A small pop-up in the middle of the screen that asks "are you sure?" before something
 * that matters. Tapping outside it, or the phone's back button, is the same as Cancel.
 */
export function ConfirmDialog({
  visible,
  icon,
  title,
  message,
  confirmText,
  cancelText = 'Cancel',
  variant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const danger = variant === 'danger';
  const dismiss = busy ? undefined : onCancel;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismiss}>
      <Pressable style={styles.backdrop} onPress={dismiss} accessibilityLabel="Close">
        {/* Taps on the card itself must not close it. */}
        <Pressable style={styles.card} onPress={() => {}} accessibilityRole="alert">
          {!!icon && (
            <View style={[styles.badge, danger && styles.badgeDanger]}>
              <Icon name={icon} size={26} color={danger ? colors.bad : colors.green} />
            </View>
          )}
          <AppText lg style={styles.title}>
            {title}
          </AppText>
          {!!message && (
            <AppText muted style={styles.message}>
              {message}
            </AppText>
          )}
          <View style={styles.buttons}>
            <Button variant="outline" title={cancelText} disabled={busy} onPress={onCancel} />
            <Button variant={variant} title={confirmText} loading={busy} onPress={onConfirm} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: s(24),
  },
  card: {
    width: '100%',
    maxWidth: ms(380),
    backgroundColor: colors.white,
    borderRadius: ms(22),
    padding: ms(22),
    alignItems: 'center',
    ...shadow.raised,
  },
  badge: {
    width: ms(56),
    height: ms(56),
    borderRadius: ms(28),
    backgroundColor: colors.okBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: vs(12),
  },
  badgeDanger: {backgroundColor: colors.badBg},
  title: {textAlign: 'center'},
  message: {textAlign: 'center', marginTop: vs(6)},
  buttons: {flexDirection: 'row', gap: ms(10), marginTop: vs(20), alignSelf: 'stretch'},
});
