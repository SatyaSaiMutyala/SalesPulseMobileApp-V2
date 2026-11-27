import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Icon, Pill } from '../../components/ui';
import { colors, fs, ms, s, vs } from '../../theme';
import {
  BAND_COLORS,
  BandTone,
  STAGES,
  STAGE_SCORES,
  scoreOf,
  stageNo,
} from './helpers';

/** Status of a request: closed states, or its stage while live. */
export function StatusPill({ request }: { request: any }) {
  if (request.status === 'approved') {
    return <Pill label="Approved" tone="ok" />;
  }
  if (request.status === 'rejected') {
    return <Pill label={'Rejected at ' + STAGES[request.stage].n} tone="bad" />;
  }
  if (request.status === 'deferred') {
    return <Pill label="Deferred" tone="neutral" />;
  }
  return (
    <Pill
      label={`${stageNo(request.stage)} · ${STAGES[request.stage].n}`}
      tone={request.stage === 0 ? 'neutral' : 'warn'}
    />
  );
}

/** Inline "SAMPLE" marker appended to a request name. */
export function SampleMark({ request }: { request: any }) {
  return request.sample ? (
    <AppText sm bold color={colors.warn}>
      {'  SAMPLE'}
    </AppText>
  ) : null;
}

/** One bar per score component; desks that have not scored yet show a dash. */
export function ScoreBars({ request }: { request: any }) {
  const score = scoreOf(request);
  const rows: [string, number | null | undefined, number][] = [
    ['Demand evidence', score.dem, 30],
    ['Clinical utility', score.uti, 20],
  ];
  for (const stage in STAGE_SCORES) {
    rows.push([
      STAGE_SCORES[stage][1],
      request.sc[STAGE_SCORES[stage][0]],
      STAGE_SCORES[stage][2],
    ]);
  }
  return (
    <>
      {rows.map(([label, points, max]) => (
        <View key={label} style={styles.scoreRow}>
          <View style={styles.between}>
            <AppText sm>{label}</AppText>
            <AppText sm bold>
              {points == null ? '—' : points + '/' + max}
            </AppText>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${points == null ? 0 : (points / max) * 100}%` },
              ]}
            />
          </View>
        </View>
      ))}
    </>
  );
}

type CheckRowProps = {
  on: boolean;
  title: string;
  sub?: string;
  onToggle: () => void;
};

/** Checkbox switch with a title and optional explanation. */
export function CheckRow({ on, title, sub, onToggle }: CheckRowProps) {
  return (
    <Pressable onPress={onToggle} style={styles.checkRow}>
      <Icon
        name={on ? 'checkbox' : 'square-outline'}
        color={on ? colors.green : colors.mute}
        size={24}
      />
      <View style={styles.flex}>
        <AppText>{title}</AppText>
        {!!sub && (
          <AppText sm muted>
            {sub}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

type TwoWayProps = {
  label: string;
  value: any;
  onChange: (value: any) => void;
  options: [any, string][];
};

/** Equal-width either/or toggle. */
export function TwoWay({ label, value, onChange, options }: TwoWayProps) {
  return (
    <View style={styles.twoWay}>
      <AppText sm muted style={styles.twoWayLabel}>
        {label}
      </AppText>
      <View style={styles.twoWayRow}>
        {options.map(([key, text]) => {
          const on = value === key;
          return (
            <Pressable
              key={String(key)}
              onPress={() => onChange(key)}
              style={[
                styles.twoWayItem,
                { backgroundColor: on ? colors.green : colors.white },
              ]}
            >
              <AppText
                sm
                bold
                color={on ? colors.white : colors.ink}
                style={styles.center}
              >
                {text}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type GaugeProps = { pts: number; av: number; tone: BandTone; size?: number };

/**
 * Ring gauge built from two clipped, rotated half rings: the first half-turn
 * sweeps the right side, anything past 50% sweeps the left.
 */
export function Gauge({ pts, av, tone, size = 52 }: GaugeProps) {
  const ratio = Math.min(1, av ? pts / av : 0);
  const stroke = size > 70 ? 7 : 6;
  const color = BAND_COLORS[tone];
  const d = s(size);
  const half = d / 2;
  const firstTurn = 360 * Math.min(ratio, 0.5);
  const secondTurn = 360 * Math.max(0, ratio - 0.5);
  const box = { width: d, height: d };
  const halfBox = { width: half, height: d };

  const halfRing = (leftSide: boolean) => (
    <View style={[styles.clip, halfBox, { left: leftSide ? 0 : half }]}>
      <View
        style={[
          styles.abs,
          box,
          {
            left: leftSide ? 0 : -half,
            borderRadius: half,
            borderWidth: stroke,
            borderColor: color,
          },
        ]}
      />
    </View>
  );

  return (
    <View style={box} accessibilityLabel={`${pts} of ${av}`}>
      <View
        style={[
          styles.ringBase,
          box,
          { borderRadius: half, borderWidth: stroke },
        ]}
      />
      <View style={[styles.clip, halfBox, { left: half }]}>
        <View
          style={[
            styles.abs,
            box,
            { left: -half, transform: [{ rotate: firstTurn + 'deg' }] },
          ]}
        >
          {halfRing(true)}
        </View>
      </View>
      <View style={[styles.clip, halfBox, styles.left0]}>
        <View
          style={[
            styles.abs,
            box,
            styles.left0,
            { transform: [{ rotate: secondTurn + 'deg' }] },
          ]}
        >
          {halfRing(false)}
        </View>
      </View>
      <View style={[styles.gaugeLabel, box]}>
        <AppText bold style={{ fontSize: fs(size > 70 ? 22 : 17) }}>
          {pts}
        </AppText>
      </View>
    </View>
  );
}

type CollapsibleProps = {
  letter: string;
  title: string;
  open?: boolean;
  children?: React.ReactNode;
};

/** Lettered section that folds away. */
export function Collapsible({
  letter,
  title,
  open,
  children,
}: CollapsibleProps) {
  const [expanded, setExpanded] = useState(!!open);
  return (
    <View style={styles.collapsible}>
      <Pressable
        onPress={() => setExpanded(!expanded)}
        style={styles.collapsibleHead}
      >
        <View style={styles.letter}>
          <AppText sm bold color={colors.white}>
            {letter}
          </AppText>
        </View>
        <AppText bold style={styles.flex}>
          {title}
        </AppText>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} />
      </Pressable>
      {expanded && children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  scoreRow: { marginBottom: vs(6) },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.line },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.green },
  checkRow: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(8),
    alignItems: 'flex-start',
  },
  twoWay: { marginBottom: vs(12) },
  twoWayLabel: { marginBottom: vs(4) },
  twoWayRow: { flexDirection: 'row', gap: ms(8) },
  twoWayItem: {
    flex: 1,
    minHeight: vs(40),
    padding: ms(6),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  abs: { position: 'absolute', top: 0 },
  left0: { left: 0 },
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
  ringBase: { position: 'absolute', borderColor: '#E4E1D4' },
  gaugeLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsible: { marginBottom: vs(10) },
  collapsibleHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    paddingVertical: vs(8),
  },
  letter: {
    width: s(26),
    height: s(26),
    borderRadius: ms(8),
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
