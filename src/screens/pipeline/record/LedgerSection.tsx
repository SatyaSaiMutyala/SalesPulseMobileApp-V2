import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Skeleton} from '../../../components/ui';
import {useAccountLedgerQuery} from '../../../features/accounts/accountFiguresApi';
import {colors, ms, vs} from '../../../theme';
import {CardHeader, Cell, FyChips, SectionProps, SubHeader, fyLabel, rupees} from './helpers';

type Props = SectionProps & {fy: number; setFy: (fy: number) => void};

const AGE_BUCKETS = ['0 to 30 days', '31 to 60 days', '61 to 90 days', 'Over 90 days'];

/** Entries loaded at first, and added by each "Show more". */
const PAGE = 50;

/**
 * "Ledger" tab: invoices, payments and what is outstanding in a financial year.
 * The figures are the server's (features/accounts/accountFiguresApi.ts → accounts feed); the
 * totals are for the whole year, the entries come newest first, a page at a time.
 */
export function LedgerSection({lead, fy, setFy}: Props) {
  const [show, setShow] = useState(PAGE);
  useEffect(() => setShow(PAGE), [fy]);
  const {data: year, isFetching, isError, refetch} = useAccountLedgerQuery({leadNo: lead.id, fy, show});

  const body = () => {
    if (!year || (isFetching && year.fy !== fy)) {
      return isError ? (
        <>
          <AppText sm muted style={styles.gapBelow}>
            The ledger could not be loaded.
          </AppText>
          <Button small variant="outline" title="Try again" onPress={refetch} />
        </>
      ) : (
        <Skeleton kind="lines" count={6} />
      );
    }
    const pay = year.pay;
    // Company codes: PP postpaid (CR = the old code), PR prepaid, CA cash.
    const postpaid = pay === 'PP' || pay === 'CR';
    const creditUsedPct =
      postpaid && year.credit_limit ? Math.min(100, Math.round((year.outstanding / year.credit_limit) * 100)) : 0;
    const oldestPeak = Math.max(1, ...year.ageing);
    // Past years are reported as they stood at year end.
    const asOf = fy === year.current_fy ? 'now' : 'at ' + year.as_of;

    return (
      <>
        {!year.has_data && (
          <AppText sm muted style={styles.gapBelow}>
            No ledger entries have been received for this customer yet.
          </AppText>
        )}
        <View style={styles.wrapRow}>
          <Cell label={'Invoiced in ' + fyLabel(fy)} value={rupees(year.invoiced)} />
          <Cell label={'Received in ' + fyLabel(fy)} value={rupees(year.received)} />
          {postpaid ? (
            <>
              <Cell label={'Outstanding ' + asOf} value={rupees(year.outstanding)} />
              <Cell label={'Overdue ' + asOf} value={rupees(year.overdue)} />
              <Cell label="Credit limit" value={rupees(year.credit_limit)} />
              <Cell label="Last payment" value={year.last || '—'} />
            </>
          ) : pay === 'PR' ? (
            <>
              <Cell label={'Advance balance ' + asOf} value={rupees(year.advance)} />
              <Cell label="Payment option" value="Prepaid" />
              <Cell label="Last top-up" value={year.last || '—'} />
            </>
          ) : (
            <>
              <Cell label="Outstanding" value={rupees(0)} />
              <Cell label="Payment option" value="Cash, paid at billing" />
              <Cell label="Last receipt" value={year.last || '—'} />
            </>
          )}
        </View>

        {postpaid && (
          <>
            <SubHeader title={'Credit used ' + asOf} right={creditUsedPct + '% of limit'} />
            <View style={styles.creditTrack}>
              <View
                style={[
                  styles.creditFill,
                  {
                    width: `${creditUsedPct}%`,
                    backgroundColor: creditUsedPct >= 90 ? colors.bad : creditUsedPct >= 70 ? colors.gold : colors.green,
                  },
                ]}
              />
            </View>
            <SubHeader title={'Ageing of unpaid invoices ' + asOf} />
            {year.ageing.map((amount, bucket) => (
              <View key={bucket} style={styles.age}>
                <View style={styles.between}>
                  <AppText sm>{AGE_BUCKETS[bucket]}</AppText>
                  <AppText sm bold color={bucket > 0 && amount ? colors.bad : colors.ink}>
                    {rupees(amount)}
                  </AppText>
                </View>
                <View style={styles.ageTrack}>
                  <View
                    style={[
                      styles.ageFill,
                      {backgroundColor: bucket ? colors.bad : colors.green, width: `${Math.round((amount / oldestPeak) * 100)}%`},
                    ]}
                  />
                </View>
              </View>
            ))}
          </>
        )}

        <SubHeader title="Entries" right={year.entries + ' in ' + fyLabel(fy)} />
        {year.rows.length ? (
          <>
            {year.rows.map((row, index) => (
              <View key={row.id} style={[styles.entry, index > 0 && styles.entryLine]}>
                <View style={styles.flex}>
                  <AppText sm bold>
                    {row.doc}
                    {row.unpaid ? (
                      <AppText sm bold color={colors.bad}>
                        {'  UNPAID'}
                      </AppText>
                    ) : null}
                  </AppText>
                  <AppText sm muted>
                    {row.d}
                  </AppText>
                </View>
                <View style={styles.alignEnd}>
                  <AppText sm color={row.dr ? colors.ink : colors.ok}>
                    {row.dr ? 'Dr ' + rupees(row.dr) : 'Cr ' + rupees(row.cr)}
                  </AppText>
                  <AppText sm bold>
                    {'Bal ' + (row.bal < 0 ? rupees(-row.bal) + ' Cr' : rupees(row.bal))}
                  </AppText>
                </View>
              </View>
            ))}
            {year.has_more && (
              <View style={styles.more}>
                <Button small variant="outline" title="Show more" loading={isFetching} onPress={() => setShow(show + PAGE)} />
              </View>
            )}
            <AppText sm muted style={styles.note}>
              Balances run from zero at the start of the financial year.
            </AppText>
          </>
        ) : (
          <AppText sm muted>
            No ledger entries in this financial year.
          </AppText>
        )}
      </>
    );
  };

  return (
    <Card>
      <CardHeader title="Ledger" subtitle="Invoices, payments and what is outstanding in the financial year chosen" />
      <FyChips value={fy} onChange={setFy} />
      {body()}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  gapBelow: {marginBottom: vs(8)},
  alignEnd: {alignItems: 'flex-end'},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  creditTrack: {height: vs(10), borderRadius: 99, backgroundColor: colors.line},
  creditFill: {height: vs(10), borderRadius: 99},
  age: {marginBottom: vs(6)},
  ageTrack: {height: 5, borderRadius: 3, backgroundColor: colors.line},
  ageFill: {height: 5, borderRadius: 3},
  entry: {flexDirection: 'row', paddingVertical: vs(7), gap: ms(8)},
  entryLine: {borderTopWidth: 1, borderColor: colors.line},
  more: {marginTop: vs(8)},
  note: {marginTop: vs(8)},
});
