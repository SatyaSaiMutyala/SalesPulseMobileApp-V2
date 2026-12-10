import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {useQuoteCheckQuery} from '../../features/quotes/quotesApi';
import type {QuoteCheck} from '../../features/quotes/quotesApi';
import {INR, ladRp, num} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';

/**
 * "Approval check", as the website's (pricing.2.js rCheck): what the approver looks at before deciding —
 * this client's billing, credit, commitments and price requests, and for each test its special-price
 * history (GET /quotes/{id}/check). The signals, their wording and the confidence grade follow the website.
 */

type Tone = 'g' | 'a' | 'r' | 'n';
const TONE: Record<Tone, string> = {g: colors.ok, a: '#7A4800', r: colors.bad, n: colors.mute};
const BG: Record<Tone, string> = {g: '#EAF4EE', a: '#FFF3D9', r: '#FDECEA', n: '#F1F1EC'};
const PV: Record<string, [Tone, string]> = {
  kept: ['g', 'kept'],
  partly: ['a', 'partly kept'],
  under: ['r', 'under-used'],
  early: ['n', 'too early to measure'],
  none: ['n', 'no volume committed'],
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-03" -> "3 Dec 2026" */
export const fDs = (value?: string | null): string => {
  const m = String(value || '').match(/^(\d{4})-(\d\d)-(\d\d)/);
  return m ? +m[3] + ' ' + MONTHS[+m[2] - 1] + ' ' + m[1] : '';
};
const n1 = (v: any): string => (v == null ? '—' : v < 10 && v % 1 ? (+v).toFixed(1) : num(+v));
const pl = (n: number, word: string) => num(n) + ' ' + word + (n === 1 ? '' : 's');

/** Works out the signals and the grade from the check, as the website does. */
export function checkSignals(quote: any, data: QuoteCheck) {
  const c = data.client || {fresh: true};
  const sig: [Tone, string][] = [];
  const add = (tone: Tone, text: string) => sig.push([tone, text]);
  const groups: Record<string, {tone: Tone; items: [string, string][]}> = {};
  const lsig = (group: string, tone: Tone, name: string, text: string) =>
    (groups[group] || (groups[group] = {tone, items: []})).items.push([name, text]);

  const rows = (quote.items || []).map((line: any, index: number) => {
    const ref = data.lines?.[index] || {k: '', base: null};
    const h = (data.tests || {})[ref.k] || {n: 0, had: false};
    const base = ref.base;
    const rp = quote.basis === 'ladder' ? ladRp(+line.lp, quote) : +line.rp || 0;
    const lp = +line.lp || 0;
    const disc = lp ? Math.round((1 - rp / lp) * 100) : 0;
    const margin = base && rp ? Math.round(((rp - base) / rp) * 100) : null;
    const name = String(line.t);
    if (base && rp < base) {
      lsig('floor', 'r', name, `${name}: requested ${INR(rp)} is below the base floor ${INR(base)}.`);
    } else if (margin != null && margin < 15) {
      lsig('mar', 'a', name, `${name}: margin over base would be only ${margin}%.`);
    }
    if (h.had && h.ach != null && h.ach < 70) {
      lsig('under', 'r', name, `${name}: ${h.self ? 'the price approved here' : 'the earlier special price'} of ${INR(h.price)} was used at ${h.ach}% of its commitment.`);
    } else if (h.had && h.ach != null && h.ach >= 90) {
      lsig('kept', 'g', name, `${name}: ${h.self ? 'commitment' : 'earlier commitment'} kept (${h.ach}%).`);
    }
    if (!h.self && h.n && h.lo != null && rp < h.lo) {
      lsig('low', 'a', name, `${name}: ${INR(rp)} would be the lowest special price ever given on this test (lowest so far ${INR(h.lo)}).`);
    }
    const verdict: [Tone, string] = !h.had
      ? ['n', 'First time for this customer']
      : h.ach == null
      ? ['n', h.cmt ? 'Too early to measure' : 'No volume commitment']
      : h.ach >= 90
      ? ['g', 'Kept · ' + h.ach + '%']
      : h.ach >= 70
      ? ['a', 'Partly · ' + h.ach + '%']
      : ['r', 'Under-used · ' + h.ach + '%'];
    return {line, h, base, rp, lp, disc, margin, verdict};
  });

  const many: Record<string, (n: number) => string> = {
    floor: n => `${n} tests are priced below their base floor`,
    mar: n => `${n} tests would leave a margin over base under 15%`,
    under: n => `${n} tests had an earlier special price used at under 70% of its commitment`,
    kept: n => `${n} tests kept their earlier commitment (90% or more)`,
    low: n => `${n} tests would get the lowest special price ever given on that test`,
  };
  Object.keys(groups).forEach(key => {
    const g = groups[key];
    if (g.items.length <= 3) {
      g.items.forEach(item => add(g.tone, item[1]));
    } else {
      add(g.tone, `${many[key](g.items.length)}: ${g.items.slice(0, 3).map(item => item[0]).join(', ')} and ${g.items.length - 3} more.`);
    }
  });

  if (c.credit && c.ledger) {
    if (c.od > 0) {
      add('r', `${INR(c.od)} of the outstanding is overdue, oldest ${c.odd} days.`);
    }
    const cover = c.rev ? c.out / c.rev : 0;
    if (c.limit && c.out > c.limit) {
      add('r', `Outstanding ${INR(c.out)} is above the credit limit of ${INR(c.limit)}.`);
    }
    if (cover > 1.5) {
      add('r', `Outstanding is ${cover.toFixed(1)}× a month's billing.`);
    } else if (cover > 1) {
      add('a', `Outstanding is ${cover.toFixed(1)}× a month's billing.`);
    }
  }
  let trend: [Tone, string] = ['n', 'Flat'];
  if (c.fresh) {
    add('a', 'No billing history on this code yet.');
  } else {
    if (c.kt && c.ck / c.kt < 0.6) {
      add('r', `Only ${c.ck} of ${c.kt} earlier commitments were kept.`);
    } else if (c.kt && c.ck === c.kt) {
      add('g', `All ${c.kt} earlier commitment${c.kt === 1 ? ' was' : 's were'} kept.`);
    }
    if (c.rj >= 2) {
      add('a', `${c.rj} of the last ${c.req} price requests were rejected.`);
    }
    const P = c.perf;
    if (P && P.sum && P.sum.n) {
      const S = P.sum;
      if (S.pct != null) {
        add(
          S.pct >= 90 ? 'g' : S.pct >= 70 ? 'a' : 'r',
          `Earlier special prices for this client: on average ${S.pct}% of the committed volume used, across ${pl(S.measured, 'measured test')} (${S.kept} kept, ${S.partly} partly, ${S.under} under-used${S.early ? ', ' + S.early + ' too early to measure' : ''}).`,
        );
      } else {
        add(
          'n',
          `${pl(S.n, 'earlier special price')} for this client, none measurable yet${S.early ? ' (' + S.early + ' approved too recently)' : ''}${S.none ? ' · ' + S.none + ' without a volume commitment' : ''}.`,
        );
      }
      (P.latest || []).forEach((x: any) => {
        const pv = PV[x.v] || PV.none;
        add(
          pv[0],
          `${x.t} at ${INR(x.price)} (${x.q}, approved ${fDs(x.at)}): ${
            x.ach != null
              ? `${n1(x.avg)} / month vs ${n1(x.cmt)} committed · ${pv[1]} ${x.ach}%`
              : x.v === 'none'
              ? 'no volume committed' + (x.avg != null ? ' · ' + n1(x.avg) + ' / month billed' : '')
              : 'approved recently, too early to measure'
          }.`,
        );
      });
    }
    if (c.mg != null) {
      add(c.mg < 22 ? 'a' : 'g', c.mg < 22 ? `Margin on this client is ${c.mg}%, below the 25% norm.` : `Margin on this client is ${c.mg}%.`);
    }
    const m = c.m || [0, 0, 0, 0, 0, 0];
    const a0 = (m[0] || 0) + (m[1] || 0);
    const a1 = (m[4] || 0) + (m[5] || 0);
    trend = a1 >= a0 * 1.1 && a1 > 0 ? ['g', 'Growing'] : a1 <= a0 * 0.9 ? ['a', 'Falling'] : ['n', 'Flat'];
    if (trend[0] === 'a') {
      add('a', 'Monthly business has fallen over six months.');
    } else if (trend[0] === 'g') {
      add('g', 'Monthly business has grown over six months.');
    }
  }

  // A summary line counts for every test it stands for.
  const extra = (tone: Tone) =>
    Object.values(groups)
      .filter(g => g.tone === tone && g.items.length > 3)
      .reduce((n, g) => n + g.items.length - 1, 0);
  const red = sig.filter(x => x[0] === 'r').length + extra('r');
  const amber = sig.filter(x => x[0] === 'a').length + extra('a');
  const grade: [Tone, string, string] = red
    ? ['r', 'Weak', 'Red signals need a reason in the approver note before approving.']
    : amber > 1
    ? ['a', 'Watch', 'Approve with conditions, or counter the lines flagged.']
    : ['g', 'Good', 'Nothing against approving as requested.'];
  return {client: c, rows, sig, grade, trend};
}

function Chip({tone, text}: {tone: Tone; text: string}) {
  return (
    <View style={[styles.chip, {backgroundColor: BG[tone]}]}>
      <AppText sm bold color={TONE[tone]}>
        {text}
      </AppText>
    </View>
  );
}

function Row({label, value, tone}: {label: string; value: string; tone?: Tone}) {
  return (
    <View style={styles.row}>
      <AppText sm muted style={styles.flex}>
        {label}
      </AppText>
      <AppText sm bold color={tone ? TONE[tone] : colors.ink}>
        {value}
      </AppText>
    </View>
  );
}

/** The Approval check of one request. Open by default for the approver. */
export function ApprovalCheckCard({quote, startOpen}: {quote: any; startOpen: boolean}) {
  const [open, setOpen] = useState(startOpen);
  const {data, isLoading, isError} = useQuoteCheckQuery(quote.id, {skip: !quote.items?.length});
  if (!quote.items?.length) {
    return null;
  }
  const head = (sub: string) => (
    <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{expanded: open}}>
      <AppText bold>{(open ? '▾ ' : '▸ ') + 'Approval check'}</AppText>
      <AppText sm muted>
        {sub}
      </AppText>
    </Pressable>
  );
  if (!data) {
    return (
      <Card>
        {head(
          isError
            ? 'The billing and price history could not be read just now. Open the request again to retry.'
            : isLoading
            ? 'Reading this client’s billing, commitments and price history…'
            : 'What the approver looks at before deciding',
        )}
      </Card>
    );
  }
  const {client: c, rows, sig, grade, trend} = checkSignals(quote, data);
  const credit = c.credit
    ? [
        ['Outstanding', c.ledger ? INR(c.out) + (c.rev ? ' · ' + (c.out / c.rev).toFixed(1) + '× monthly billing' : '') : 'No ledger entries on file yet'],
        ['Payment', 'Postpaid (credit)'],
        ['Credit limit', INR(c.limit || 0)],
        ['Overdue', !c.ledger ? '—' : c.od ? INR(c.od) + ' · oldest ' + c.odd + ' days' : 'None'],
        ['Avg days to pay', c.dtp == null ? '—' : c.dtp + ' days'],
      ]
    : [
        ['Payment', c.pay === 'PR' ? 'Prepaid' : c.pay === 'CA' ? 'Cash' : c.pay || '—'],
        ['Outstanding', 'None · pays before reports'],
      ];

  return (
    <Card>
      {head('What the approver looks at before deciding · billing to ' + (data.asOf ? fDs(data.asOf) : '—'))}
      <View style={[styles.verdict, {backgroundColor: BG[grade[0]]}]}>
        <AppText sm muted bold>
          APPROVAL CONFIDENCE
        </AppText>
        <AppText bold color={TONE[grade[0]]} style={styles.grade}>
          {grade[1]}
        </AppText>
        <AppText sm>{grade[2]}</AppText>
      </View>
      {open && (
        <>
          {(sig.length ? sig : ([['g', 'No signals.']] as [Tone, string][])).map((s, i) => (
            <View key={i} style={styles.signal}>
              <View style={[styles.dot, {backgroundColor: TONE[s[0]]}]} />
              <AppText sm style={styles.flex}>
                {s[1]}
              </AppText>
            </View>
          ))}

          <AppText mono sm muted bold style={styles.section}>
            {'THE TESTS REQUESTED · ' + pl(rows.length, 'line')}
          </AppText>
          {rows.map((r: any, i: number) => (
            <View key={i} style={styles.test}>
              <View style={styles.testHead}>
                <AppText sm bold style={styles.flex}>
                  {r.line.t}
                </AppText>
                <Chip tone={r.verdict[0]} text={r.verdict[1]} />
              </View>
              <AppText sm muted>
                {(r.line.kind || 'Test') + (r.line.code ? ' · ' + r.line.code : '')}
              </AppText>
              <Row
                label="Price asked"
                value={`${INR(r.rp)} vs ${INR(r.lp)} · ${r.disc < 0 ? '+' + -r.disc + '% above list' : '−' + r.disc + '%'}`}
              />
              <Row
                label="Base floor · margin"
                value={r.base ? `${INR(r.base)} · ${r.margin}%` : 'No base price on file'}
                tone={r.base ? (r.margin < 15 ? 'r' : 'g') : undefined}
              />
              <Row
                label="Given before (all clients)"
                value={r.h.n ? `${pl(r.h.n, 'approval')} · ${r.h.act} running · lowest ${INR(r.h.lo)} · typical ${INR(r.h.ty)}` : 'Never given a special price before'}
              />
              <Row
                label="This client, earlier"
                value={
                  r.h.had
                    ? `${INR(r.h.price)} · ${r.h.moAgo ? r.h.moAgo + ' month' + (r.h.moAgo === 1 ? '' : 's') + ' ago' : 'this month'} · ${r.h.cmt ? 'committed ' + num(r.h.cmt) + ' / month' : 'no volume commitment'}${r.h.still ? ' · still in force' : ' · lapsed'}`
                    : 'None before'
                }
              />
              <Row
                label="How it performed"
                value={
                  r.h.had && r.h.sinceN
                    ? `${n1(r.h.avgSince || 0)} / month actual${r.h.cmt ? ' vs ' + num(r.h.cmt) + ' committed' : ''} · ${INR(r.h.billed || 0)} in 6 months`
                    : (r.h.m || []).reduce((a: number, x: number) => a + x, 0)
                    ? `${n1(r.h.avg || 0)} / month billed · ${INR(r.h.billed || 0)} in 6 months${r.h.had ? ' · price started ' + fDs(r.h.on) : ''}`
                    : '—'
                }
              />
            </View>
          ))}

          <AppText mono sm muted bold style={styles.section}>
            THE CLIENT'S BUSINESS
          </AppText>
          {c.fresh ? (
            <AppText sm style={styles.fresh}>
              {(/^LEAD-/i.test(quote.code || '') ? 'This lead has no client code yet, so there is' : 'This client code has') +
                " no billing history. There is nothing to check against, so the commitment and the salesperson's note carry the decision."}
            </AppText>
          ) : (
            <View style={styles.box}>
              <AppText sm bold>
                Business with us
              </AppText>
              <Row label="Revenue / month (avg 6 months)" value={INR(c.rev)} />
              <Row label="Trend" value={trend[1]} tone={trend[0]} />
              <Row label="Tests / month" value={num(c.tests || 0)} />
              <Row label="On special price" value={(c.sp || 0) + '% of tests'} />
              <Row label="Client since" value={fDs(c.since) + (c.months ? ' · ' + c.months + ' mo' : '')} />
              <Row label="Last bill" value={fDs(c.last)} />
            </View>
          )}
          <View style={styles.box}>
            <AppText sm bold>
              {'Credit & payment'}
            </AppText>
            {credit.map(([label, value]) => (
              <Row key={label} label={label} value={value} />
            ))}
          </View>
          <View style={styles.box}>
            <AppText sm bold>
              Track record
            </AppText>
            <Row label="Ended commitments kept (90%+)" value={c.kt ? c.ck + ' of ' + c.kt : '—'} />
            <Row
              label="Special prices used"
              value={c.perf && c.perf.sum.pct != null ? c.perf.sum.pct + '% of commitment · ' + pl(c.perf.sum.measured, 'test') : '—'}
              tone={c.perf && c.perf.sum.pct != null ? (c.perf.sum.pct < 70 ? 'r' : 'g') : undefined}
            />
            <Row label="Commitments running" value={String(c.run || 0)} />
            <Row label="Price requests · 12 m" value={(c.req || 0) + ' raised · ' + (c.rj || 0) + ' rejected'} />
            <Row label="Margin on this client" value={c.mg == null ? '—' : c.mg + '%'} tone={c.mg == null ? undefined : c.mg < 22 ? 'r' : 'g'} />
          </View>
          <AppText sm muted style={styles.section}>
            From billing (revenue, tests), the ledger (outstanding, days to pay), the price master (base floor), the commitments
            register (kept / running) and test costs (margin).
          </AppText>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  verdict: {borderRadius: ms(12), padding: ms(12), marginTop: vs(10)},
  grade: {fontSize: 20, marginVertical: vs(2)},
  signal: {flexDirection: 'row', gap: ms(8), alignItems: 'flex-start', marginTop: vs(8)},
  dot: {width: 8, height: 8, borderRadius: 4, marginTop: vs(6)},
  section: {marginTop: vs(14), marginBottom: vs(6)},
  test: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(8)},
  testHead: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  chip: {borderRadius: 99, paddingHorizontal: ms(8), paddingVertical: vs(2)},
  row: {flexDirection: 'row', gap: ms(10), marginTop: vs(4)},
  fresh: {marginBottom: vs(8)},
  box: {borderWidth: 1, borderColor: colors.line, borderRadius: ms(12), padding: ms(10), marginTop: vs(8)},
});
