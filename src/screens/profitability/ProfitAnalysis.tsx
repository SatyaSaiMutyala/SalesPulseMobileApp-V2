import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill, SectionHeader} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {money, ProfitAnalysisData} from './profitCalc';
import {CONCENTRATION_COLORS, PROFIT_STATUS_TONE} from './profitabilityData';

function BarRow({
  name,
  widthPct,
  value,
  color,
  negative,
}: {
  name: string;
  widthPct: number;
  value: string;
  color: string;
  negative?: boolean;
}) {
  return (
    <View style={styles.barRow}>
      <View style={styles.spread}>
        <AppText sm>{name}</AppText>
        <AppText sm bold color={negative ? colors.bad : colors.ink}>
          {value}
        </AppText>
      </View>
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            {backgroundColor: color, width: `${widthPct}%`},
          ]}
        />
      </View>
    </View>
  );
}

/** Top contributors, loss leaders, volume concentration and recommendations. */
export default function ProfitAnalysis({
  data,
  revenue,
}: {
  data: ProfitAnalysisData;
  revenue: number;
}) {
  const {
    topProfit,
    topProfitMax,
    lossLeaders,
    lossMax,
    topRevenue,
    concentration,
    recommendations,
  } = data;
  return (
    <>
      <SectionHeader title="Profitability analysis" />
      <Card>
        <AppText bold style={styles.mb8}>
          Top profit contributors
        </AppText>
        {topProfit.map(row => (
          <BarRow
            key={row.code}
            name={row.name}
            widthPct={(Math.max(row.pro, 0) / topProfitMax) * 100}
            value={money(row.pro)}
            color="#2A6A4E"
          />
        ))}
      </Card>
      <Card>
        <AppText bold style={styles.mb8}>
          Loss leaders
        </AppText>
        {lossLeaders.length ? (
          lossLeaders
            .slice(0, 6)
            .map(row => (
              <BarRow
                key={row.code}
                name={row.name}
                widthPct={(-row.pro / lossMax) * 100}
                value={money(row.pro)}
                color="#C0392B"
                negative
              />
            ))
        ) : (
          <AppText sm color={colors.ok}>
            No test is sold below cost to this customer.
          </AppText>
        )}
      </Card>
      <Card>
        <AppText bold>Volume concentration</AppText>
        <AppText xl>{Math.round(100 * concentration)}%</AppText>
        <AppText sm muted style={styles.mb8}>
          of revenue comes from the top five tests
        </AppText>
        <View style={styles.stack}>
          {topRevenue.map((row, index) => (
            <View
              key={row.code}
              style={{
                width: `${(row.rev / revenue) * 100}%`,
                backgroundColor: CONCENTRATION_COLORS[index],
              }}
            />
          ))}
        </View>
        {topRevenue.map((row, index) => (
          <View key={row.code} style={styles.legendRow}>
            <View
              style={[
                styles.legendDot,
                {backgroundColor: CONCENTRATION_COLORS[index]},
              ]}
            />
            <AppText sm>
              <AppText sm bold>
                {row.name}
              </AppText>{' '}
              {((row.rev / revenue) * 100).toFixed(0)}%
            </AppText>
          </View>
        ))}
      </Card>
      <SectionHeader title="Strategic recommendations" />
      <Card>
        {recommendations.map(([status, heading, body], index) => (
          <View
            key={index}
            style={[styles.recRow, {borderTopWidth: index ? 1 : 0}]}>
            <Pill
              label={status === 'r' ? 'Act now' : status === 'w' ? 'Watch' : 'Good'}
              tone={PROFIT_STATUS_TONE[status]}
            />
            <AppText bold sm style={styles.mt4}>
              {heading}
            </AppText>
            <AppText sm muted>
              {body}
            </AppText>
          </View>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  mb8: {marginBottom: vs(8)},
  mt4: {marginTop: vs(4)},
  spread: {flexDirection: 'row', justifyContent: 'space-between'},
  barRow: {marginBottom: vs(7)},
  barTrack: {
    height: vs(7),
    borderRadius: ms(4),
    backgroundColor: colors.line,
  },
  barFill: {height: vs(7), borderRadius: ms(4)},
  stack: {
    flexDirection: 'row',
    height: vs(14),
    borderRadius: ms(7),
    overflow: 'hidden',
    backgroundColor: '#E9EEEA',
    marginBottom: vs(8),
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    paddingVertical: vs(2),
  },
  legendDot: {width: s(10), height: s(10), borderRadius: ms(3)},
  recRow: {paddingVertical: vs(8), borderColor: colors.line},
});
