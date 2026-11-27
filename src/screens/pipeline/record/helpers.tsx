import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../../components/ui';
import type {PillTone} from '../../../components/ui';
import {profitability} from '../../../data';
import {colors, ms, s, vs} from '../../../theme';

/** Fixed "today" of the prototype's sample data. */
export const TODAY = '2026-11-23';
/** An active account with no sample for this many days is flagged as quiet. */
export const QUIET_DAYS = 45;
/** Current financial year (the year it starts in). */
export const CURRENT_FY: number = profitability.FYC;
/** Price-book start dates; the first one opens the 5-year window. */
export const PRICE_BOOK_STARTS: string[] = profitability.PBS;

export const PAY_LABEL: Record<string, string> = {
  CA: 'Cash',
  PP: 'Prepaid',
  CR: 'Postpaid',
};

export const SEGMENT_CODE: Record<string, string> = {
  Clinic: 'CL',
  Clinics: 'CL',
  Hospital: 'HP',
  'Diagnostics Laboratory': 'DL',
  'Diagnostic Centers': 'DC',
  'Other Customers': 'OC',
  Corporate: 'CP',
};

/** [key, label, mandatory] */
export const CONTRACT_DOCS: [string, string, boolean][] = [
  ['ce', 'Clinical Establishment Certificate / Business Registration', true],
  ['pan', 'Business PAN Card', true],
  ['id', 'ID of the Signatory (masked Aadhaar)', true],
  ['gst', 'GST Certificate', true],
  ['chq', 'Cancelled Cheque', false],
  ['oth', 'Other', false],
];

export const SIGNING_AUTHORITIES: [string, string][] = [
  ['bd', 'Board Resolution (Company)'],
  ['pl', 'Partners’ Letter (Firm)'],
  ['sd', 'Self-Declaration (Proprietor)'],
];

export type RecordTabKey =
  | 'biz'
  | 'prc'
  | 'ctr'
  | 'apr'
  | 'sal'
  | 'led'
  | 'cmt'
  | 'act';

/** [key, full label, icon] */
export const RECORD_TABS: [RecordTabKey, string, string][] = [
  ['biz', 'Business, contact & address', 'business'],
  ['prc', 'Prices', 'pricetag'],
  ['ctr', 'Contracts signed', 'document-text'],
  ['apr', 'Approvals & client creation', 'shield-checkmark'],
  ['sal', 'Sales', 'trending-up'],
  ['led', 'Ledger', 'reader'],
  ['cmt', 'Commitment analysis', 'disc'],
  ['act', 'Activity & reviews', 'time'],
];

/** Props shared by every section of the record. */
export type SectionProps = {
  /** The lead / account row from the pipeline. */
  lead: any;
  /** The customer record held for this lead (`leadRecords[lead.id]`), if any. */
  record: any | null;
  /** Patches the lead and (when given) adds a line to its activity log. */
  update: (patch: Record<string, any>, logText?: string) => void;
  toast: (message: string) => void;
};

export const rupees = (amount: number): string =>
  '₹' + Math.round(amount).toLocaleString('en-IN');

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export const daysBetween = (to: string, from: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

export const initials = (name: any): string => {
  const words = String(name || '?')
    .trim()
    .split(/\s+/);
  return ((words[0] || '?')[0] + (words[1] ? words[1][0] : '')).toUpperCase();
};

export const fyLabel = (startYear: number): string =>
  'FY ' + startYear + '-' + String(startYear + 1).slice(2);

/** "Postpaid · limit ₹30,000" style description of the payment option. */
export const paymentText = (lead: any): string =>
  lead.pay
    ? PAY_LABEL[lead.pay] +
      (lead.pay === 'CR'
        ? ' · limit ₹' + (+lead.cl || 0).toLocaleString('en-IN')
        : '')
    : '';

export const meetTone = (pct: number): [string, PillTone] =>
  pct >= 100 ? ['Met', 'ok'] : pct >= 90 ? ['Near', 'warn'] : ['Short', 'bad'];

/** A commitment quantity: rupees for value commitments, otherwise a test count. */
export const commitQty = (amount: number, kind: string): string =>
  kind === 'val'
    ? rupees(amount)
    : Math.round(amount).toLocaleString('en-IN') + ' tests';

export type ReviewSlot = {
  d: number;
  done: boolean;
  due: boolean;
  late: boolean;
  left: number;
};

/** 30 / 60 / 90 day reviews, shown only during the first 120 days after the first sample. */
export const reviewSchedule = (lead: any): ReviewSlot[] =>
  !lead.fs || daysBetween(TODAY, lead.fs) > 120
    ? []
    : [30, 60, 90].map(day => {
        const age = daysBetween(TODAY, lead.fs);
        const done = !(!lead.rv || !lead.rv[day]);
        return {
          d: day,
          done,
          due: !done && age >= day,
          late: !done && age > day + 7,
          left: day - age,
        };
      });

/** A value in bold, or an italic "Not added". */
export function Val({value}: {value?: React.ReactNode}) {
  return value ? (
    <AppText bold>{value}</AppText>
  ) : (
    <AppText muted style={styles.italic}>
      Not added
    </AppText>
  );
}

/** Half-width label + value cell. */
export function Cell({label, value}: {label: string; value?: React.ReactNode}) {
  return (
    <View style={styles.cell}>
      <AppText mono sm muted>
        {label.toUpperCase()}
      </AppText>
      <Val value={value} />
    </View>
  );
}

/** Card heading with an optional subtitle and right-hand action. */
export function CardHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.cardHeader}>
      <View style={styles.cardHeaderRow}>
        <AppText bold lg style={styles.flex}>
          {title}
        </AppText>
        {right}
      </View>
      {!!subtitle && (
        <AppText sm muted>
          {subtitle}
        </AppText>
      )}
    </View>
  );
}

/** Small-caps divider heading inside a card. */
export function SubHeader({title, right}: {title: string; right?: string}) {
  return (
    <View style={styles.subHeader}>
      <AppText mono sm muted bold>
        {title.toUpperCase()}
      </AppText>
      {!!right && (
        <AppText mono sm muted>
          {right.toUpperCase()}
        </AppText>
      )}
    </View>
  );
}

/** Filter chip used in the horizontal chip rows. */
export function Chip({
  on,
  label,
  onPress,
}: {
  on: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {backgroundColor: on ? colors.green : colors.white},
      ]}>
      <AppText sm bold color={on ? colors.white : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Horizontal row of chips. */
export function ChipRow({
  children,
  marginBottom = 10,
}: {
  children: React.ReactNode;
  marginBottom?: number;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.chipRow, {marginBottom: vs(marginBottom)}]}
      contentContainerStyle={styles.chipRowContent}>
      {children}
    </ScrollView>
  );
}

/** The current financial year and the five before it. */
export function FyChips({
  value,
  onChange,
}: {
  value: number;
  onChange: (fy: number) => void;
}) {
  return (
    <ChipRow>
      {[0, 1, 2, 3, 4, 5]
        .map(back => CURRENT_FY - back)
        .map(fy => (
          <Chip
            key={fy}
            on={value === fy}
            label={fyLabel(fy)}
            onPress={() => onChange(fy)}
          />
        ))}
    </ChipRow>
  );
}

/** Shown by Sales / Ledger / Commitments when the app holds no record for the lead. */
export function NoFigures() {
  return (
    <Card>
      <AppText sm muted>
        No billing figures are held in the app for this customer yet.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  italic: {fontStyle: 'italic'},
  cell: {width: '50%', paddingVertical: vs(6), paddingRight: s(8)},
  cardHeader: {marginBottom: vs(10)},
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: vs(14),
    marginBottom: vs(6),
  },
  chip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipRow: {flexGrow: 0},
  chipRowContent: {gap: ms(6)},
});
