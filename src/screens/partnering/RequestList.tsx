import React from 'react';
import {Pressable, ScrollView, StyleSheet} from 'react-native';
import {AppText, Card, EmptyState, Grid, Kpi, SearchBar, SectionHeader, Segmented} from '../../components/ui';
import {FM} from '../../services/partnering';
import {colors, ms, s, vs} from '../../theme';
import {STATUSES} from './helpers';
import RequestCard from './RequestCard';

type Props = {
  requests: any[];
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
  status,
  setStatus,
  query,
  setQuery,
  format,
  setFormat,
  onOpen,
  onNew,
}: Props) {
  const countOf = (name: string) =>
    name === 'All' ? requests.length : requests.filter(request => request.st === name).length;

  const shown = requests.filter(
    request =>
      (status === 'All' || request.st === status) &&
      (!format || request.f === format) &&
      (!query ||
        (request.id + ' ' + request.title + ' ' + request.city + ' ' + request.loc)
          .toLowerCase()
          .includes(query.trim().toLowerCase())),
  );

  const formatChips: [string, string][] = [['', 'All formats'], ...FM.map(row => [row[0], row[1]] as [string, string])];

  return (
    <>
      <Grid>
        <Kpi
          label="Total requests"
          value={String(requests.length)}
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
      <ScrollView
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
      {shown.length ? (
        shown.map(request => <RequestCard key={request.id} request={request} onOpen={onOpen} />)
      ) : (
        <EmptyState text="No requests match. Try another status or clear the search." />
      )}
      <AppText sm muted style={styles.count}>
        {shown.length} of {requests.length} requests · tap a request to open · sample requests for preview
      </AppText>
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
