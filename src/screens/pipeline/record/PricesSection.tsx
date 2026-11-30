import React, {useState} from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Grid, Icon, Kpi, SearchBar, SelectField, Sheet, Skeleton, showSnack} from '../../../components/ui';
import {useAccountPricesQuery, useLazyAccountPricesQuery} from '../../../features/accounts/accountFiguresApi';
import type {PriceRow} from '../../../features/accounts/accountFiguresApi';
import {useDebounced} from '../../../hooks/useDebounced';
import {colors, ms, s, vs} from '../../../theme';
import {CardHeader, Cell, Chip, ChipRow, SectionProps, paymentText, rupees} from './helpers';

/*
 * The price book is the server's (features/accounts/accountFiguresApi.ts → GET /leads/{no}/prices):
 * the DOS master with its L2L prices and revisions, and this customer's special prices taken from
 * their approved Special Price Requests. Search, filters and paging are done on the server.
 */

const PAGE_SIZE = 20;
/** The most rows a CSV carries. */
const CSV_ROWS = 400;

type PriceFilter = 'all' | 'sp' | 'l2' | 'rv';

const FILTERS: [PriceFilter, string][] = [
  ['all', 'All tests'],
  ['sp', 'Special price'],
  ['l2', 'L2L only'],
  ['rv', 'Revised in 12 months'],
];

/** L2L price, or a dash when the DOS master has none. */
const price = (value: number | null): string => (value == null ? '—' : rupees(value));

/**
 * Search / filter / paging state of the price book. It is held by the record
 * (not this tab) so it survives switching tabs.
 */
export function usePriceBook() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PriceFilter>('all');
  const [department, setDepartment] = useState('');
  const [sampleType, setSampleType] = useState('');
  const [page, setPage] = useState(0);
  const [openTest, setOpenTest] = useState('');
  const [filterSheet, setFilterSheet] = useState(false);
  return {
    search,
    setSearch,
    filter,
    setFilter,
    department,
    setDepartment,
    sampleType,
    setSampleType,
    page,
    setPage,
    openTest,
    setOpenTest,
    filterSheet,
    setFilterSheet,
  };
}

export type PriceBookState = ReturnType<typeof usePriceBook>;

type Props = SectionProps & {book: PriceBookState};

/** "Prices" tab: the DOS price book with this customer's special prices. */
export function PricesSection({lead, book}: Props) {
  const search = useDebounced(book.search.trim(), 400);
  const args = {leadNo: lead.id, search, show: book.filter, department: book.department || undefined, sample: book.sampleType || undefined};
  const {data, isFetching, isError, refetch} = useAccountPricesQuery({...args, page: book.page + 1, per_page: PAGE_SIZE});
  const [loadForCsv, {isFetching: exporting}] = useLazyAccountPricesQuery();

  const stats = data?.stats;
  const rows = data?.rows || [];
  const total = data?.meta.total || 0;
  const pageCount = data?.meta.last_page || 1;
  const page = Math.min(book.page, pageCount - 1);
  const from = stats?.from || '';

  /** The tests that match, up to 400, as a CSV in the share sheet. */
  const shareCsv = async () => {
    try {
      const all = await loadForCsv({...args, page: 1, per_page: CSV_ROWS}, true).unwrap();
      const cell = (text: string) => '"' + text.replace(/"/g, '""') + '"';
      await Share.share({
        message:
          'Test no.,Test name,Method,Sample type,L2L price,Special price\n' +
          all.rows.map(row => [row.c, cell(row.n), cell(row.m), cell(row.s), row.p ?? '', row.sp ? row.sp.cur : ''].join(',')).join('\n'),
      });
      if (all.meta.total > all.rows.length) {
        showSnack(`The first ${all.rows.length} of ${all.meta.total} tests were shared. Narrow the filters for the rest.`);
      }
    } catch {
      // The snackbar has said why, or the share sheet was closed.
    }
  };

  return (
    <>
      <Card>
        <CardHeader title="Price book" subtitle="Every DOS test with what this customer pays and how each price has moved" />
        {!stats ? (
          isError ? (
            <>
              <AppText sm muted style={styles.gapBelow}>
                The price book could not be loaded.
              </AppText>
              <Button small variant="outline" title="Try again" onPress={refetch} />
            </>
          ) : (
            <Skeleton kind="tiles" count={4} />
          )
        ) : (
          <>
            <Grid>
              <Kpi label="Tests in DOS" value={stats.tests.toLocaleString('en-IN')} tint={0} />
              <Kpi label="Special prices" value={String(stats.specials)} tint={2} />
              <Kpi label="L2L revised, last 12 months" value={String(stats.revised)} tint={1} />
              <Kpi label="Average discount" value={stats.average_discount} tint={3} />
            </Grid>
            <View style={styles.wrapRow}>
              <Cell
                label="Pricing basis"
                value={
                  lead.pp === 'same'
                    ? 'L2L Prices'
                    : stats.parked
                    ? `Special · ${stats.parked.id}${stats.parked.v ? ' v' + stats.parked.v : ''}`
                    : 'L2L (no special on file)'
                }
              />
              <Cell label="Payment option" value={paymentText(lead)} />
            </View>
          </>
        )}
      </Card>

      <SearchBar
        value={book.search}
        onChangeText={text => {
          book.setSearch(text);
          book.setPage(0);
        }}
        placeholder="Search test number, name or method"
      />
      <ChipRow marginBottom={8}>
        {FILTERS.map(([key, label]) => (
          <Chip
            key={key}
            on={book.filter === key}
            label={label}
            onPress={() => {
              book.setFilter(key);
              book.setPage(0);
            }}
          />
        ))}
      </ChipRow>
      <View style={styles.actions}>
        <Button
          small
          variant="outline"
          icon="options"
          title={book.department || book.sampleType ? 'Filters on' : 'Department / sample'}
          onPress={() => book.setFilterSheet(true)}
        />
        <Button small variant="outline" icon="download" title="CSV" loading={exporting} onPress={shareCsv} />
      </View>

      {!data ? (
        !isError && <Skeleton kind="cards" count={4} />
      ) : rows.length ? (
        rows.map(row => <TestCard key={row.c} row={row} from={from} open={book.openTest === row.c} onToggle={() => book.setOpenTest(book.openTest === row.c ? '' : row.c)} />)
      ) : (
        <Card>
          <AppText sm muted>
            {stats && !stats.tests ? 'The DOS master has no tests yet.' : 'No tests match these filters.'}
          </AppText>
        </Card>
      )}

      {!!data && (
        <View style={styles.pager}>
          <AppText sm muted>
            {`${total ? page * PAGE_SIZE + 1 + '–' + Math.min(total, page * PAGE_SIZE + PAGE_SIZE) : 0} of ${total.toLocaleString('en-IN')} tests`}
          </AppText>
          <View style={styles.pagerButtons}>
            <Pressable
              disabled={!page || isFetching}
              onPress={() => book.setPage(page - 1)}
              accessibilityLabel="Previous page"
              style={[styles.pagerButton, !page && styles.faded]}>
              <Icon name="chevron-back" size={22} />
            </Pressable>
            <AppText bold style={styles.selfCenter}>
              {`${page + 1} / ${pageCount}`}
            </AppText>
            <Pressable
              disabled={page >= pageCount - 1 || isFetching}
              onPress={() => book.setPage(page + 1)}
              accessibilityLabel="Next page"
              style={[styles.pagerButton, page >= pageCount - 1 && styles.faded]}>
              <Icon name="chevron-forward" size={22} />
            </Pressable>
          </View>
        </View>
      )}

      <Sheet
        visible={book.filterSheet}
        onClose={() => book.setFilterSheet(false)}
        title="Filter tests"
        footer={
          <>
            <Button
              variant="outline"
              title="Clear"
              onPress={() => {
                book.setDepartment('');
                book.setSampleType('');
                book.setPage(0);
              }}
            />
            <Button title="Apply" onPress={() => book.setFilterSheet(false)} />
          </>
        }>
        <SelectField
          label="Department"
          value={book.department}
          onChange={code => {
            book.setDepartment(code);
            book.setPage(0);
          }}
          options={(data?.options.departments || []).map(department => ({label: department.name, value: department.code}))}
          placeholder="All departments"
          clearable
        />
        <SelectField
          label="Sample type"
          value={book.sampleType}
          onChange={type => {
            book.setSampleType(type);
            book.setPage(0);
          }}
          options={data?.options.samples || []}
          placeholder="All sample types"
          clearable
        />
      </Sheet>
    </>
  );
}

/** One test: what it costs on the L2L list, what this customer pays, and (when opened) its history. */
function TestCard({row, from, open, onToggle}: {row: PriceRow; from: string; open: boolean; onToggle: () => void}) {
  const special = row.sp;
  const changes = row.rev.length + (special ? special.ev.length : 0);
  const discount = special && row.p ? Math.round(100 * (1 - special.cur / row.p)) : null;
  const lastRevision = row.rev.length ? row.rev[row.rev.length - 1].d : '';
  return (
    <Card onPress={onToggle} style={[styles.testCard, !!special && styles.testCardSpecial]}>
      <View style={styles.testTop}>
        <View style={styles.flex}>
          <AppText mono sm muted>
            {row.c}
          </AppText>
          <AppText bold sm>
            {row.n}
          </AppText>
          <AppText sm muted>
            {[row.dn, row.m, row.s].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <View style={styles.alignEnd}>
          <AppText sm muted>
            {'L2L ' + price(row.p)}
          </AppText>
          {special ? (
            <>
              <AppText bold color="#1F7A4F">
                {rupees(special.cur)}
              </AppText>
              {discount !== null && (
                <AppText sm bold color="#1F7A4F">
                  {discount + '% off'}
                </AppText>
              )}
            </>
          ) : (
            <AppText muted>—</AppText>
          )}
        </View>
      </View>
      <View style={styles.testBottom}>
        <AppText sm muted>
          {special ? 'Approved ' + special.d : lastRevision ? lastRevision + ' · L2L effective' : 'L2L list price'}
        </AppText>
        <AppText sm bold color={colors.green}>
          {`${changes} change${changes === 1 ? '' : 's'} ${open ? '▴' : '▾'}`}
        </AppText>
      </View>
      {open && <PriceHistory row={row} from={from} />}
    </Card>
  );
}

type HistoryEvent = {d: string; k: 'open' | 'l2l' | 'sp'; from?: number; to: number; t: string};

/** Every price change on record for one test, newest first. */
function PriceHistory({row, from}: {row: PriceRow; from: string}) {
  const events: HistoryEvent[] = [];
  if (row.open != null) {
    // With no revision on record the list price has stood since before the window.
    events.push({d: row.rev.length ? '' : from, k: 'open', to: row.open, t: row.rev.length ? 'L2L price before the first revision on record' : 'L2L list price'});
  }
  row.rev.forEach(revision => events.push({d: revision.d, k: 'l2l', from: revision.from, to: revision.to, t: 'L2L price list revision'}));
  if (row.sp) {
    const quote = row.sp.q;
    row.sp.ev.forEach(event => events.push({d: event.d, k: 'sp', from: event.from, to: event.to, t: 'Special price approved · ' + quote}));
  }
  events.sort((a, b) => (a.k === 'open' ? -1 : b.k === 'open' ? 1 : a.d.localeCompare(b.d)));
  const changes = events.filter(event => event.k !== 'open').length;

  return (
    <View style={styles.history}>
      <AppText sm bold>
        {`${changes} price change${changes === 1 ? '' : 's'} on record`}
      </AppText>
      {events
        .slice()
        .reverse()
        .map((event, index) => {
          const movePct = event.from ? Math.round(1e3 * (event.to / event.from - 1)) / 10 : 0;
          return (
            <View key={index} style={styles.historyRow}>
              <View style={[styles.historyDot, event.k === 'sp' ? styles.dotSpecial : event.k === 'l2l' ? styles.dotList : styles.dotOpen]} />
              <View style={styles.flex}>
                <AppText sm bold>
                  {event.k === 'open' || !event.from ? rupees(event.to) : rupees(event.from) + ' → ' + rupees(event.to)}
                  {event.from && movePct ? (
                    <AppText sm bold color={movePct > 0 ? colors.bad : colors.ok}>
                      {`  ${movePct > 0 ? '▲' : '▼'} ${Math.abs(movePct)}%`}
                    </AppText>
                  ) : null}
                </AppText>
                <AppText sm muted>
                  {[event.d, event.t].filter(Boolean).join(' · ')}
                </AppText>
              </View>
            </View>
          );
        })}
      <AppText sm muted>
        Green = special price for this customer · grey = L2L list price
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  gapBelow: {marginBottom: vs(8)},
  alignEnd: {alignItems: 'flex-end'},
  selfCenter: {alignSelf: 'center'},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  actions: {flexDirection: 'row', gap: ms(8), marginBottom: vs(10)},
  testCard: {padding: ms(12)},
  testCardSpecial: {borderLeftWidth: 4, borderLeftColor: '#1F7A4F'},
  testTop: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  testBottom: {flexDirection: 'row', justifyContent: 'space-between', marginTop: vs(6)},
  pager: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: vs(12)},
  pagerButtons: {flexDirection: 'row', gap: ms(8)},
  pagerButton: {padding: ms(6)},
  faded: {opacity: 0.3},
  history: {backgroundColor: '#F7F5EE', borderRadius: ms(12), padding: ms(10), marginTop: vs(8)},
  historyRow: {flexDirection: 'row', gap: ms(8), paddingVertical: vs(5)},
  historyDot: {width: s(10), height: s(10), borderRadius: 99, marginTop: vs(4)},
  dotSpecial: {backgroundColor: '#1F7A4F'},
  dotList: {backgroundColor: '#9AA59E'},
  dotOpen: {backgroundColor: colors.gold},
});
