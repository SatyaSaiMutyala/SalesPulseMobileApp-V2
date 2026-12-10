import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Card, EmptyState, Icon, Pill, Screen} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {BY, CHIP, fd, fdq, fdt, heldBy, holdStage, hrs, sof, spanTxt, stTxt, tatTxt} from './rtat';
import {StatusBand, TrackerWaiting} from './TrackerParts';
import {useTracker} from './useTracker';

/** One line of the details: label on the left, value on the right. */
function Line({label, value, tone}: {label: string; value: string; tone?: string}) {
  return (
    <View style={styles.line}>
      <AppText sm muted style={styles.label}>
        {label}
      </AppText>
      <AppText sm bold color={tone || colors.ink} style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

const routeName = (rt: string) => (rt === 'LP' ? 'In our lab (LP)' : rt === 'OH' ? 'Outhouse' : 'Outsourced');

/**
 * One visit in full (route 'ReportTrackerVisit', params {cl, id}): the patient, the client, every time that
 * matters, and each test with its own status, due and release times, LIS stage and holds.
 */
export default function ReportTrackerVisitScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {cl = '', id = ''} = route.params || {};
  const {m, error, isLoading, isFetching, refetch} = useTracker();

  if (!m) {
    return <TrackerWaiting title={'Order ' + id} error={error} isLoading={isLoading} onRetry={refetch} onBack={() => navigation.goBack()} />;
  }
  const c = m.clock;
  const r = (m.byClient.get(cl) || []).find(v => v.id === id);
  const client = m.clients.find(x => x.id === cl);
  if (!r) {
    return (
      <Screen title={'Order ' + id} back onBack={() => navigation.goBack()} sample={false}>
        <EmptyState text="This visit is no longer in the tracker (it is older than 31 days, or the LIS removed it)." />
      </Screen>
    );
  }
  const s = sof(c, r);
  const chip = CHIP[s.k] || CHIP.pend;
  const tests: any[] = r.T || r.lis || [];
  const moved = r.osd != null && (r.osd !== r.sd || Math.abs((r.osh || 0) - (r.sh || 0)) > 0.01);

  return (
    <Screen
      title={r.pt}
      subtitle={'Order ' + r.id}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={refetch}
      refreshing={isFetching && !isLoading}>
      <Card>
        <View style={styles.top}>
          <View style={styles.flex}>
            <AppText bold style={styles.name}>
              {r.pt}
            </AppText>
            <AppText sm muted>
              {[r.age != null ? r.age + ' years' : '', 'Order ' + r.id].filter(Boolean).join(' · ')}
            </AppText>
          </View>
          <Pill label={chip[0]} tone={chip[1] as any} />
        </View>
        <View style={styles.gap}>
          <StatusBand k={s.k} text={stTxt(c, r, s)} />
        </View>
        {!!r.wait && (
          <AppText sm style={styles.gap}>
            {'Waiting on: ' + r.wait}
          </AppText>
        )}
      </Card>

      <Card>
        <AppText mono sm bold style={styles.section}>
          CLIENT
        </AppText>
        <Pressable
          onPress={() => navigation.navigate('ReportTrackerClient', {id: cl})}
          accessibilityRole="button"
          style={({pressed}) => [styles.client, pressed && styles.pressed]}>
          <View style={styles.flex}>
            <AppText bold>{client?.n || cl}</AppText>
            <AppText sm muted>
              {[cl, client?.ty, client?.ter].filter(Boolean).join(' · ')}
            </AppText>
            {client && (
              <AppText sm muted>
                {'Sales person: ' + m.sname(client.o)}
              </AppText>
            )}
          </View>
          <Icon name="chevron-forward" size={16} color={colors.mute} />
        </Pressable>
      </Card>

      <Card>
        <AppText mono sm bold style={styles.section}>
          TIMES
        </AppText>
        <Line label="Registered" value={fd(c, r.rg)} />
        <Line label="Sample received" value={r.ns ? 'Not yet' : fdq(c, r.rd, r.rh)} />
        <Line label="TAT" value={r.ns ? '—' : tatTxt(r.tat)} />
        <Line label="Due" value={fdq(c, r.sd, r.sh)} tone={s.k === 'od' ? colors.bad : undefined} />
        {moved && <Line label="Due before holds" value={fdq(c, r.osd, r.osh)} />}
        <Line
          label="Released"
          value={r.st === 'rel' ? fdt(c, r.ad, r.ah) : 'Not yet'}
          tone={s.k === 'late' ? colors.warn : r.st === 'rel' ? colors.ok : undefined}
        />
        {s.k === 'late' && <Line label="Late by" value={spanTxt(s.late)} tone={colors.warn} />}
        {r.st === 'rel' && s.act != null && <Line label="Took" value={spanTxt(s.act) + ' from sample'} />}
        <Line label="Department" value={r.dp || '—'} />
        <Line label="Done at" value={routeName(r.rt)} />
      </Card>

      <Card>
        <AppText mono sm bold style={styles.section}>
          {`TESTS · ${tests.length}`}
        </AppText>
        {tests.map((t, index) => {
          const ts = t.sd !== undefined ? sof(c, t) : {k: t.cx ? 'cx' : 'pend'};
          const tc = CHIP[ts.k] || CHIP.pend;
          return (
            <View key={t.t + index} style={styles.test}>
              <View style={styles.top}>
                <AppText bold style={styles.flex}>
                  {t.t}
                </AppText>
                <Pill label={tc[0]} tone={tc[1] as any} />
              </View>
              {t.sd !== undefined && <AppText sm color={ts.k === 'od' ? colors.bad : colors.ink}>{stTxt(c, t, ts)}</AppText>}
              {t.sd != null && <Line label="Due" value={fdq(c, t.sd, t.sh)} />}
              {t.st === 'rel' && <Line label="Released" value={fdt(c, t.ad, t.ah)} />}
              {!!t.ls && <Line label="LIS stage" value={t.ls} />}
              {!!t.stage && t.cx && <Line label="Status" value={t.stage} />}
              {!!t.hr && (
                <View style={styles.hold}>
                  <AppText sm bold color={colors.blue}>
                    {`On hold since ${fdt(c, t.hsd, t.hsh)} · ${spanTxt(Math.max(0, hrs(t.hsd, t.hsh, 0, c.nowH)))}`}
                  </AppText>
                  <AppText sm>{`${BY[heldBy(t.hr)]} · ${t.hr} · ${holdStage(t.ls)}`}</AppText>
                </View>
              )}
              {t.lfd != null && (
                <AppText sm muted>
                  {`Last hold: ${t.lr || '—'} · ${fdt(c, t.lfd, t.lfh)} → ${fdt(c, t.ltd, t.lth)} (${spanTxt(hrs(t.lfd, t.lfh, t.ltd, t.lth))})`}
                </AppText>
              )}
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  top: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  name: {fontSize: 18},
  gap: {marginTop: vs(10)},
  section: {color: colors.mute, marginBottom: vs(8)},
  client: {flexDirection: 'row', alignItems: 'center', gap: ms(8), borderRadius: ms(10)},
  pressed: {backgroundColor: colors.pressed},
  line: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(5), borderTopWidth: 1, borderColor: colors.line},
  label: {width: '38%'},
  value: {flex: 1, textAlign: 'right'},
  test: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(10), gap: vs(4)},
  hold: {backgroundColor: colors.blueBg, borderRadius: ms(10), padding: ms(8), gap: vs(2)},
});
