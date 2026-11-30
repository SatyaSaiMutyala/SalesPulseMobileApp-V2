import React, {useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, fonts, fs, ms, radius, s, vs} from '../../theme';
import {Icon} from './Icon';

type Props = {
  label: string;
  /** The time as 24-hour HH:MM ('' when none is chosen). This is also what the server expects. */
  value: string;
  /** Called with HH:MM; '' when the time is cleared. */
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | false | null;
  hint?: string;
  disabled?: boolean;
  /** Offer "Clear". Default true; pass false for a time that must be set. */
  clearable?: boolean;
  /** Minutes offered: every 5 by default. */
  step?: 5 | 10 | 15;
};

const two = (n: number) => String(n).padStart(2, '0');
const isHM = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** "14:30" → "02:30 PM". Anything that is not a time is shown as it is. */
export const formatTime = (value: string): string => {
  if (!isHM(value)) {
    return value;
  }
  const [hours, minutes] = value.split(':').map(Number);
  return `${two(hours % 12 || 12)}:${two(minutes)} ${hours < 12 ? 'AM' : 'PM'}`;
};

/**
 * A time field: looks like a text field, opens a small picker (hour, minute, AM / PM).
 * The value is always 24-hour HH:MM; the person sees "02:30 PM".
 */
export function TimeField({
  label,
  value,
  onChange,
  placeholder = 'Select time',
  error,
  hint,
  disabled,
  clearable = true,
  step = 5,
}: Props) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(9); // 1-12
  const [minute, setMinute] = useState(0);
  const [pm, setPm] = useState(false);

  const show = () => {
    // Open on the chosen time, else on the next step from now.
    const now = new Date();
    const [h, m] = isHM(value) ? value.split(':').map(Number) : [now.getHours(), Math.ceil(now.getMinutes() / step) * step];
    const hours = (h + (m >= 60 ? 1 : 0)) % 24;
    setHour(hours % 12 || 12);
    setMinute(m % 60 - ((m % 60) % step));
    setPm(hours >= 12);
    setOpen(true);
  };

  const done = () => {
    onChange(`${two((hour % 12) + (pm ? 12 : 0))}:${two(minute)}`);
    setOpen(false);
  };

  const minutes = Array.from({length: 60 / step}, (_, index) => index * step);
  const cell = (key: string, text: string, on: boolean, onPress: () => void, name: string) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{selected: on}}
      style={[styles.cell, on && styles.cellOn]}>
      <Text style={[styles.cellText, on && styles.cellTextOn]}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={show}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{text: value ? formatTime(value) : placeholder}}
        accessibilityState={{disabled: !!disabled}}
        style={({pressed}) => [
          styles.box,
          {
            borderColor: error ? colors.bad : colors.fieldBorder,
            backgroundColor: error ? '#FFF6F4' : disabled || pressed ? colors.pressed : colors.white,
          },
        ]}>
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value ? formatTime(value) : placeholder}
        </Text>
        <Icon name="time-outline" size={20} color={disabled ? colors.placeholder : colors.mute} />
      </Pressable>
      {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
      {!!error && <Text style={styles.error}>{error}</Text>}

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Close time picker" />
          <View style={[styles.panel, {marginBottom: insets.bottom}]}>
            <Text style={styles.panelLabel}>{label.replace(/\s*\*$/, '')}</Text>
            <Text style={styles.chosen}>{`${two(hour)}:${two(minute)} ${pm ? 'PM' : 'AM'}`}</Text>

            <Text style={styles.section}>Hour</Text>
            <View style={styles.grid}>
              {Array.from({length: 12}, (_, index) => index + 1).map(h =>
                cell('h' + h, String(h), hour === h, () => setHour(h), `${h} o'clock`),
              )}
            </View>

            <Text style={styles.section}>Minute</Text>
            <View style={styles.grid}>
              {minutes.map(m => cell('m' + m, two(m), minute === m, () => setMinute(m), `${m} minutes`))}
            </View>

            <View style={styles.halves}>
              {cell('am', 'AM', !pm, () => setPm(false), 'AM')}
              {cell('pm', 'PM', pm, () => setPm(true), 'PM')}
            </View>

            <View style={styles.footer}>
              {clearable && !!value && (
                <Pressable
                  onPress={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  hitSlop={10}
                  accessibilityRole="button">
                  <Text style={styles.clear}>Clear</Text>
                </Pressable>
              )}
              <View style={styles.flex} />
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button">
                <Text style={styles.cancel}>Cancel</Text>
              </Pressable>
              <Pressable onPress={done} hitSlop={10} accessibilityRole="button" accessibilityLabel="Set time">
                <Text style={styles.action}>Set time</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  wrap: {marginBottom: vs(14)},
  label: {fontFamily: fonts.bold, fontSize: fs(14), marginBottom: vs(6), color: colors.ink},
  box: {
    minHeight: vs(52),
    borderWidth: 1.5,
    borderRadius: radius.field,
    paddingHorizontal: s(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
  },
  value: {flex: 1, fontFamily: fonts.regular, fontSize: fs(16), color: colors.ink},
  placeholder: {color: colors.placeholder},
  hint: {fontFamily: fonts.regular, fontSize: fs(12.5), color: colors.mute, marginTop: vs(4)},
  error: {fontSize: fs(13), color: colors.bad, fontFamily: fonts.semibold, marginTop: vs(4)},

  backdrop: {flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', paddingHorizontal: s(18)},
  panel: {backgroundColor: colors.white, borderRadius: ms(22), padding: ms(16)},
  panelLabel: {fontFamily: fonts.semibold, fontSize: fs(12.5), color: colors.mute, letterSpacing: 0.4},
  chosen: {fontFamily: fonts.bold, fontSize: fs(28), color: colors.ink, marginTop: vs(2)},
  section: {fontFamily: fonts.semibold, fontSize: fs(12), color: colors.mute, marginTop: vs(10), marginBottom: vs(4)},
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  cell: {
    width: '16.66%',
    height: vs(40),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ms(10),
  },
  cellOn: {backgroundColor: colors.green},
  cellText: {fontFamily: fonts.medium, fontSize: fs(15), color: colors.ink},
  cellTextOn: {color: colors.white, fontFamily: fonts.bold},
  halves: {flexDirection: 'row', marginTop: vs(10)},
  footer: {flexDirection: 'row', alignItems: 'center', gap: ms(20), marginTop: vs(12), paddingHorizontal: s(4)},
  clear: {fontFamily: fonts.bold, fontSize: fs(14.5), color: colors.bad},
  action: {fontFamily: fonts.bold, fontSize: fs(14.5), color: colors.green},
  cancel: {fontFamily: fonts.bold, fontSize: fs(14.5), color: colors.mute},
});
