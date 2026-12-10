import React, {useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Pill, Sheet} from '../../components/ui';
import {usePriceHistoryQuery} from '../../features/quotes/quotesApi';
import type {PriceHistoryLine} from '../../features/quotes/quotesApi';
import {INR, num} from '../../services/pricing';
import {colors, ms, vs} from '../../theme';
import {fDs} from './ApprovalCheckCard';
import {OptionChips} from './PricingControls';
import {STATUS_TONE} from './pricingHelpers';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (key: string) => {
  const [y, m] = key.split('-');
  return MONTHS[+m - 1] + ' ' + y;
};
const n1 = (v: number | null | undefined) => (v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('en-IN'));

/** How an approved price has done since approval (the website's chPf). */
const performance = (line: PriceHistoryLine): [string, string] | null => {
  if (!['Approved', 'Accepted'].includes(line.st)) {
    return null;
  }
  const x = line.perf;
  if (!x) {
    return ['—', ''];
  }
  if (x.ach != null) {
    const word = x.v === 'kept' ? 'Kept' : x.v === 'partly' ? 'Partly' : 'Under-used';
    return [`${word} · ${x.ach}%`, `${n1(x.avg)} / month vs ${n1(x.cmt)} · ${x.months} month${x.months === 1 ? '' : 's'}`];
  }
  return x.v === 'none'
    ? ['No volume committed', x.avg != null ? `${n1(x.avg)} / month billed` : '']
    : ['Too early to measure', 'no full billing month yet'];
};

type Props = {
  visible: boolean;
  onClose: () => void;
  code: string;
  name: string;
  /** Opens a request from the list. */
  onOpen: (quoteNo: string) => void;
};

/**
 * A customer's special prices, month by month (the website's "Special prices given"): every line of
 * their requests, newest first, by client code (else by name), with how each approved price has performed.
 */
export function PriceHistorySheet({visible, onClose, code, name, onOpen}: Props) {
  const [month, setMonth] = useState('');
  const [show, setShow] = useState<'ok' | 'all'>('ok');
  const {data, isLoading, isError} = usePriceHistoryQuery({code, name}, {skip: !visible});
  const all = data?.lines || [];
  const shown = all.filter(line => show === 'all' || ['Approved', 'Accepted'].includes(line.st));
  const months = [...new Set(shown.map(line => line.month).filter(Boolean))];
  const list = shown.filter(line => !month || line.month === month);
  const requests = new Set(shown.map(line => line.quote)).size;
  const old = new Set(all.filter(line => line.old).map(line => line.quote)).size;

  let last = '';
  return (
    <Sheet visible={visible} onClose={onClose} title="Special prices given">
      <AppText bold>{name}</AppText>
      <AppText sm muted style={styles.gap}>
        {(code ? code + ' · ' : '') +
          (all.length
            ? `${shown.length} line${shown.length === 1 ? '' : 's'} in ${requests} request${requests === 1 ? '' : 's'}${old ? ` · ${old} from the old application` : ''}`
            : 'No price requests for this customer yet')}
      </AppText>
      <OptionChips
        label="Show"
        value={show}
        onChange={value => {
          setShow(value);
          setMonth('');
        }}
        options={[
          ['ok', 'Approved prices'],
          ['all', 'Every decision'],
        ]}
      />
      {months.length > 1 && (
        <OptionChips
          label="Month"
          value={month}
          onChange={setMonth}
          options={[['', 'All months'] as [string, string]].concat(
            months.map(key => [key, `${monthLabel(key)} (${shown.filter(line => line.month === key).length})`] as [string, string]),
          )}
        />
      )}
      {isLoading ? (
        <ActivityIndicator color={colors.green} style={styles.gap} />
      ) : isError ? (
        <AppText sm muted>
          The price history could not be read just now.
        </AppText>
      ) : !list.length ? (
        <AppText sm muted style={styles.gap}>
          {all.length ? 'Nothing to show for this choice.' : 'No price requests for this customer yet.'}
        </AppText>
      ) : (
        list.map((line, index) => {
          const heading = line.month !== last ? line.month : '';
          last = line.month;
          const perf = performance(line);
          return (
            <View key={line.quote + line.t + index}>
              {!!heading && (
                <AppText mono sm muted bold style={styles.monthHead}>
                  {monthLabel(heading).toUpperCase() + ' · ' + list.filter(other => other.month === heading).length + ' lines'}
                </AppText>
              )}
              <View style={styles.line}>
                <View style={styles.top}>
                  <View style={styles.flex}>
                    <AppText sm bold>
                      {line.t}
                    </AppText>
                    <AppText sm muted>
                      {line.kind + (line.code ? ' · ' + line.code : '')}
                    </AppText>
                  </View>
                  <Pill label={line.st === 'Accepted' ? 'Accepted counter' : line.st} tone={STATUS_TONE[line.st]} />
                </View>
                <AppText sm>
                  {(line.lp ? INR(line.lp) + ' → ' : '') +
                    INR(line.price) +
                    (line.disc != null ? ' · ' + line.disc + '% off L2L' : '') +
                    ' · ' +
                    (line.commit ? num(line.commit.qty) + ' / ' + line.commit.per : 'No volume commitment')}
                </AppText>
                <AppText sm muted>
                  {'Valid till ' + (line.ex ? fDs(line.ex) : line.term ? line.term + ' months' : '—')}
                </AppText>
                {!!perf && (
                  <AppText sm>
                    <AppText sm bold>
                      {perf[0]}
                    </AppText>
                    {perf[1] ? ' · ' + perf[1] : ''}
                  </AppText>
                )}
                <Pressable onPress={() => onOpen(line.quote)} accessibilityRole="button" hitSlop={6}>
                  <AppText sm bold color={colors.green}>
                    {line.quote + (line.old ? ' (old)' : '') + ' · ' + line.on + ' · ' + line.by + '  ›'}
                  </AppText>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  gap: {marginBottom: vs(10)},
  monthHead: {marginTop: vs(12), marginBottom: vs(4)},
  line: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(8), gap: vs(2)},
  top: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
});
