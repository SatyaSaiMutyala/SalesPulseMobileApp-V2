import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../../components/ui';
import {colors, ms, vs} from '../../../theme';
import {
  CURRENT_FY,
  CardHeader,
  Cell,
  FyChips,
  NoFigures,
  SectionProps,
  SubHeader,
  fyLabel,
  rupees,
} from './helpers';

type Props = SectionProps & {fy: number; setFy: (fy: number) => void};

const AGE_BUCKETS = [
  '0 to 30 days',
  '31 to 60 days',
  '61 to 90 days',
  'Over 90 days',
];

/**
 * "Ledger" tab.
 * `record.led[]` = {fy, inv, rec, out, od, adv, last, ag: [4 ageing buckets],
 *   rows: [date, description, debit, credit, running balance, unpaid flag][]}
 */
export function LedgerSection({lead, record, fy, setFy}: Props) {
  if (!record) {
    return <NoFigures />;
  }
  const year = record.led.find((y: any) => y.fy === fy);
  const pay: string = lead.pay || 'CA';
  const creditLimit = +lead.cl || 0;
  const creditUsedPct =
    pay === 'CR' && creditLimit
      ? Math.min(100, Math.round((year.out / creditLimit) * 100))
      : 0;
  const oldestPeak = Math.max(1, ...year.ag);
  // Past years are reported as they stood at year end.
  const asOf = fy === CURRENT_FY ? 'now' : 'at 31 Mar ' + (fy + 1);

  return (
    <Card>
      <CardHeader
        title="Ledger"
        subtitle="Invoices, payments and what is outstanding in the financial year chosen"
        right={<Pill label="SAMPLE FIGURES" tone="warn" />}
      />
      <FyChips value={fy} onChange={setFy} />
      <View style={styles.wrapRow}>
        <Cell label={'Invoiced in ' + fyLabel(fy)} value={rupees(year.inv)} />
        <Cell label={'Received in ' + fyLabel(fy)} value={rupees(year.rec)} />
        {pay === 'CR' ? (
          <>
            <Cell label={'Outstanding ' + asOf} value={rupees(year.out)} />
            <Cell label={'Overdue ' + asOf} value={rupees(year.od)} />
            <Cell label="Credit limit" value={rupees(creditLimit)} />
            <Cell label="Last payment" value={year.last} />
          </>
        ) : pay === 'PP' ? (
          <>
            <Cell label={'Advance balance ' + asOf} value={rupees(year.adv)} />
            <Cell label="Payment option" value="Prepaid" />
            <Cell label="Last top-up" value={year.last} />
          </>
        ) : (
          <>
            <Cell label="Outstanding" value={rupees(0)} />
            <Cell label="Payment option" value="Cash, paid at billing" />
            <Cell label="Last receipt" value={year.last} />
          </>
        )}
      </View>

      {pay === 'CR' && (
        <>
          <SubHeader
            title={'Credit used ' + asOf}
            right={creditUsedPct + '% of limit'}
          />
          <View style={styles.creditTrack}>
            <View
              style={[
                styles.creditFill,
                {
                  width: `${creditUsedPct}%`,
                  backgroundColor:
                    creditUsedPct >= 90
                      ? colors.bad
                      : creditUsedPct >= 70
                      ? colors.gold
                      : colors.green,
                },
              ]}
            />
          </View>
          <SubHeader title={'Ageing of unpaid invoices ' + asOf} />
          {year.ag.map((amount: number, bucket: number) => (
            <View key={bucket} style={styles.age}>
              <View style={styles.between}>
                <AppText sm>{AGE_BUCKETS[bucket]}</AppText>
                <AppText
                  sm
                  bold
                  color={bucket > 0 && amount ? colors.bad : colors.ink}>
                  {rupees(amount)}
                </AppText>
              </View>
              <View style={styles.ageTrack}>
                <View
                  style={[
                    styles.ageFill,
                    {
                      backgroundColor: bucket ? colors.bad : colors.green,
                      width: `${Math.round((amount / oldestPeak) * 100)}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </>
      )}

      <SubHeader
        title="Entries"
        right={year.rows.length + ' in ' + fyLabel(fy)}
      />
      {year.rows.length ? (
        <>
          {year.rows.map((row: any, index: number) => (
            <View
              key={index}
              style={[styles.entry, {borderTopWidth: index ? 1 : 0}]}>
              <View style={styles.flex}>
                <AppText sm bold>
                  {row[1]}
                  {row[5] ? (
                    <AppText sm bold color={colors.bad}>
                      {'  UNPAID'}
                    </AppText>
                  ) : null}
                </AppText>
                <AppText sm muted>
                  {row[0]}
                </AppText>
              </View>
              <View style={styles.alignEnd}>
                <AppText sm color={row[2] ? colors.ink : colors.ok}>
                  {row[2] ? 'Dr ' + rupees(row[2]) : 'Cr ' + rupees(row[3])}
                </AppText>
                <AppText sm bold>
                  Bal {row[4] < 0 ? rupees(-row[4]) + ' Cr' : rupees(row[4])}
                </AppText>
              </View>
            </View>
          ))}
          <AppText sm muted style={styles.note}>
            Balances run from zero at the start of the financial year.
          </AppText>
        </>
      ) : (
        <AppText sm muted>
          No ledger entries in this financial year.
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  alignEnd: {alignItems: 'flex-end'},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  creditTrack: {
    height: vs(10),
    borderRadius: 99,
    backgroundColor: colors.line,
  },
  creditFill: {height: vs(10), borderRadius: 99},
  age: {marginBottom: vs(6)},
  ageTrack: {height: 5, borderRadius: 3, backgroundColor: colors.line},
  ageFill: {height: 5, borderRadius: 3},
  entry: {
    flexDirection: 'row',
    paddingVertical: vs(7),
    borderColor: colors.line,
    gap: ms(8),
  },
  note: {marginTop: vs(8)},
});
