import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import {
  MonthStatus,
  QUARTER_LABELS,
  QuarterKey,
  STATUS_COLORS,
  StatusKind,
} from './incentiveHelpers';

/** Small rounded chip with explicit colours. */
export function Chip({label, bg, fg}: {label: string; bg: string; fg: string}) {
  return (
    <View style={[styles.chip, {backgroundColor: bg}]}>
      <AppText sm bold color={fg} style={styles.chipText}>
        {label}
      </AppText>
    </View>
  );
}

export function StatusChip({kind, label}: {kind: StatusKind; label: string}) {
  return <Chip label={label} bg={STATUS_COLORS[kind][0]} fg={STATUS_COLORS[kind][1]} />;
}

export function Heading({title, sub}: {title: string; sub?: string}) {
  return (
    <View style={styles.heading}>
      <AppText bold style={styles.headingTitle}>
        {title}
      </AppText>
      {!!sub && (
        <AppText sm muted>
          {sub}
        </AppText>
      )}
    </View>
  );
}

/** Deep-teal headline card: label, big amount, a line of context and the payout note. */
export function HeroCard({
  label,
  value,
  sub,
  pay,
}: {
  label: string;
  value: string;
  sub: string;
  pay: [string, string];
}) {
  return (
    <View style={styles.hero}>
      <AppText mono sm bold color={colors.headerSub}>
        {label.toUpperCase()}
      </AppText>
      <AppText xl color="#fff" style={styles.heroValue}>
        {value}
      </AppText>
      <AppText sm color={colors.headerSub}>
        {sub}
      </AppText>
      <View style={styles.heroPay}>
        <AppText sm color="#fff">
          <AppText sm bold color="#fff">
            {pay[0]}
          </AppText>{' '}
          {pay[1]}
        </AppText>
      </View>
    </View>
  );
}

/** Stacked bar showing how the total splits across incentive types, with a legend. */
export function SplitBar({
  parts,
  total,
}: {
  parts: [string, number, string][];
  total: number;
}) {
  return (
    <>
      <View style={styles.splitTrack}>
        {total > 0 &&
          parts.map(part => (
            <View
              key={part[0]}
              style={{width: `${(part[1] / total) * 100}%`, backgroundColor: part[2]}}
            />
          ))}
      </View>
      <View style={styles.legend}>
        {parts.map(part => (
          <View key={part[0]} style={styles.legendItem}>
            <View style={[styles.legendDot, {backgroundColor: part[2]}]} />
            <AppText sm>
              {part[0]}{' '}
              <AppText sm bold>
                {INR(part[1])}
              </AppText>
            </AppText>
          </View>
        ))}
      </View>
    </>
  );
}

type MonthTileProps = {
  label: string;
  status: MonthStatus;
  big: string;
  /** Bar fill, 0–100. */
  width: number;
  color: string;
  /** Draw the 100%-of-target marker (bar scale runs to 120%). */
  mark?: boolean;
  sub: string;
};

export function MonthTile({label, status, big, width, color, mark, sub}: MonthTileProps) {
  return (
    <View
      style={[
        styles.tile,
        {
          backgroundColor:
            status === 'l' ? '#FFF8E8' : status === 'u' ? '#F7F4EA' : '#fff',
          borderColor: status === 'l' ? colors.gold : colors.line,
        },
      ]}>
      <View style={styles.tileHead}>
        <AppText sm bold style={styles.tileLabel}>
          {label}
        </AppText>
      </View>
      <AppText sm muted style={styles.tileStatus}>
        {status === 'c' ? 'Closed' : status === 'l' ? 'In progress' : 'Upcoming'}
      </AppText>
      <AppText bold style={styles.tileBig}>
        {big}
      </AppText>
      <View style={styles.tileTrack}>
        <View
          style={[
            styles.tileFill,
            {width: `${Math.max(0, Math.min(100, width))}%`, backgroundColor: color},
          ]}
        />
        {mark && <View style={styles.tileMark} />}
      </View>
      <AppText sm muted style={styles.tileSub}>
        {sub}
      </AppText>
    </View>
  );
}

/** Compact toggle chip used for the sort order and the month filter. */
export function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.filterChip, active ? styles.toggleOn : styles.toggleOff]}>
      <AppText sm bold color={active ? '#fff' : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function QuarterTabs({
  quarter,
  onChange,
}: {
  quarter: QuarterKey;
  onChange: (quarter: QuarterKey) => void;
}) {
  return (
    <View style={styles.quarterRow}>
      {(Object.keys(QUARTER_LABELS) as QuarterKey[]).map(key => (
        <Pressable
          key={key}
          onPress={() => onChange(key)}
          style={[styles.quarterTab, quarter === key ? styles.toggleOn : styles.toggleOff]}>
          <AppText sm bold color={quarter === key ? '#fff' : colors.ink}>
            {QUARTER_LABELS[key]}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: s(9),
    paddingVertical: vs(3),
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  chipText: {fontSize: fs(12)},
  heading: {marginBottom: vs(10)},
  headingTitle: {fontSize: fs(18)},
  hero: {
    backgroundColor: colors.deep,
    borderRadius: ms(18),
    padding: ms(16),
    marginBottom: vs(12),
  },
  heroValue: {fontSize: fs(36), marginVertical: vs(4)},
  heroPay: {
    backgroundColor: '#FFFFFF1F',
    borderRadius: ms(12),
    padding: ms(10),
    marginTop: vs(12),
  },
  splitTrack: {
    flexDirection: 'row',
    height: vs(12),
    borderRadius: ms(6),
    overflow: 'hidden',
    backgroundColor: colors.line,
    marginTop: vs(12),
  },
  legend: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(12), marginTop: vs(8)},
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: ms(5)},
  legendDot: {width: s(10), height: s(10), borderRadius: ms(3)},
  tile: {flex: 1, borderRadius: ms(12), padding: ms(8), borderWidth: 1.5},
  tileHead: {flexDirection: 'row', justifyContent: 'space-between'},
  tileLabel: {fontSize: fs(11.5)},
  tileStatus: {fontSize: fs(10)},
  tileBig: {fontSize: fs(17), marginVertical: vs(2)},
  tileTrack: {height: 7, borderRadius: 4, backgroundColor: colors.line},
  tileFill: {height: 7, borderRadius: 4},
  // Bar scale is 0–120%, so 100% of target sits one sixth in from the right.
  tileMark: {
    position: 'absolute',
    right: '16.666666666666657%',
    top: -2,
    width: 2,
    height: 11,
    backgroundColor: colors.ink,
  },
  tileSub: {fontSize: fs(10.5), marginTop: vs(3)},
  filterChip: {
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  toggleOn: {backgroundColor: colors.green, borderColor: colors.green},
  toggleOff: {backgroundColor: '#fff', borderColor: colors.fieldBorder},
  quarterRow: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  quarterTab: {
    flex: 1,
    height: vs(40),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
