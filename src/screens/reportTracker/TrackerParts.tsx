import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {ApiError} from '../../api/types';
import {AppText, Button, Card, Icon, Pill, Screen, Skeleton} from '../../components/ui';
import {GUTTER, colors, ms, s as sx, vs} from '../../theme';
import {BY, CHIP, fd, fdq, fdt, heldBy, holdStage, holds, holdSub, hrs, sof, spanTxt, stats, stTxt, tatTxt} from './rtat';
import type {Clock} from './useTracker';

export const pctTone = (p: number | null) => (p == null ? colors.ink : p >= 95 ? colors.ok : p >= 85 ? colors.warn : colors.bad);

/** While the data loads, or when it could not. */
export function TrackerWaiting({title, error, isLoading, onRetry, onBack}: {title: string; error: unknown; isLoading: boolean; onRetry: () => void; onBack: () => void}) {
  const failure = error as ApiError | undefined;
  return (
    <Screen title={title} subtitle="Clients’ reports from the LIS" back onBack={onBack} sample={false}>
      {isLoading || !failure ? (
        <Skeleton kind="detail" />
      ) : (
        <Card>
          <AppText bold>{failure.message}</AppText>
          <View style={styles.retry}>
            <Button small variant="outline" icon="refresh" title="Try again" onPress={onRetry} />
          </View>
        </Card>
      )}
    </Screen>
  );
}

/** How each state looks: colour, soft background and icon. */
export const LOOK: Record<string, {ink: string; bg: string; icon: string}> = {
  od: {ink: colors.bad, bg: colors.badBg, icon: 'alert-circle'},
  due: {ink: colors.warn, bg: colors.warnBg, icon: 'time'},
  pend: {ink: colors.ink, bg: colors.bg, icon: 'hourglass'},
  hold: {ink: colors.blue, bg: colors.blueBg, icon: 'pause-circle'},
  late: {ink: colors.warn, bg: colors.warnBg, icon: 'checkmark-done'},
  rel: {ink: colors.ok, bg: colors.okBg, icon: 'checkmark-circle'},
  ns: {ink: colors.mute, bg: colors.bg, icon: 'flask'},
  cx: {ink: colors.mute, bg: colors.bg, icon: 'close-circle'},
};

/** The status sentence in its colour, on a soft band ("Overdue by 17 h"). */
export function StatusBand({k, text}: {k: string; text: string}) {
  const look = LOOK[k] || LOOK.pend;
  return (
    <View style={[styles.band, {backgroundColor: look.bg}]}>
      <Icon name={look.icon} size={16} color={look.ink} />
      <AppText sm bold color={look.ink} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

/** One fact: a small label over its value. */
function Fact({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.flex}>
      <AppText sm muted>
        {label}
      </AppText>
      <AppText sm bold>
        {value}
      </AppText>
    </View>
  );
}

/**
 * One visit as a card: who, which order and client, the tests, what is happening now (in colour), and when it is
 * due or was released. A tap opens the visit in full (route 'ReportTrackerVisit').
 */
export const VisitCard = React.memo(function Visit({c, r, st, client}: {c: Clock; r: any; st?: any; client?: string}) {
  const navigation = useNavigation<any>();
  const s = st || sof(c, r);
  const chip = CHIP[s.k] || CHIP.pend;
  return (
    <Pressable
      onPress={() => navigation.navigate('ReportTrackerVisit', {cl: r.cl, id: r.id})}
      accessibilityRole="button"
      accessibilityLabel={r.pt + ' ' + r.id}
      style={({pressed}) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.rowTop}>
        <View style={styles.flex}>
          <AppText bold numberOfLines={1}>
            {r.pt + (r.age != null ? ', ' + r.age + ' y' : '')}
          </AppText>
          <AppText sm muted numberOfLines={1}>
            {'Order ' + r.id + (client ? ' · ' + client : '')}
          </AppText>
        </View>
        <Pill label={chip[0]} tone={chip[1] as any} />
      </View>
      <View style={styles.testsRow}>
        <Icon name="flask-outline" size={14} color={colors.mute} />
        <AppText sm style={styles.flex} numberOfLines={1}>
          {r.n > 1 ? `${r.n} tests · ${r.t}` : r.t}
        </AppText>
      </View>
      <StatusBand k={s.k} text={stTxt(c, r, s)} />
      <View style={styles.facts}>
        <Fact label="Registered" value={fd(c, r.rg)} />
        <Fact label="Due" value={fdq(c, r.sd, r.sh)} />
        <Fact label={r.st === 'rel' ? 'Released' : 'TAT'} value={r.st === 'rel' ? fdt(c, r.ad, r.ah) : r.ns ? '—' : tatTxt(r.tat)} />
        <Icon name="chevron-forward" size={16} color={colors.mute} />
      </View>
    </Pressable>
  );
});

/**
 * The six counts (the website's tiles). A tap opens the visits behind one. With `dayName` ("3 Dec", "1 Dec – 5 Dec")
 * they are the picked days' counts (stats(c, rs, d)) and say so.
 */
export function Tiles({o, onOpen, dayName}: {o: ReturnType<typeof stats>; onOpen: (key: string) => void; dayName?: string}) {
  const D = dayName;
  const due = D ? ' due on ' + D : ' due today';
  const none = D ? 'nothing due on ' + D : 'nothing due today';
  const tiles: [string, string, string, string, string, string?][] = [
    ['sched', 'calendar-outline', D ? 'Registered · ' + D : 'Today · Registered', String(o.sched), D ? 'visits registered on ' + D : 'visits registered today'],
    ['rel', 'checkmark-done-outline', D ? 'Released · ' + D : 'Today · Released', String(o.rel), (o.dlv ? o.rel + ' of ' + o.dlv + due : none) + (o.relLate ? ' · ' + o.relLate + ' after the due time' : ''), colors.ok],
    ['pendT', 'hourglass-outline', D ? 'Not released yet · ' + D : 'Today · Still to release', String(o.pendT), (o.dlv ? o.dlv + due + ' − ' + o.rel + ' released' : none) + (o.pendHold ? ' · ' + o.pendHold + ' of them on hold' : ''), o.pendT ? colors.warn : undefined],
    ['hold', 'pause-circle-outline', D ? 'On hold now · ' + D : 'On hold · TAT paused', String(o.hold), holdSub(o), o.hold ? colors.blue : undefined],
    ['od', 'alert-circle-outline', D ? 'Overdue · ' + D : 'Overdue · registered earlier', String(o.od), o.od ? 'oldest ' + spanTxt(o.oldest) + ' past schedule' : 'none', o.od ? colors.bad : undefined],
    ['pct', 'speedometer-outline', D ? 'On time · ' + D : 'On time · last 30 days', o.pct == null ? '—' : o.pct + '%', `${o.on} of ${o.tot} released within TAT · net of hold time${o.hh ? ' · ' + o.hh + ' had a hold' : ''}`, pctTone(o.pct)],
  ];
  return (
    <View style={styles.tiles}>
      {tiles.map(([key, icon, label, value, sub, tone]) => (
        <Pressable
          key={key}
          onPress={() => onOpen(key)}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={({pressed}) => [styles.tile, pressed && styles.pressed]}>
          <View style={styles.tileHead}>
            <Icon name={icon} size={16} color={tone || colors.mute} />
            <AppText sm muted style={styles.flex} numberOfLines={1}>
              {label}
            </AppText>
            <Icon name="chevron-forward" size={14} color={colors.mute} />
          </View>
          <AppText bold style={styles.tileValue} color={tone || colors.ink}>
            {value}
          </AppText>
          <AppText sm muted numberOfLines={2}>
            {sub}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** The "On hold" list as rows for a FlatList: a heading, the tests on hold now, a heading, those resumed today. */
export function holdItems(c: Clock, visits: any[], cname: (id: string) => string, q = '') {
  const {now, resumed} = holds(c, visits);
  const hit = (r: any, t: any) => !q || (r.id + ' ' + r.pt + ' ' + cname(r.cl) + ' ' + t.t + ' ' + (t.hr || t.lr || '')).toLowerCase().includes(q);
  const N = now.filter(x => hit(x.r, x.t));
  const R = resumed.filter(x => hit(x.r, x.t));
  return [
    {kind: 'head', key: 'h-now', text: `Currently on hold · TAT clock paused · ${N.length} test${N.length === 1 ? '' : 's'}`, empty: N.length ? '' : 'Nothing on hold now.'},
    ...N.map(x => ({kind: 'now', key: 'n' + x.r.cl + x.r.id + x.t.t, ...x})),
    {kind: 'head', key: 'h-res', text: `Resumed today · clock running again · ${R.length} test${R.length === 1 ? '' : 's'}`, empty: R.length ? '' : 'Nothing resumed today.'},
    ...R.map(x => ({kind: 'res', key: 'r' + x.r.cl + x.r.id + x.t.t, ...x})),
  ];
}

/** One row of holdItems(). */
export function HoldRow({c, item, cname}: {c: Clock; item: any; cname: (id: string) => string}) {
  if (item.kind === 'head') {
    return (
      <View style={styles.holdHead}>
        <AppText sm bold>
          {item.text}
        </AppText>
        {!!item.empty && (
          <AppText sm muted>
            {item.empty}
          </AppText>
        )}
      </View>
    );
  }
  return <HoldCard c={c} item={item} cname={cname} />;
}

function HoldCard({c, item, cname}: {c: Clock; item: any; cname: (id: string) => string}) {
  const navigation = useNavigation<any>();
  const {r, t} = item;
  const go = () => navigation.navigate('ReportTrackerVisit', {cl: r.cl, id: r.id});
  if (item.kind === 'res') {
    return (
      <Pressable onPress={go} accessibilityRole="button" style={({pressed}) => [styles.card, pressed && styles.pressed]}>
        <AppText bold>{`${r.id} · ${t.t}`}</AppText>
        <AppText sm muted>
          {`${r.pt} · ${cname(r.cl)}`}
        </AppText>
        <AppText sm muted>
          {`${BY[heldBy(t.lr)]} · ${t.lr} · ${fdt(c, t.lfd, t.lfh)} → ${fdt(c, t.ltd, t.lth)} (${spanTxt(hrs(t.lfd, t.lfh, t.ltd, t.lth))})`}
        </AppText>
        <StatusBand k={sof(c, t).k} text={stTxt(c, t, sof(c, t))} />
      </Pressable>
    );
  }
  const hf = item.hf;
  return (
    <Pressable onPress={go} accessibilityRole="button" style={({pressed}) => [styles.card, pressed && styles.pressed]}>
      <AppText bold>{`${r.id} · ${t.t}`}</AppText>
      <AppText sm muted>
        {`${r.pt} · ${cname(r.cl)}`}
      </AppText>
      <AppText sm>{`${BY[heldBy(t.hr)]} · ${t.hr} · ${holdStage(t.ls)}`}</AppText>
      <StatusBand k={hf > 48 ? 'od' : 'hold'} text={`On hold ${spanTxt(hf)} since ${fdt(c, t.hsd, t.hsh)}${hf > 48 ? ' · escalated, over 48 h' : ''}`} />
      <AppText sm muted>
        {t.hlate
          ? `Already late at hold (over by ${spanTxt(hrs(t.sd, t.sh, t.hsd, t.hsh))}) · will count as released late`
          : `TAT left on resume: ${spanTxt(hrs(t.hsd, t.hsh, t.sd, t.sh))}`}
      </AppText>
    </Pressable>
  );
}

/** The quiet line under a list's controls: what it shows and how many. */
export function CountLine({text}: {text: string}) {
  return (
    <AppText sm muted style={styles.count}>
      {text}
    </AppText>
  );
}

/** FlatList settings for long lists: draws a screenful first and the rest as you scroll. */
export const LONG_LIST = {initialNumToRender: 8, maxToRenderPerBatch: 10, windowSize: 7, keyboardShouldPersistTaps: 'handled' as const};

export const styles = StyleSheet.create({
  flex: {flex: 1},
  list: {paddingTop: ms(16), paddingHorizontal: sx(GUTTER), paddingBottom: vs(30)},
  retry: {flexDirection: 'row', marginTop: vs(10)},
  card: {
    backgroundColor: colors.white,
    borderRadius: ms(14),
    borderWidth: 1,
    borderColor: colors.line,
    padding: ms(12),
    marginBottom: vs(10),
    gap: vs(6),
  },
  band: {flexDirection: 'row', alignItems: 'center', gap: ms(6), borderRadius: ms(10), paddingHorizontal: ms(10), paddingVertical: vs(7)},
  testsRow: {flexDirection: 'row', alignItems: 'center', gap: ms(6)},
  facts: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  rowTop: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: ms(8), marginBottom: vs(12)},
  tile: {width: '48.8%', backgroundColor: colors.white, borderRadius: ms(14), borderWidth: 1, borderColor: colors.line, padding: ms(10)},
  tileHead: {flexDirection: 'row', alignItems: 'center', gap: ms(4)},
  tileValue: {fontSize: 24, marginVertical: vs(2)},
  pressed: {backgroundColor: colors.pressed},
  holdHead: {marginTop: vs(6), marginBottom: vs(8), gap: vs(2)},
  count: {marginBottom: vs(8)},
});
