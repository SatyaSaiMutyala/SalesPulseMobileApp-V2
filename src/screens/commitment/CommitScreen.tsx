import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Card,
  Grid,
  Icon,
  Kpi,
  Screen,
  SectionHeader,
  Segmented,
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import CommitFilterSheet from './CommitFilterSheet';
import {
  BusinessValueCard,
  CommitmentHistoryCard,
  RecommendationsCard,
  VolumeCommitmentCard,
} from './CommitmentCards';
import {
  buildCommitments,
  buildRecommendations,
  historyFor,
  money,
  periodDays,
  periodLabel,
  periodRange,
  valueTotals,
  ValueCommitment,
  VolumeCommitment,
} from './commitmentCalc';
import {
  COMMITMENT_CUSTOMERS,
  COMMITMENT_PERIODS,
  CommitStatus,
  DEFAULT_FROM,
  DEFAULT_TO,
} from './commitmentData';

export default function CommitScreen() {
  const navigation = useNavigation<any>();
  const [kind, setKind] = useState('all');
  const [mode, setMode] = useState('m');
  const [periodIndex, setPeriodIndex] = useState(0);
  const [from, setFrom] = useState(DEFAULT_FROM);
  const [to, setTo] = useState(DEFAULT_TO);
  const [toleranceText, setToleranceText] = useState('90');
  const [customer, setCustomer] = useState('all');
  const [empty, setEmpty] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const tolerancePct = Math.min(100, Math.max(1, +toleranceText || 90));
  const tolerance = tolerancePct / 100;

  // Custom mode has no range of its own, so the dates stay as typed.
  const applyPeriod = (nextMode: string, index: number) => {
    const range = periodRange(
      nextMode,
      COMMITMENT_PERIODS[index][0],
      COMMITMENT_PERIODS[index][1],
    );
    if (range) {
      setFrom(range[0]);
      setTo(range[1]);
    }
  };

  const days = periodDays(from, to);
  const customers = empty
    ? []
    : customer === 'all'
    ? COMMITMENT_CUSTOMERS
    : COMMITMENT_CUSTOMERS.filter(c => c.id === +customer);
  const {volume, value} = buildCommitments(customers, days, tolerance);

  const tracked: (VolumeCommitment | ValueCommitment)[] = [];
  if (kind !== 'val') {
    tracked.push(...volume);
  }
  if (kind !== 'vol') {
    tracked.push(...value);
  }
  const countOf = (status: CommitStatus) =>
    tracked.filter(row => row.status === status).length;
  const nothingTracked = !tracked.length;
  const discountGiven = volume.reduce((sum, row) => sum + row.discount, 0);
  const allCustomers = customer === 'all';
  const totals = valueTotals(value, tolerance);
  const history = historyFor(customer, value.length > 0);
  const recommendations = buildRecommendations(kind, volume, value, days.left);
  const currentPeriod = periodLabel(COMMITMENT_PERIODS[periodIndex]);
  const selectedCustomer = COMMITMENT_CUSTOMERS.find(c => c.id === +customer);

  const summary: [string, string][] = [
    ['Period elapsed', `${days.elapsed} / ${days.total} days`],
    ['Day basis', 'Mon–Sat'],
    ['Data as of', empty ? '—' : '23 Nov'],
  ];

  return (
    <Screen
      title="Customer Commitment"
      subtitle={empty ? 'Data as of —' : 'Data as of 23 Nov 2026'}
      back
      onBack={() => navigation.goBack()}>
      <Pressable onPress={() => setFiltersOpen(true)}>
        <Card style={styles.pad12}>
          <AppText mono sm muted bold>
            PERIOD · CUSTOMER · TOLERANCE
          </AppText>
          <View style={styles.spread}>
            <AppText bold sm style={styles.flex}>
              {from} to {to} ·{' '}
              {allCustomers ? 'All customers' : selectedCustomer?.name} ·{' '}
              {tolerancePct}%
            </AppText>
            <Icon name="options" size={20} />
          </View>
          <AppText sm muted>
            {empty ? 0 : COMMITMENT_CUSTOMERS.length} customers ·{' '}
            {empty
              ? 0
              : COMMITMENT_CUSTOMERS.reduce(
                  (sum, c) => sum + c.tests.length + (c.business ? 1 : 0),
                  0,
                )}{' '}
            commitments
          </AppText>
        </Card>
      </Pressable>

      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          {key: 'all', label: 'All'},
          {key: 'vol', label: 'Test volume'},
          {key: 'val', label: 'Business value'},
        ]}
      />
      <Segmented
        value={mode}
        onChange={next => {
          setMode(next);
          applyPeriod(next, periodIndex);
        }}
        options={[
          {key: 'm', label: 'Monthly'},
          {key: 'q', label: 'Quarterly'},
          {key: 'h', label: 'Half-yearly'},
          {key: 'y', label: 'Yearly'},
          {key: 'c', label: 'Custom'},
        ]}
      />

      <Card tint={nothingTracked ? 1 : 0}>
        <AppText bold lg>
          {nothingTracked
            ? 'No commitments yet'
            : countOf('g') + ' of ' + tracked.length + ' commitments on track'}
        </AppText>
        <AppText sm muted>
          {nothingTracked
            ? 'Approve a special price in Pricing Requests to start tracking'
            : countOf('r') + ' below pace · ' + countOf('w') + ' on watch'}
        </AppText>
        <View style={styles.summaryRow}>
          {summary.map(([label, text]) => (
            <View key={label} style={styles.flex}>
              <AppText sm muted>
                {label}
              </AppText>
              <AppText sm bold>
                {text}
              </AppText>
            </View>
          ))}
        </View>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              {
                width: `${days.total ? (days.elapsed / days.total) * 100 : 0}%`,
              },
            ]}
          />
        </View>
      </Card>

      <Grid>
        <Kpi
          label="Commitments tracked"
          value={String(tracked.length)}
          sub={`${volume.length} test-volume · ${value.length} business-value`}
          tint={0}
        />
        <Kpi
          label="On track"
          value={String(countOf('g'))}
          sub="projected ≥ 100%"
          tint={0}
        />
        <Kpi
          label="Watch"
          value={String(countOf('w'))}
          sub={`projected ${tolerancePct}–99%`}
          tint={1}
        />
        <Kpi
          label="Below pace"
          value={String(countOf('r'))}
          sub={`projected < ${tolerancePct}%`}
          tint={3}
        />
        <Kpi
          label="Discount given to date"
          value={money(discountGiven)}
          sub="(L2L − special) × actual volume"
          tint={2}
        />
        <Kpi
          label="Days left to act"
          value={String(days.left)}
          sub={'working days in ' + currentPeriod}
          tint={1}
        />
      </Grid>

      {kind !== 'val' && (
        <>
          <SectionHeader title="Test-volume commitments" />
          {volume.length ? (
            volume.map((item, index) => (
              <VolumeCommitmentCard
                key={index}
                item={item}
                showCustomer={allCustomers}
              />
            ))
          ) : (
            <Card>
              <AppText sm muted>
                No test-volume commitments for{' '}
                {empty ? 'this selection' : 'this customer'} yet.
              </AppText>
            </Card>
          )}
        </>
      )}

      {kind !== 'vol' && (
        <>
          <SectionHeader title="Business-value commitment" />
          <BusinessValueCard
            totals={totals}
            hasCommitments={value.length > 0}
            tolerancePct={tolerancePct}
            empty={empty}
          />
          <SectionHeader title="Commitment history" />
          <CommitmentHistoryCard history={history} tolerancePct={tolerancePct} />
        </>
      )}

      <SectionHeader title="Strategic recommendations" />
      <RecommendationsCard items={recommendations} />

      <Pressable onPress={() => setEmpty(!empty)}>
        <AppText sm bold color={colors.green} style={styles.toggle}>
          {empty ? 'Show the sample commitments' : 'See the empty state'}
        </AppText>
      </Pressable>

      <CommitFilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        onClear={() => {
          setCustomer('all');
          setToleranceText('90');
          setMode('m');
          setPeriodIndex(0);
          applyPeriod('m', 0);
        }}
        periodLabel={currentPeriod}
        onPeriodIndex={index => {
          setPeriodIndex(index);
          applyPeriod(mode, index);
        }}
        from={from}
        onFrom={text => {
          setFrom(text);
          setMode('c');
        }}
        to={to}
        onTo={text => {
          setTo(text);
          setMode('c');
        }}
        tolerance={toleranceText}
        onTolerance={setToleranceText}
        customer={customer}
        onCustomer={setCustomer}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  spread: {flexDirection: 'row', justifyContent: 'space-between'},
  summaryRow: {flexDirection: 'row', gap: ms(10), marginTop: vs(8)},
  track: {
    height: vs(6),
    borderRadius: ms(3),
    backgroundColor: colors.line,
    marginTop: vs(8),
  },
  fill: {
    height: vs(6),
    borderRadius: ms(3),
    backgroundColor: colors.green,
  },
  toggle: {textAlign: 'center', marginVertical: vs(8)},
});
