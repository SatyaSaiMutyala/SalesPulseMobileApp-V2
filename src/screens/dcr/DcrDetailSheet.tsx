import React from 'react';
import {StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  Grid,
  Kpi,
  Pill,
  Sheet,
  Skeleton,
} from '../../components/ui';
import {useDcrReportQuery} from '../../features/dcr/dcrApi';
import type {DcrReport, Visit} from '../../features/dcr/dcrApi';
import {t12} from '../../services/visits';
import {colors, ms, vs} from '../../theme';
import {
  WEEKDAYS,
  blankCalls,
  formatDate,
  namedCalls,
  placeKey,
  repeatPlaces,
  toDate,
} from './dcrHelpers';

type Props = {
  report: DcrReport | null;
  onClose: () => void;
};

const statusOf = (visit: Visit): [string, 'ok' | 'warn' | 'blue' | 'neutral'] =>
  visit.st === 'done'
    ? ['Completed', 'ok']
    : visit.st === 'out'
    ? ['Notes pending', 'warn']
    : visit.st === 'in'
    ? ['In meeting', 'blue']
    : ['Planned', 'neutral'];

/** One report in full: totals, warnings and every call with its times and flags. */
export function DcrDetailSheet({report, onClose}: Props) {
  // The list carries only the place names; the visits come with the report itself.
  const {data: full, isFetching} = useDcrReportQuery(report?.id || 0, {skip: !report});
  const visits = full && report && full.id === report.id ? full.visits || [] : [];

  const renderBody = (shown: DcrReport) => {
    const calls = namedCalls(shown);
    const repeats = repeatPlaces(shown);
    const blanks = blankCalls(shown);
    return (
      <>
        <AppText sm muted>
          {`${WEEKDAYS[toDate(shown.date).getDay()]} · ${formatDate(shown.date)} · ${shown.hq}`}
        </AppText>
        <Grid>
          <Kpi label="Calls made" value={String(calls.length)} tint={0} />
          <Kpi
            label="vs target 8"
            value={Math.round((calls.length / 8) * 100) + '%'}
            tint={1}
          />
          <Kpi
            label="Unique places"
            value={String(new Set(calls.map(placeKey)).size)}
            tint={2}
          />
        </Grid>
        {(repeats.size > 0 || blanks > 0) && (
          <Card tint={1}>
            <AppText sm>
              {(repeats.size ? 'Same place visited more than once: ' + [...repeats].join(', ') + '. ' : '') +
                (blanks ? `${blanks} call slot${blanks > 1 ? 's have' : ' has'} no location.` : '')}
            </AppText>
          </Card>
        )}
        {shown.calls.map((call, index) => {
          if (!call.trim()) {
            return (
              <AppText key={index} sm muted style={styles.blank}>
                {`${index + 1}. No location recorded`}
              </AppText>
            );
          }
          const visit = visits[index];
          const [label, tone] = visit ? statusOf(visit) : ['', 'neutral' as const];
          return (
            <View key={index} style={styles.callRow}>
              <View style={styles.callHead}>
                <AppText bold style={styles.flex}>
                  {`${index + 1}. ${call}`}
                </AppText>
                {!!label && <Pill label={label} tone={tone} />}
              </View>
              {visit && (
                <AppText sm muted>
                  {visit.in
                    ? 'In ' + t12(visit.in.t) + (visit.out ? ' → Out ' + t12(visit.out.t) + ' · ' + visit.out.mins + ' min' : '')
                    : 'No check-in recorded'}
                  {visit.pur ? ' · ' + visit.pur : ''}
                  {visit.res ? ' · ' + visit.res : ''}
                </AppText>
              )}
              {!!visit && visit.flags.length > 0 && (
                <AppText sm bold color={colors.warn} style={styles.flags}>
                  {'⚠ ' + visit.flags.join(' · ')}
                </AppText>
              )}
            </View>
          );
        })}
        {isFetching && !visits.length && <Skeleton kind="lines" count={3} />}
      </>
    );
  };

  return (
    <Sheet
      visible={!!report}
      onClose={onClose}
      title={report ? report.emp : ''}
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {report && renderBody(report)}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  loading: {paddingVertical: vs(20)},
  flags: {marginTop: vs(2)},
  blank: {paddingVertical: vs(6)},
  callRow: {
    paddingVertical: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  callHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
});
