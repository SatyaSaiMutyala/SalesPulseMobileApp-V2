import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Button, ChoiceChips, Icon, Sheet } from '../../components/ui';
import { colors, ms, vs } from '../../theme';
import {
  BANDS,
  BRANCHES,
  DESKS,
  NO_FILTERS,
  RegisterFilters,
  STAGES,
  stageNo,
} from './helpers';

const STAGE_OPTIONS = STAGES.map(
  (stage, index) => `${stageNo(index)} · ${stage.n}`,
);
const SCORE_OPTIONS = ['Not supported', 'Borderline', 'Supported'];

type DeskSheetProps = {
  visible: boolean;
  onClose: () => void;
  deskIndex: number;
  onPick: (index: number) => void;
};

/** "Signed in as": switch between the desks of the review chain. */
export function DeskSheet({
  visible,
  onClose,
  deskIndex,
  onPick,
}: DeskSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Signed in as">
      {DESKS.map((desk, index) => (
        <Pressable
          key={index}
          onPress={() => onPick(index)}
          style={[styles.deskRow, { borderTopWidth: index ? 1 : 0 }]}
        >
          <Icon
            name={deskIndex === index ? 'radio-button-on' : 'radio-button-off'}
            color={colors.green}
            size={22}
          />
          <View>
            <AppText bold>{desk.who}</AppText>
            <AppText sm muted>
              {desk.lb}
            </AppText>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}

type FiltersSheetProps = {
  visible: boolean;
  onClose: () => void;
  filters: RegisterFilters;
  setFilters: (filters: RegisterFilters) => void;
};

/** Register filters: stage, branch and score band. Tapping the chosen chip clears it. */
export function FiltersSheet({
  visible,
  onClose,
  filters,
  setFilters,
}: FiltersSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <Button
            variant="outline"
            title="Clear filters"
            onPress={() => setFilters({ ...NO_FILTERS })}
          />
          <Button title="Apply" onPress={onClose} />
        </>
      }
    >
      <ChoiceChips
        label="Stage"
        value={
          filters.st === ''
            ? ''
            : `${stageNo(filters.st)} · ${STAGES[+filters.st].n}`
        }
        onChange={option => {
          const stage = String(+option.slice(0, 2));
          setFilters({ ...filters, st: filters.st === stage ? '' : stage });
        }}
        options={STAGE_OPTIONS}
      />
      <ChoiceChips
        label="Branch"
        value={filters.br}
        onChange={branch =>
          setFilters({ ...filters, br: filters.br === branch ? '' : branch })
        }
        options={BRANCHES}
      />
      <ChoiceChips
        label="Score"
        value={filters.sc ? BANDS[filters.sc][0] : ''}
        onChange={option => {
          const key = Object.keys(BANDS).find(
            k => BANDS[k][0] === option,
          ) as string;
          setFilters({ ...filters, sc: filters.sc === key ? '' : key });
        }}
        options={SCORE_OPTIONS}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  deskRow: {
    paddingVertical: vs(12),
    borderColor: colors.line,
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
  },
});
