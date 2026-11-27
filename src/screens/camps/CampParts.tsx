import React from 'react';
import {DimensionValue, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {campView} from './campHelpers';

type ChipChoiceProps = {
  label?: string;
  value: any;
  onChange: (key: any) => void;
  /** [key, label] pairs */
  options: [any, string][];
  error?: string;
  disabled?: boolean;
};

/** Wrapping single-choice chips with an optional label and error line. */
export function ChipChoice({label, value, onChange, options, error, disabled}: ChipChoiceProps) {
  return (
    <View style={styles.choiceWrap}>
      {!!label && (
        <AppText bold style={styles.choiceLabel}>
          {label}
        </AppText>
      )}
      <View style={styles.choiceRow}>
        {options.map(([key, text]) => {
          const on = value === key;
          return (
            <Pressable
              key={String(key)}
              disabled={disabled}
              onPress={() => onChange(key)}
              style={[
                styles.chip,
                {
                  backgroundColor: on ? colors.green : colors.white,
                  borderColor: on ? colors.green : error ? colors.bad : colors.fieldBorder,
                },
              ]}>
              <AppText sm bold color={on ? colors.white : colors.ink}>
                {text}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {!!error && (
        <AppText sm bold color={colors.bad} style={styles.choiceError}>
          {error}
        </AppText>
      )}
    </View>
  );
}

/** Salesperson / Approver switch. `onChange` re-renders the host screen. */
export function RoleSwitch({onChange}: {onChange: () => void}) {
  const roles: [string, string][] = [
    ['sales', 'Salesperson'],
    ['appr', 'Approver'],
  ];
  return (
    <View style={styles.roleWrap}>
      {roles.map(([key, text]) => (
        <Pressable
          key={key}
          onPress={() => {
            campView.role = key;
            onChange();
          }}
          accessibilityLabel={'View as ' + text}
          style={[styles.roleBtn, {backgroundColor: campView.role === key ? colors.gold : 'transparent'}]}>
          <AppText sm bold color={campView.role === key ? colors.goldInk : colors.ink}>
            {text}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

type StatTileProps = {label: string; value: React.ReactNode; sub: React.ReactNode; hot?: boolean; neg?: boolean};

/** Half-width figure tile. `hot` tints it gold, `neg` turns the value red. */
export function StatTile({label, value, sub, hot, neg}: StatTileProps) {
  return (
    <View
      style={[
        styles.tile,
        {backgroundColor: hot ? colors.goldSoft : colors.white, borderColor: hot ? colors.gold : colors.line},
      ]}>
      <AppText mono sm muted style={styles.tileLabel}>
        {label.toUpperCase()}
      </AppText>
      <AppText lg color={neg ? colors.bad : colors.ink}>
        {value}
      </AppText>
      <AppText sm muted style={styles.tileSub}>
        {sub}
      </AppText>
    </View>
  );
}

type SectionCardProps = {title: string; tag?: string; icon?: string; children?: React.ReactNode};

/** Card with an icon badge, a title and an optional warning tag. */
export function SectionCard({title, tag, icon, children}: SectionCardProps) {
  return (
    <Card>
      <View style={styles.sectionHead}>
        {!!icon && (
          <View style={styles.sectionIcon}>
            <Icon name={icon} size={17} color={colors.green} />
          </View>
        )}
        <AppText bold style={styles.sectionTitle}>
          {title}
        </AppText>
        {!!tag && <Pill label={tag} tone="warn" />}
      </View>
      {children}
    </Card>
  );
}

/** Label / value rows; an optional third entry is shown muted under the value. */
export function DetailRows({rows}: {rows: any[][]}) {
  return (
    <View>
      {rows.map(([label, value, sub], index) => (
        <View key={label} style={[styles.detailRow, {borderTopWidth: index ? 1 : 0}]}>
          <AppText sm muted style={styles.detailLabel}>
            {label}
          </AppText>
          <View style={styles.flex}>
            <AppText sm bold>
              {value}
            </AppText>
            {!!sub && (
              <AppText sm muted>
                {sub}
              </AppText>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

export type ActionKind = 'p' | 'g' | 'd' | 'w';

// [background, text, border]
const ACTION_COLORS: Record<ActionKind, [string, string, string]> = {
  p: [colors.green, colors.white, colors.green],
  g: [colors.gold, colors.goldInk, colors.gold],
  d: ['#F2DAD7', '#8A1F12', '#F2DAD7'],
  w: [colors.white, colors.ink, colors.fieldBorder],
};

type ActionButtonProps = {title: string; onPress?: () => void; kind?: ActionKind; disabled?: boolean};

/** Compact, content-width action button (the kit Button always stretches). */
export function ActionButton({title, onPress, kind, disabled}: ActionButtonProps) {
  const [bg, fg, border] = ACTION_COLORS[kind || 'w'];
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, {backgroundColor: bg, borderColor: border, opacity: disabled ? 0.45 : 1}]}>
      <AppText sm bold color={fg} style={styles.center}>
        {title}
      </AppText>
    </Pressable>
  );
}

/** Cream strip of figures: [label, value, 'neg' | 'pos' | undefined]. */
export function FigureStrip({rows}: {rows: any[][]}) {
  const width = (rows.length > 3 ? '50%' : 100 / rows.length + '%') as DimensionValue;
  return (
    <View style={styles.strip}>
      {rows.map(([label, value, sign]) => (
        <View key={label} style={[styles.stripCell, {width}]}>
          <AppText mono sm muted style={styles.tileLabel}>
            {label.toUpperCase()}
          </AppText>
          <AppText bold color={sign === 'neg' ? colors.bad : sign === 'pos' ? colors.ok : colors.ink}>
            {value}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  center: {textAlign: 'center'},
  choiceWrap: {marginBottom: vs(14)},
  choiceLabel: {fontSize: fs(14), marginBottom: vs(6)},
  choiceRow: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6)},
  chip: {
    paddingHorizontal: s(12),
    minHeight: vs(38),
    paddingVertical: vs(6),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  choiceError: {marginTop: vs(4)},
  roleWrap: {flexDirection: 'row', backgroundColor: '#E7E2D2', borderRadius: ms(12), padding: ms(3)},
  roleBtn: {
    flex: 1,
    height: vs(36),
    paddingHorizontal: s(12),
    borderRadius: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: ms(16),
    padding: ms(12),
    marginBottom: vs(10),
  },
  tileLabel: {fontSize: fs(10.5)},
  tileSub: {fontSize: fs(11.5)},
  sectionHead: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginBottom: vs(10)},
  sectionIcon: {
    width: s(30),
    height: s(30),
    borderRadius: ms(9),
    backgroundColor: '#EAF4EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {flex: 1, fontSize: fs(17)},
  detailRow: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(8), borderColor: colors.line},
  detailLabel: {width: s(112)},
  action: {
    paddingHorizontal: s(14),
    minHeight: vs(42),
    borderRadius: ms(12),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  },
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#F7F4EA',
    borderRadius: ms(14),
    padding: ms(10),
    marginTop: vs(12),
  },
  stripCell: {paddingVertical: vs(6)},
});
