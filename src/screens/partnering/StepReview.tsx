import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Card, Grid, Icon, Kpi} from '../../components/ui';
import {calc, inr, inrL, JB, pctF, POL} from '../../services/partnering';
import {colors, ms, s, vs} from '../../theme';
import CashProfileChart from './CashProfileChart';
import {RequestForm, Role} from './helpers';
import {DataTable, Note, StepTitle, SubHead} from './parts';
import ReviewActions from './ReviewActions';
import type {Decision} from './RequestEditor';

type Props = {
  form: RequestForm;
  role: Role;
  decisionNote: string;
  setDecisionNote: (note: string) => void;
  noteError: boolean;
  setNoteError: (error: boolean) => void;
  decide: (decision: Decision) => void;
  submit: () => void;
  printCase: () => void;
};

/** How far along the approval chain a request is; -1 when declined. */
const STAGE: Record<string, number> = {
  Draft: 0,
  Returned: 0,
  'With CGO': 1,
  'With CFO': 2,
  'With CMD': 3,
  Sanctioned: 4,
  Declined: -1,
};

// [stage, done, pending, not yet reached]
const APPROVERS: [number, string, string, string][] = [
  [1, 'Endorsed', 'Commercial endorsement pending', 'Commercial endorsement'],
  [2, 'Verified', 'Financial verification pending', 'Financial verification'],
  [3, 'Sanctioned', 'Final sanction pending', 'Final sanction'],
];
const APPROVER_NAMES = ['CGO', 'CFO', 'CMD'];

const SCENARIOS: [string, string, {v: number; r: number; o: number}][] = [
  ['Downside', 'Volume −20%, realisation −10%, opex +10%', {v: 0.8, r: 0.9, o: 1.1}],
  ['Base case', 'As proposed', {v: 1, r: 1, o: 1}],
  ['Upside', 'Volume +20%, realisation +5%, opex −5%', {v: 1.2, r: 1.05, o: 0.95}],
];

/** Step 8 — approval chain, the case in one screen, P&L, sensitivity, gates, justification, trail and actions. */
export default function StepReview({
  form,
  role,
  decisionNote,
  setDecisionNote,
  noteError,
  setNoteError,
  decide,
  submit,
  printCase,
}: Props) {
  const {request, result, scored, format} = form;

  const missing: string[] = [];
  if (!request.title.trim()) {
    missing.push('title');
  }
  if (!String(request.by).trim()) {
    missing.push('raiser');
  }
  if (scored.jd < 10) {
    missing.push('just');
  }

  const years = [0, 1, 2].map(year => ({
    pts: result.y(year).reduce((total: number, month: any) => total + month.pt, 0),
    rev: result.sum(result.y(year), 'rev'),
    vc: result.sum(result.y(year), 'vcst'),
    e: result.sum(result.y(year), 'e'),
  }));
  type YearTotals = (typeof years)[number];
  const totalOf = (key: keyof YearTotals) => years.reduce((total, year) => total + year[key], 0);
  const allYears: YearTotals = {pts: totalOf('pts'), rev: totalOf('rev'), vc: totalOf('vc'), e: totalOf('e')};
  const plRow = (label: string, cell: (totals: YearTotals) => string) => [label, ...years.map(cell), cell(allYears)];

  const downside = calc(request, {v: 0.8, r: 0.9, o: 1.1});
  const survivesDownside = downside.pay !== null && downside.pay <= format[3];
  const stage = STAGE[request.st];
  const failedGates: any[][] = scored.gate.filter((gate: any[]) => !gate[1]);

  return (
    <>
      <StepTitle num="08" title="Review & submit" sub="Scorecard, gates and the full investment case" />

      <Card style={styles.card12}>
        <View style={styles.chainRow}>
          <Icon name="checkmark-circle" color={colors.ok} size={20} />
          <AppText sm>
            <AppText sm bold>
              Salesperson
            </AppText>
            {' · '}
            {request.by} raises the request
          </AppText>
        </View>
        {APPROVERS.map((approver, index) => (
          <View key={index} style={styles.chainRow}>
            <Icon
              name={stage > approver[0] ? 'checkmark-circle' : stage === approver[0] ? 'time' : 'ellipse-outline'}
              color={stage > approver[0] ? colors.ok : stage === approver[0] ? colors.gold : colors.mute}
              size={20}
            />
            <AppText sm>
              <AppText sm bold>
                {APPROVER_NAMES[index]}
              </AppText>
              {' · '}
              {stage > approver[0] ? approver[1] : stage === approver[0] ? approver[2] : approver[3]}
            </AppText>
          </View>
        ))}
      </Card>

      {request.st === 'Declined' && (
        <Note kind="r" text={'This request was declined.' + (request.dn ? ' Reason: ' + request.dn : '')} />
      )}
      <Note
        kind={scored.ok ? 'g' : 'r'}
        text={
          (failedGates.length
            ? `${failedGates.length} gate${failedGates.length > 1 ? 's' : ''} not met: ${failedGates
                .map(gate => gate[0])
                .join(' · ')}.`
            : 'Every gate is met.') +
          (scored.jd < 10
            ? ' Every justification block must reach the minimum length before this can be submitted.'
            : '')
        }
      />

      <SubHead title="The case in one screen" />
      <Grid>
        <Kpi
          label="Verdict"
          value={scored.verdict}
          sub={`Score ${scored.tot}/100`}
          tint={scored.hard || scored.tot < POL.min ? 3 : 0}
        />
        <Kpi
          label="Cash committed"
          value={inrL(result.inv)}
          sub={inrL(result.rec) + ' recoverable on exit'}
          tint={1}
        />
        <Kpi
          label="Cash payback"
          value={result.pay === null ? 'Never' : result.pay + ' months'}
          sub={`Policy ≤ ${format[3]} months`}
          tint={scored.gate[0][1] ? 0 : 3}
        />
        <Kpi
          label="IRR / NPV"
          value={pctF(result.irr)}
          sub={`NPV ${inrL(result.npv)} at 18%`}
          tint={scored.gate[2][1] ? 0 : 3}
        />
      </Grid>

      <SubHead
        title="36-month cash profile"
        sub="Bars are monthly EBITDA; the line of dots is cumulative cash from the day money goes out."
      />
      <CashProfileChart result={result} />

      <SubHead title="Three-year P&L" />
      <DataTable
        header={['Line', 'Year 1', 'Year 2', 'Year 3', '36-mo total']}
        bold={[5]}
        rows={[
          plRow('Patients served', totals => Math.round(totals.pts).toLocaleString('en-IN')),
          plRow('Realised revenue', totals => inrL(totals.rev)),
          plRow('Less: variable cost', totals => '-' + inrL(totals.vc)),
          plRow('Contribution', totals => inrL(totals.rev - totals.vc)),
          [
            'Less: fixed operating cost',
            '-' + inrL(12 * result.fixed),
            '-' + inrL(12 * result.fixed),
            '-' + inrL(12 * result.fixed),
            '-' + inrL(36 * result.fixed),
          ],
          plRow('EBITDA', totals => inrL(totals.e)),
          plRow(
            'EBITDA margin',
            totals => (totals.rev > 0 ? ((totals.e / totals.rev) * 100).toFixed(1) : '0.0') + '%',
          ),
        ]}
      />

      <SubHead title="Sensitivity" sub="What survives if the plan is wrong." />
      {SCENARIOS.map(scenario => {
        const outcome = calc(request, scenario[2]);
        return (
          <Card key={scenario[0]} tint={scenario[0] === 'Base case' ? 1 : undefined} style={styles.card10}>
            <AppText bold>
              {scenario[0]}{' '}
              <AppText sm muted>
                {scenario[1]}
              </AppText>
            </AppText>
            <AppText sm>
              {Math.round(outcome.ppd)} patients/day · steady EBITDA {inr(outcome.steadyE)}
            </AppText>
            <AppText sm>
              Breakeven {outcome.be === null ? 'Never' : 'M' + outcome.be} · payback{' '}
              {outcome.pay === null ? 'Never' : outcome.pay + ' mo'} · IRR {pctF(outcome.irr)} · NPV{' '}
              {inrL(outcome.npv)}
            </AppText>
          </Card>
        );
      })}
      <Note
        text={`The proposal survives the downside case if payback still lands inside ${format[3]} months. ${
          survivesDownside
            ? 'Here it does.'
            : 'Here it does not — the downside case ' +
              (downside.pay === null ? 'never pays back' : 'pays back in ' + downside.pay + ' months') +
              '.'
        }`}
      />

      <SubHead title="Policy gates" />
      <Card style={styles.card12}>
        {scored.gate.map((gate: any[]) => (
          <View key={gate[0]} style={styles.gateRow}>
            <Icon
              name={gate[1] ? 'checkmark-circle' : 'close-circle'}
              color={gate[1] ? colors.ok : colors.bad}
              size={20}
            />
            <AppText sm style={styles.flex}>
              {gate[0]}
            </AppText>
            <AppText sm bold>
              {gate[2]}
            </AppText>
          </View>
        ))}
      </Card>

      <SubHead title="Justification" />
      {JB.map((block, index) => (
        <Card key={index} style={styles.card10}>
          <AppText sm bold>
            {String(index + 1).padStart(2, '0')} · {block[0]}
          </AppText>
          <AppText sm muted={!request.just[index].trim()}>
            {request.just[index].trim() || 'Not provided.'}
          </AppText>
        </Card>
      ))}

      <SubHead title="Trail" />
      <Card style={styles.card12}>
        {request.ev.map((event: string[], index: number) => (
          <View key={index} style={styles.trailRow}>
            <AppText sm mono muted style={styles.trailDate}>
              {event[0]}
            </AppText>
            <AppText sm style={styles.flex}>
              <AppText sm bold>
                {event[1]}
              </AppText>
              {' · '}
              {event[2]}
            </AppText>
          </View>
        ))}
      </Card>

      <ReviewActions
        form={form}
        role={role}
        missing={missing}
        decisionNote={decisionNote}
        setDecisionNote={setDecisionNote}
        noteError={noteError}
        setNoteError={setNoteError}
        decide={decide}
        submit={submit}
        printCase={printCase}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card12: {padding: ms(12)},
  card10: {padding: ms(10)},
  chainRow: {flexDirection: 'row', gap: ms(8), alignItems: 'center', paddingVertical: vs(3)},
  gateRow: {flexDirection: 'row', gap: ms(8), paddingVertical: vs(5), alignItems: 'center'},
  trailRow: {flexDirection: 'row', gap: ms(8), paddingVertical: vs(4)},
  trailDate: {width: s(52)},
});
