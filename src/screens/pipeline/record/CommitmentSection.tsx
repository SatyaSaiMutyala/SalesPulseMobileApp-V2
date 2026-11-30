import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Pill, Skeleton} from '../../../components/ui';
import type {PillTone} from '../../../components/ui';
import {useAccountCommitmentsQuery} from '../../../features/accounts/accountFiguresApi';
import type {CommitmentQuote} from '../../../features/accounts/accountFiguresApi';
import {colors, fs, ms, s, vs} from '../../../theme';
import {
  CardHeader,
  Cell,
  Chip,
  ChipRow,
  SectionProps,
  SubHeader,
  commitQty,
  fyLabel,
  meetTone,
  rupees,
} from './helpers';

/*
 * The quotes come from the server (features/accounts/accountFiguresApi.ts): the commitment is the
 * approved Special Price Request's, the purchases are the billing feed's.
 * A quote: {id, v, d: approved on, bs: basis label,
 *   basis: 'overall' | 'test' | 'ladder', mv: monthly value, start, end, pc: achieved %,
 *   vd: [verdict key, verdict label], ended, nA: lines with a commitment, nBad, lines[]}
 * A line: {n, lp: list price, rp: special price, cm: committed / month, ck: 'val' | 'vol',
 *   term, pct, cA: actual, lad: ladder | null, M: months[]}
 * A month: [0] label · [1] month target · [2] target to date · [3] actual · [4] achieved %
 *   [5] month closed · [6] upcoming · [7] projected % · [8] needed per day
 */

type Period = 'all' | 'fy' | 'pfy' | '12';

const VERDICT_TONE: Record<string, PillTone> = {
  kept: 'ok',
  broken: 'bad',
  track: 'ok',
  risk: 'warn',
  new: 'neutral',
  nc: 'neutral',
};

/** A day 364 days before `iso` (the website's "last 12 months"). */
const yearBefore = (iso: string): string => new Date(Date.parse(iso + 'T00:00:00Z') - 364 * 864e5).toISOString().slice(0, 10);

/** First and last approval day of each period, from the server's today and financial year. */
const periodRange = (period: Period, today: string, fy: number): [string, string] =>
  period === 'fy'
    ? [fy + '-04-01', fy + 1 + '-03-31']
    : period === 'pfy'
    ? [fy - 1 + '-04-01', fy + '-03-31']
    : period === '12'
    ? [yearBefore(today), today]
    : ['0000', '9999'];

/** Period and expanded rows; held by the record so they survive switching tabs. */
export function useCommitmentView() {
  const [period, setPeriod] = useState<Period>('all');
  const [openQuote, setOpenQuote] = useState('');
  const [openLine, setOpenLine] = useState('');
  return {period, setPeriod, openQuote, setOpenQuote, openLine, setOpenLine};
}

export type CommitmentView = ReturnType<typeof useCommitmentView>;

type Props = SectionProps & {view: CommitmentView};

const TITLE = 'Commitment analysis';
const SUBTITLE =
  'Every special-price quote, what the customer promised, and whether it was kept';

/** "Commitment analysis" tab. */
export function CommitmentSection({lead, view}: Props) {
  const {data, isError, refetch} = useAccountCommitmentsQuery(lead.id);
  if (!data) {
    return (
      <Card>
        <CardHeader title={TITLE} subtitle={SUBTITLE} />
        {isError ? (
          <>
            <AppText sm muted style={styles.noBilling}>
              The commitments could not be loaded.
            </AppText>
            <Button small variant="outline" title="Try again" onPress={refetch} />
          </>
        ) : (
          <Skeleton kind="lines" count={6} />
        )}
      </Card>
    );
  }
  const quotes: CommitmentQuote[] = data.quotes;
  const [from, to] = periodRange(view.period, data.today, data.current_fy);
  const PERIODS: [Period, string][] = [
    ['all', 'All time'],
    ['fy', fyLabel(data.current_fy)],
    ['pfy', fyLabel(data.current_fy - 1)],
    ['12', 'Last 12 months'],
  ];

  if (!quotes.length) {
    return (
      <Card>
        <CardHeader title={TITLE} subtitle={SUBTITLE} />
        <AppText bold>No special price on file</AppText>
        <AppText sm muted>
          {lead.pp === 'same'
            ? 'This customer is on L2L prices, so there is no commitment to measure.'
            : 'When a special price is approved in Special Price Request, its commitment is tracked here against the customer’s purchases.'}
        </AppText>
      </Card>
    );
  }

  const shown = quotes
    .slice()
    .sort((a, b) => b.d.localeCompare(a.d))
    .filter(q => q.d >= from && q.d <= to);
  const countVerdict = (key: string) =>
    shown.filter(q => q.vd[0] === key).length;
  const kept = countVerdict('kept');
  const broken = countVerdict('broken');
  const inProgress =
    countVerdict('track') + countVerdict('risk') + countVerdict('new');
  const concluded = kept + broken;
  const linesKept = shown.reduce(
    (sum, q) => sum + (q.ended ? q.nA - q.nBad : 0),
    0,
  );
  const linesConcluded = shown.reduce((sum, q) => sum + (q.ended ? q.nA : 0), 0);

  return (
    <Card>
      <CardHeader title={TITLE} subtitle={SUBTITLE} />
      {!data.has_billing && (
        <AppText sm muted style={styles.noBilling}>
          No billing has been received for this customer yet, so every actual below is zero.
        </AppText>
      )}
      <ChipRow>
        {PERIODS.map(([key, label]) => (
          <Chip
            key={key}
            on={view.period === key}
            label={label}
            onPress={() => view.setPeriod(key)}
          />
        ))}
      </ChipRow>
      <View style={styles.wrapRow}>
        {(
          [
            ['Quotes given', shown.length],
            ['Commitments kept', kept],
            ['Commitments broken', broken],
            ['In progress', inProgress],
            [
              'Kept rate (concluded)',
              concluded ? Math.round((kept / concluded) * 100) + '%' : '—',
            ],
            [
              'Lines kept (concluded)',
              linesConcluded ? linesKept + ' of ' + linesConcluded : '—',
            ],
          ] as [string, string | number][]
        ).map(([label, value]) => (
          <Cell key={label} label={label} value={String(value)} />
        ))}
      </View>
      <SubHeader
        title="Quotes"
        right={`${shown.length} approved${
          shown.length !== quotes.length
            ? ' in this period of ' + quotes.length
            : ''
        }`}
      />
      {shown.length ? (
        shown.map(quote => {
          const open = view.openQuote === quote.id;
          return (
            <View key={quote.id} style={styles.quote}>
              <Pressable
                onPress={() => {
                  view.setOpenQuote(open ? '' : quote.id);
                  view.setOpenLine('');
                }}>
                <View style={styles.quoteTop}>
                  <View style={styles.flex}>
                    <AppText bold>
                      {quote.id}
                      {quote.v ? ' v' + quote.v : ''}
                    </AppText>
                    <AppText sm muted>
                      Approved {quote.d}
                    </AppText>
                  </View>
                  <Pill label={quote.vd[1]} tone={VERDICT_TONE[quote.vd[0]]} />
                </View>
                <View style={styles.quoteCells}>
                  <Cell label="Basis" value={quote.bs} />
                  <Cell
                    label="Commitment"
                    value={
                      quote.basis === 'overall'
                        ? rupees(quote.mv) + ' / month'
                        : quote.basis === 'test'
                        ? quote.nA + ' test line' + (quote.nA > 1 ? 's' : '')
                        : '—'
                    }
                  />
                  <Cell
                    label="Period"
                    value={
                      quote.nA
                        ? quote.start.slice(0, 7) + ' → ' + quote.end.slice(0, 7)
                        : '—'
                    }
                  />
                  <Cell
                    label="Achieved"
                    value={quote.pc == null ? '—' : quote.pc + '%'}
                  />
                </View>
                <AppText sm bold color={colors.green}>
                  {open ? 'Hide detail ▴' : 'Show detail ▾'}
                </AppText>
              </Pressable>
              {open && <QuoteDetail quote={quote} view={view} />}
            </View>
          );
        })
      ) : (
        <>
          <AppText bold sm>
            No quotes approved in this period
          </AppText>
          <AppText sm muted>
            Choose a different period above.
          </AppText>
        </>
      )}
      <AppText sm muted style={styles.top8}>
        A commitment is kept when the customer reaches 90% of it by the end of
        the term, the same line that decides automatic renewal. Below that it is
        broken, renewal is manual and the price falls back to L2L on expiry.
      </AppText>
    </Card>
  );
}

function QuoteDetail({quote, view}: {quote: any; view: CommitmentView}) {
  if (!quote.nA) {
    return (
      <View style={styles.top8}>
        <AppText bold sm>
          No commitment was needed for this price
        </AppText>
        <AppText sm muted>
          It was approved without a volume or business commitment, so nothing is
          measured.
        </AppText>
      </View>
    );
  }
  if (quote.basis === 'overall') {
    return (
      <View style={styles.top8}>
        <AppText sm bold>
          Monthly business commitment · {rupees(quote.lines[0].cm)} a month
        </AppText>
        <AppText sm muted>
          All tests on the client code · every month of the term
        </AppText>
        <MonthTable months={quote.lines[0].M} kind="val" />
      </View>
    );
  }
  return (
    <View style={styles.top8}>
      <AppText sm bold>
        {quote.basis === 'ladder'
          ? 'Month-end discount ladder'
          : 'Per-test commitment'}
        {' · '}
        {quote.nA} line{quote.nA > 1 ? 's' : ''}
      </AppText>
      {quote.lines.map((line: any) => {
        // A line is only judged kept / broken once every month is closed and the term has ended.
        const status: [string, PillTone] =
          line.M.every((m: any) => m[5]) && quote.ended
            ? line.pct >= 90
              ? ['Kept', 'ok']
              : ['Broken', 'bad']
            : line.pct >= 100
            ? ['Met so far', 'ok']
            : line.pct >= 90
            ? ['Near', 'warn']
            : ['Short', 'bad'];
        const open = view.openLine === line.n;
        return (
          <View key={line.n} style={styles.line}>
            <Pressable onPress={() => view.setOpenLine(open ? '' : line.n)}>
              <View style={styles.quoteTop}>
                <View style={styles.flex}>
                  <AppText bold sm>
                    {line.n}
                  </AppText>
                  <AppText sm muted>
                    {line.lad
                      ? rupees(line.lp) + ' L2L · month-end ladder'
                      : rupees(line.lp) +
                        ' list → ' +
                        rupees(line.rp) +
                        ' special'}
                    {' · term '}
                    {Math.min(12, line.term)} months
                  </AppText>
                </View>
                <Pill label={status[0]} tone={status[1]} />
              </View>
              <AppText sm>
                Committed {commitQty(line.cm, line.ck)} / month · actual{' '}
                {commitQty(line.cA, line.ck)} · {line.pct}% {open ? '▴' : '▾'}
              </AppText>
            </Pressable>
            {open && (
              <>
                {line.lad && (
                  <AppText sm muted style={styles.top4}>
                    Ladder:{' '}
                    {line.lad.mode === 'single'
                      ? '100% met earns ' +
                        line.lad.single +
                        '%, otherwise nothing'
                      : line.lad.tiers
                          .map((tier: any) => tier[0] + '% → ' + tier[1] + '%')
                          .join(' · ')}
                  </AppText>
                )}
                <MonthTable months={line.M} kind={line.ck} />
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Tallest bar of the month chart, in design px. */
const BAR_MAX = 66;

/** Month-by-month bars and rows for one commitment line. */
function MonthTable({months, kind}: {months: any[]; kind: string}) {
  const peak = Math.max(1, ...months.map(m => Math.max(m[3], m[1])));
  return (
    <View style={styles.top6}>
      <View style={styles.chart}>
        {months.map(m => (
          <View key={m[0]} style={styles.chartColumn}>
            <View
              style={[
                styles.chartBar,
                {
                  height: vs(Math.max(1, (m[3] / peak) * BAR_MAX)),
                  backgroundColor: m[6]
                    ? colors.line
                    : m[5]
                    ? m[4] >= 100
                      ? '#2A6A4E'
                      : m[4] >= 90
                      ? '#E9A23B'
                      : '#C0392B'
                    : colors.gold,
                },
              ]}
            />
          </View>
        ))}
      </View>
      {months.map(m => {
        const status: [string, PillTone] = m[6]
          ? ['Upcoming', 'neutral']
          : m[5]
          ? meetTone(m[4])
          : m[7] >= 100
          ? ['On track', 'ok']
          : m[7] >= 90
          ? ['Near', 'warn']
          : ['At risk', 'bad'];
        const running = !m[5] && !m[6];
        return (
          <View key={m[0]} style={styles.monthRow}>
            <View style={styles.monthLabel}>
              <AppText sm bold>
                {m[0]}
              </AppText>
              {running && (
                <AppText sm muted style={styles.tiny}>
                  to date
                </AppText>
              )}
            </View>
            <View style={styles.flex}>
              <AppText sm>
                {m[6]
                  ? commitQty(m[1], kind)
                  : `${commitQty(m[3], kind)} of ${commitQty(
                      m[5] ? m[1] : m[2],
                      kind,
                    )}`}
                {m[6] ? '' : ` · ${m[4]}%`}
              </AppText>
              {running && (
                <AppText sm muted style={styles.tiny}>
                  month target {commitQty(m[1], kind)} · projected {m[7]}% ·
                  needs {kind === 'val' ? rupees(m[8]) : m[8]}/day
                </AppText>
              )}
            </View>
            <Pill label={status[0]} tone={status[1]} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  noBilling: {marginBottom: vs(8)},
  quote: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    padding: ms(12),
    marginBottom: vs(8),
  },
  quoteTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
  quoteCells: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(4)},
  line: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(8)},
  top4: {marginTop: vs(4)},
  top6: {marginTop: vs(6)},
  top8: {marginTop: vs(8)},
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: vs(70),
    gap: ms(2),
    marginBottom: vs(6),
  },
  chartColumn: {flex: 1, height: vs(70), justifyContent: 'flex-end'},
  chartBar: {borderRadius: 2},
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: vs(5),
    borderTopWidth: 1,
    borderColor: colors.line,
    gap: ms(6),
  },
  monthLabel: {width: s(62)},
  tiny: {fontSize: fs(10)},
});
