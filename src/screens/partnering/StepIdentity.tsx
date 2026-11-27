import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {AppText, Button, Card} from '../../components/ui';
import {bookFor, FM, idFor, sampleFill} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {clone, RequestForm} from './helpers';
import {Note, StepTitle, SubHead} from './parts';

/** Step 1 — investment format and proposal identity. */
export default function StepIdentity({form}: {form: RequestForm}) {
  const {request, readOnly, change, field} = form;

  // A new format brings its own cost book: capex, deposit, pre-op, opex, variable costs and demand defaults
  // are replaced; catchment and justification are kept.
  const changeFormat = (formatCode: string) => {
    if (readOnly || request.f === formatCode) {
      return;
    }
    const next = clone(request);
    const book = clone(bookFor(formatCode));
    next.id = idFor(formatCode, next.seq);
    next.f = formatCode;
    next.cx = book.cx;
    next.dep = book.dep;
    next.pre = book.pre;
    next.ox = book.ox;
    next.vc = book.vc;
    Object.assign(next.dm, {
      hf: book.dm.hf,
      hc: book.dm.hc,
      b2b: book.dm.b2b,
      camp: book.dm.camp,
      mode: book.dm.mode || 'build',
      capp: book.dm.capp || 0,
    });
    next.rv = Object.assign({out: 0, log: 0}, book.rv);
    change(next);
  };

  return (
    <>
      <StepTitle num="01" title="Format & identity" sub="What is being proposed and by whom" />
      <SubHead
        title="Investment format"
        sub="The format sets the policy gates, the default cost book and the demand method."
      />
      {FM.map(row => (
        <Pressable key={row[0]} onPress={() => changeFormat(row[0])}>
          <Card style={[styles.format, {borderColor: request.f === row[0] ? colors.green : 'transparent'}]}>
            <AppText bold>
              <AppText bold color={colors.green}>
                {row[0]}
              </AppText>
              {'  '}
              {row[1]}
            </AppText>
            <AppText sm muted>
              {row[2]}
            </AppText>
            <AppText sm bold style={styles.gates}>
              Payback ≤ {row[3]} mo · Breakeven ≤ {row[4]} mo
            </AppText>
          </Card>
        </Pressable>
      ))}
      <Note text="Changing format reloads the standard cost book for that format, and replaces anything already typed into capex and opex. The justification blocks and the catchment are kept. Cost books and demand defaults here are placeholders until Finance confirms them." />
      <SubHead title="Proposal identity" />
      {field('Proposal title', 'title', {t: 'text', ph: 'e.g. Kompally Collection Centre'})}
      {field('City', 'city', {t: 'text'})}
      {field('State', 'state', {t: 'text'})}
      {field('Locality / micro-market', 'loc', {t: 'text', ph: 'Arterial road, junction or host outlet'})}
      {field('Raised by', 'by', {t: 'text'})}
      {field('Target go-live', 'golive', {t: 'text', h: 'YYYY-MM-DD'})}
      {!readOnly && (
        <>
          <Button
            small
            variant="outline"
            title="Fill with example data to preview the case"
            onPress={() => change(sampleFill(clone(request)))}
          />
          <AppText sm muted style={styles.helper}>
            Demo helper. Fills the blank catchment, scores and justification text.
          </AppText>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  format: {padding: ms(12), borderWidth: 2},
  gates: {marginTop: vs(2)},
  helper: {marginTop: vs(4)},
});
