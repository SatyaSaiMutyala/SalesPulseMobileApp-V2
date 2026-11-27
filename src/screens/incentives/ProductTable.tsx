import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {INR} from '../../utils/format';
import {MONTH_ABBR, monthName} from './incentiveHelpers';
import {FilterChip, Heading} from './IncentiveParts';

/** One matched sale: date · test code, incentive, test name, client · qty · gross. */
export function TransactionRow({sale, index, q}: {sale: any; index: number; q: any}) {
  return (
    <View style={[styles.row, {borderTopWidth: index ? 1 : 0}]}>
      <View style={styles.spread}>
        <AppText sm bold>
          {String(sale.day).padStart(2, '0')} {MONTH_ABBR[q.months[sale.m][1]]} ·{' '}
          <AppText sm mono>
            {sale.code}
          </AppText>
        </AppText>
        <AppText sm bold color="#6B4FB8">
          {INR(sale.inc)}
        </AppText>
      </View>
      <AppText sm>{sale.name}</AppText>
      <AppText sm muted>
        {sale.cl} · qty {sale.qty} · gross {INR(sale.gross)}
      </AppText>
    </View>
  );
}

type Props = {
  q: any;
  /** 'all' or a month index as a string. */
  monthFilter: string;
  onMonthFilter: (key: string) => void;
  shown: number;
  onShowMore: () => void;
};

/** "Earning transactions": product-rule sales with a month filter and paging. */
export default function ProductTable({q, monthFilter, onMonthFilter, shown, onShowMore}: Props) {
  const months: any[] = q.mm;
  const sales: any[] = q.tx.filter(
    (sale: any) => monthFilter === 'all' || String(sale.m) === monthFilter,
  );
  const filters: string[][] = [
    ['all', 'All months'],
    ...months
      .map((month, index) => [String(index), monthName(month.label)])
      .filter((_, index) => months[index].st !== 'u'),
  ];
  return (
    <>
      <Heading title="Earning transactions" sub="Sales that matched a product rule" />
      <View style={styles.filters}>
        {filters.map(([key, label]) => (
          <FilterChip
            key={key}
            label={label}
            active={monthFilter === key}
            onPress={() => onMonthFilter(key)}
          />
        ))}
      </View>
      <Card style={styles.card}>
        {sales.length ? (
          sales
            .slice(0, shown)
            .map((sale, index) => <TransactionRow key={index} sale={sale} index={index} q={q} />)
        ) : (
          <AppText sm muted style={styles.empty}>
            No matched sales yet.
          </AppText>
        )}
        {sales.length > shown && (
          <View style={styles.more}>
            <Button
              variant="outline"
              title={`Show more (${sales.length - shown} left)`}
              onPress={onShowMore}
            />
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  row: {paddingVertical: vs(8), borderColor: colors.line},
  spread: {flexDirection: 'row', justifyContent: 'space-between'},
  filters: {flexDirection: 'row', gap: ms(6), marginBottom: vs(8)},
  card: {padding: ms(12)},
  empty: {textAlign: 'center', padding: ms(14)},
  more: {marginTop: vs(10)},
});
