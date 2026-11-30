import React, {useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Card,
  ChoiceChips,
  EmptyState,
  Screen,
  SearchBar,
  SectionHeader,
} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import ProfitAnalysis from './ProfitAnalysis';
import {ProfitTestCard, ProfitTotalsCard} from './ProfitTestCard';
import {
  analyse,
  buildProfitRows,
  filterAndSortRows,
  money,
  rowsToCsv,
  SortKey,
  summarise,
} from './profitCalc';
import {
  FINANCIAL_YEARS,
  LAB_COST_FACTOR,
  PROFIT_CUSTOMERS,
  ProfitCustomer,
} from './profitabilityData';

const FILTERS: [string, string][] = [
  ['all', 'All tests'],
  ['g', 'Profitable'],
  ['r', 'Loss-making'],
  ['w', 'Marginal <10%'],
  ['top', 'Top 10 by volume'],
];

const SORTS: [SortKey, string][] = [
  ['pro', 'Profit'],
  ['pct', 'Margin %'],
  ['rev', 'Revenue'],
  ['vol', 'Volume'],
  ['price', 'Price'],
  ['name', 'Name'],
  ['code', 'Code'],
];

function FilterChip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {backgroundColor: on ? colors.green : colors.white},
      ]}>
      <AppText sm bold color={on ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

export default function ProfitScreen() {
  const navigation = useNavigation<any>();
  const [customer, setCustomer] = useState<ProfitCustomer | null>(null);
  const [customerQuery, setCustomerQuery] = useState('');
  const [lab, setLab] = useState('Hyderabad');
  const [filter, setFilter] = useState('all');
  const [testQuery, setTestQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('pro');
  const [sortDir, setSortDir] = useState(-1);
  const [yearIndex, setYearIndex] = useState(0);
  const [yearLabel, yearFactor] = FINANCIAL_YEARS[yearIndex];

  if (!customer) {
    const matches = PROFIT_CUSTOMERS.filter(c =>
      (c.name + ' ' + c.code)
        .toLowerCase()
        .includes(customerQuery.trim().toLowerCase()),
    );
    return (
      <Screen
        title="Customer Profitability"
        subtitle="Test-level profit & loss"
        back
        onBack={() => navigation.goBack()}>
        <AppText sm muted style={styles.pickLabel}>
          Select customer
        </AppText>
        <SearchBar
          value={customerQuery}
          onChangeText={setCustomerQuery}
          placeholder="Type to search customer…"
        />
        {matches.length ? (
          matches.map((c, index) => (
            <Card
              key={c.id}
              tint={index}
              onPress={() => {
                setCustomer(c);
                setLab('Hyderabad');
                setFilter('all');
                setTestQuery('');
                setSortKey('pro');
                setSortDir(-1);
              }}
              style={styles.pad14}>
              <AppText bold>{c.name}</AppText>
              <AppText sm muted>
                {c.code}
              </AppText>
            </Card>
          ))
        ) : (
          <EmptyState text="No customer matches." />
        )}
        <ChoiceChips
          label="Financial year"
          value={yearLabel}
          onChange={option =>
            setYearIndex(FINANCIAL_YEARS.findIndex(year => year[0] === option))
          }
          options={FINANCIAL_YEARS.map(year => year[0])}
        />
      </Screen>
    );
  }

  const rows = buildProfitRows(customer, lab, yearFactor);
  const summary = summarise(rows);
  const shown = filterAndSortRows(rows, filter, testQuery, sortKey, sortDir);
  const analysis = analyse(rows, summary);

  const headline: [string, string][] = [
    ['Revenue / month', money(summary.revenue)],
    ['Cost / month', money(summary.cost)],
    ['Profit / month', money(summary.profit)],
    ['Blended margin', summary.marginPct.toFixed(1) + '%'],
    ['Loss-making tests', String(summary.lossCount)],
  ];

  return (
    <Screen
      title="Customer Profitability"
      subtitle={`${customer.name} · ${yearLabel}`}
      back
      onBack={() => setCustomer(null)}>
      <View style={styles.hero}>
        <View style={styles.heroHead}>
          <View style={styles.flex}>
            <AppText bold lg color={colors.white}>
              {customer.name}
            </AppText>
            <AppText sm color={colors.headerSub}>
              {customer.code} · {rows.length} tests billed
            </AppText>
          </View>
          <View style={styles.rating}>
            <AppText bold lg color={colors.goldInk}>
              {summary.rating}
            </AppText>
          </View>
        </View>
        <View style={styles.heroGrid}>
          {headline.map(([label, value]) => (
            <View key={label} style={styles.heroCell}>
              <AppText sm color={colors.headerSub}>
                {label}
              </AppText>
              <AppText
                bold
                color={
                  label === 'Profit / month' && summary.profit < 0
                    ? '#FFB4A8'
                    : colors.white
                }>
                {value}
              </AppText>
            </View>
          ))}
        </View>
        <AppText sm color={colors.headerSub}>
          Rating: A ≥25%, B ≥15%, C ≥5%, D below (illustrative)
        </AppText>
      </View>

      <AppText sm muted style={styles.labLabel}>
        Lab (CPRT basis)
      </AppText>
      <View style={styles.labRow}>
        {Object.keys(LAB_COST_FACTOR).map(name => (
          <FilterChip
            key={name}
            label={name}
            on={lab === name}
            onPress={() => setLab(name)}
          />
        ))}
      </View>

      <SectionHeader
        title="Test-level profit & loss"
        right={
          <Pressable
            onPress={() =>
              Share.share({message: rowsToCsv(shown)}).catch(() => {})
            }>
            <AppText sm bold color={colors.green}>
              Export CSV
            </AppText>
          </Pressable>
        }
      />
      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipTrack}>
        {FILTERS.map(([key, label]) => (
          <FilterChip
            key={key}
            label={label}
            on={filter === key}
            onPress={() => setFilter(key)}
          />
        ))}
      </ScrollView>
      <SearchBar
        value={testQuery}
        onChangeText={setTestQuery}
        placeholder="Search test…"
      />
      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipTrack}>
        <AppText sm muted style={styles.sortLabel}>
          Sort:
        </AppText>
        {SORTS.map(([key, label]) => (
          <FilterChip
            key={key}
            label={label + (sortKey === key ? (sortDir > 0 ? ' ▲' : ' ▼') : '')}
            on={sortKey === key}
            onPress={() => {
              // Tapping the active sort flips its direction; a new sort starts descending.
              if (sortKey === key) {
                setSortDir(-sortDir);
              } else {
                setSortKey(key);
                setSortDir(-1);
              }
            }}
          />
        ))}
      </ScrollView>

      {shown.length ? (
        <>
          {shown.map(row => (
            <ProfitTestCard key={row.code} row={row} />
          ))}
          <ProfitTotalsCard rows={shown} />
        </>
      ) : (
        <EmptyState text="No tests match." />
      )}

      <ProfitAnalysis data={analysis} revenue={summary.revenue} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad14: {padding: ms(14)},
  pickLabel: {marginBottom: vs(6)},
  chip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  hero: {
    backgroundColor: colors.deep,
    borderRadius: ms(18),
    padding: ms(16),
    marginBottom: vs(12),
  },
  heroHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rating: {
    width: s(40),
    height: s(40),
    borderRadius: ms(12),
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroGrid: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(10)},
  heroCell: {width: '50%', marginBottom: vs(8)},
  labLabel: {marginBottom: vs(4)},
  labRow: {flexDirection: 'row', gap: ms(6), marginBottom: vs(10)},
  chipScroll: {flexGrow: 0, marginBottom: vs(10)},
  chipTrack: {gap: ms(6)},
  sortLabel: {alignSelf: 'center'},
});
