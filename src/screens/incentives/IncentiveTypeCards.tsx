import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Icon} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import {
  achievementBarColor,
  CONSISTENCY_BONUS,
  consistencyStatus,
  monthName,
  pctText,
  STATUS_COLORS,
  StatusKind,
  TIERS,
} from './incentiveHelpers';
import {StatusChip} from './IncentiveParts';

type IncentiveCardProps = {
  color: string;
  bg: string;
  icon: string;
  title: string;
  sub: string;
  status: [StatusKind, string];
  amount: string;
  amountSub: string;
  children?: React.ReactNode;
};

/** Shell shared by the three incentive-type cards. */
function IncentiveCard({
  color,
  bg,
  icon,
  title,
  sub,
  status,
  amount,
  amountSub,
  children,
}: IncentiveCardProps) {
  return (
    <Card>
      <View style={styles.head}>
        <View style={[styles.iconTile, {backgroundColor: bg}]}>
          <Icon name={icon} color={color} size={20} />
        </View>
        <View style={styles.flex}>
          <AppText bold>{title}</AppText>
          <AppText sm muted style={styles.headSub}>
            {sub}
          </AppText>
        </View>
        <StatusChip kind={status[0]} label={status[1]} />
      </View>
      <AppText xl style={styles.amount}>
        {amount}
      </AppText>
      <AppText sm muted style={styles.amountSub}>
        {amountSub}
      </AppText>
      {children}
    </Card>
  );
}

function Note({children}: {children: React.ReactNode}) {
  return (
    <View style={styles.note}>
      <AppText sm>{children}</AppText>
    </View>
  );
}

type CardProps = {
  /** The person's quarter record. */
  q: any;
  /** Monthly sales target. */
  target: number;
};

export function MonthlyTargetCard({q, target}: CardProps) {
  const months: any[] = q.mm;
  const liveMonth = months.find(month => month.st === 'l');
  return (
    <IncentiveCard
      color="#C27A12"
      bg="#FCEBC8"
      icon="flag"
      title="Monthly target"
      sub="Reach your sales target each month"
      status={q.paid ? ['ok', 'Paid'] : ['play', 'Earning']}
      amount={INR(q.ti)}
      amountSub={months.filter(month => month.st === 'c').length + ' of 3 months closed'}>
      <View style={styles.chart}>
        {months.map(month => {
          // Column height on a 0–120% scale; upcoming months show a stub.
          const fill = month.st === 'u' ? 4 : Math.min(100, (100 * month.pct) / 1.2);
          return (
            <View key={month.label} style={styles.chartCol}>
              <AppText sm bold>
                {month.st === 'u' ? '—' : pctText(month.pct)}
              </AppText>
              <View
                style={[
                  styles.chartBar,
                  {
                    height: vs(Math.max(4, 0.7 * fill)),
                    backgroundColor:
                      month.st === 'u' ? '#E1DED3' : achievementBarColor(month.pct),
                    opacity: month.st === 'l' ? 0.7 : 1,
                  },
                ]}
              />
              <AppText sm muted>
                {monthName(month.label)}
              </AppText>
            </View>
          );
        })}
      </View>
      <Note>
        {liveMonth ? (
          <>
            <AppText sm bold>
              {monthName(liveMonth.label)} is still open.
            </AppText>{' '}
            {liveMonth.pct < 1
              ? INR(target - liveMonth.ach) +
                ' more to reach 100% and earn ' +
                pctText(TIERS[1][1]) +
                ' of sales.'
              : 'On track for ' + pctText(liveMonth.tier[1]) + ' of sales.'}
          </>
        ) : (
          'Each month earns a share of that month’s sales based on how much of the target you reach.'
        )}
      </Note>
    </IncentiveCard>
  );
}

export function ProductBasedCard({q}: {q: any}) {
  const byProduct: Record<string, number> = {};
  q.tx.forEach((sale: any) => {
    byProduct[sale.name] = (byProduct[sale.name] || 0) + sale.inc;
  });
  const topProducts = Object.entries(byProduct)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const best = topProducts[0] ? topProducts[0][1] : 1;
  return (
    <IncentiveCard
      color="#6B4FB8"
      bg="#EDE7F8"
      icon="flask"
      title="Product based"
      sub="Extra for selling the focus tests"
      status={q.paid ? ['ok', 'Paid'] : ['play', 'Earning']}
      amount={INR(q.pi)}
      amountSub={q.tx.length + ' matched sales'}>
      {topProducts.length ? (
        topProducts.map(([name, earned]) => (
          <View key={name} style={styles.productRow}>
            <View style={styles.spread}>
              <AppText sm>{name}</AppText>
              <AppText sm bold>
                {INR(earned)}
              </AppText>
            </View>
            <View style={styles.productTrack}>
              <View style={[styles.productFill, {width: `${(earned / best) * 100}%`}]} />
            </View>
          </View>
        ))
      ) : (
        <AppText sm muted>
          No matched sales yet.
        </AppText>
      )}
      <Note>Each sale of a focus test pays a fixed amount per test sold.</Note>
    </IncentiveCard>
  );
}

export function ConsistencyCard({q, target}: CardProps) {
  const months: any[] = q.mm;
  const liveMonth = months.find(month => month.st === 'l');
  return (
    <IncentiveCard
      color="#2E9E6B"
      bg="#DDF1E6"
      icon="ribbon"
      title="Consistency"
      sub="100% of target in all 3 months"
      status={consistencyStatus(q.cons)}
      amount={INR(q.ci || CONSISTENCY_BONUS)}
      amountSub={
        q.cons.ok
          ? 'Bonus earned for the quarter'
          : q.cons.broken
          ? 'Bonus lost this quarter'
          : 'Bonus if every month reaches 100%'
      }>
      {months.map(month => {
        const kind: StatusKind | '' =
          month.st === 'u'
            ? ''
            : month.pct >= 1
            ? month.st === 'c'
              ? 'ok'
              : 'play'
            : month.st === 'c'
            ? 'no'
            : 'play';
        const mark =
          kind === 'ok' ? '✓' : kind === 'no' ? '✕' : month.st === 'l' ? '•' : month.label[0];
        const tone = kind ? STATUS_COLORS[kind] : [colors.neutralPill, colors.mute];
        return (
          <View key={month.label} style={styles.monthRow}>
            <View style={[styles.monthDot, {backgroundColor: tone[0]}]}>
              <AppText sm bold color={tone[1]}>
                {mark}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText sm bold>
                {monthName(month.label)}
              </AppText>
              <AppText sm muted style={styles.monthState}>
                {month.st === 'u'
                  ? 'Needs 100% of target'
                  : month.st === 'l'
                  ? 'In progress · needs 100%'
                  : month.pct >= 1
                  ? 'Target reached'
                  : 'Target missed'}
              </AppText>
            </View>
            <AppText sm bold>
              {month.st === 'u' ? '—' : pctText(month.pct)}
            </AppText>
          </View>
        );
      })}
      <Note>
        {q.cons.broken
          ? 'A month finished below target, so the quarter bonus is not paid.'
          : q.cons.ok
          ? 'All three months reached the target.'
          : 'Miss one month and the bonus is not paid. ' +
            (liveMonth && liveMonth.pct < 1
              ? INR(target - liveMonth.ach) +
                ' more needed in ' +
                monthName(liveMonth.label) +
                '.'
              : '')}
      </Note>
    </IncentiveCard>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  head: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  iconTile: {
    width: s(38),
    height: s(38),
    borderRadius: ms(11),
    alignItems: 'center',
    justifyContent: 'center',
  },
  headSub: {fontSize: fs(12)},
  amount: {fontSize: fs(28), marginTop: vs(10)},
  amountSub: {marginBottom: vs(10)},
  note: {
    backgroundColor: '#F7F4EA',
    borderRadius: ms(10),
    padding: ms(10),
    marginTop: vs(10),
  },
  chart: {flexDirection: 'row', gap: ms(10), alignItems: 'flex-end', height: vs(110)},
  chartCol: {flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: vs(110)},
  chartBar: {width: '100%', borderRadius: ms(6)},
  productRow: {marginBottom: vs(8)},
  spread: {flexDirection: 'row', justifyContent: 'space-between'},
  productTrack: {height: 6, borderRadius: 3, backgroundColor: colors.line},
  productFill: {height: 6, borderRadius: 3, backgroundColor: '#6B4FB8'},
  monthRow: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    paddingVertical: vs(6),
  },
  monthDot: {
    width: s(28),
    height: s(28),
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthState: {fontSize: fs(11.5)},
});
