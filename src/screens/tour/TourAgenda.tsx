import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import type {TourPlan} from '../../features/tour/tourApi';
import {colors, fs, ms, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import {Avatar, StatusBadge} from './TourParts';
import {
  MONTHS_LONG,
  MONTHS_SHORT,
  WEEKDAYS,
  dateParts,
  needsAttention,
  travelAllowance,
} from './tourHelpers';

type Props = {plans: TourPlan[]; onOpen: (plan: TourPlan) => void};

/** Plans as cards, grouped under a month heading. */
export function TourAgenda({plans, onOpen}: Props) {
  const today = todayISO();
  // A plan from old data can have no date; it is shown under today, as on the website.
  const dayOf = (plan: TourPlan) => plan.date || today;
  return (
    <>
      {plans.map((plan, index) => {
        const parts = dateParts(dayOf(plan));
        const isToday = dayOf(plan) === today;
        const prev = index > 0 ? dateParts(dayOf(plans[index - 1])) : null;
        const startsMonth = !prev || prev.y !== parts.y || prev.m !== parts.m;
        const unnamed = plan.total - plan.calls.length;
        return (
          <View key={plan.id}>
            {startsMonth && (
              <View style={styles.monthRow}>
                <AppText bold style={styles.monthName}>
                  {MONTHS_LONG[parts.m]} {parts.y}
                </AppText>
                <AppText sm muted>
                  {'· '}
                  {
                    plans.filter(other => {
                      const o = dateParts(dayOf(other));
                      return o.y === parts.y && o.m === parts.m;
                    }).length
                  }
                </AppText>
                <View style={styles.monthRule} />
              </View>
            )}
            <Card onPress={() => onOpen(plan)} style={styles.card}>
              <View style={styles.headRow}>
                <View
                  style={[
                    styles.dateTile,
                    {
                      backgroundColor: isToday ? colors.gold : colors.bg,
                      borderColor: isToday ? colors.gold : colors.line,
                    },
                  ]}>
                  <AppText
                    bold
                    style={styles.dateDay}
                    color={isToday ? colors.goldInk : colors.ink}>
                    {parts.d}
                  </AppText>
                  <AppText
                    sm
                    bold
                    color={isToday ? colors.goldInk : colors.mute}
                    style={styles.dateMonth}>
                    {MONTHS_SHORT[parts.m].toUpperCase()}
                  </AppText>
                </View>
                <Avatar name={plan.emp} />
                <View style={styles.flex}>
                  <AppText bold color={colors.green}>
                    {plan.emp}
                  </AppText>
                  <AppText sm muted bold style={styles.weekday}>
                    {WEEKDAYS[parts.w]}
                    {isToday ? ' · TODAY' : ''}
                  </AppText>
                </View>
                <StatusBadge plan={plan} />
              </View>

              <View style={styles.callsRow}>
                {plan.calls.map((call, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <AppText muted>→</AppText>}
                    <View style={styles.callChip}>
                      <View style={styles.callNum}>
                        <AppText
                          sm
                          bold
                          color={colors.white}
                          style={styles.callNumText}>
                          {i + 1}
                        </AppText>
                      </View>
                      <AppText sm bold>
                        {call.name}
                      </AppText>
                    </View>
                  </React.Fragment>
                ))}
                {needsAttention(plan) && (
                  <>
                    {plan.calls.length > 0 && <AppText muted>→</AppText>}
                    <View style={[styles.callChip, styles.warnChip]}>
                      <View style={[styles.callNum, styles.warnNum]}>
                        <AppText
                          sm
                          bold
                          color={colors.goldInk}
                          style={styles.callNumText}>
                          !
                        </AppText>
                      </View>
                      <AppText sm bold color="#6B4200">
                        {unnamed > 0
                          ? unnamed + (unnamed > 1 ? ' calls not named' : ' call not named')
                          : 'No calls planned'}
                      </AppText>
                    </View>
                  </>
                )}
              </View>

              <View style={styles.totalsRow}>
                <View style={styles.flex}>
                  <AppText mono sm muted style={styles.totalLabel}>
                    TOTAL CALLS
                  </AppText>
                  <AppText bold>{plan.total}</AppText>
                </View>
                <View style={styles.flex}>
                  <AppText mono sm muted style={styles.totalLabel}>
                    TRAVEL ALLOWANCE
                  </AppText>
                  <AppText bold>{travelAllowance(plan)}</AppText>
                </View>
              </View>
            </Card>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginTop: vs(4),
    marginBottom: vs(8),
  },
  monthName: {fontSize: fs(16)},
  monthRule: {flex: 1, height: 1, backgroundColor: colors.line},
  card: {padding: ms(12)},
  headRow: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  dateTile: {
    width: s(50),
    height: vs(54),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dateDay: {fontSize: fs(19)},
  dateMonth: {fontSize: fs(10.5)},
  weekday: {fontSize: fs(11.5)},
  callsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: ms(6),
    marginTop: vs(10),
  },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(6),
    backgroundColor: colors.bg,
    borderRadius: 99,
    paddingRight: s(10),
    paddingLeft: s(4),
    paddingVertical: vs(4),
  },
  warnChip: {backgroundColor: '#FCEBC8'},
  callNum: {
    width: s(22),
    height: s(22),
    borderRadius: 99,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnNum: {backgroundColor: '#E9A23B'},
  callNumText: {fontSize: fs(11)},
  totalsRow: {
    flexDirection: 'row',
    marginTop: vs(10),
    paddingTop: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  totalLabel: {fontSize: fs(10)},
});
