import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, fonts, fs, ms, s, shadow, vs} from '../../theme';

type ToastState = {text: string; undo?: () => void} | null;

type ShowFn = (text: string, undo?: () => void) => void;

/**
 * Mounted hosts, oldest first. A message goes to the newest one: the app root
 * normally, or the open Sheet — a Sheet is a native modal, so a toast drawn
 * at the root would sit behind it.
 */
const hosts: ShowFn[] = [];
const show: ShowFn = (text, undo) => {
  hosts[hosts.length - 1]?.(text, undo);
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
});

/** Mounted at the app root, and inside every Sheet. */
export function ToastHost() {
  const [state, setState] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const present: ShowFn = (text, undo) => {
      setState({text, undo});
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => setState(null), undo ? 7000 : 2800);
    };
    hosts.push(present);
    return () => {
      hosts.splice(hosts.indexOf(present), 1);
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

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

  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <View style={styles.toast}>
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
  toastWrap: {
    position: 'absolute',
    top: vs(74),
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
  toastText: {
    color: colors.white,
    fontFamily: fonts.bold,
    textAlign: 'center',
    fontSize: fs(14),
  },
});
