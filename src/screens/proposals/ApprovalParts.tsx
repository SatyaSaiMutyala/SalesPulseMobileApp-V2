import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {AppText, Pill} from '../../components/ui';
import {colors, fonts, fs, ms, vs} from '../../theme';
import type {
  ApprovalStage,
  ProposalDetail,
  Tier,
} from '../../features/proposals/proposalsApi';
import {STATUS_TONE, TIER_LABELS, TIER_TONE, fmtStamp} from './proposalHelpers';

/** Light / Standard / Full chip. */
export function TierPill({tier}: {tier: Tier}) {
  return <Pill label={TIER_LABELS[tier]} tone={TIER_TONE[tier]} />;
}

/** Why a proposal is in its tier: one chip and reason per rule that applied. */
export function TierReasons({why}: {why: [Tier, string][]}) {
  return (
    <View style={styles.reasons}>
      {why.map(([tier, reason], index) => (
        <View key={index} style={styles.reason}>
          <TierPill tier={tier} />
          <AppText sm>{reason}</AppText>
        </View>
      ))}
    </View>
  );
}

type OrderProps = {
  stages: ApprovalStage[] | null | undefined;
  /** Before submitting: shows who will approve, not what they decided. */
  preview?: boolean;
};

/**
 * The approval stages in order, each with its approver and what happened there.
 * The server names the approvers and words each stage; this only draws them.
 */
export function ApprovalOrder({stages, preview}: OrderProps) {
  if (!stages || !stages.length) {
    return (
      <AppText sm muted>
        No approval stages. It is approved as soon as it is submitted.
      </AppText>
    );
  }
  return (
    <View style={styles.order}>
      {stages.map((stage, index) => {
        const approved = stage.s === 'ok' || stage.s === 'okc';
        const skipped = stage.s === 'skip' || stage.s === 'na';
        const dot = approved
          ? colors.green
          : stage.s === 'wait' && !preview
          ? colors.gold
          : stage.s === 'no'
          ? colors.bad
          : stage.s === 'info'
          ? '#C46A00'
          : '#F1ECDC';
        const dotInk =
          approved || stage.s === 'no' || stage.s === 'info'
            ? '#fff'
            : '#5A5340';
        return (
          <View key={index} style={styles.stage}>
            <View
              style={[
                styles.dot,
                {backgroundColor: dot},
                skipped && styles.dotSkipped,
              ]}>
              <Text style={[styles.dotText, {color: dotInk}]}>
                {stage.no != null ? (approved ? '✓' : String(stage.no)) : '–'}
              </Text>
            </View>
            <View style={styles.flex}>
              <AppText bold sm color={skipped ? colors.mute : colors.ink}>
                {stage.title + (stage.up ? '  · next manager up' : '')}
              </AppText>
              <AppText sm muted>
                {stage.state +
                  (stage.at ? ' · ' + fmtStamp(stage.at) : '') +
                  (stage.by ? ' · by ' + stage.by : '') +
                  (stage.s === 'wait' && stage.since && !preview
                    ? ' · since ' + fmtStamp(stage.since)
                    : '')}
              </AppText>
              {stage.ch.length > 0 && (
                <View style={styles.changes}>
                  <AppText sm bold color={colors.green}>
                    {stage.ch.join('\n')}
                  </AppText>
                </View>
              )}
              {!!stage.note && (
                <View style={styles.note}>
                  <AppText sm>{stage.note}</AppText>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A proposal's history: where the approval stands and every step taken, oldest first. */
export function ProposalHistory({proposal}: {proposal: ProposalDetail}) {
  return (
    <>
      {proposal.approval && (
        <>
          <View style={styles.historyPills}>
            <TierPill tier={proposal.approval.t} />
            <Pill label={proposal.status} tone={STATUS_TONE[proposal.status]} />
          </View>
          <AppText sm muted>
            {proposal.stage}
          </AppText>
          <AppText bold style={styles.orderTitle}>
            Approval order
          </AppText>
          <ApprovalOrder stages={proposal.approval.st} />
        </>
      )}
      <AppText bold style={styles.stepsTitle}>
        Every step
      </AppText>
      {proposal.log.length ? (
        proposal.log.map((entry, index) => (
          <View key={index} style={[styles.step, index > 0 && styles.stepLine]}>
            <AppText sm mono muted>
              {fmtStamp(entry.at)}
            </AppText>
            <AppText bold sm>
              {entry.a}
            </AppText>
            <AppText sm muted>
              {entry.by + (entry.by_level ? ' · ' + entry.by_level : '')}
            </AppText>
            {!!entry.n && (
              <View style={styles.note}>
                <AppText sm>{entry.n}</AppText>
              </View>
            )}
          </View>
        ))
      ) : (
        <AppText sm muted>
          Nothing recorded yet.
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  reasons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    alignItems: 'center',
    marginTop: vs(4),
  },
  reason: {
    flexDirection: 'row',
    gap: ms(5),
    alignItems: 'center',
    marginRight: ms(6),
  },
  order: {marginTop: vs(8)},
  stage: {flexDirection: 'row', gap: ms(10), paddingBottom: vs(12)},
  dot: {
    width: ms(28),
    height: ms(28),
    borderRadius: ms(14),
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
    borderColor: '#CFC8B4',
  },
  dotSkipped: {borderWidth: 1.5},
  dotText: {fontFamily: fonts.bold, fontSize: fs(12)},
  changes: {
    backgroundColor: '#EAF4EE',
    borderRadius: ms(8),
    padding: ms(7),
    marginTop: vs(4),
  },
  note: {
    borderLeftWidth: 3,
    borderColor: colors.gold,
    backgroundColor: '#F8F6EE',
    padding: ms(7),
    marginTop: vs(4),
  },
  historyPills: {
    flexDirection: 'row',
    gap: ms(6),
    flexWrap: 'wrap',
    marginBottom: vs(4),
  },
  orderTitle: {marginTop: vs(10)},
  stepsTitle: {marginTop: vs(6), marginBottom: vs(4)},
  step: {paddingVertical: vs(8), borderColor: colors.line},
  stepLine: {borderTopWidth: 1},
});
