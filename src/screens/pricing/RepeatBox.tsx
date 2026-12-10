import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Icon} from '../../components/ui';
import {useQuoteCheckQuery} from '../../features/quotes/quotesApi';
import {INR, num} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {fDs} from './ApprovalCheckCard';
import {costOf, tcMargin} from './TruCost';
import {Tone, askedPrice, n1, notRepeatText, repAgo, repDrop, repOf, repPerf, repSug, repVerdict} from './repeatCheck';

const INK: Record<Tone, string> = {g: colors.ok, a: '#7A4800', r: colors.bad, n: colors.mute};
const BG: Record<Tone, string> = {g: '#EAF4EE', a: '#FFF3D9', r: '#FDECEA', n: '#F1F1EC'};
const AMBER = '#7A4800';

function Figure({label, value, sub}: {label: string; value: string; sub: string}) {
  return (
    <View style={styles.figure}>
      <AppText sm muted>
        {label}
      </AppText>
      <AppText bold>{value}</AppText>
      <AppText sm muted>
        {sub}
      </AppText>
    </View>
  );
}

/**
 * Under a quote line: "Repeat within 6 months" (this client got a special price on the same test on another
 * request in the six months before this one) with how it did and a suggestion, or "Not a repeat". As the
 * website's repH / norepH. Reads the Approval check (already loaded for the request, so no extra call).
 */
export function RepeatBox({quote, line, index, approver}: {quote: any; line: any; index: number; approver: boolean}) {
  const {data} = useQuoteCheckQuery(quote.id, {skip: !quote.id || quote.st === 'Draft' || !quote.items?.length});
  if (!data || quote.st === 'Draft') {
    return null;
  }
  const r = repOf(data, index);
  if (!r) {
    const text = notRepeatText(data, index, fDs);
    return text ? (
      <View style={styles.norep} accessibilityRole="text">
        <Icon name="checkmark-circle" size={16} color={colors.ok} />
        <AppText sm style={styles.flex}>
          <AppText sm bold color={colors.ok}>
            Not a repeat
          </AppText>
          {' — ' + text}
        </AppText>
      </View>
    ) : null;
  }

  const asked = askedPrice(quote, line);
  const d = repDrop(r, asked);
  const perf = repPerf(r);
  const vk = repVerdict(r);
  // TruCost is weighed too when this person sees it (management and the CMD), as on the website.
  const g = repSug(r, asked, data.cost ? tcMargin(asked, costOf(data, index).tc) : null);
  const pending = line.st === 'Pending';

  return (
    <View style={styles.box} accessibilityRole="summary">
      <View style={styles.head}>
        <Icon name="repeat" size={16} color={AMBER} />
        <AppText bold color={AMBER} style={styles.flex}>
          Repeat within 6 months
        </AppText>
        <View style={[styles.badge, {backgroundColor: BG[vk[0]]}]}>
          <AppText sm bold color={INK[vk[0]]}>
            {vk[1]}
          </AppText>
        </View>
      </View>
      <AppText sm muted>
        {`Approved ${repAgo(r)}${r.ref ? ' on ' + r.ref : ''} · ${fDs(r.on)}${r.still ? ' · still in force' : ' · lapsed'}`}
      </AppText>

      <View style={styles.figures}>
        <Figure
          label="Earlier price"
          value={INR(r.price)}
          sub={d > 0 ? 'now asking ' + d + '% lower' : d < 0 ? 'now asking ' + -d + '% more' : 'same price asked'}
        />
        <Figure label="Committed" value={r.cmt ? num(r.cmt) + ' / month' : '—'} sub={r.cmt ? 'tests' : 'no volume committed'} />
        <Figure
          label="Actual since"
          value={r.sinceN ? n1(r.avgSince || 0) + ' / month' : '—'}
          sub={
            r.sinceN
              ? r.cmt && r.ach != null
                ? r.ach + '% of commitment'
                : r.sinceN + ' month' + (r.sinceN > 1 ? 's' : '') + ' billed'
              : 'no billing month yet'
          }
        />
      </View>

      <AppText sm muted style={styles.gap}>
        Suggestion
      </AppText>
      <View style={styles.bar} accessibilityLabel={`Approve ${g.ap}%, reject ${g.rj}%`}>
        <View style={[styles.barApprove, {flex: g.ap}]} />
        <View style={[styles.barReject, {flex: g.rj}]} />
      </View>
      <View style={styles.barText}>
        <AppText sm bold color={colors.ok}>
          {`Approve ${g.ap}%`}
        </AppText>
        <AppText sm bold color={colors.bad}>
          {`Reject ${g.rj}%`}
        </AppText>
      </View>

      <AppText sm color={INK[perf[0]] === colors.mute ? colors.ink : INK[perf[0]]} style={styles.gap}>
        {perf[1]}
      </AppText>
      <AppText sm muted>
        {'Weighed: ' + g.why.join(' · ') + '.'}
      </AppText>
      {approver && pending && (
        <AppText sm bold color={AMBER} style={styles.gap}>
          {line.rreason && String(line.rreason).trim()
            ? 'Reason given: “' + String(line.rreason).trim() + '”'
            : 'Approving it again needs a reason.'}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  gap: {marginTop: vs(8)},
  box: {backgroundColor: '#FFF8E8', borderWidth: 1, borderColor: '#F2D9A6', borderRadius: ms(12), padding: ms(10), marginTop: vs(10)},
  head: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginBottom: vs(2)},
  badge: {borderRadius: 99, paddingHorizontal: ms(8), paddingVertical: vs(2)},
  figures: {flexDirection: 'row', gap: ms(8), marginTop: vs(8)},
  figure: {flex: 1, backgroundColor: colors.white, borderRadius: ms(10), padding: ms(8)},
  bar: {flexDirection: 'row', height: vs(8), borderRadius: 99, overflow: 'hidden', marginTop: vs(4)},
  barApprove: {backgroundColor: colors.ok},
  barReject: {backgroundColor: '#F3B8B1'},
  barText: {flexDirection: 'row', justifyContent: 'space-between', marginTop: vs(4)},
  norep: {flexDirection: 'row', gap: ms(6), alignItems: 'flex-start', backgroundColor: '#EAF4EE', borderRadius: ms(10), padding: ms(8), marginTop: vs(10)},
});
