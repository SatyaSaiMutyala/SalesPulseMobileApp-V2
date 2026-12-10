import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {useQuoteCheckQuery} from '../../features/quotes/quotesApi';
import type {CostRoute, QuoteCheck, TruCostRow} from '../../features/quotes/quotesApi';
import {INR, lm} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {fDs} from './ApprovalCheckCard';
import {askedPrice} from './repeatCheck';

/**
 * TruCost (the full cost to the company), for management and the CMD only, as the website's Special Pricing Request
 * (pricing.2.js tcCell / costTbl): under each line the TruCost target for the lab that runs the test, the margin the
 * asked price leaves over it and where the test is done; and a summary card for the whole request. The server picks
 * the lab and the route (GET /quotes/{id}/check, lines[].tc / lines[].route); only `cost` viewers get them.
 */

const ROUTE: Record<CostRoute['r'], [string, string, string]> = {
  IH: ['IN-HOUSE', '#E6F2EC', '#1F6B4A'],
  OH: ['OUTHOUSE', '#FCEBC8', '#6B4200'],
  OS: ['OUTSOURCE', '#EDE7F8', '#4A2F86'],
};

/** The line's TruCost row and route from the check, or nulls. */
export function costOf(data: QuoteCheck | undefined, index: number): {tc: TruCostRow | null; route: CostRoute | null} {
  const line = data?.lines?.[index];
  return {tc: line?.tc || null, route: line?.route || null};
}

/** % the asked price leaves over the TruCost target (negative = below it); null without a target. */
export const tcMargin = (asked: number, tc: TruCostRow | null): number | null =>
  asked > 0 && tc && tc.target > 0 ? Math.round(((asked - tc.target) / asked) * 100) : null;

/** "−₹40" / "₹40" */
const INRs = (v: number) => (v < 0 ? '−' : '') + INR(Math.abs(Math.round(v)));
/** "25%" / "−11%" */
const pctS = (v: number) => (v < 0 ? '−' + -v : String(v)) + '%';
const labShort = (s: string) => String(s || '').replace(/^TrustLab\s*-?\s*/i, '');

function RouteChip({route}: {route: CostRoute}) {
  const [label, bg, ink] = ROUTE[route.r];
  return (
    <View style={styles.route}>
      <View style={[styles.chip, {backgroundColor: bg}]}>
        <AppText sm bold color={ink}>
          {label}
        </AppText>
      </View>
      <AppText sm muted style={styles.flex}>
        {route.where.replace(/^(In-house|Outhouse|Outsource)\s·\s/, '')}
      </AppText>
    </View>
  );
}

/** Under a quote line, for management and the CMD: the TruCost target, the margin over it, the lab and the route. */
export function TruCostLine({quote, line, index}: {quote: any; line: any; index: number}) {
  const {data} = useQuoteCheckQuery(quote.id, {skip: !quote.id || quote.st === 'Draft' || !quote.items?.length});
  if (!data?.cost || quote.st === 'Draft') {
    return null;
  }
  const {tc, route} = costOf(data, index);
  if (!tc || !(tc.target > 0)) {
    return (
      <View style={[styles.box, styles.na]}>
        <AppText mono sm muted bold>
          TRUCOST TARGET
        </AppText>
        <AppText sm muted>
          Not costed in TruCost yet
        </AppText>
        {route && <RouteChip route={route} />}
      </View>
    );
  }
  const asked = askedPrice(quote, line);
  const mg = tcMargin(asked, tc);
  const below = mg != null && mg < 0;
  return (
    <View style={[styles.box, below ? styles.low : styles.ok]}>
      <View style={styles.head}>
        <AppText mono sm muted bold style={styles.flex}>
          TRUCOST TARGET
        </AppText>
        <AppText bold>{INR(Math.round(tc.target))}</AppText>
      </View>
      {mg != null && (
        <>
          <AppText sm bold color={below ? colors.bad : colors.ok}>
            {`${below ? '▼' : '▲'} margin ${pctS(mg)}`}
          </AppText>
          <View style={styles.bar}>
            <View style={[styles.fill, {backgroundColor: below ? colors.bad : colors.ok, width: below ? '100%' : `${Math.round((tc.target / asked) * 100)}%`}]} />
          </View>
          <AppText sm>
            {below ? `Asked ${INRs(asked)} is ${INRs(tc.target - asked)} below target` : `${INRs(asked - tc.target)} over target per test`}
          </AppText>
        </>
      )}
      <AppText sm muted>
        {labShort(tc.labName) + (tc.own ? '' : ' · not costed at this lab') + (tc.at ? ' · costed ' + fDs(tc.at) : '')}
      </AppText>
      <AppText sm muted>{`Target ${INR(tc.target)} = True CPRT ${INR(tc.tcprt)} ÷ (1 − the lab's profit margin) · CPRT ${INR(tc.cprt)}`}</AppText>
      {route && <RouteChip route={route} />}
    </View>
  );
}

/** The whole request at its commitment: TruCost per month, the asked value per month, and the margin. */
export function truCostTotals(quote: any, data: QuoteCheck) {
  let cost = 0;
  let value = 0;
  let tests = 0;
  let missing = 0;
  let last = '';
  const rows = (quote.items || []).map((line: any, index: number) => {
    const {tc, route} = costOf(data, index);
    const asked = askedPrice(quote, line);
    const v = lm(quote, line, asked) || 0;
    const n = asked ? v / asked : 0;
    if (tc && tc.target > 0) {
      cost += tc.target * n;
      value += v;
      tests += n;
      if (tc.at && tc.at > last) {
        last = tc.at;
      }
    } else {
      missing++;
    }
    return {line, tc, route, asked, mg: tcMargin(asked, tc)};
  });
  return {rows, cost, value, tests, missing, last, margin: value ? Math.round(((value - cost) / value) * 100) : 0};
}

/** Under the lines, for management and the CMD: TruCost · cost to the company. */
export function TruCostCard({quote}: {quote: any}) {
  const {data} = useQuoteCheckQuery(quote.id, {skip: !quote.id || quote.st === 'Draft' || !quote.items?.length});
  if (!data?.cost || quote.st === 'Draft' || !quote.items?.length) {
    return null;
  }
  const t = truCostTotals(quote, data);
  const lab = String(data.client?.lab || '');
  return (
    <Card>
      <AppText bold>TruCost · cost to the company</AppText>
      <AppText sm muted>
        {(lab ? "Client's lab " + lab.replace(/^TL\s+/i, '') : 'Client lab not on file') + (t.last ? ' · costed up to ' + fDs(t.last) : '')}
      </AppText>
      {t.rows.map((r: any, i: number) => (
        <View key={i} style={styles.row}>
          <View style={styles.flex}>
            <AppText sm bold>
              {r.line.t}
            </AppText>
            <AppText sm muted>
              {r.route ? r.route.where : 'Not on the eDOS list'}
            </AppText>
          </View>
          <View style={styles.right}>
            <AppText sm>{`${r.tc && r.tc.target > 0 ? INR(Math.round(r.tc.target)) : '—'} → ${INR(r.asked)}`}</AppText>
            {r.mg == null ? (
              <AppText sm muted>
                no TruCost yet
              </AppText>
            ) : (
              <AppText sm bold color={r.mg < 0 ? colors.bad : colors.ok}>
                {`${pctS(r.mg)} · ${INRs(r.asked - r.tc.target)} / test`}
              </AppText>
            )}
          </View>
        </View>
      ))}
      {t.tests > 0 && (
        <View style={[styles.row, styles.total]}>
          <View style={styles.flex}>
            <AppText sm bold>
              Per month at commitment
            </AppText>
            <AppText sm muted>
              {`${Math.round(t.tests).toLocaleString('en-IN')} tests${t.missing ? ' · ' + t.missing + ' line' + (t.missing > 1 ? 's' : '') + ' without a TruCost target left out' : ''}`}
            </AppText>
          </View>
          <View style={styles.right}>
            <AppText sm>{`${INR(Math.round(t.cost))} → ${INR(Math.round(t.value))}`}</AppText>
            <AppText sm bold color={t.margin < 0 ? colors.bad : colors.ok}>
              {`${pctS(t.margin)} · ${INRs(t.value - t.cost)} / month`}
            </AppText>
          </View>
        </View>
      )}
      <AppText sm muted style={styles.hint}>
        Shown to CMD and management only. Target is TruCost's price for the lab that runs the test: True CPRT ÷ (1 − the lab's
        profit margin). Margin = (asked − target) ÷ asked.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  box: {borderRadius: ms(12), padding: ms(10), marginTop: vs(10), gap: vs(3)},
  ok: {backgroundColor: '#EAF4EE'},
  low: {backgroundColor: '#FDECEA'},
  na: {backgroundColor: '#F1F1EC'},
  head: {flexDirection: 'row', alignItems: 'center'},
  bar: {height: vs(6), borderRadius: 99, backgroundColor: colors.white, overflow: 'hidden'},
  fill: {height: '100%', borderRadius: 99},
  route: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginTop: vs(4)},
  chip: {borderRadius: 99, paddingHorizontal: ms(8), paddingVertical: vs(2)},
  row: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(8), borderTopWidth: 1, borderColor: colors.line},
  right: {alignItems: 'flex-end'},
  total: {borderTopWidth: 2},
  hint: {marginTop: vs(8)},
});
