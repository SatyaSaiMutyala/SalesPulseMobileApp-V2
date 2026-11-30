import React from 'react';
import {Pressable, ScrollView, StyleSheet} from 'react-native';
import {AppText, Button, Card, EmptyState, Grid, Kpi, SearchBar, SectionHeader, Segmented, Skeleton} from '../../components/ui';
import {FM} from '../../services/partnering';
import {colors, ms, s, vs} from '../../theme';
import {STATUSES} from './helpers';
import RequestCard from './RequestCard';

type Props = {
  /** The requests that match, loaded so far (searched and filtered on the server). */
  requests: any[];
  /** How many there are per status, for the search typed. */
  counts: Record<string, number>;
  /** How many match in all. */
  total: number;
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  status: string;
  setStatus: (status: string) => void;
  query: string;
  setQuery: (query: string) => void;
  format: string;
  setFormat: (format: string) => void;
  onOpen: (request: any) => void;
  onNew: (formatCode: string) => void;
};

/** "All requests" tab: status tiles, filters, the matching requests and the format cards to raise a new one. */
export default function RequestList({
  requests,
  counts,
  total,
  loading,
  hasMore,
  loadingMore,
  onMore,
  status,
  setStatus,
  query,
  setQuery,
  format,
  setFormat,
  onOpen,
  onNew,
}: Props) {
  const countOf = (name: string) => (name === 'All' ? counts.all : counts[name]) || 0;
  const shown = requests;

  const formatChips: [string, string][] = [['', 'All formats'], ...FM.map(row => [row[0], row[1]] as [string, string])];

  return (
    <>
      <Grid>
        <Kpi
          label="Total requests"
          value={String(countOf('All'))}
          sub="all formats"
          tint={0}
          onPress={() => setStatus('All')}
        />
        <Kpi
          label="With CGO"
          value={String(countOf('With CGO'))}
          sub="commercial endorsement"
          tint={1}
          onPress={() => setStatus('With CGO')}
        />
        <Kpi
          label="With CFO"
          value={String(countOf('With CFO'))}
          sub="financial verification"
          tint={2}
          onPress={() => setStatus('With CFO')}
        />
        <Kpi
          label="With CMD"
          value={String(countOf('With CMD'))}
          sub="awaiting sanction"
          tint={3}
          onPress={() => setStatus('With CMD')}
        />
        <Kpi
          label="Sanctioned"
          value={String(countOf('Sanctioned'))}
          sub="ready to execute"
          tint={0}
          onPress={() => setStatus('Sanctioned')}
        />
      </Grid>
      <Segmented
        value={status}
        onChange={setStatus}
        options={STATUSES.map(name => ({key: name, label: name, count: countOf(name)}))}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search request, location or city" />
      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chipRow}>
        {formatChips.map(([code, label]) => (
          <Pressable
            key={code}
            onPress={() => setFormat(code)}
            style={[styles.chip, {backgroundColor: format === code ? colors.green : colors.white}]}>
            <AppText sm bold color={format === code ? colors.white : colors.ink}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
      {loading ? (
        <Skeleton kind="cards" count={3} />
      ) : shown.length ? (
        shown.map(request => <RequestCard key={request.seq} request={request} onOpen={onOpen} />)
      ) : (
        <EmptyState
          text={
            countOf('All') || query || format || status !== 'All'
              ? 'No requests match. Try another status or clear the search.'
              : 'No partnering requests yet. Raise the first one below.'
          }
        />
      )}
      {hasMore && <Button variant="outline" title="Show more" loading={loadingMore} onPress={onMore} />}
      {!loading && (
        <AppText sm muted style={styles.count}>
          {`${shown.length} of ${total} requests · tap a request to open`}
        </AppText>
      )}
      <SectionHeader title="Raise a new one" />
      {FM.map((row, index) => (
        <Card key={row[0]} tint={index} onPress={() => onNew(row[0])} style={styles.formatCard}>
          <AppText bold>
            <AppText bold color={colors.green}>
              {row[0]}
            </AppText>
            {'  '}
            {row[1]}
          </AppText>
          <AppText sm muted>
            {row[6]}
          </AppText>
          <AppText sm bold style={styles.payback}>
            Payback ≤ {row[3]} mo
          </AppText>
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  chipScroll: {flexGrow: 0, marginBottom: vs(12)},
  chipRow: {gap: ms(6)},
  chip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  count: {textAlign: 'center', marginBottom: vs(8)},
  formatCard: {padding: ms(12)},
  payback: {marginTop: vs(2)},
});
