import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Pill,
  SearchBar,
  Segmented,
} from '../../components/ui';
import { colors, ms, s, vs } from '../../theme';
import {
  BAND_COLORS,
  RegisterFilters,
  bandOf,
  ordersPerMonth,
  passengerCount,
  scoreOf,
} from './helpers';
import { SampleMark, StatusPill } from './parts';

const STATUS_OPTIONS = [
  ['all', 'All'],
  ['live', 'Live'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['deferred', 'Deferred'],
].map(([key, label]) => ({ key, label }));

type Props = {
  /** How many requests match on the server (more may be loaded than shown). */
  total: number;
  liveCount: number;
  /** Requests that pass the status, search and sheet filters. */
  shown: any[];
  filters: RegisterFilters;
  setFilters: (filters: RegisterFilters) => void;
  /** How many of the sheet filters (stage, branch, score) are set. */
  activeFilters: number;
  onOpenFilters: () => void;
  onOpen: (id: string) => void;
};

/** "Register": every request ever raised, with status, search and filters. */
export function RegisterView({
  total,
  liveCount,
  shown,
  filters,
  setFilters,
  activeFilters,
  onOpenFilters,
  onOpen,
}: Props) {
  return (
    <>
      <AppText sm muted style={styles.mb8}>
        {`Every request you can see — ${liveCount} live. Your desk shows what needs you; this is the full record.`}
      </AppText>
      <Segmented
        value={filters.f}
        onChange={f => setFilters({ ...filters, f })}
        options={STATUS_OPTIONS}
      />
      <SearchBar
        value={filters.q}
        onChangeText={q => setFilters({ ...filters, q })}
        placeholder="Search name, parameter, code, requestor"
      />
      <View style={styles.filterRow}>
        <View style={styles.filterBtn}>
          <Button
            small
            variant="outline"
            icon="options"
            title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
            onPress={onOpenFilters}
          />
        </View>
        <AppText sm muted>
          {`${shown.length} of ${total} requests`}
        </AppText>
      </View>
      {shown.length ? (
        shown.map(request => {
          const score = scoreOf(request);
          const band = bandOf(request);
          const passengers = passengerCount(request);
          return (
            <Card
              key={request.id}
              onPress={() => onOpen(request.id)}
              style={styles.card}
            >
              <View style={styles.head}>
                <AppText bold style={styles.flex}>
                  {request.name || 'Unnamed'}
                  <SampleMark request={request} />
                </AppText>
                <StatusPill request={request} />
              </View>
              <AppText sm muted>
                {request.id} · {request.branch} · {request.by}
              </AppText>
              <AppText sm style={styles.params}>
                {request.params
                  .map((param: any) => param.name || '—')
                  .join(', ')}
                {passengers
                  ? ` · ${passengers} passenger${passengers > 1 ? 's' : ''}`
                  : ''}
              </AppText>
              <View style={styles.totals}>
                <AppText sm>
                  {
                    request.doctors.filter((doctor: any) => doctor.name.trim())
                      .length
                  }{' '}
                  doctors · {ordersPerMonth(request)} orders/mo ·{' '}
                  <AppText sm bold>
                    {score.pts}/{score.av}
                  </AppText>
                </AppText>
                <Pill label={band[0]} tone={band[1]} />
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: BAND_COLORS[band[1]],
                      width: `${(score.pts / score.av) * 100}%`,
                    },
                  ]}
                />
              </View>
            </Card>
          );
        })
      ) : (
        <EmptyState text="Nothing matches. Clear a filter to see more." />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mb8: { marginBottom: vs(8) },
  filterRow: {
    flexDirection: 'row',
    gap: ms(8),
    marginBottom: vs(10),
    alignItems: 'center',
  },
  filterBtn: { width: s(140) },
  card: { padding: ms(12) },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: ms(8) },
  params: { marginTop: vs(4) },
  totals: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: vs(6),
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
    marginTop: vs(6),
  },
  fill: { height: 6, borderRadius: 3 },
});
