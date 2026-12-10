import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, DateField, Field, SelectField, Sheet} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {INR} from '../../utils/format';
import {CheckRow, RuleRow} from './StageChecks';
import {OPP_MIX, OPP_NEEDS, OPP_PAYMENT, OPP_RULES, OPP_SWITCH, OPP_WIN, TODAY} from './pipelineHelpers';

type Props = {
  visible: boolean;
  lead: any;
  onClose: () => void;
  /** Saves the record; `move` also moves the lead to In Negotiation. */
  onSave: (patch: any, move: boolean, met: number) => void;
};

type Form = {
  val: string;
  spd: string;
  mix: string;
  comp: string;
  sw: string;
  payp: string;
  dm: string;
  dmph: string;
  close: string;
  wp: string;
  route: boolean;
  l2l: boolean;
  needs: string;
};

/** The form as it starts: what is saved, with the decision maker taken from the contact when they decide. */
const startFrom = (lead: any): Form => {
  const decides = /decision/i.test(lead.auth || '');
  return {
    val: lead.val ? String(lead.val) : '',
    spd: lead.spd == null || lead.spd === '' ? '' : String(lead.spd),
    mix: lead.mix || '',
    comp: lead.comp || '',
    sw: lead.sw || '',
    payp: lead.payp || '',
    dm: lead.dm || (decides ? lead.c || '' : ''),
    dmph: lead.dmph || (!lead.dm && decides ? lead.ph || '' : ''),
    close: lead.close || '',
    wp: lead.wp ? String(lead.wp) : '',
    route: !!+lead.route,
    l2l: !!+lead.l2l,
    needs: lead.needs || 'None',
  };
};

/** What the rules are checked against, in the lead's own keys. */
const asLead = (form: Form) => ({
  val: +form.val || 0,
  spd: form.spd === '' ? null : +form.spd,
  comp: form.comp.trim(),
  dm: form.dm.trim(),
  dmph: form.dmph.replace(/\s+/g, ''),
  close: form.close,
  wp: +form.wp || 0,
  payp: form.payp,
  route: form.route ? 1 : 0,
  l2l: form.l2l ? 1 : 0,
});

const digits = (text: string) => text.replace(/[^0-9]/g, '');

/**
 * My Opportunities: the opportunity record, as on the website. Four sections, all mandatory (deal size, current
 * situation, decision, can we serve it), with the readiness rules beside them: the lead moves to In Negotiation
 * when all nine are met.
 */
export function OpportunityRecordSheet({visible, lead, onClose, onSave}: Props) {
  const [form, setForm] = useState<Form>(() => startFrom(lead));
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Each time it opens, start from what is saved.
  useEffect(() => {
    if (visible) {
      setForm(startFrom(lead));
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const set = (key: keyof Form, value: any) => {
    setForm(current => ({...current, [key]: value}));
    setErrors(current => ({...current, [key]: ''}));
  };

  const x = asLead(form);
  const rules = OPP_RULES.map(([label, test]) => [label, test(x)] as [string, boolean]);
  const met = rules.filter(rule => rule[1]).length;
  const annual = x.val * 12;
  // A win % saved before that is not one of the four steps stays choosable.
  const winOptions = [
    ...(form.wp && !OPP_WIN.some(([v]) => v === +form.wp) ? [{value: form.wp, label: form.wp + '%'}] : []),
    ...OPP_WIN.map(([v, label]) => ({value: String(v), label})),
  ];

  const save = (move: boolean) => {
    const found: Record<string, string> = {};
    if (x.dmph && !/^\d{10}$/.test(x.dmph)) {
      found.dmph = 'Enter a 10-digit mobile';
    }
    if (x.close && x.close <= TODAY) {
      found.close = 'Pick a date after today';
    }
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    onSave(
      {
        val: x.val || null,
        spd: x.spd,
        mix: form.mix || null,
        comp: x.comp || null,
        sw: form.sw || null,
        payp: form.payp || null,
        dm: x.dm || null,
        dmph: x.dmph || null,
        close: x.close || null,
        wp: x.wp || null,
        route: !!form.route,
        l2l: !!form.l2l,
        needs: form.needs || null,
      },
      move,
      met,
    );
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="The opportunity record"
      footer={
        <View style={styles.footer}>
          <Button
            variant="gold"
            title="Save and move to In Negotiation"
            disabled={met < rules.length}
            onPress={() => save(true)}
          />
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button variant="outline" title="Cancel" onPress={onClose} />
            </View>
            <View style={styles.flex}>
              <Button title="Save opportunity" onPress={() => save(false)} />
            </View>
          </View>
        </View>
      }>
      <AppText sm muted style={styles.sub}>
        {[lead.id, lead.n, lead.t, lead.s].filter(Boolean).join(' · ')}
      </AppText>

      <View style={styles.rail}>
        <AppText sm bold>
          {`Ready for next stage · ${met} of ${rules.length} rules met`}
        </AppText>
        <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{min: 0, max: rules.length, now: met}}>
          <View style={[styles.barFill, {width: `${Math.round((met / rules.length) * 100)}%`}]} />
        </View>
        {rules.map(([label, ok]) => (
          <RuleRow key={label} ok={ok} text={label} />
        ))}
      </View>

      <Section n={1} title="Deal size">
        <Field
          label="Expected monthly business (₹)"
          value={form.val}
          onChangeText={text => set('val', digits(text))}
          keyboardType="numeric"
          placeholder="0"
        />
        <Field
          label="Samples per day"
          value={form.spd}
          onChangeText={text => set('spd', digits(text))}
          keyboardType="numeric"
          placeholder="0"
        />
        <SelectField label="Test mix" value={form.mix} onChange={value => set('mix', value)} options={OPP_MIX} placeholder="Select" />
        <View style={styles.calc}>
          <View style={styles.flex}>
            <AppText bold>{annual ? INR(annual) : '–'}</AppText>
            <AppText sm muted>
              Annual value (monthly × 12)
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText bold>{annual && x.wp ? INR(Math.round((annual * x.wp) / 100)) : '–'}</AppText>
            <AppText sm muted>
              Weighted (value × win %)
            </AppText>
          </View>
        </View>
      </Section>

      <Section n={2} title="Current situation">
        <Field
          label="Lab they use today"
          value={form.comp}
          onChangeText={text => set('comp', text)}
          placeholder="e.g. Regional reference lab"
        />
        <SelectField label="Why they would switch" value={form.sw} onChange={value => set('sw', value)} options={OPP_SWITCH} placeholder="Select" />
        <SelectField
          label="Payment type they expect"
          value={form.payp}
          onChange={value => set('payp', value)}
          options={OPP_PAYMENT}
          placeholder="Select"
        />
      </Section>

      <Section n={3} title="Decision">
        <Field label="Decision maker" value={form.dm} onChangeText={text => set('dm', text)} placeholder="Name (role)" />
        <Field
          label="Mobile"
          value={form.dmph}
          onChangeText={text => set('dmph', digits(text).slice(0, 10))}
          keyboardType="phone-pad"
          placeholder="10 digits"
          error={errors.dmph}
        />
        <DateField
          label="Expected close date"
          value={form.close}
          onChange={date => set('close', date)}
          min={TODAY}
          error={errors.close}
        />
        <SelectField label="Win %" value={form.wp} onChange={value => set('wp', value)} options={winOptions} placeholder="Select" />
      </Section>

      <Section n={4} title="Can we serve it">
        <CheckRow
          on={form.route}
          text="Pick-up route and TAT confirmed feasible with operations"
          onToggle={() => set('route', !form.route)}
        />
        <CheckRow
          on={form.l2l}
          text="Standard L2L price list shared with the customer"
          onToggle={() => set('l2l', !form.l2l)}
        />
        <SelectField
          label="Special needs"
          value={form.needs}
          onChange={value => set('needs', value || 'None')}
          options={OPP_NEEDS}
          clearable={false}
        />
      </Section>
    </Sheet>
  );
}

function Section({n, title, children}: {n: number; title: string; children: React.ReactNode}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <AppText bold style={styles.flex}>
          {`${n} · ${title}`}
        </AppText>
        <AppText sm bold color={colors.warn}>
          Mandatory
        </AppText>
      </View>
      {children}
    </View>
  );
}

/** "Ready n / 9" for a lead in My Opportunities: green when all are met, amber from half, else red. */
export function OppReadyTag({met, total}: {met: number; total: number}) {
  const [bg, fg] = met === total ? [colors.okBg, colors.ok] : met >= total / 2 ? [colors.warnBg, colors.warn] : [colors.badBg, colors.bad];
  return (
    <Pressable disabled style={[styles.tag, {backgroundColor: bg}]} accessibilityLabel={`Ready ${met} of ${total}`}>
      <AppText sm bold color={fg}>
        {`Ready ${met} / ${total}`}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  sub: {marginBottom: vs(10)},
  rail: {backgroundColor: '#F7F4EA', borderRadius: ms(14), padding: ms(12), marginBottom: vs(14), gap: vs(4)},
  bar: {height: vs(8), borderRadius: ms(4), backgroundColor: colors.line, overflow: 'hidden', marginVertical: vs(6)},
  barFill: {height: '100%', backgroundColor: colors.green},
  section: {borderWidth: 1, borderColor: colors.line, borderRadius: ms(14), padding: ms(12), marginBottom: vs(12)},
  sectionHead: {flexDirection: 'row', alignItems: 'center', marginBottom: vs(10)},
  calc: {flexDirection: 'row', gap: ms(12), backgroundColor: '#EEF7F4', borderRadius: ms(10), padding: ms(10)},
  footer: {gap: vs(8)},
  row: {flexDirection: 'row', gap: ms(10)},
  tag: {alignSelf: 'flex-start', borderRadius: ms(8), paddingHorizontal: ms(8), paddingVertical: vs(2)},
});
