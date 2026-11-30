import React, {useMemo, useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, fonts, fs, ms, radius, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import {Icon} from './Icon';

type Props = {
  label: string;
  /** The date as YYYY-MM-DD ('' when none is chosen). This is also what the server expects. */
  value: string;
  /** Called with YYYY-MM-DD; '' when the date is cleared. */
  onChange: (value: string) => void;
  /** Earliest and latest day that can be picked (YYYY-MM-DD). Days outside are greyed out. */
  min?: string;
  max?: string;
  placeholder?: string;
  error?: string | false | null;
  hint?: string;
  disabled?: boolean;
  /** Offer "Clear" in the calendar. Default true; pass false for a date that must be set. */
  clearable?: boolean;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = MONTHS.map(month => month.slice(0, 3));
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const two = (n: number) => String(n).padStart(2, '0');
const iso = (year: number, month: number, day: number) => `${year}-${two(month + 1)}-${two(day)}`;
const isISO = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** "2026-11-28" → "28 Nov 2026". Anything that is not a date is shown as it is. */
export const formatDate = (value: string): string => {
  if (!isISO(value)) {
    return value;
  }
  const [year, month, day] = value.split('-').map(Number);
  return `${day} ${SHORT_MONTHS[month - 1]} ${year}`;
};

/**
 * A date field: looks like a text field, opens a calendar to pick the day.
 * The value is always YYYY-MM-DD; the person sees "28 Nov 2026".
 */
export function DateField({
  label,
  value,
  onChange,
  min,
  max,
  placeholder = 'Select date',
  error,
  hint,
  disabled,
  clearable = true,
}: Props) {
  const insets = useSafeAreaInsets();
  const today = todayISO();
  const [open, setOpen] = useState(false);
  // The month on show: [year, month 0-11].
  const [view, setView] = useState<[number, number]>([2000, 0]);
  /** 'days' = the month grid; 'months' = pick a month and year quickly. */
  const [mode, setMode] = useState<'days' | 'months'>('days');

  const allowed = (day: string) => (!min || day >= min) && (!max || day <= max);

  const show = () => {
    // Open on the chosen date, else today, kept inside the allowed range.
    let start = isISO(value) ? value : today;
    if (min && start < min) {
      start = min;
    }
    if (max && start > max) {
      start = max;
    }
    const [year, month] = start.split('-').map(Number);
    setView([year, month - 1]);
    setMode('days');
    setOpen(true);
  };

  const [year, month] = view;
  const cells = useMemo(() => {
    // Monday first. Blank cells pad the first week.
    const first = (new Date(year, month, 1).getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const list: (number | null)[] = Array(first).fill(null);
    for (let day = 1; day <= count; day++) {
      list.push(day);
    }
    while (list.length % 7) {
      list.push(null);
    }
    return list;
  }, [year, month]);

  const move = (months: number) => {
    const next = new Date(year, month + months, 1);
    setView([next.getFullYear(), next.getMonth()]);
  };
  // A month with no allowed day in it cannot be opened.
  const canGoBack = !min || iso(year, month, 1) > min;
  const canGoForward = !max || iso(year, month, new Date(year, month + 1, 0).getDate()) < max;

  const pick = (day: string) => {
    onChange(day);
    setOpen(false);
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={show}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{text: value ? formatDate(value) : placeholder}}
        accessibilityState={{disabled: !!disabled}}
        style={({pressed}) => [
          styles.box,
          {
            borderColor: error ? colors.bad : colors.fieldBorder,
            backgroundColor: error ? '#FFF6F4' : disabled || pressed ? colors.pressed : colors.white,
          },
        ]}>
        <Text style={[styles.value, !value && styles.placeholder]} numberOfLines={1}>
          {value ? formatDate(value) : placeholder}
        </Text>
        <Icon name="calendar-outline" size={20} color={disabled ? colors.placeholder : colors.mute} />
      </Pressable>
      {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
      {!!error && <Text style={styles.error}>{error}</Text>}

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Close calendar" />
          <View style={[styles.panel, {marginBottom: insets.bottom}]}>
            <Text style={styles.panelLabel}>{label.replace(/\s*\*$/, '')}</Text>

            <View style={styles.head}>
              <Pressable
                onPress={() => (mode === 'days' ? move(-1) : setView([year - 1, month]))}
                disabled={mode === 'days' && !canGoBack}
                hitSlop={10}
                accessibilityLabel={mode === 'days' ? 'Previous month' : 'Previous year'}
                style={[styles.arrow, mode === 'days' && !canGoBack && styles.faded]}>
                <Icon name="chevron-back" size={22} color={colors.ink} />
              </Pressable>
              <Pressable
                onPress={() => setMode(mode === 'days' ? 'months' : 'days')}
                accessibilityRole="button"
                accessibilityLabel="Change month and year"
                style={styles.monthBtn}>
                <Text style={styles.month}>{mode === 'days' ? `${MONTHS[month]} ${year}` : String(year)}</Text>
                <Icon name={mode === 'days' ? 'chevron-down' : 'chevron-up'} size={16} color={colors.green} />
              </Pressable>
              <Pressable
                onPress={() => (mode === 'days' ? move(1) : setView([year + 1, month]))}
                disabled={mode === 'days' && !canGoForward}
                hitSlop={10}
                accessibilityLabel={mode === 'days' ? 'Next month' : 'Next year'}
                style={[styles.arrow, mode === 'days' && !canGoForward && styles.faded]}>
                <Icon name="chevron-forward" size={22} color={colors.ink} />
              </Pressable>
            </View>

            {mode === 'months' ? (
              <View style={styles.months}>
                {SHORT_MONTHS.map((name, index) => {
                  // A month is offered when at least one of its days is allowed.
                  const last = new Date(year, index + 1, 0).getDate();
                  const usable = (!min || iso(year, index, last) >= min) && (!max || iso(year, index, 1) <= max);
                  const on = index === month;
                  return (
                    <Pressable
                      key={name}
                      disabled={!usable}
                      onPress={() => {
                        setView([year, index]);
                        setMode('days');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${MONTHS[index]} ${year}`}
                      style={[styles.monthCell, on && styles.dayOn, !usable && styles.faded]}>
                      <Text style={[styles.dayText, on && styles.dayTextOn]}>{name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <>
                <View style={styles.week}>
                  {WEEKDAYS.map(day => (
                    <Text key={day} style={styles.weekday}>
                      {day}
                    </Text>
                  ))}
                </View>
                <View style={styles.grid}>
                  {cells.map((day, index) => {
                    if (!day) {
                      return <View key={'blank' + index} style={styles.cell} />;
                    }
                    const date = iso(year, month, day);
                    const usable = allowed(date);
                    const on = date === value;
                    return (
                      <View key={date} style={styles.cell}>
                        <Pressable
                          disabled={!usable}
                          onPress={() => pick(date)}
                          accessibilityRole="button"
                          accessibilityLabel={formatDate(date)}
                          accessibilityState={{selected: on, disabled: !usable}}
                          style={[styles.day, date === today && styles.dayToday, on && styles.dayOn]}>
                          <Text style={[styles.dayText, !usable && styles.dayTextOff, on && styles.dayTextOn]}>{day}</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </>
            )}

            <View style={styles.footer}>
              {clearable && !!value && (
                <Pressable onPress={() => pick('')} hitSlop={10} accessibilityRole="button">
                  <Text style={styles.clear}>Clear</Text>
                </Pressable>
              )}
              <View style={styles.flex} />
              {allowed(today) && (
                <Pressable onPress={() => pick(today)} hitSlop={10} accessibilityRole="button">
                  <Text style={styles.action}>Today</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button">
                <Text style={styles.cancel}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const CELL = `${100 / 7}%` as const;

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
  head: {flexDirection: 'row', alignItems: 'center', marginTop: vs(6), marginBottom: vs(8)},
  arrow: {width: s(40), height: s(40), alignItems: 'center', justifyContent: 'center', borderRadius: 99},
  monthBtn: {flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ms(6), height: s(40)},
  month: {fontFamily: fonts.bold, fontSize: fs(17), color: colors.ink},
  faded: {opacity: 0.25},

  week: {flexDirection: 'row'},
  weekday: {width: CELL, textAlign: 'center', fontFamily: fonts.semibold, fontSize: fs(12), color: colors.mute, paddingVertical: vs(6)},
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  cell: {width: CELL, alignItems: 'center', paddingVertical: vs(2)},
  day: {width: s(40), height: s(40), borderRadius: 99, alignItems: 'center', justifyContent: 'center'},
  dayToday: {borderWidth: 1.5, borderColor: colors.gold},
  dayOn: {backgroundColor: colors.green, borderColor: colors.green},
  dayText: {fontFamily: fonts.medium, fontSize: fs(15), color: colors.ink},
  dayTextOff: {color: '#C9CFCB'},
  dayTextOn: {color: colors.white, fontFamily: fonts.bold},

  months: {flexDirection: 'row', flexWrap: 'wrap', paddingVertical: vs(6)},
  monthCell: {
    width: '25%',
    height: vs(48),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ms(12),
  },

  footer: {flexDirection: 'row', alignItems: 'center', gap: ms(20), marginTop: vs(10), paddingHorizontal: s(4)},
  clear: {fontFamily: fonts.bold, fontSize: fs(14.5), color: colors.bad},
  action: {fontFamily: fonts.bold, fontSize: fs(14.5), color: colors.green},
  cancel: {fontFamily: fonts.bold, fontSize: fs(14.5), color: colors.mute},
});
