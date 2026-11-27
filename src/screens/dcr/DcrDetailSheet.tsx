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
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {
  ClientInfo,
  WEEKDAYS,
  blankCalls,
  formatDate,
  namedCalls,
  placeKey,
  repeatPlaces,
  stageTone,
  toDate,
} from './dcrHelpers';

type Props = {
  report: any | null;
  onClose: () => void;
  /** Stage and before / after account visit counts for a call location. */
  infoFor: (call: string) => ClientInfo;
};

/** One report in full: totals, warnings and every call with its client stage. */
export function DcrDetailSheet({report, onClose, infoFor}: Props) {
  const renderBody = () => {
    const calls = namedCalls(report);
    const repeats = repeatPlaces(report);
    const blanks = blankCalls(report);
    return (
      <>
        <AppText sm muted>
          {WEEKDAYS[toDate(report.date).getDay()]} · {formatDate(report.date)}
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
              {repeats.size
                ? 'Same place visited more than once: ' +
                  [...repeats].join(', ') +
                  '. '
                : ''}
              {blanks ? blanks + ' call slot has no location.' : ''}
            </AppText>
          </Card>
        )}
        {report.calls.map((call: string, index: number) => {
          if (!call.trim()) {
            return (
              <AppText key={index} sm muted style={styles.blank}>
                {index + 1}. No location recorded
              </AppText>
            );
          }
          const info = infoFor(call);
          return (
            <View key={index} style={styles.callRow}>
              <View style={styles.callHead}>
                <AppText bold style={styles.flex}>
                  {index + 1}. {call}
                </AppText>
                <Pill
                  label={info.st || 'Not mapped'}
                  tone={stageTone(info.st)}
                />
              </View>
              <AppText sm muted>
                {info.since
                  ? `before ${info.b} / after ${info.a}`
                  : `visits ${info.b}`}
              </AppText>
            </View>
          );
        })}
      </>
    );
  };

  return (
    <Sheet
      visible={!!report}
      onClose={onClose}
      title={report ? report.emp : ''}
      footer={<Button variant="outline" title="Close" onPress={onClose} />}>
      {report && renderBody()}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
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
