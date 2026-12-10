import React, {useEffect, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Button, Card, Pill, Screen, Skeleton, showSnack} from '../../components/ui';
import type {ApiError} from '../../api/types';
import {useCampActionMutation, useCampOptionsQuery, useCampQuery} from '../../features/camps/campsApi';
import {applyCampOptions, INR, NUM, OWN, stl, TYN} from '../../services/camps';
import {GUTTER, colors, ms, s, vs} from '../../theme';
import {CampActivityCard} from './CampActivity';
import {CampChain} from './CampChain';
import {buildChecks, CampChecksCard} from './CampChecks';
import {CampCostCards, CampOverviewCards, CampPackagesCard} from './CampDetailCards';
import {CampMaterialsCard} from './CampMaterials';
import {ActionButton, StatTile} from './CampParts';
import {CampPrompt, CampPromptModal} from './CampPromptModal';
import {CampResultsCard} from './CampResultsCard';
import {CampResultsSheet} from './CampResultsSheet';
import {dateRange, STATUS_TONE} from './campHelpers';

/**
 * One camp request (`route.params.id`): status, figures, details and the viewer's next action.
 *
 * The request and what the signed-in person may do with it (`can`) come from the server
 * (features/camps/campsApi.ts). Every action is sent there; the server checks the rule again,
 * writes the trail and answers with the request as it now is.
 */
export function CampScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id: string = route.params.id;
  const [prompt, setPrompt] = useState<CampPrompt | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  /** Material ticks made on this screen, waiting to go with the step's button: name → flags. */
  const [ticks, setTicks] = useState<Record<string, any>>({});

  const {data: camp, isLoading, error, refetch} = useCampQuery(id);
  const {data: options} = useCampOptionsQuery();
  const [sendAction, {isLoading: acting}] = useCampActionMutation();
  if (options) {
    // Type names and step owners are the server's.
    applyCampOptions(options);
  }

  const step = camp ? camp.fs : null;
  useEffect(() => setTicks({}), [id, step]);

  if (!camp) {
    const failure = error as ApiError | undefined;
    return (
      <Screen title="Camp request" subtitle={id} back sample={false} onBack={() => navigation.goBack()}>
        {isLoading || !failure ? (
          <Skeleton kind="detail" />
        ) : (
          <Card>
            <AppText bold>{failure.message}</AppText>
            <View style={styles.retry}>
              <Button title="Try again" icon="refresh" small variant="outline" onPress={() => refetch()} />
            </View>
          </Card>
        )}
      </Screen>
    );
  }

  /** Sends one action. The snackbar shows the server's answer, or its refusal. */
  const run = (action: string, payload: Record<string, any> = {}, after?: () => void) => {
    if (acting) {
      return;
    }
    sendAction({id, action, ...payload})
      .unwrap()
      .then(result => {
        showSnack(result.message);
        after?.();
      })
      .catch(() => {});
  };

  const fin = camp.calc;
  // Whoever did not raise the request looks at it as an approver / fulfilment team.
  const isApprover = !camp.can.raiser;
  const canDecide = camp.can.decide;
  const belowFloor = camp.can.below_floor;
  const waitingWith = camp.with;
  const floorOf = (line: any): number | null => {
    const index = camp.lines.findIndex((other: any) => other.n === line.n);
    return index >= 0 ? camp.floors[index] ?? null : null;
  };

  // After approval the request passes through audit → procurement → material management.
  const fulfilStep: string | null = camp.st === 'Approved' ? camp.fs : null;
  const stepOwner: string | null = fulfilStep && fulfilStep !== 'done' ? OWN[fulfilStep] : null;
  const canAct = !!fulfilStep && camp.can.fulfil === fulfilStep;
  // What the server has, with the ticks made here on top.
  const materials: any[] = (camp.mats || []).map((material: any) => ({...material, ...(ticks[material.n] || {})}));
  const sentMaterials = () => materials.map(material => ({n: material.n, av: material.av, pc: material.pc, pk: material.pk}));
  const unacked = camp.unread;

  const decide = (kind: 'ok' | 'cond' | 'info' | 'chg' | 'no') => {
    if (kind === 'ok') {
      run('approve');
    } else if (kind === 'cond') {
      setPrompt({
        title: 'Approve with conditions',
        subtitle:
          'The camp is approved only if the salesperson accepts your conditions. It moves on to the Auditor after they accept.',
        label: 'Conditions',
        placeholder: 'e.g. Keep the team to 4 people. Collect organiser sign-off before the camp.',
        extra: 'Total camp cost must not exceed ₹ (optional)',
        button: 'Approve with conditions',
        need: 'Write the conditions.',
        onSubmit: (text, limit) => run('approve_conditions', {note: text, limit: limit || undefined}),
      });
    } else if (kind === 'info') {
      setPrompt({
        title: 'Ask for additional information',
        subtitle: 'The request stays with you. The salesperson answers, and it comes back for your decision.',
        label: 'What do you need to know?',
        placeholder: 'e.g. How many flats are in the society? Has the RWA agreed in writing?',
        button: 'Send question',
        need: 'Write your question.',
        onSubmit: text => run('ask_info', {note: text}),
      });
    } else if (kind === 'chg') {
      setPrompt({
        title: 'Ask for changes',
        subtitle: 'The salesperson edits the request and sends it again.',
        label: 'What should the salesperson change?',
        button: 'Send back',
        need: 'Say what to change.',
        onSubmit: text => run('ask_changes', {note: text}),
      });
    } else {
      setPrompt({
        title: 'Reject this camp',
        subtitle: 'The salesperson is told why. A new request is needed to try again.',
        label: 'Why is it being rejected?',
        button: 'Reject',
        danger: true,
        need: 'A reason is needed.',
        onSubmit: text => run('reject', {note: text}),
      });
    }
  };

  const fulfil = (kind: 'back' | 'audit' | 'proc' | 'mm') => {
    if (kind === 'back') {
      return setPrompt({
        title: 'Send back to salesperson',
        subtitle: 'The salesperson edits the materials and sends the request again.',
        label: 'What is wrong with the materials list?',
        button: 'Send back',
        need: 'A reason is needed.',
        onSubmit: text => run('audit_back', {note: text, mats: sentMaterials()}),
      });
    }
    // Said here too, so the person need not wait for the server to refuse.
    if (kind === 'audit' && materials.some(material => !material.av)) {
      return showSnack('Mark every material first.', 'error');
    }
    if (kind === 'proc' && materials.some(material => material.av === 'no' && !material.pc)) {
      return showSnack('Tick every material you have procured.', 'error');
    }
    if (kind === 'mm' && materials.some(material => !material.pk)) {
      return showSnack('Tick every material you have packed.', 'error');
    }
    run({audit: 'audit_done', proc: 'proc_done', mm: 'mm_done'}[kind], {mats: sentMaterials()});
  };

  const replyWithInfo = () =>
    setPrompt({
      title: 'Reply with the information',
      subtitle: 'Your answer goes back to the approver.',
      label: 'Your reply',
      button: 'Send reply',
      need: 'Write your reply.',
      onSubmit: text => run('reply', {note: text}),
    });

  const answerConditions = (accept: boolean) => {
    if (accept) {
      return run('accept');
    }
    setPrompt({
      title: 'Decline the conditions',
      subtitle: 'The request goes back to Changes requested so you can revise it.',
      label: 'Why can the conditions not be met?',
      button: 'Decline and revise',
      need: 'Give a reason.',
      onSubmit: text => run('decline', {note: text}),
    });
  };

  const acknowledgeAll = () => run('ack');

  // ── The viewer's next action (bar pinned under the page) ──
  let actionTitle: string | null = null;
  let actionHint = '';
  let actionWarning = '';
  let actionButtons: React.ReactNode[] = [];

  if (isApprover && camp.st === 'Pending') {
    if (canDecide) {
      actionTitle = 'Waiting for your decision';
      actionHint = 'Deciding as ' + camp.can.decide_as + '.';
      if (belowFloor) {
        actionWarning = 'A camp price is below your base price';
      }
      actionButtons = [
        <ActionButton key="1" kind="p" title="Approve" disabled={belowFloor} onPress={() => decide('ok')} />,
        <ActionButton key="2" title="Approve with conditions" disabled={belowFloor} onPress={() => decide('cond')} />,
        <ActionButton key="3" title="Ask for information" onPress={() => decide('info')} />,
        <ActionButton key="4" title="Ask for changes" onPress={() => decide('chg')} />,
        <ActionButton key="5" kind="d" title="Reject" onPress={() => decide('no')} />,
      ];
    } else {
      actionTitle = 'With ' + waitingWith;
    }
  } else if (isApprover && stepOwner && canAct) {
    actionTitle = stepOwner + ': your step';
    actionHint =
      fulfilStep === 'audit'
        ? 'Mark each material in the table as available or not.'
        : fulfilStep === 'proc'
        ? 'Tick each unavailable material once procured.'
        : 'Tick each material once packed.';
    actionButtons =
      fulfilStep === 'audit'
        ? [
            <ActionButton key="1" kind="p" title="Availability checked" onPress={() => fulfil('audit')} />,
            <ActionButton key="2" title="Send back to salesperson" onPress={() => fulfil('back')} />,
          ]
        : fulfilStep === 'proc'
        ? [<ActionButton key="1" kind="p" title="Procurement done" onPress={() => fulfil('proc')} />]
        : [<ActionButton key="1" kind="p" title="Picked and packed" onPress={() => fulfil('mm')} />];
  } else if (camp.can.edit) {
    actionTitle = 'Sent back to you';
    actionHint = 'Read the note in the activity feed, then edit and resubmit.';
    actionButtons = [
      <ActionButton
        key="1"
        kind="p"
        title="Edit and resubmit"
        onPress={() => navigation.navigate('CampNew', {edit: camp.id})}
      />,
    ];
  } else if (camp.can.reply) {
    actionTitle = (camp.infoBy || 'The approver') + ' needs more information';
    actionButtons = [<ActionButton key="1" kind="p" title="Reply" onPress={replyWithInfo} />];
  } else if (camp.can.accept) {
    actionTitle = 'Approved with conditions';
    actionHint = camp.cond;
    actionButtons = [
      <ActionButton key="1" kind="p" title="Accept the conditions" onPress={() => answerConditions(true)} />,
      <ActionButton key="2" title="Decline and revise" onPress={() => answerConditions(false)} />,
    ];
  } else if (camp.can.results && !camp.act) {
    actionTitle = 'Packed and ready';
    actionHint = 'After the camp, record what actually happened.';
    actionButtons = [
      <ActionButton key="1" kind="p" title="Record camp results" onPress={() => setResultsOpen(true)} />,
    ];
  }

  if (camp.can.ack && unacked) {
    const updatesWord = ' update' + (unacked > 1 ? 's' : '');
    if (actionTitle) {
      actionButtons.push(
        <ActionButton key="ack" title={'Acknowledge ' + unacked + updatesWord} onPress={acknowledgeAll} />,
      );
    } else {
      actionTitle = unacked + updatesWord + ' to acknowledge';
      actionButtons = [<ActionButton key="ack" kind="p" title="Acknowledge all" onPress={acknowledgeAll} />];
    }
  }

  return (
    <Screen ownScroller
      title={camp.title}
      subtitle={`${camp.id} · ${TYN[camp.type]}`}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onBack={() => navigation.goBack()}
      scroll={false}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" bounces={false} overScrollMode="never" contentContainerStyle={styles.content}>
        <AppText sm muted style={styles.summary}>
          {`${camp.org} · ${dateRange(camp)} · ${camp.area}, ${camp.state}`}
        </AppText>
        <View style={styles.status}>
          <Pill
            label={
              stl(camp) + (waitingWith ? ' · with ' + waitingWith : '')
            }
            tone={STATUS_TONE[camp.st]}
          />
        </View>
        <CampChain camp={camp} approvers={camp.approvers.join(' / ')} />
        <View style={styles.tiles}>
          <StatTile
            label="Expected footfall"
            value={NUM(camp.footfall)}
            sub={NUM(camp.samples) + ' samples expected'}
          />
          <StatTile label="Camp revenue" value={INR(fin.cv)} sub={fin.disc + '% below listed prices'} />
          <StatTile
            label="Follow-up potential"
            value={INR(fin.fu)}
            sub={camp.conv + '% convert at ' + INR(camp.fav)}
          />
          <StatTile
            hot={fin.net >= 0}
            neg={fin.net < 0}
            label="Net after cost"
            value={INR(fin.net)}
            sub={'cost ' + INR(fin.cost) + ' · ROI ' + fin.roi + '%'}
          />
        </View>
        <CampResultsCard camp={camp} fin={fin} isApprover={isApprover} onEdit={() => setResultsOpen(true)} />
        <CampChecksCard checks={buildChecks(camp, fin, isApprover, floorOf)} />
        <CampOverviewCards camp={camp} />
        <CampPackagesCard camp={camp} isApprover={isApprover} floorOf={floorOf} />
        <CampMaterialsCard
          materials={materials}
          canAct={canAct}
          step={fulfilStep}
          onSet={(index, key, value) => {
            const name = materials[index].n;
            // Kept here and saved quietly, so a tick survives leaving the screen; the step's button confirms it.
            setTicks(current => ({...current, [name]: {...(current[name] || {}), [key]: value}}));
            sendAction({id, action: 'materials', mats: [{n: name, [key]: value}]});
          }}
        />
        <CampCostCards camp={camp} fin={fin} />
        <CampActivityCard
          camp={camp}
          isApprover={isApprover}
          unacked={unacked}
          onSend={text => run('chat', {note: text})}
          onAcknowledge={index => run('ack', {index})}
          onAcknowledgeAll={acknowledgeAll}
        />
      </ScrollView>

      {!!actionTitle && (
        <View accessibilityLabel="Your next action" style={styles.actionBar}>
          <AppText bold>{actionTitle}</AppText>
          {!!actionWarning && (
            <AppText sm bold color={colors.bad}>
              {actionWarning}
            </AppText>
          )}
          {!!actionHint && (
            <AppText sm muted>
              {actionHint}
            </AppText>
          )}
          {actionButtons.length > 0 && <View style={styles.actionButtons}>{actionButtons}</View>}
        </View>
      )}

      {prompt && <CampPromptModal prompt={prompt} onClose={() => setPrompt(null)} />}
      {resultsOpen && (
        <CampResultsSheet
          camp={camp}
          onClose={() => setResultsOpen(false)}
          onSave={actuals => run('results', {act: actuals}, () => setResultsOpen(false))}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {paddingTop: ms(16), paddingHorizontal: s(GUTTER), paddingBottom: vs(24)},
  summary: {marginTop: vs(10)},
  status: {marginTop: vs(8), marginBottom: vs(12)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  actionBar: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.line,
    padding: ms(12),
  },
  retry: {flexDirection: 'row', width: ms(170), marginTop: vs(8)},
  actionButtons: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8), marginTop: vs(8)},
});
