import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../components/ui';
import {BN, INR, ready, standOf, tot} from '../../services/pricing';
import {colors, fs, ms, s, vs} from '../../theme';
import {MiniButton} from './PricingControls';
import {QuoteSession, str} from './pricingHelpers';

/** Teal totals panel: approved / requested monthly value, key counts and the submission checklist. */
export function QuoteTotalsCard({quote, editable}: {quote: any; editable: boolean}) {
  const totals = tot(quote);
  const submitted = quote.submitted;
  const checklist = ready(quote);
  const stats: [string, string][] = [
    ['Lines', String(totals.n)],
    ['Avg discount', totals.disc.toFixed(1) + '%'],
    [
      submitted ? 'Approved · pending' : 'Status',
      submitted ? totals.ap + ' · ' + (totals.pend + totals.ct) : 'Not submitted',
    ],
    ['Annualised', INR(Math.round(12 * totals.appr))],
  ];

  return (
    <View style={styles.totals}>
      <View style={styles.between}>
        <AppText mono sm bold color={colors.headerSub}>
          THIS QUOTE
        </AppText>
        {!!quote.basis && (
          <AppText sm color={colors.headerSub}>
            {BN[quote.basis]}
          </AppText>
        )}
      </View>
      <AppText xl color={colors.white} style={styles.totalValue}>
        {INR(Math.round(totals.appr))}
      </AppText>
      <AppText sm color={colors.headerSub}>
        Approved monthly value · {INR(Math.round(totals.req))} requested
      </AppText>
      <View style={styles.totalStats}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.half}>
            <AppText mono sm color="#B9DDD5" style={styles.tiny}>
              {label.toUpperCase()}
            </AppText>
            <AppText bold color={colors.white}>
              {value}
            </AppText>
          </View>
        ))}
      </View>
      {editable && (
        <View style={styles.checklist}>
          {checklist.map((item: any) => (
            <View key={item[0]} style={styles.check}>
              <Icon
                name={item[1] ? 'checkmark-circle' : 'ellipse-outline'}
                color={item[1] ? '#7FE0B0' : '#9DBFB6'}
                size={20}
              />
              <AppText sm color={colors.white}>
                {item[0]}
              </AppText>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** Billing history of the client code, to weigh the request against. */
export function AccountStandingCard({quote}: {quote: any}) {
  const standing = standOf(quote.code);
  const requested = tot(quote).req;
  // How many times the current monthly revenue the request is worth.
  const multiple = standing.rev > 0 && requested > 0 ? requested / standing.rev : 0;
  const facts: [string, any][] = [
    ['Outstanding', standing.out == null ? '—' : INR(standing.out)],
    ['Customer rating', standing.rate || '—'],
    ['ARPP', standing.arpp ? INR(standing.arpp) : '—'],
    ['ARPT', standing.arpt ? INR(standing.arpt) : '—'],
    ['PT ratio', str(standing.ptr) || '—'],
    ['Payment defaults', standing.def || '—'],
  ];

  return (
    <Card>
      <View style={styles.cardHead}>
        <AppText mono sm muted bold>
          ACCOUNT STANDING
        </AppText>
        <Pill label="sample figures" tone="warn" />
      </View>
      {standing.rev === 0 && standing.arpp === null ? (
        <View style={styles.noHistory}>
          <AppText sm color="#7A4800">
            No billing history on this code yet, so the commitment is the approver's only safeguard.
          </AppText>
        </View>
      ) : (
        <>
          <AppText mono sm muted>
            AVG REVENUE / MONTH · LAST 6 MONTHS
          </AppText>
          <AppText lg bold>
            {INR(standing.rev)}
          </AppText>
          <View style={styles.facts}>
            {facts.map(([label, value]) => (
              <View key={label} style={styles.half}>
                <AppText mono sm muted style={styles.tiny}>
                  {label.toUpperCase()}
                </AppText>
                <AppText sm bold>
                  {value}
                </AppText>
              </View>
            ))}
          </View>
          {multiple > 0 && (
            <View style={[styles.multiple, {backgroundColor: multiple > 2 ? '#FFF3D9' : '#EAF4EE'}]}>
              <AppText sm>
                Requested monthly value is{' '}
                <AppText sm bold>
                  {multiple.toFixed(1)}×
                </AppText>{' '}
                the current monthly revenue.
              </AppText>
            </View>
          )}
        </>
      )}
    </Card>
  );
}

/** Negotiation trail: the latest four events, or all of them on request. */
export function NegotiationTrailCard({session, refresh}: {session: QuoteSession; refresh: () => void}) {
  const quote = session.q;
  const events: any[] = session.trail ? quote.trail : quote.trail.slice(-4);

  return (
    <Card>
      <View style={styles.cardHead}>
        <AppText mono sm muted bold>
          NEGOTIATION TRAIL
        </AppText>
        <AppText sm muted>
          {quote.trail.length} events
        </AppText>
      </View>
      {events.map((event: any, index: number) => (
        <View key={index} style={[styles.event, {borderTopWidth: index ? 1 : 0}]}>
          <AppText sm muted style={styles.eventDate}>
            {event[0]}
          </AppText>
          <View style={styles.flex}>
            <AppText sm bold color={event[1] === 'APPROVER' ? '#4A2F86' : colors.green} style={styles.tiny}>
              {event[1]}
            </AppText>
            <AppText sm>{event[2]}</AppText>
          </View>
        </View>
      ))}
      {quote.trail.length > 4 && (
        <View style={styles.trailToggle}>
          <MiniButton
            title={session.trail ? 'Show latest only' : 'Show all ' + quote.trail.length}
            onPress={() => {
              session.trail = !session.trail;
              refresh();
            }}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  totals: {backgroundColor: colors.deep, borderRadius: ms(18), padding: ms(16), marginBottom: vs(12)},
  totalValue: {fontSize: fs(34), marginVertical: vs(4)},
  totalStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: vs(12),
    borderTopWidth: 1,
    borderColor: '#FFFFFF33',
    paddingTop: vs(10),
  },
  half: {width: '50%', paddingVertical: vs(5)},
  tiny: {fontSize: fs(11)},
  checklist: {marginTop: vs(8)},
  check: {flexDirection: 'row', gap: ms(8), alignItems: 'center', paddingVertical: vs(4)},
  cardHead: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: vs(8)},
  noHistory: {backgroundColor: '#FFF3D9', borderRadius: ms(12), padding: ms(12)},
  facts: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(6)},
  multiple: {borderRadius: ms(12), padding: ms(10), marginTop: vs(6)},
  event: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(6), borderColor: colors.line},
  eventDate: {width: s(50)},
  trailToggle: {marginTop: vs(8), alignItems: 'flex-start'},
});
