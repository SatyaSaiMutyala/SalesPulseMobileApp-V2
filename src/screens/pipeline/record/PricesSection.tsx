import React, {useMemo, useState} from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Grid,
  Icon,
  Kpi,
  Pill,
  SearchBar,
  Sheet,
} from '../../../components/ui';
import {profitability} from '../../../data';
import {colors, ms, s, vs} from '../../../theme';
import {
  CardHeader,
  Cell,
  Chip,
  ChipRow,
  PRICE_BOOK_STARTS,
  SectionProps,
  paymentText,
  rupees,
} from './helpers';

/*
 * A DOS test row (`profitability.R`):
 *   [0] test no. · [1] name · [2] department code · [3] method · [4] sample type
 *   [5] current L2L price · [6] opening list price · [7] L2L revisions [date, from, to][]
 * A customer's special price for a test (`record.sp[testNo]`):
 *   {cur, d: approved on, q: quote, ev: [{d, from, to, real}]}
 */

const PAGE_SIZE = 20;
/** Start of the "last 12 months" window. */
const REVISED_SINCE = '2025-11-23';

type PriceFilter = 'all' | 'sp' | 'l2' | 'rv';

const FILTERS: [PriceFilter, string][] = [
  ['all', 'All tests'],
  ['sp', 'Special price'],
  ['l2', 'L2L only'],
  ['rv', 'Revised in 12 months'],
];

/**
 * Search / filter / paging state of the price book. It is held by the record
 * (not this tab) so it survives switching tabs.
 */
export function usePriceBook(lead: any, record: any | null) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PriceFilter>('all');
  const [department, setDepartment] = useState('');
  const [sampleType, setSampleType] = useState('');
  const [page, setPage] = useState(0);
  const [openTest, setOpenTest] = useState('');
  const [filterSheet, setFilterSheet] = useState(false);
  const specials: Record<string, any> = record ? record.sp : {};

  const tests: any[] = useMemo(() => {
    const query = search.toLowerCase();
    return profitability.R.filter((row: any) => {
      if (department && row[2] !== department) {
        return false;
      }
      if (sampleType && row[4] !== sampleType) {
        return false;
      }
      if (
        query &&
        !(
          row[1].toLowerCase().includes(query) ||
          row[0].toLowerCase().includes(query) ||
          row[3].toLowerCase().includes(query)
        )
      ) {
        return false;
      }
      const special = specials[row[0]];
      if (filter === 'sp' && !special) {
        return false;
      }
      if (filter === 'l2' && special) {
        return false;
      }
      if (filter === 'rv') {
        // Revised = an L2L revision in the window, or a special price that has
        // moved more than once with a change in the window.
        const revised =
          row[7].some((rev: any) => rev[0] >= REVISED_SINCE) ||
          (special &&
            special.ev.length > 1 &&
            special.ev.some((ev: any) => ev.d >= REVISED_SINCE));
        if (!revised) {
          return false;
        }
      }
      return true;
    })
      .slice()
      .sort(
        (a: any, b: any) =>
          (specials[b[0]] ? 1 : 0) - (specials[a[0]] ? 1 : 0),
      );
    // `specials` follows the lead, so the lead id stands in for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filter, department, sampleType, lead.id]);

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
    specials,
    tests,
  };
}

export type PriceBookState = ReturnType<typeof usePriceBook>;

type Props = SectionProps & {book: PriceBookState};

/** "Prices" tab: the DOS price book with this customer's special prices. */
export function PricesSection({lead, record, book}: Props) {
  const {specials, tests} = book;
  const departmentName: Record<string, string> = Object.fromEntries(
    profitability.D,
  );
  const specialCount = Object.keys(specials).length;
  const revisedCount = profitability.R.filter((row: any) =>
    row[7].some((rev: any) => rev[0] >= REVISED_SINCE),
  ).length;
  const quote = record && record.spq;
  const pageCount = Math.max(1, Math.ceil(tests.length / PAGE_SIZE));
  const page = Math.min(book.page, pageCount - 1);
  const rows = tests.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const sampleTypes = [
    ...new Set<string>(profitability.R.map((row: any) => row[4])),
  ].sort();

  const shareCsv = () =>
    Share.share({
      message:
        'Test no.,Test name,Method,Sample type,L2L price,Special price\n' +
        tests
          .slice(0, 400)
          .map(row =>
            [
              row[0],
              '"' + row[1] + '"',
              row[3],
              row[4],
              row[5],
              specials[row[0]] ? specials[row[0]].cur : '',
            ].join(','),
          )
          .join('\n'),
    }).catch(() => {});

  return (
    <>
      <Card>
        <CardHeader
          title="Price book"
          subtitle="Every DOS test with what this customer pays and how each price has moved"
        />
        <View style={styles.pills}>
          <Pill label="SAMPLE DOS MASTER" tone="warn" />
          {quote && !!quote.demo && <Pill label="DEMO PRICES" tone="blue" />}
        </View>
        <Grid>
          <Kpi
            label="Tests in DOS"
            value={profitability.R.length.toLocaleString('en-IN')}
            tint={0}
          />
          <Kpi label="Special prices" value={String(specialCount)} tint={2} />
          <Kpi
            label="L2L revised, last 12 months"
            value={String(revisedCount)}
            tint={1}
          />
          <Kpi label="Average discount" value={quote ? quote.avg : '—'} tint={3} />
        </Grid>
        <View style={styles.wrapRow}>
          <Cell
            label="Pricing basis"
            value={
              lead.pp === 'same'
                ? 'L2L Prices'
                : quote
                ? `Special · ${quote.id}${quote.v ? ' v' + quote.v : ''}`
                : 'L2L (no special on file)'
            }
          />
          <Cell label="Payment option" value={paymentText(lead)} />
        </View>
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
          title={
            book.department || book.sampleType
              ? 'Filters on'
              : 'Department / sample'
          }
          onPress={() => book.setFilterSheet(true)}
        />
        <Button
          small
          variant="outline"
          icon="download"
          title="CSV"
          onPress={shareCsv}
        />
      </View>

      {rows.length ? (
        rows.map(row => {
          const special = specials[row[0]];
          const changes = row[7].length + (special ? special.ev.length : 0);
          const open = book.openTest === row[0];
          const discount = special
            ? Math.round(100 * (1 - special.cur / row[5]))
            : 0;
          return (
            <Card
              key={row[0]}
              onPress={() => book.setOpenTest(open ? '' : row[0])}
              style={[styles.testCard, {borderLeftWidth: special ? 4 : 0}]}>
              <View style={styles.testTop}>
                <View style={styles.flex}>
                  <AppText mono sm muted>
                    {row[0]}
                  </AppText>
                  <AppText bold sm>
                    {row[1]}
                  </AppText>
                  <AppText sm muted>
                    {departmentName[row[2]]} · {row[3]} · {row[4]}
                  </AppText>
                </View>
                <View style={styles.alignEnd}>
                  <AppText sm muted>
                    L2L {rupees(row[5])}
                  </AppText>
                  {special ? (
                    <>
                      <AppText bold color="#1F7A4F">
                        {rupees(special.cur)}
                      </AppText>
                      <AppText sm bold color="#1F7A4F">
                        {discount}% off
                      </AppText>
                    </>
                  ) : (
                    <AppText muted>—</AppText>
                  )}
                </View>
              </View>
              <View style={styles.testBottom}>
                <AppText sm muted>
                  {special
                    ? 'Approved ' + special.d
                    : (row[7].length
                        ? row[7][row[7].length - 1][0]
                        : PRICE_BOOK_STARTS[0]) + ' · L2L effective'}
                </AppText>
                <AppText sm bold color={colors.green}>
                  {changes} change{changes === 1 ? '' : 's'} {open ? '▴' : '▾'}
                </AppText>
              </View>
              {open && <PriceHistory row={row} special={special} />}
            </Card>
          );
        })
      ) : (
        <Card>
          <AppText sm muted>
            No tests match these filters.
          </AppText>
        </Card>
      )}

      <View style={styles.pager}>
        <AppText sm muted>
          {tests.length
            ? page * PAGE_SIZE +
              1 +
              '–' +
              Math.min(tests.length, page * PAGE_SIZE + PAGE_SIZE)
            : 0}
          {' of '}
          {tests.length.toLocaleString('en-IN')} tests
        </AppText>
        <View style={styles.pagerButtons}>
          <Pressable
            disabled={!page}
            onPress={() => book.setPage(page - 1)}
            style={[styles.pagerButton, {opacity: page ? 1 : 0.3}]}>
            <Icon name="chevron-back" size={22} />
          </Pressable>
          <AppText bold style={styles.selfCenter}>
            {page + 1} / {pageCount}
          </AppText>
          <Pressable
            disabled={page >= pageCount - 1}
            onPress={() => book.setPage(page + 1)}
            style={[
              styles.pagerButton,
              {opacity: page < pageCount - 1 ? 1 : 0.3},
            ]}>
            <Icon name="chevron-forward" size={22} />
          </Pressable>
        </View>
      </View>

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
        <ChoiceChips
          label="Department"
          value={book.department ? departmentName[book.department] : ''}
          onChange={name => {
            const code = profitability.D.find((d: any) => d[1] === name)[0];
            book.setDepartment(book.department === code ? '' : code);
            book.setPage(0);
          }}
          options={profitability.D.map((d: any) => d[1])}
        />
        <ChoiceChips
          label="Sample type"
          value={book.sampleType}
          onChange={type => {
            book.setSampleType(book.sampleType === type ? '' : type);
            book.setPage(0);
          }}
          options={sampleTypes}
        />
      </Sheet>
    </>
  );
}

type PriceEvent = {
  d: string;
  k: 'open' | 'l2l' | 'sp';
  from?: number;
  to: number;
  t: string;
};

/** Every price change for one test over the 5-year window, newest first. */
function PriceHistory({row, special}: {row: any; special: any}) {
  const events: PriceEvent[] = [
    {
      d: PRICE_BOOK_STARTS[0],
      k: 'open',
      to: row[6],
      t: 'Opening list price (start of 5-year window)',
    },
  ];
  row[7].forEach((rev: any) =>
    events.push({
      d: rev[0],
      k: 'l2l',
      from: rev[1],
      to: rev[2],
      t: 'L2L price list revision',
    }),
  );
  if (special) {
    special.ev.forEach((ev: any) =>
      events.push({
        d: ev.d,
        k: 'sp',
        from: ev.from,
        to: ev.to,
        t: ev.real
          ? 'Special price approved · ' + special.q
          : 'Earlier special price (sample)',
      }),
    );
  }
  events.sort((a, b) => a.d.localeCompare(b.d) || (a.k === 'open' ? -1 : 1));
  const changes = events.length - 1;

  return (
    <View style={styles.history}>
      <AppText sm bold>
        {changes} price change{changes === 1 ? '' : 's'} on record · last 5
        years
      </AppText>
      {events
        .slice()
        .reverse()
        .map((event, index) => {
          const movePct = event.from
            ? Math.round(1e3 * (event.to / event.from - 1)) / 10
            : 0;
          return (
            <View key={index} style={styles.historyRow}>
              <View
                style={[
                  styles.historyDot,
                  {
                    backgroundColor:
                      event.k === 'sp'
                        ? '#1F7A4F'
                        : event.k === 'l2l'
                        ? '#9AA59E'
                        : colors.gold,
                  },
                ]}
              />
              <View style={styles.flex}>
                <AppText sm bold>
                  {event.k === 'open'
                    ? rupees(event.to)
                    : rupees(event.from as number) + ' → ' + rupees(event.to)}
                  {event.from ? (
                    <AppText sm bold color={movePct > 0 ? colors.bad : colors.ok}>
                      {'  '}
                      {movePct > 0 ? '▲' : '▼'} {Math.abs(movePct)}%
                    </AppText>
                  ) : null}
                </AppText>
                <AppText sm muted>
                  {event.d} · {event.t}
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
  alignEnd: {alignItems: 'flex-end'},
  selfCenter: {alignSelf: 'center'},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  pills: {
    flexDirection: 'row',
    gap: ms(6),
    flexWrap: 'wrap',
    marginBottom: vs(8),
  },
  actions: {flexDirection: 'row', gap: ms(8), marginBottom: vs(10)},
  testCard: {padding: ms(12), borderLeftColor: '#1F7A4F'},
  testTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
  testBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: vs(6),
  },
  pager: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: vs(12),
  },
  pagerButtons: {flexDirection: 'row', gap: ms(8)},
  pagerButton: {padding: ms(6)},
  history: {
    backgroundColor: '#F7F5EE',
    borderRadius: ms(12),
    padding: ms(10),
    marginTop: vs(8),
  },
  historyRow: {flexDirection: 'row', gap: ms(8), paddingVertical: vs(5)},
  historyDot: {
    width: s(10),
    height: s(10),
    borderRadius: 99,
    marginTop: vs(4),
  },
});
