import React, {useReducer, useState} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {AppText, Card, Pill, Screen, useToast} from '../../components/ui';
import {calc, elig, INR, lfl, ME, nowS, NUM, nUn, OWN, PN, stage, stl, T, TYN} from '../../services/camps';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, vs} from '../../theme';
import {CampActivityCard} from './CampActivity';
import {CampChain} from './CampChain';
import {buildChecks, CampChecksCard} from './CampChecks';
import {CampCostCards, CampOverviewCards, CampPackagesCard} from './CampDetailCards';
import {CampMaterialsCard} from './CampMaterials';
import {ActionButton, ChipChoice, RoleSwitch, StatTile} from './CampParts';
import {CampPrompt, CampPromptModal} from './CampPromptModal';
import {CampResultsCard} from './CampResultsCard';
import {CampResultsSheet} from './CampResultsSheet';
import {campView, clone, dateRange, decidingPosition, STATUS_TONE} from './campHelpers';

/** One camp request (`route.params.id`): status, figures, details and the viewer's next action. */
export function CampScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {camps, setCamps} = useAppStore();
  const {toast} = useToast();
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [prompt, setPrompt] = useState<CampPrompt | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);

  const camp = camps.find(item => item.id === route.params.id);
  if (!camp) {
    return (
      <Screen title="Camp request" back onBack={() => navigation.goBack()}>
        <Card>
          <AppText muted>This camp request was not found.</AppText>
        </Card>
      </Screen>
    );
  }

  /** Applies a change to a copy of this camp and stores it. */
  const mutate = (change: (draft: any) => void) =>
    setCamps(list =>
      list.map(item => {
        if (item.id !== camp.id) {
          return item;
        }
        const draft = clone(item);
        change(draft);
        return draft;
      }),
    );

  const fin = calc(camp);
  const isApprover = campView.role === 'appr';
  const position = decidingPosition(camp);
  const eligible = elig(camp);
  const waitingWith = stage(camp);
  const canDecide = isApprover && camp.st === 'Pending' && eligible.includes(position);
  const floorOf = (line: any) => lfl(line, position);
  // An approver cannot approve a paid camp priced below their own base price.
  const belowFloor =
    isApprover &&
    camp.type !== 'free' &&
    camp.lines.some((line: any) => {
      const floor = floorOf(line);
      return floor != null && line.cp < floor;
    });

  // After approval the request passes through audit → procurement → material management.
  const fulfilStep: string | null = camp.st === 'Approved' ? camp.fs : null;
  const stepOwner: string | null = fulfilStep && fulfilStep !== 'done' ? OWN[fulfilStep] : null;
  const actors = stepOwner ? [stepOwner, 'CMD'] : [];
  if (!(campView.act && actors.includes(campView.act))) {
    campView.act = actors[0];
  }
  const actingAs = campView.act;
  const canAct = !!(isApprover && stepOwner && (actingAs === stepOwner || actingAs === 'CMD'));
  const materials: any[] = camp.mats || [];
  const unacked = nUn(camp);

  const blockedByFloor = () => toast('A camp price is below your base price.');

  const decide = (kind: 'ok' | 'cond' | 'info' | 'chg' | 'no') => {
    const actor = PN[position];
    if (kind === 'ok') {
      if (belowFloor) {
        return blockedByFloor();
      }
      mutate(draft => {
        draft.st = 'Approved';
        draft.fs = 'audit';
        T(draft, actor, 'Approved. Sent to Auditor');
      });
      toast(camp.id + ' approved.');
    } else if (kind === 'cond') {
      if (belowFloor) {
        return blockedByFloor();
      }
      setPrompt({
        title: 'Approve with conditions',
        subtitle:
          'The camp is approved only if the salesperson accepts your conditions. It moves on to the Auditor after they accept.',
        label: 'Conditions',
        placeholder: 'e.g. Keep the team to 4 people. Collect organiser sign-off before the camp.',
        extra: 'Total camp cost must not exceed ₹ (optional)',
        button: 'Approve with conditions',
        need: 'Write the conditions.',
        onSubmit: (text, limit) => {
          mutate(draft => {
            draft.cond = text + (limit ? ' Total cost must not exceed ' + INR(limit) + '.' : '');
            draft.condBy = actor;
            draft.st = 'Conditionally approved';
            T(draft, actor, 'Approved with conditions: ' + draft.cond);
          });
          toast('Sent to the salesperson to accept the conditions.');
        },
      });
    } else if (kind === 'info') {
      setPrompt({
        title: 'Ask for additional information',
        subtitle: 'The request stays with you. The salesperson answers, and it comes back for your decision.',
        label: 'What do you need to know?',
        placeholder: 'e.g. How many flats are in the society? Has the RWA agreed in writing?',
        button: 'Send question',
        need: 'Write your question.',
        onSubmit: text => {
          mutate(draft => {
            draft.st = 'Info requested';
            draft.infoBy = actor;
            T(draft, actor, 'Asked for information: ' + text);
          });
          toast('Question sent to the salesperson.');
        },
      });
    } else if (kind === 'chg') {
      setPrompt({
        title: 'Ask for changes',
        subtitle: 'The salesperson edits the request and sends it again.',
        label: 'What should the salesperson change?',
        button: 'Send back',
        need: 'Say what to change.',
        onSubmit: text => {
          mutate(draft => {
            draft.st = 'Changes requested';
            T(draft, actor, 'Asked for changes: ' + text);
          });
          toast('Sent back to the salesperson.');
        },
      });
    } else {
      setPrompt({
        title: 'Reject this camp',
        subtitle: 'The salesperson is told why. A new request is needed to try again.',
        label: 'Why is it being rejected?',
        button: 'Reject',
        danger: true,
        need: 'A reason is needed.',
        onSubmit: text => {
          mutate(draft => {
            draft.st = 'Rejected';
            T(draft, actor, 'Rejected: ' + text);
          });
          toast('Rejected.');
        },
      });
    }
  };

  const fulfil = (kind: 'back' | 'audit' | 'proc' | 'mm') => {
    const actor = campView.act === 'CMD' ? 'CMD' : OWN[camp.fs];
    if (kind === 'back') {
      return setPrompt({
        title: 'Send back to salesperson',
        subtitle: 'The salesperson edits the materials and sends the request again.',
        label: 'What is wrong with the materials list?',
        button: 'Send back',
        need: 'A reason is needed.',
        onSubmit: text => {
          mutate(draft => {
            draft.st = 'Changes requested';
            draft.fs = null;
            draft.rk = null;
            T(draft, actor, 'Sent back from audit: ' + text);
          });
          toast('Sent back to the salesperson.');
        },
      });
    }
    if (kind === 'audit') {
      if (materials.some(material => !material.av)) {
        return toast('Mark every material first.');
      }
      const missing = materials.filter(material => material.av === 'no').length;
      if (missing) {
        mutate(draft => {
          draft.fs = 'proc';
          T(
            draft,
            actor,
            'Availability checked: ' + missing + ' of ' + materials.length + ' not available. Sent to Procurement',
          );
        });
        toast('Passed to Procurement.');
      } else {
        mutate(draft => {
          draft.fs = 'mm';
          T(
            draft,
            actor,
            'Availability checked: everything is available. Procurement skipped. Sent to Material Management',
          );
        });
        toast('All available. Passed to Material Management.');
      }
      return;
    }
    if (kind === 'proc') {
      if (materials.some(material => material.av === 'no' && !material.pc)) {
        return toast('Tick every material you have procured.');
      }
      mutate(draft => {
        draft.fs = 'mm';
        T(draft, actor, 'Procured all unavailable materials. Sent to Material Management');
      });
      return toast('Passed to Material Management.');
    }
    if (materials.some(material => !material.pk)) {
      return toast('Tick every material you have packed.');
    }
    mutate(draft => {
      draft.fs = 'done';
      T(draft, actor, 'Picked and packed every material. Ready for the camp');
    });
    toast('Packed and ready.');
  };

  const replyWithInfo = () =>
    setPrompt({
      title: 'Reply with the information',
      subtitle: 'Your answer goes back to the approver.',
      label: 'Your reply',
      button: 'Send reply',
      need: 'Write your reply.',
      onSubmit: text => {
        mutate(draft => {
          draft.st = 'Pending';
          T(draft, ME, 'Replied: ' + text);
        });
        toast('Reply sent. Back with the approver.');
      },
    });

  const answerConditions = (accept: boolean) => {
    if (accept) {
      mutate(draft => {
        draft.st = 'Approved';
        draft.fs = 'audit';
        T(draft, ME, 'Accepted the conditions. Sent to Auditor');
      });
      return toast('Conditions accepted. Sent to the Auditor.');
    }
    setPrompt({
      title: 'Decline the conditions',
      subtitle: 'The request goes back to Changes requested so you can revise it.',
      label: 'Why can the conditions not be met?',
      button: 'Decline and revise',
      need: 'Give a reason.',
      onSubmit: text => {
        mutate(draft => {
          draft.st = 'Changes requested';
          T(draft, ME, 'Declined the conditions: ' + text);
        });
        toast('Declined. You can edit and resubmit.');
      },
    });
  };

  const acknowledgeAll = () => {
    mutate(draft =>
      draft.nt.forEach((update: any) => {
        if (!update.ack) {
          update.ack = {at: nowS()};
        }
      }),
    );
    toast('All acknowledged.');
  };

  // ── The viewer's next action (bar pinned under the page) ──
  let actionTitle: string | null = null;
  let actionHint = '';
  let actionWarning = '';
  let actionSelector: React.ReactNode = null;
  let actionButtons: React.ReactNode[] = [];

  if (isApprover && camp.st === 'Pending') {
    actionSelector = (
      <ChipChoice
        label="Deciding as"
        value={position}
        onChange={key => {
          campView.pos = key;
          refresh();
        }}
        options={eligible.map(key => [key, PN[key]])}
      />
    );
    if (canDecide) {
      actionTitle = 'Waiting for your decision';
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
  } else if (isApprover && stepOwner) {
    actionTitle = stepOwner + ': your step';
    actionSelector = (
      <ChipChoice
        label="Acting as"
        value={actingAs}
        onChange={key => {
          campView.act = key;
          refresh();
        }}
        options={[stepOwner, 'CMD'].map(key => [key, key])}
      />
    );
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
  } else if (!isApprover && camp.st === 'Changes requested') {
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
  } else if (!isApprover && camp.st === 'Info requested') {
    actionTitle = (camp.infoBy || 'The approver') + ' needs more information';
    actionButtons = [<ActionButton key="1" kind="p" title="Reply" onPress={replyWithInfo} />];
  } else if (!isApprover && camp.st === 'Conditionally approved') {
    actionTitle = 'Approved with conditions';
    actionHint = camp.cond;
    actionButtons = [
      <ActionButton key="1" kind="p" title="Accept the conditions" onPress={() => answerConditions(true)} />,
      <ActionButton key="2" title="Decline and revise" onPress={() => answerConditions(false)} />,
    ];
  } else if (!isApprover && camp.st === 'Approved' && camp.fs === 'done' && !camp.act) {
    actionTitle = 'Packed and ready';
    actionHint = 'After the camp, record what actually happened.';
    actionButtons = [
      <ActionButton key="1" kind="p" title="Record camp results" onPress={() => setResultsOpen(true)} />,
    ];
  }

  if (!isApprover && unacked) {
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
    <Screen
      title={camp.title}
      subtitle={`${camp.id} · ${TYN[camp.type]}`}
      back
      onBack={() => navigation.goBack()}
      scroll={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <RoleSwitch onChange={refresh} />
        <AppText sm muted style={styles.summary}>
          {camp.org} · {dateRange(camp)} · {camp.area}, {camp.state}
        </AppText>
        <View style={styles.status}>
          <Pill
            label={
              stl(camp) +
              (camp.st === 'Pending'
                ? ' · with ' + waitingWith
                : camp.st === 'Approved' && camp.fs !== 'done'
                ? ' · with ' + OWN[camp.fs]
                : '')
            }
            tone={STATUS_TONE[camp.st]}
          />
        </View>
        <CampChain camp={camp} approvers={eligible.map(key => PN[key]).join(' / ')} />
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
          onSet={(index, key, value) =>
            mutate(draft => {
              draft.mats[index][key] = value;
            })
          }
        />
        <CampCostCards camp={camp} fin={fin} />
        <CampActivityCard
          camp={camp}
          isApprover={isApprover}
          unacked={unacked}
          mutate={mutate}
          refresh={refresh}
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
          {actionSelector && <View style={styles.actionSelector}>{actionSelector}</View>}
          {actionButtons.length > 0 && <View style={styles.actionButtons}>{actionButtons}</View>}
        </View>
      )}

      {prompt && <CampPromptModal prompt={prompt} onClose={() => setPrompt(null)} />}
      {resultsOpen && (
        <CampResultsSheet
          camp={camp}
          onClose={() => setResultsOpen(false)}
          onSave={(actuals, totals, isEdit) => {
            mutate(draft => {
              draft.act = actuals;
              T(
                draft,
                ME,
                (isEdit ? 'Updated camp results: ' : 'Recorded camp results: ') +
                  totals.tv +
                  ' tests, ' +
                  INR(totals.amt) +
                  ' camp amount, ' +
                  INR(totals.rc) +
                  ' received',
              );
            });
            setResultsOpen(false);
            toast('Camp results saved.');
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {padding: ms(16), paddingBottom: vs(24)},
  summary: {marginTop: vs(10)},
  status: {marginTop: vs(8), marginBottom: vs(12)},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  actionBar: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.line,
    padding: ms(12),
  },
  actionSelector: {marginTop: vs(8), marginBottom: vs(-8)},
  actionButtons: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(8), marginTop: vs(8)},
});
