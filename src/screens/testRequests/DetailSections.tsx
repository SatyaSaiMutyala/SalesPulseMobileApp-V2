import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, Icon } from '../../components/ui';
import { colors, ms, s, vs } from '../../theme';
import {
  STAGES,
  STAGE_SCORES,
  daysHere,
  formatDate,
  ordersPerMonth,
} from './helpers';
import { Collapsible } from './parts';

/** Sections A–E of the request detail: the request as raised, and its review trail. */
export function DetailSections({ request }: { request: any }) {
  const facts: [string, string][] = [
    [
      'New or existing',
      request.isNew
        ? 'New to eDOS'
        : 'Already in eDOS' + (request.code ? ' · ' + request.code : ''),
    ],
    ['Processing', request.proc === 'in' ? 'In-house' : 'Referred out'],
    ['Discipline', request.disc],
    [
      'Method',
      request.meth === 'Other' ? request.methO || 'Other' : request.meth,
    ],
    ['Done today', request.pos],
    ['Ordered', request.ord === 'panel' ? 'As a panel' : 'Each on its own'],
    ['What it is for', request.purpose],
    ['Requestor', request.by + ' · ' + request.branch],
    ['Raised', formatDate(request.date)],
  ];

  return (
    <>
      <Collapsible letter="A" title="What it is" open>
        <Card style={styles.card12}>
          {facts.map(([label, value]) => (
            <View key={label} style={styles.factRow}>
              <AppText sm muted style={styles.factLabel}>
                {label}
              </AppText>
              <AppText sm style={styles.flex}>
                {value || '—'}
              </AppText>
            </View>
          ))}
        </Card>
      </Collapsible>

      <Collapsible
        letter="B"
        title={'Parameters · ' + request.params.length}
        open
      >
        {request.params.map((param: any, index: number) => (
          <Card key={index} style={styles.card10}>
            <View style={styles.between}>
              <AppText bold sm style={styles.flex}>
                {param.name || '—'}
              </AppText>
              <AppText bold sm>
                {String(param.price).trim() ? '₹' + param.price : '—'}
              </AppText>
            </View>
            <AppText sm muted>
              {param.isNew ? 'New' : 'Existing'} ·{' '}
              {param.proc === 'in' ? 'In-house' : 'Referred out'}
              {param.alone ? '' : ' · Passenger'}
            </AppText>
            <AppText sm color={param.evid ? colors.ink : colors.bad}>
              {param.evid || 'No evidence cited'}
            </AppText>
          </Card>
        ))}
        <AppText sm muted style={styles.mb8}>
          Margin and monthly contribution are set by Finance at Economics.
        </AppText>
      </Collapsible>

      <Collapsible
        letter="C"
        title={
          'Market potential · ' + ordersPerMonth(request) + ' orders / month'
        }
        open
      >
        {request.doctors.length ? (
          request.doctors.map((doctor: any, index: number) => (
            <Card key={index} style={styles.card10}>
              <View style={styles.between}>
                <AppText bold sm style={styles.flex}>
                  {doctor.name || '—'}
                </AppText>
                <AppText bold sm>
                  {+doctor.orders || 0} / mo
                </AppText>
              </View>
              <AppText sm muted>
                {[doctor.spec, doctor.hosp].filter(Boolean).join(' · ') || '—'}
                {doctor.pick ? ' · on pick-up route' : ''}
              </AppText>
              <AppText sm muted>
                {doctor.basis || '—'}
                {doctor.now ? ' · ordering elsewhere now' : ''}
              </AppText>
            </Card>
          ))
        ) : (
          <AppText sm bold color={colors.bad}>
            No named doctors.
          </AppText>
        )}
        {request.comps.map((comp: any, index: number) => (
          <Card key={'c' + index} tint={3} style={styles.card10}>
            <AppText bold sm>
              {comp.lab} · {+comp.lost || 0} lost / mo ·{' '}
              {comp.price ? '₹' + comp.price : '—'}
            </AppText>
            <AppText sm muted>
              {comp.how}
              {comp.evid ? ' · ' + comp.evid : ''}
            </AppText>
          </Card>
        ))}
        {!!request.win && (
          <AppText sm style={styles.mb8}>
            We win this on{' '}
            <AppText sm bold>
              {request.win}
            </AppText>
            .
          </AppText>
        )}
      </Collapsible>

      <Collapsible letter="D" title="Declarations">
        <Card style={styles.card10}>
          <AppText sm>
            {request.d1 ? '✓' : '✗'} Doctors, order counts and attach rates are
            accurate.
          </AppText>
          <AppText sm>
            {request.d2 ? '✓' : '✗'} No personal or financial interest in this
            being approved.
          </AppText>
        </Card>
      </Collapsible>

      <Collapsible letter="E" title="Review trail" open>
        <Card style={styles.card12}>
          {STAGES.slice(1).map((stage, index) => {
            const stageIndex = index + 1;
            const review = request.rv[stageIndex];
            const scoring = STAGE_SCORES[stageIndex];
            let text = 'Not reached yet';
            let icon = 'ellipse-outline';
            let color: string = colors.mute;
            if (stageIndex === 6) {
              if (request.status === 'approved') {
                text =
                  'Approved. The eDOS code is allocated and the build sheet is created.';
                icon = 'checkmark-circle';
                color = colors.ok;
              }
            } else if (review) {
              icon =
                review.dec === 'Approved' ? 'checkmark-circle' : 'close-circle';
              color = review.dec === 'Approved' ? colors.ok : colors.bad;
              // `ov` marks a decision the CMD took on another desk's behalf.
              text =
                review.dec +
                (scoring && request.sc[scoring[0]] != null
                  ? ` · ${scoring[1]} ${request.sc[scoring[0]]}/${scoring[2]}`
                  : '') +
                (review.note ? ' — ' + review.note : '') +
                `\n${
                  // Who actually decided, and on which desk's behalf.
                  (review.by ? review.by + ' · ' : '') + (review.ov ? 'CMD, for ' + stage.who : stage.who)
                } · ${formatDate(review.at)}`;
            } else if (
              request.status === 'live' &&
              stageIndex === request.stage
            ) {
              const days = daysHere(request);
              icon = 'time';
              color = colors.gold;
              text = `With this desk now · ${days} day${days === 1 ? '' : 's'}`;
            }
            return (
              <View key={stageIndex} style={styles.trailRow}>
                <Icon name={icon} color={color} size={20} />
                <View style={styles.flex}>
                  <AppText sm bold>
                    {stage.n} · {stage.who}
                  </AppText>
                  <AppText sm muted>
                    {text}
                  </AppText>
                </View>
              </View>
            );
          })}
        </Card>
      </Collapsible>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  card12: { padding: ms(12) },
  card10: { padding: ms(10) },
  factRow: {
    flexDirection: 'row',
    paddingVertical: vs(5),
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  factLabel: { width: s(110) },
  mb8: { marginBottom: vs(8) },
  trailRow: { flexDirection: 'row', gap: ms(8), paddingVertical: vs(6) },
});
