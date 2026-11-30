import React from 'react';
import { Button, ChoiceChips, Sheet } from '../../components/ui';
import {
  BANDS,
  BRANCHES,
  NO_FILTERS,
  RegisterFilters,
  STAGES,
  stageNo,
} from './helpers';

const STAGE_OPTIONS = STAGES.map(
  (stage, index) => `${stageNo(index)} · ${stage.n}`,
);
const SCORE_OPTIONS = ['Not supported', 'Borderline', 'Supported'];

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
