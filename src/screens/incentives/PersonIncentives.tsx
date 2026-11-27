import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import HowItIsCalculated from './HowItIsCalculated';
import {
  achievementBarColor,
  EMPLOYEES,
  initials,
  monthName,
  PART_COLORS,
  pctText,
  QuarterKey,
} from './incentiveHelpers';
import {Heading, HeroCard, MonthTile, SplitBar} from './IncentiveParts';
import {ConsistencyCard, MonthlyTargetCard, ProductBasedCard} from './IncentiveTypeCards';
import {MonthCard, MonthSheet} from './MonthCard';
import ProductTable from './ProductTable';

type Props = {
  personIndex: number;
  quarter: QuarterKey;
  quarterTabs: React.ReactNode;
  onBackToTeam: () => void;
  monthFilter: string;
  onMonthFilter: (key: string) => void;
  shown: number;
  onShowMore: () => void;
  /** Index of the month open in the sheet, or null. */
  sheetMonth: number | null;
  onSheetMonth: (index: number | null) => void;
};

/** Drill-down for one sales person: the quarter, each incentive type, months and sales. */
export default function PersonIncentives({
  personIndex,
  quarter,
  quarterTabs,
  onBackToTeam,
  monthFilter,
  onMonthFilter,
  shown,
  onShowMore,
  sheetMonth,
  onSheetMonth,
}: Props) {
  const emp = EMPLOYEES[personIndex];
  const q = emp.q[quarter];
  const months: any[] = q.mm;
  const target: number = emp.tg;
  const quarterTotal = q.ti + q.pi + q.ci;
  const openMonth = sheetMonth != null ? months[sheetMonth] : null;
  const openMonthSales = sheetMonth != null ? q.tx.filter((sale: any) => sale.m === sheetMonth) : [];

  return (
    <>
      <AppText sm muted style={styles.intro}>
        Hit the monthly target, sell the right tests and stay consistent for the whole quarter.
        Paid together, once a quarter.
      </AppText>
      <View style={styles.backWrap}>
        <Pressable onPress={onBackToTeam} style={styles.backBtn}>
          <AppText sm bold>
            ‹ All sales persons
          </AppText>
        </Pressable>
      </View>
      {quarterTabs}
      <View style={styles.person}>
        <View style={styles.avatar}>
          <AppText bold color="#fff">
            {initials(emp.n)}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText bold>{emp.n}</AppText>
          <AppText sm muted>
            {emp.code}
            {emp.des ? ' · ' + emp.des : ''} · sample figures
          </AppText>
        </View>
      </View>
      <HeroCard
        label={q.paid ? 'Paid for this quarter' : 'Earned so far this quarter'}
        value={INR(quarterTotal)}
        sub={
          q.paid
            ? 'All three incentives for this quarter have been calculated and paid.'
            : 'Counts months that have closed, plus product incentive on sales so far. Nothing is paid until the quarter closes.'
        }
        pay={
          q.paid
            ? ['Paid with the quarter close.', 'One payment covers target, product and consistency.']
            : [
                'One payment, once a quarter.',
                'Everything below is added up after 31 Dec 2026 and paid together.',
              ]
        }
      />
      <Card>
        <Heading title="The quarter at a glance" sub={q.name} />
        <View style={styles.tiles}>
          {months.map(month => (
            <MonthTile
              key={month.label}
              label={monthName(month.label)}
              status={month.st}
              big={month.st === 'u' ? '—' : pctText(month.pct)}
              width={month.st === 'u' ? 0 : (100 * month.pct) / 1.2}
              color={month.st === 'u' ? '#CFC9B6' : achievementBarColor(month.pct)}
              mark
              sub={
                month.st === 'u'
                  ? 'Target ' + INR(target)
                  : INR(month.ach) + ' of ' + INR(target)
              }
            />
          ))}
        </View>
        <SplitBar
          total={quarterTotal}
          parts={[
            ['Monthly target', q.ti, PART_COLORS.target],
            ['Product', q.pi, PART_COLORS.product],
            ['Consistency', q.ci, PART_COLORS.consistency],
          ]}
        />
      </Card>
      <MonthlyTargetCard q={q} target={target} />
      <ProductBasedCard q={q} />
      <ConsistencyCard q={q} target={target} />
      <Heading title="Month by month" sub="Tap a month to see the sales that earned" />
      {months.map((month, index) => (
        <MonthCard
          key={month.label}
          month={month}
          target={target}
          onPress={() => onSheetMonth(index)}
        />
      ))}
      <View style={styles.bonusBox}>
        <View style={styles.bonusHead}>
          <View style={styles.flex}>
            <AppText sm bold>
              Consistency bonus
            </AppText>
            <AppText sm muted>
              {q.cons.ok
                ? 'All 3 months at 100% or more'
                : q.cons.broken
                ? 'Not earned this quarter'
                : 'Added when December closes, if all 3 months reach 100%'}
            </AppText>
          </View>
          <AppText bold>{INR(q.ci)}</AppText>
        </View>
        <View style={styles.quarterTotal}>
          <AppText bold>Quarter total</AppText>
          <AppText bold style={styles.quarterTotalAmount}>
            {INR(quarterTotal)}
          </AppText>
        </View>
      </View>
      <ProductTable
        q={q}
        monthFilter={monthFilter}
        onMonthFilter={onMonthFilter}
        shown={shown}
        onShowMore={onShowMore}
      />
      <HowItIsCalculated target={target} />
      <MonthSheet
        month={openMonth}
        sales={openMonthSales}
        q={q}
        target={target}
        onClose={() => onSheetMonth(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(10)},
  backWrap: {marginBottom: vs(10), alignItems: 'flex-start'},
  backBtn: {
    paddingHorizontal: s(14),
    height: vs(40),
    borderRadius: ms(12),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    backgroundColor: '#fff',
    justifyContent: 'center',
  },
  person: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    marginBottom: vs(12),
  },
  avatar: {
    width: s(44),
    height: s(44),
    borderRadius: 99,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiles: {flexDirection: 'row', gap: ms(6)},
  bonusBox: {
    backgroundColor: '#F7F4EA',
    borderRadius: ms(14),
    padding: ms(12),
    marginBottom: vs(12),
  },
  bonusHead: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(10)},
  quarterTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: vs(10),
    paddingTop: vs(10),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  quarterTotalAmount: {fontSize: fs(17)},
});
