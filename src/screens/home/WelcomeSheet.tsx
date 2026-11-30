import React from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Button, Icon} from '../../components/ui';
import {incentives} from '../../data';
import {selectUser} from '../../features/auth/authSlice';
import {useAppSelector} from '../../store/hooks';
import {colors, fs, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';

// The sample month: 23 November 2026, a 30-day month.
const DAY_OF_MONTH = 23;
const DAYS_IN_MONTH = 30;
const MONTH_NAME = 'November';

/** Team performance for the month to date, from the live month of each employee's Q3 plan. */
export function perf() {
  const rows: {n: string; tg: number; ach: number; pct: number}[] = incentives.emps
    .map((emp: any) => {
      const liveMonth = emp.q.q3.mm.find((month: any) => month.st === 'l') || {ach: 0};
      return {n: emp.n, tg: emp.tg, ach: liveMonth.ach, pct: emp.tg ? liveMonth.ach / emp.tg : 0};
    })
    .sort((a: any, b: any) => b.pct - a.pct);
  const target = rows.reduce((sum, row) => sum + row.tg, 0);
  const achieved = rows.reduce((sum, row) => sum + row.ach, 0);
  const dailyAverage = achieved / DAY_OF_MONTH;
  return {
    rows,
    tg: target,
    ach: achieved,
    pct: target ? achieved / target : 0,
    /** Share of the month gone: day 23 of 30. */
    pace: 0.7666666666666667,
    avg: dailyAverage,
    land: dailyAverage * DAYS_IN_MONTH,
    left: 7,
    need: Math.max(0, target - achieved) / 7,
    inc: incentives.emps.reduce((sum: number, emp: any) => sum + emp.q.q3.total, 0) as number,
  };
}

const asPercent = (fraction: number) => (100 * fraction).toFixed(1) + '%';

// Gauge geometry in design px. Everything is scaled with s() on both axes so the dial stays round.
const DIAL = 250;
const RADIUS = 125;
const RING = 18;

/** Half-dial gauge: coloured arc and needle at `pct`, short black mark at `pace`. */
function Gauge({pct, pace, color}: {pct: number; pace: number; color: string}) {
  const needleAngle = 180 * Math.min(1, Math.max(0, pct));
  const paceAngle = 180 * Math.min(1, pace);
  const ticks = [0, 25, 50, 75, 100].map(value => {
    const angle = Math.PI * (1 - value / 100);
    return {value, x: RADIUS + 140 * Math.cos(angle), y: RADIUS - 140 * Math.sin(angle)};
  });
  return (
    <View style={styles.gauge}>
      {ticks.map(tick => (
        <AppText
          key={tick.value}
          sm
          muted
          style={[styles.tickLabel, {left: s(30 + tick.x - 18), top: s(22 + tick.y - 9)}]}>
          {tick.value}%
        </AppText>
      ))}
      <View style={styles.dialWindow}>
        <View style={styles.dialTrack} />
        {/* The coloured ring's lower half, rotated up into view by the achieved angle. */}
        <View style={[styles.rotor, {transform: [{rotate: needleAngle + 'deg'}]}]}>
          <View style={styles.arcClip}>
            <View style={[styles.arcRing, {borderColor: color}]} />
          </View>
        </View>
        <View style={[styles.rotor, {transform: [{rotate: paceAngle + 'deg'}]}]}>
          <View style={styles.paceMark} />
        </View>
        <View style={[styles.rotor, {transform: [{rotate: needleAngle + 'deg'}]}]}>
          <View style={styles.needle} />
        </View>
        <View style={styles.hub} />
      </View>
    </View>
  );
}

function FigureRow({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.figureRow}>
      <AppText style={styles.flex}>{label}</AppText>
      <AppText bold>{value}</AppText>
    </View>
  );
}

type Props = {
  show: boolean;
  onClose: () => void;
  /** Close the sheet and open the Incentives screen. */
  goInc: () => void;
};

export default function WelcomeSheet({show, onClose, goInc}: Props) {
  const user = useAppSelector(selectUser);
  const p = perf();
  const paceRatio = p.pace ? p.pct / p.pace : 0;
  const paceColor = paceRatio >= 1 ? colors.ok : paceRatio >= 0.8 ? colors.gold : colors.bad;
  const behindBy = p.tg * p.pace - p.ach;
  const message =
    p.pct >= 1
      ? 'Target reached. Keep it going.'
      : behindBy <= 0
      ? 'Ahead of pace. Stay on it.'
      : `Behind pace by ${INR(behindBy)}. Need ${INR(p.need)} a day for the last ${p.left} days.`;

  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <View style={styles.header}>
            <AppText sm bold color={colors.headerSub} style={styles.welcome}>
              WELCOME
            </AppText>
            <AppText lg color={colors.white}>
              {user?.name}
            </AppText>
            <AppText sm color={colors.headerSub}>
              Team performance to date · {MONTH_NAME}, day {DAY_OF_MONTH} of {DAYS_IN_MONTH}
            </AppText>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityLabel="Close"
              style={styles.closeBtn}>
              <Icon name="close" size={22} />
            </Pressable>
          </View>

          <ScrollView bounces={false} overScrollMode="never" contentContainerStyle={styles.content}>
            <Gauge pct={p.pct} pace={p.pace} color={paceColor} />
            <AppText xl color={paceColor} style={styles.bigPct}>
              {asPercent(p.pct)}
            </AppText>
            <AppText sm muted style={styles.center}>
              of the monthly target · the black mark is where today should be ({asPercent(p.pace)})
            </AppText>
            <View
              style={[
                styles.messageBox,
                {
                  backgroundColor:
                    paceRatio >= 1 ? '#EAF4EE' : paceRatio >= 0.8 ? '#FFF3D9' : '#FDECEA',
                },
              ]}>
              <AppText
                bold
                color={paceRatio >= 1 ? colors.ok : paceRatio >= 0.8 ? '#7A4800' : colors.bad}
                style={styles.center}>
                {message}
              </AppText>
            </View>

            <FigureRow label="Monthly target" value={INR(p.tg)} />
            <FigureRow label="Achieved till date" value={INR(p.ach)} />
            <FigureRow label="Monthly landing at this rate" value={INR(p.land)} />
            <FigureRow label="Average daily sales" value={INR(p.avg)} />

            <AppText mono sm muted bold style={styles.peopleLabel}>
              SALES PERSONS
            </AppText>
            {p.rows.map(row => {
              const ratio = p.pace ? row.pct / p.pace : 0;
              const rowColor = ratio >= 1 ? colors.ok : ratio >= 0.8 ? colors.gold : colors.bad;
              return (
                <View key={row.n} style={styles.person}>
                  <View style={styles.personHead}>
                    <AppText sm>{row.n}</AppText>
                    <AppText sm bold color={rowColor}>
                      {Math.round(100 * row.pct)}%
                    </AppText>
                  </View>
                  <View style={styles.personTrack}>
                    <View
                      style={[
                        styles.personFill,
                        {backgroundColor: rowColor, width: `${Math.min(100, 100 * row.pct)}%`},
                      ]}
                    />
                  </View>
                </View>
              );
            })}

            <Pressable onPress={goInc} style={styles.incentive}>
              <Icon name="trophy" color={colors.gold} size={22} />
              <View style={styles.flex}>
                <AppText bold>{INR(p.inc)} incentive earned this quarter</AppText>
                <AppText sm muted>
                  Open the Incentives screen
                </AppText>
              </View>
              <Icon name="chevron-forward" size={18} />
            </Pressable>
            <AppText mono sm muted style={styles.sample}>
              SAMPLE DATA
            </AppText>
          </ScrollView>

          <View style={styles.footer}>
            <Button variant="gold" title="Start my day" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  center: {textAlign: 'center'},
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ms(18),
  },
  panel: {
    width: '100%',
    maxWidth: s(380),
    maxHeight: '94%',
    backgroundColor: colors.white,
    borderRadius: ms(24),
    overflow: 'hidden',
  },
  header: {
    backgroundColor: colors.green,
    paddingVertical: vs(16),
    paddingHorizontal: s(18),
  },
  welcome: {letterSpacing: 1},
  closeBtn: {
    position: 'absolute',
    right: s(12),
    top: vs(12),
    width: s(36),
    height: s(36),
    borderRadius: s(18),
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {padding: ms(18), paddingTop: vs(10)},
  bigPct: {textAlign: 'center', marginTop: vs(-4)},
  messageBox: {borderRadius: ms(12), padding: ms(12), marginVertical: vs(12)},
  figureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: vs(7),
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  peopleLabel: {marginTop: vs(14), marginBottom: vs(4)},
  person: {marginTop: vs(8)},
  personHead: {flexDirection: 'row', justifyContent: 'space-between'},
  personTrack: {height: 6, borderRadius: 3, backgroundColor: colors.line, marginTop: vs(3)},
  personFill: {height: 6, borderRadius: 3},
  incentive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    backgroundColor: colors.goldSoft,
    borderRadius: ms(12),
    padding: ms(12),
    marginTop: vs(16),
  },
  sample: {textAlign: 'center', marginTop: vs(12)},
  footer: {padding: ms(14), borderTopWidth: 1, borderColor: colors.line},

  // Gauge
  gauge: {width: s(310), height: s(159), alignSelf: 'center'},
  tickLabel: {position: 'absolute', width: s(36), textAlign: 'center', fontSize: fs(11)},
  dialWindow: {
    position: 'absolute',
    left: s(30),
    top: s(22),
    width: s(DIAL),
    height: s(RADIUS),
    overflow: 'hidden',
  },
  dialTrack: {
    width: s(DIAL),
    height: s(DIAL),
    borderRadius: s(RADIUS),
    borderWidth: s(RING),
    borderColor: '#E4DFCF',
  },
  rotor: {position: 'absolute', left: 0, top: 0, width: s(DIAL), height: s(DIAL)},
  arcClip: {
    position: 'absolute',
    left: 0,
    top: s(RADIUS),
    width: s(DIAL),
    height: s(RADIUS),
    overflow: 'hidden',
  },
  arcRing: {
    position: 'absolute',
    left: 0,
    top: -s(RADIUS),
    width: s(DIAL),
    height: s(DIAL),
    borderRadius: s(RADIUS),
    borderWidth: s(RING),
  },
  paceMark: {
    position: 'absolute',
    left: s(-2),
    top: s(123),
    width: s(24),
    height: s(4),
    backgroundColor: colors.ink,
    borderRadius: s(2),
  },
  needle: {
    position: 'absolute',
    left: s(28),
    top: s(122),
    width: s(97),
    height: s(6),
    borderRadius: s(3),
    backgroundColor: colors.ink,
  },
  hub: {
    position: 'absolute',
    left: s(116),
    top: s(116),
    width: s(18),
    height: s(18),
    borderRadius: s(9),
    backgroundColor: colors.ink,
  },
});
