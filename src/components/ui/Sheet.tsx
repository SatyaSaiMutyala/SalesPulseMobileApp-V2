import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, ms, radius} from '../../theme';
import {AppText} from './AppText';
import {Icon} from './Icon';
import {ToastHost} from './Toast';

type Props = {
  visible: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children?: React.ReactNode;
  /** Action buttons pinned under the content. */
  footer?: React.ReactNode;
  /** Change this to reset the scroll position (e.g. on a wizard step). */
  scrollKey?: string | number;
};

/** Bottom sheet: slides up over the page, scrolls its content, optional footer. */
export function Sheet({visible, onClose, title, children, footer, scrollKey}: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <View style={[styles.sheet, {paddingBottom: insets.bottom}]}>
          <View style={styles.grabber} />
          <View style={styles.head}>
            <AppText lg style={styles.flex}>
              {title}
            </AppText>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <Icon name="close" size={26} />
            </Pressable>
          </View>
          <ScrollView bounces={false} overScrollMode="never"
            key={scrollKey}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {!!footer && <View style={styles.footer}>{footer}</View>}
        </View>
        {/* Toasts raised while the sheet is open show above it. */}
        {visible && <ToastHost />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    maxHeight: '92%',
  },
  grabber: {
    alignSelf: 'center',
    width: ms(40),
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginTop: ms(8),
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ms(18),
    paddingTop: ms(10),
    paddingBottom: ms(10),
  },
  content: {padding: ms(18), paddingTop: ms(6)},
  footer: {
    flexDirection: 'row',
    gap: ms(10),
    padding: ms(14),
    borderTopWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
});
