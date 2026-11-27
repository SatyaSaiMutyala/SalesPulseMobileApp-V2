import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "2026-11-23" → "Mon 23 Nov 2026". */
export const dayLabel = (isoDate: string): string => {
  const date = new Date(isoDate + 'T00:00:00');
  return (
    DAYS[date.getDay()] +
    ' ' +
    date.getDate() +
    ' ' +
    MONTHS[date.getMonth()] +
    ' ' +
    date.getFullYear()
  );
};

export const isIsoDate = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value));

export const isHourMinute = (value: string): boolean =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

type TagProps = {label: string; bg: string; fg: string};

/** Small coloured status tag used on visit cards. */
export function Tag({label, bg, fg}: TagProps) {
  return (
    <View style={[styles.tag, {backgroundColor: bg}]}>
      <AppText sm bold color={fg} style={styles.tagText}>
        {label}
      </AppText>
    </View>
  );
}

type ChipProps = {on: boolean; label: string; onPress: () => void};

/** Selectable option chip (wraps onto several lines when laid out in a row). */
export function Chip({on, label, onPress}: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: on ? colors.green : colors.white,
          borderColor: on ? colors.green : colors.fieldBorder,
        },
      ]}>
      <AppText sm bold color={on ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tag: {
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
    borderRadius: ms(8),
    alignSelf: 'flex-start',
  },
  tagText: {fontSize: fs(11.5)},
  chip: {
    paddingHorizontal: s(12),
    minHeight: vs(38),
    paddingVertical: vs(6),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
