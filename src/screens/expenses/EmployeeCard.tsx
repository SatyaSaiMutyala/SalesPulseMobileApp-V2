import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon} from '../../components/ui';
import type {ExpenseRow} from '../../features/expenses/expensesApi';
import {colors, fs, ms, s, vs} from '../../theme';
import {Badge, HoldSwitch} from './ExpenseParts';
import {initials, rupees, slabOf} from './helpers';

type Props = {
  emp: ExpenseRow;
  /** Only management can hold a payment. */
  canHold: boolean;
  onOpen: () => void;
  onHold: (hold: boolean) => void;
};

/** One employee's month: filing stats, average bar, earned amount, hold switch. */
export function EmployeeCard({emp, canHold, onOpen, onHold}: Props) {
  const slab = slabOf(emp.avg);
  return (
    <Card style={[styles.card, {backgroundColor: emp.hold ? '#FBF6EA' : '#fff'}]}>
      <Pressable onPress={onOpen} accessibilityLabel={'Open ' + emp.name}>
        <View style={styles.head}>
          <View style={styles.avatar}>
            <AppText bold color="#fff">
              {initials(emp.name)}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText bold color={colors.green}>
              {emp.name}
            </AppText>
            <AppText sm mono muted>
              {emp.code}
            </AppText>
            <AppText sm muted>
              {emp.des || '—'}
            </AppText>
          </View>
          <Icon name="chevron-forward" size={20} color={colors.mute} />
        </View>

        <View style={styles.stats}>
          <View style={styles.flex}>
            <AppText mono sm muted style={styles.caps}>
              DAYS FILED
            </AppText>
            <AppText bold>{emp.days}</AppText>
            <AppText
              sm
              bold
              color={emp.paid ? '#17603B' : colors.mute}
              style={styles.paid}>
              {emp.paid} paid
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText mono sm muted style={styles.caps}>
              HQ / EX-HQ
            </AppText>
            <AppText sm bold>
              {emp.hq} HQ
            </AppText>
            <AppText sm bold color="#6B4200">
              {emp.ex} Ex
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText mono sm muted style={styles.caps}>
              CALLS
            </AppText>
            <AppText bold>{emp.calls}</AppText>
          </View>
          <View style={styles.flex}>
            <AppText mono sm muted style={styles.caps}>
              FULL DAYS
            </AppText>
            <Badge
              text={'🏆 ' + emp.full}
              bg={emp.full ? '#DDF1E6' : '#ECEBE4'}
              fg={emp.full ? '#17603B' : '#7A857E'}
            />
          </View>
        </View>

        <View style={styles.avgRow}>
          <AppText mono sm muted style={styles.caps}>
            AVG / DAY
          </AppText>
          <AppText bold color={slab.color}>
            {emp.avg}
          </AppText>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(100, (emp.avg / 8) * 100)}%`,
                  backgroundColor: slab.color,
                },
              ]}
            />
          </View>
          <AppText sm muted style={styles.outOf}>
            /8
          </AppText>
        </View>
      </Pressable>

      <View style={styles.foot}>
        <View style={styles.flex}>
          <AppText mono sm muted style={styles.capsGap}>
            TOTAL EARNED
          </AppText>
          {emp.earned ? (
            <Badge
              text={rupees(emp.earned)}
              bg={emp.hold ? '#FCE3B8' : '#FCEBC8'}
              fg="#7A4800"
              strike={emp.hold}
            />
          ) : (
            <Badge text="No allowance" bg="#ECEBE4" fg="#7A857E" />
          )}
        </View>
        <View style={styles.center}>
          <AppText mono sm muted style={styles.caps}>
            HOLD
          </AppText>
          <HoldSwitch on={!!emp.hold} onChange={onHold} label={'Hold ' + emp.name} disabled={!canHold || emp.status === 'Paid'} />
        </View>
        <View style={styles.end}>
          <AppText mono sm muted style={styles.capsGap}>
            PAYMENT
          </AppText>
          <Badge
            text={emp.status === 'Paid' ? 'PAID' : emp.hold ? 'ON HOLD' : 'PENDING'}
            bg={emp.status === 'Paid' ? '#DDF1E6' : emp.hold ? '#F2DAD7' : '#ECEBE4'}
            fg={emp.status === 'Paid' ? '#17603B' : emp.hold ? '#8A1F12' : '#4F5B54'}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  center: {alignItems: 'center'},
  end: {alignItems: 'flex-end'},
  card: {padding: ms(14)},
  head: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  avatar: {
    width: s(42),
    height: s(42),
    borderRadius: s(42) / 2,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: {flexDirection: 'row', marginTop: vs(10)},
  caps: {fontSize: fs(10)},
  capsGap: {fontSize: fs(10), marginBottom: vs(3)},
  paid: {fontSize: fs(11.5)},
  avgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginTop: vs(10),
  },
  track: {flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line},
  fill: {height: 6, borderRadius: 3},
  outOf: {fontSize: fs(11)},
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    marginTop: vs(12),
    paddingTop: vs(10),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
});
