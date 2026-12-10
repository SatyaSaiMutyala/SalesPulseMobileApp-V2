import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

type Props = {
  style?: StyleProp<ViewStyle>;
  /** Off: the children get the whole height, keyboard or not. */
  enabled?: boolean;
  children?: React.ReactNode;
};

/**
 * Keeps what is inside clear of the keyboard: its bottom edge moves up to the keyboard's top.
 *
 * iOS: React Native's KeyboardAvoidingView ("padding").
 *
 * Android: our own. The app draws edge-to-edge (Android 15+ always does), so the window is not
 * resized for the keyboard, and the keyboard's top that React Native reports (`screenY`, from the
 * window's visible area) stays at the bottom of the screen: KeyboardAvoidingView then moves
 * nothing and the keyboard covers the field and the Send button. The keyboard's height is
 * reported right (the keyboard less the navigation bar under it), so the keyboard's top is
 * worked out from that: screen height − height − navigation bar. Then, as KeyboardAvoidingView
 * does, the padding is how far this view's bottom reaches below that line, so it is right for a
 * full screen and for a tab screen that ends above the tab bar alike.
 */
export function KeyboardAvoider({style, enabled = true, children}: Props) {
  if (Platform.OS === 'ios') {
    return (
      <KeyboardAvoidingView behavior="padding" enabled={enabled} style={style}>
        {children}
      </KeyboardAvoidingView>
    );
  }
  return (
    <AndroidAvoider style={style} enabled={enabled}>
      {children}
    </AndroidAvoider>
  );
}

function AndroidAvoider({style, enabled, children}: Required<Pick<Props, 'enabled'>> & Props) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const navBar = useSafeAreaInsets().bottom;
  const keyboard = useKeyboardHeight();
  const [pad, setPad] = useState(0);

  const measure = useCallback(() => {
    if (!enabled || !keyboard) {
      setPad(0);
      return;
    }
    box.current?.measureInWindow((_x, y, _w, h) => {
      const keyboardTop = Dimensions.get('screen').height - keyboard - navBar;
      setPad(Math.max(0, Math.round(y + h - keyboardTop)));
    });
  }, [enabled, keyboard, navBar]);

  useEffect(measure, [measure]);

  return (
    <View ref={box} style={[style, pad ? {paddingBottom: pad} : null]} onLayout={measure}>
      {children}
    </View>
  );
}

/**
 * The keyboard's height while it is open, 0 while it is closed. On Android this is the height above
 * the navigation bar (what React Native reports); on iOS the whole keyboard.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(() => (Keyboard.isVisible() ? Keyboard.metrics()?.height || 0 : 0));
  useEffect(() => {
    const showing = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hiding = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subs = [
      Keyboard.addListener(showing, event => setHeight(event.endCoordinates.height)),
      Keyboard.addListener(hiding, () => setHeight(0)),
    ];
    return () => subs.forEach(sub => sub.remove());
  }, []);
  return height;
}
