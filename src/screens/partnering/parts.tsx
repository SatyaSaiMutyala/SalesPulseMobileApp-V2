import React from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Card} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {Role, ROLE_LABEL, ROLES} from './helpers';

type DataTableProps = {
  header?: React.ReactNode[];
  rows: React.ReactNode[][];
  /** Row indexes drawn bold on the gold tint. */
  bold?: number[];
};

/** Horizontally scrolling table: a wide first column, right-aligned figures after it. */
export function DataTable({header, rows, bold}: DataTableProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        {header && (
          <View style={styles.headRow}>
            {header.map((cell, col) => (
              <AppText
                key={col}
                sm
                bold
                color={colors.white}
                style={[styles.cell, col ? styles.cellFigure : styles.cellFirst]}>
                {cell}
              </AppText>
            ))}
          </View>
        )}
        {rows.map((row, index) => {
          const strong = !!bold && bold.includes(index);
          return (
            <View
              key={index}
              style={[styles.bodyRow, {backgroundColor: strong ? colors.goldSoft : colors.white}]}>
              {row.map((cell, col) => (
                <AppText
                  key={col}
                  sm
                  bold={strong}
                  style={[styles.cell, col ? styles.cellFigure : styles.cellFirst]}>
                  {cell}
                </AppText>
              ))}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** Tinted note card: 'g' green, 'r' red, otherwise amber. */
export function Note({text, kind}: {text: string; kind?: 'g' | 'r'}) {
  return (
    <Card tint={kind === 'g' ? 0 : kind === 'r' ? 3 : 1} style={styles.note}>
      <AppText sm>{text}</AppText>
    </Card>
  );
}

/** "VIEW AS" role switch — the prototype lets one user preview each approver's view. */
export function RoleSwitch({role, setRole}: {role: Role; setRole: (role: Role) => void}) {
  return (
    <View style={styles.roleRow}>
      <AppText mono sm muted bold>
        VIEW AS
      </AppText>
      {ROLES.map(option => (
        <Pressable
          key={option}
          onPress={() => setRole(option)}
          style={[styles.roleChip, {backgroundColor: role === option ? colors.green : colors.white}]}>
          <AppText sm bold color={role === option ? colors.white : colors.ink}>
            {ROLE_LABEL[option]}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** Step heading: "01 · Format & identity" with a one-line description. */
export function StepTitle({num, title, sub}: {num: string; title: string; sub: string}) {
  return (
    <View style={styles.stepTitle}>
      <AppText lg>
        {num} · {title}
      </AppText>
      <AppText sm muted>
        {sub}
      </AppText>
    </View>
  );
}

/** Sub-heading inside a step. */
export function SubHead({title, sub}: {title: string; sub?: string}) {
  return (
    <View style={styles.subHead}>
      <AppText bold>{title}</AppText>
      {!!sub && (
        <AppText sm muted>
          {sub}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: {flexDirection: 'row', backgroundColor: colors.green},
  bodyRow: {flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line},
  cell: {padding: ms(7)},
  cellFirst: {width: s(170), textAlign: 'left'},
  cellFigure: {width: s(104), textAlign: 'right'},
  note: {padding: ms(10)},
  roleRow: {flexDirection: 'row', alignItems: 'center', gap: ms(6), marginBottom: vs(10)},
  roleChip: {
    paddingHorizontal: s(10),
    height: vs(32),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  stepTitle: {marginBottom: vs(4)},
  subHead: {marginTop: vs(10), marginBottom: vs(6)},
});
