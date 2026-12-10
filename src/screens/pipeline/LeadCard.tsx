import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Pill} from '../../components/ui';
import {OppReadyTag} from './OpportunityRecordSheet';
import {ms, vs} from '../../theme';
import {
  HEALTH_LABEL,
  HEALTH_TONE,
  daysInStage,
  health,
  nextActionOverdue,
  readyToMove,
  shortINR,
} from './pipelineHelpers';

/** "12d · At risk" chip; nothing for account stages. */
export function HealthPill({lead}: {lead: any}) {
  const state = health(lead);
  if (state === 'na') {
    return null;
  }
  return <Pill label={`${daysInStage(lead)}d · ${HEALTH_LABEL[state]}`} tone={HEALTH_TONE[state]} />;
}

/** One business in the pipeline list. */
export function LeadCard({lead, onPress}: {lead: any; onPress: () => void}) {
  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.head}>
        <AppText bold style={styles.flex}>
          {lead.n}
        </AppText>
        <HealthPill lead={lead} />
      </View>
      <AppText sm muted>
        {lead.t} · {lead.s} · {lead.o}
      </AppText>
      <View style={styles.valueRow}>
        <AppText bold>
          {shortINR(lead.val) || 'No value set'}
          {lead.wp ? (
            <AppText sm muted>
              {'  '}
              {lead.wp}% win{lead.close ? ` · close ${lead.close}` : ''}
            </AppText>
          ) : null}
        </AppText>
        {/* My Opportunities: how many of the opportunity record's rules are met, as the website's list. */}
        {lead.st === 'opp' && !!lead.opp_rules && !readyToMove(lead) && (
          <OppReadyTag met={lead.opp_ready || 0} total={lead.opp_rules} />
        )}
        {readyToMove(lead) && <Pill label="Ready to move" tone="ok" />}
      </View>
      {nextActionOverdue(lead) && (
        <View style={styles.overdue}>
          <Pill label={`Next action overdue: ${lead.na || ''}`} tone="warn" />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(14)},
  head: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8), alignItems: 'flex-start'},
  valueRow: {flexDirection: 'row', justifyContent: 'space-between', marginTop: vs(8), alignItems: 'center'},
  overdue: {marginTop: vs(6)},
});
