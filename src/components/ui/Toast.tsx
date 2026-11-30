import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, ms, s, shadow, vs} from '../../theme';

export type SnackTone = 'success' | 'error';

type ToastState = {text: string; undo?: () => void; tone: SnackTone} | null;

type ShowFn = (text: string, undo?: () => void, tone?: SnackTone) => void;

/**
 * Mounted hosts, oldest first. A message goes to the newest one: the app root
 * normally, or the open Sheet — a Sheet is a native modal, so a toast drawn
 * at the root would sit behind it.
 */
const hosts: ShowFn[] = [];
const show: ShowFn = (text, undo, tone) => {
  hosts[hosts.length - 1]?.(text, undo, tone);
};

/**
 * Shows a message from anywhere, including outside React (the API layer uses
 * it for every server message). Green for success, red for an error.
 */
export const showSnack = (text: string, tone: SnackTone = 'success') => {
  if (text) {
    show(text, undefined, tone);
  }
};

/** Dark bar with an "Undo" action; stays for 7 seconds. */
export const toastUndo = (text: string, undo: () => void) => {
  show(text, undo);
};

/** `const {toast} = useToast(); toast('Saved')` — a short green confirmation. */
export const useToast = () => ({
  toast: (text: string) => {
    show(text);
  },
  /** A red message for something that went wrong. */
  toastError: (text: string) => {
    show(text, undefined, 'error');
  },
});

/** Mounted at the app root, and inside every Sheet. */
export function ToastHost() {
  const [state, setState] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const present: ShowFn = (text, undo, tone = 'success') => {
      setState({text, undo, tone});
      current.current = {text, undo, tone};
      if (timer.current) {
        clearTimeout(timer.current);
      }
      // Errors stay a little longer: they need reading.
      timer.current = setTimeout(() => {
        current.current = null;
        setState(null);
      }, undo ? 7000 : tone === 'error' ? 4000 : 2800);
    };
    hosts.push(present);
    return () => {
      hosts.splice(hosts.indexOf(present), 1);
      if (timer.current) {
        clearTimeout(timer.current);
      }
      // A sheet often closes in the same moment it reports "Saved". Its host goes away with
      // it, so the message is handed to the host underneath instead of being lost.
      const showing = current.current;
      if (showing && !showing.undo) {
        show(showing.text, undefined, showing.tone);
      }
    };
  }, []);

  // What this host was last asked to show. Kept outside React state because the request and
  // the unmount can arrive in the same moment, before the host has drawn the message.
  const current = useRef<ToastState>(null);

  if (!state) {
    return null;
  }

  if (state.undo) {
    const undo = state.undo;
    return (
      <View style={styles.undoBar}>
        <Text style={styles.undoText}>{state.text}</Text>
        <Pressable
          onPress={() => {
            if (timer.current) {
              clearTimeout(timer.current);
            }
            undo();
            setState(null);
          }}
          hitSlop={10}
          accessibilityLabel="Undo">
          <Text style={styles.undoAction}>Undo</Text>
        </Pressable>
      </View>
    );
  }

  const isError = state.tone === 'error';
  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <View
        style={[styles.toast, isError && styles.toastError]}
        accessibilityRole="alert"
        accessibilityLiveRegion={isError ? 'assertive' : 'polite'}>
        <Text style={styles.toastText}>{state.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  undoBar: {
    position: 'absolute',
    left: s(16),
    right: s(16),
    bottom: vs(86),
    backgroundColor: colors.ink,
    borderRadius: ms(14),
    paddingVertical: vs(12),
    paddingHorizontal: s(16),
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    ...shadow.raised,
  },
  undoText: {color: colors.white, fontFamily: fonts.bold, flex: 1, fontSize: fs(14)},
  undoAction: {color: colors.gold, fontFamily: fonts.bold, fontSize: fs(16)},
  // At the bottom centre, clear of the tab bar (the same height as the Undo bar).
  toastWrap: {
    position: 'absolute',
    bottom: vs(86),
    left: s(16),
    right: s(16),
    alignItems: 'center',
  },
  toast: {
    backgroundColor: colors.green,
    paddingHorizontal: s(20),
    paddingVertical: vs(12),
    borderRadius: ms(22),
    maxWidth: '100%',
    ...shadow.raised,
  },
  toastError: {backgroundColor: colors.bad},
  toastText: {
    color: colors.white,
    fontFamily: fonts.bold,
    textAlign: 'center',
    fontSize: fs(14),
  },
});
