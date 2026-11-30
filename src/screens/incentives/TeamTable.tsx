import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, SearchBar} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import {
  achievementChipColors,
  EMPLOYEES,
  initials,
  monthName,
  PART_COLORS,
  pctText,
  QUARTER_LABELS,
  QUARTER_MONTH_STATUS,
  QuarterKey,
  SORT_OPTIONS,
  SortKey,
} from './incentiveHelpers';
import {Chip, FilterChip, Heading, HeroCard, MonthTile, SplitBar, StatusChip} from './IncentiveParts';

type Props = {
  quarter: QuarterKey;
  quarterTabs: React.ReactNode;
  search: string;
  onSearch: (text: string) => void;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  onOpenPerson: (index: number) => void;
};

/** Management view: quarter headline, "The team this quarter" and the sales-person table. */
export default function TeamTable({
  quarter,
  quarterTabs,
  search,
  onSearch,
  sort,
  onSort,
  onOpenPerson,
}: Props) {
  const isPaidQuarter = quarter === 'q2';
  const rows = EMPLOYEES.map(emp => ({emp, q: emp.q[quarter]}));
  const total = rows.reduce((sum, row) => sum + row.q.total, 0);
  const targetTotal = rows.reduce((sum, row) => sum + row.q.ti, 0);
  const productTotal = rows.reduce((sum, row) => sum + row.q.pi, 0);
  const consistencyTotal = rows.reduce((sum, row) => sum + row.q.ci, 0);
  const inPlayCount = rows.filter(row => !row.q.cons.ok && !row.q.cons.broken).length;
  const earnedCount = rows.filter(row => row.q.cons.ok).length;

  const needle = search.toLowerCase();
  const visible = rows
    .filter(
      row =>
        !needle ||
        (row.emp.n + ' ' + row.emp.code + ' ' + row.emp.des).toLowerCase().includes(needle),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.emp.n.localeCompare(b.emp.n)
        : // "cons" sorts by bonus first and falls back to total when the bonuses tie
          (sort === 'cons' && b.q.ci - a.q.ci) || b.q.total - a.q.total,
    );
  const monthLabels: string[] = rows[0].q.mm.map((month: any) => monthName(month.label));

  return (
    <>
      <AppText sm muted style={styles.intro}>
        Three ways to earn: monthly target, product sales and quarter-long consistency.
        Everything is paid together, once a quarter.
      </AppText>
      {quarterTabs}
      <HeroCard
        label={isPaidQuarter ? 'Paid out for this quarter' : 'Earned so far this quarter'}
        value={INR(total)}
        sub={
          EMPLOYEES.length +
          ' sales persons · ' +
          (isPaidQuarter
            ? earnedCount + ' earned the consistency bonus'
            : inPlayCount + ' still in the running for the consistency bonus')
        }
        pay={
          isPaidQuarter
            ? ['Paid with the quarter close.', 'One payment per person.']
            : ['One payment, once a quarter.', 'Added up after 31 Dec 2026 and paid together.']
        }
      />
      <Card>
        <Heading title="The team this quarter" sub={QUARTER_LABELS[quarter]} />
        <View style={styles.tiles}>
          {monthLabels.map((label, index) => {
            const status = QUARTER_MONTH_STATUS[quarter][index];
            const reached = rows.filter(row => row.q.mm[index].pct >= 1).length;
            return (
              <MonthTile
                key={label}
                label={label}
                status={status}
                big={status === 'u' ? '—' : reached + ' of ' + EMPLOYEES.length}
                width={status === 'u' ? 0 : (reached / EMPLOYEES.length) * 100}
                color="#2E9E6B"
                sub={
                  status === 'u'
                    ? 'Not started'
                    : status === 'l'
                    ? 'on pace for 100% so far'
                    : 'reached 100% of target'
                }
              />
            );
          })}
        </View>
        <SplitBar
          total={total}
          parts={[
            ['Monthly target', targetTotal, PART_COLORS.target],
            ['Product', productTotal, PART_COLORS.product],
            ['Consistency', consistencyTotal, PART_COLORS.consistency],
          ]}
        />
      </Card>
      <Heading title="Sales persons" sub="Tap a person to see their incentives" />
      <SearchBar
        value={search}
        onChangeText={onSearch}
        placeholder="Search name, code or designation"
      />
      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sortScroll}
        contentContainerStyle={styles.sortContent}>
        {SORT_OPTIONS.map(([key, label]) => (
          <FilterChip key={key} label={label} active={sort === key} onPress={() => onSort(key)} />
        ))}
      </ScrollView>
      {visible.length ? (
        visible.map(({emp, q}) => (
          <Card
            key={emp.code}
            onPress={() => onOpenPerson(EMPLOYEES.indexOf(emp))}
            style={styles.personCard}>
            <View style={styles.personHead}>
              <View style={styles.avatar}>
                <AppText bold color="#fff">
                  {initials(emp.n)}
                </AppText>
              </View>
              <View style={styles.flex}>
                <AppText bold>{emp.n}</AppText>
                <AppText sm muted>
                  {emp.code}
                  {emp.des ? ' · ' + emp.des : ''}
                </AppText>
              </View>
              <Icon name="chevron-forward" size={20} color={colors.mute} />
            </View>
            <View style={styles.monthsRow}>
              {q.mm.map((month: any) => (
                <View key={month.label} style={styles.flex}>
                  <AppText mono sm muted style={styles.capLabelGap3}>
                    {monthName(month.label).toUpperCase()} ACHIEVED
                  </AppText>
                  {month.st === 'u' ? (
                    <AppText sm muted>
                      —
                    </AppText>
                  ) : (
                    <Chip
                      label={month.ach ? pctText(month.pct) : '0%'}
                      bg={achievementChipColors(month.pct)[0]}
                      fg={achievementChipColors(month.pct)[1]}
                    />
                  )}
                </View>
              ))}
            </View>
            <View style={styles.incentiveRow}>
              <View style={styles.flex}>
                <AppText mono sm muted style={styles.capLabel}>
                  TARGET INCENTIVE
                </AppText>
                <AppText sm bold>
                  {INR(q.ti)}
                </AppText>
              </View>
              <View style={styles.flex}>
                <AppText mono sm muted style={styles.capLabel}>
                  PRODUCT INCENTIVE
                </AppText>
                <AppText sm bold>
                  {INR(q.pi)}
                </AppText>
              </View>
              <View style={styles.flex}>
                <AppText mono sm muted style={styles.capLabelGap2}>
                  CONSISTENCY
                </AppText>
                <StatusChip
                  kind={q.cons.ok ? 'ok' : q.cons.broken ? 'no' : 'play'}
                  label={q.cons.ok ? 'Earned' : q.cons.broken ? 'Not earned' : 'In play'}
                />
                {q.ci > 0 && (
                  <AppText sm bold color={colors.ok} style={styles.bonusAmount}>
                    {INR(q.ci)}
                  </AppText>
                )}
              </View>
            </View>
            <View style={styles.totalRow}>
              <AppText mono sm muted bold>
                TOTAL
              </AppText>
              <AppText bold style={styles.totalAmount}>
                {INR(q.total)}
              </AppText>
            </View>
          </Card>
        ))
      ) : (
        <Card style={styles.emptyCard}>
          <AppText muted>No sales persons match.</AppText>
        </Card>
      )}
      {visible.length > 0 && (
        <View style={styles.footerBand}>
          <AppText bold color="#fff">
            Total — {visible.length} sales person{visible.length === 1 ? '' : 's'}
          </AppText>
          <View style={styles.footerRow}>
            {[
              ['Target incentive', INR(visible.reduce((sum, row) => sum + row.q.ti, 0))],
              ['Product incentive', INR(visible.reduce((sum, row) => sum + row.q.pi, 0))],
              ['Total', INR(visible.reduce((sum, row) => sum + row.q.total, 0))],
            ].map(([label, value]) => (
              <View key={label} style={styles.flex}>
                <AppText mono sm color="#B9DDD5" style={styles.capLabel}>
                  {label.toUpperCase()}
                </AppText>
                <AppText sm bold color="#fff">
                  {value}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(10)},
  tiles: {flexDirection: 'row', gap: ms(6)},
  sortScroll: {flexGrow: 0, marginBottom: vs(12)},
  sortContent: {gap: ms(6)},
  personCard: {padding: ms(14)},
  personHead: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  avatar: {
    width: s(42),
    height: s(42),
    borderRadius: 99,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthsRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(10)},
  capLabel: {fontSize: fs(10)},
  capLabelGap2: {fontSize: fs(10), marginBottom: vs(2)},
  capLabelGap3: {fontSize: fs(10), marginBottom: vs(3)},
  incentiveRow: {
    flexDirection: 'row',
    gap: ms(8),
    marginTop: vs(10),
    paddingTop: vs(10),
    borderTopWidth: 1,
    borderColor: colors.line,
    alignItems: 'flex-end',
  },
  bonusAmount: {fontSize: fs(12)},
  totalRow: {flexDirection: 'row', justifyContent: 'space-between', marginTop: vs(10)},
  totalAmount: {fontSize: fs(17)},
  emptyCard: {alignItems: 'center', padding: ms(26)},
  footerBand: {
    backgroundColor: colors.deep,
    borderRadius: ms(16),
    padding: ms(14),
    marginBottom: vs(12),
  },
  footerRow: {flexDirection: 'row', marginTop: vs(8)},
});
