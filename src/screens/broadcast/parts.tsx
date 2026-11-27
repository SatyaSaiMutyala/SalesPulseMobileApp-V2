import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {PRIO_TONE, avatarColor, fmtAgo, initialsOf} from './helpers';

/** Round initials badge, coloured from the name. */
export function Avatar({name}: {name: string}) {
  return (
    <View style={[styles.avatar, {backgroundColor: avatarColor(name)}]}>
      <AppText sm bold color={colors.white}>
        {initialsOf(name)}
      </AppText>
    </View>
  );
}

type ChipProps = {
  on: boolean;
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

/** Small toggle chip: green when on. */
export function Chip({on, label, onPress, disabled}: ChipProps) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: on ? colors.green : colors.white,
          opacity: disabled ? 0.35 : 1,
        },
      ]}>
      <AppText sm bold color={on ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

type CheckRowProps = {on: boolean; label: string; onPress: () => void};

/** Checkbox with a label. */
export function CheckRow({on, label, onPress}: CheckRowProps) {
  return (
    <Pressable onPress={onPress} style={styles.checkRow}>
      <Icon
        name={on ? 'checkbox' : 'square-outline'}
        color={on ? colors.green : colors.mute}
        size={24}
      />
      <AppText style={styles.flex}>{label}</AppText>
    </Pressable>
  );
}

type ProgressRowProps = {label: string; count: number; total: number};

/** "Read ▬▬▬ 12/40" delivery bar. */
export function ProgressRow({label, count, total}: ProgressRowProps) {
  return (
    <View style={styles.progressRow}>
      <AppText sm style={styles.progressLabel}>
        {label}
      </AppText>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {width: `${total ? (count / total) * 100 : 0}%`},
          ]}
        />
      </View>
      <AppText sm bold>
        {count}/{total}
      </AppText>
    </View>
  );
}

/** The broadcast itself: eyebrow label, priority, subject and body. */
export function MessageCard({msg, label}: {msg: any; label: string}) {
  return (
    <Card tint={1} style={styles.pad12}>
      <AppText mono sm muted bold>
        {label}
      </AppText>
      <View style={styles.pillRow}>
        <Pill label={msg.prio.toUpperCase()} tone={PRIO_TONE[msg.prio]} />
        {msg.sample && <Pill label="SAMPLE" tone="warn" />}
      </View>
      <AppText bold>{msg.subject}</AppText>
      <AppText sm style={styles.body}>
        {msg.body}
      </AppText>
    </Card>
  );
}

type ThreadProps = {
  list: any[];
  /** Which side the viewer is on: their bubbles sit on the right in green. */
  mine: 'mgmt' | 'sales';
  /** Full name of the other party. */
  who: string;
};

/** Chat bubbles of one private thread. */
export function Thread({list, mine, who}: ThreadProps) {
  return (
    <>
      {list.map((m, i) => {
        const own = m.from === mine;
        return (
          <View
            key={i}
            style={[
              styles.bubble,
              {
                alignSelf: own ? 'flex-end' : 'flex-start',
                backgroundColor: own ? colors.green : colors.white,
                borderWidth: own ? 0 : 1,
              },
            ]}>
            <AppText sm color={own ? colors.white : colors.ink}>
              {m.text}
            </AppText>
            <AppText
              sm
              color={own ? colors.headerSub : colors.mute}
              style={styles.bubbleMeta}>
              {own ? 'You' : who.split(' ')[0]} · {fmtAgo(m.ts)}
            </AppText>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  avatar: {
    width: s(34),
    height: s(34),
    borderRadius: s(34) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  checkRow: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(7),
    alignItems: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginBottom: vs(4),
  },
  progressLabel: {width: s(96)},
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
  },
  progressFill: {height: 6, borderRadius: 3, backgroundColor: colors.green},
  pillRow: {
    flexDirection: 'row',
    gap: ms(6),
    alignItems: 'center',
    marginVertical: vs(4),
    flexWrap: 'wrap',
  },
  body: {marginTop: vs(4)},
  bubble: {
    maxWidth: '85%',
    borderRadius: ms(14),
    padding: ms(10),
    marginVertical: vs(3),
    borderColor: colors.line,
  },
  bubbleMeta: {fontSize: fs(10), marginTop: vs(2)},
});
