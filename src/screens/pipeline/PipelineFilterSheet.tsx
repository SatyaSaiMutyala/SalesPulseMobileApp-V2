import React from 'react';
import {Button, ChoiceChips, Sheet} from '../../components/ui';

/** ft = business type, fs = state, fo = owner, fh = health / attention flag. */
export type PipelineFilters = {ft: string; fs: string; fo: string; fh: string};

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Corporate pipeline: the business type is fixed, so its filter is hidden. */
  corp?: boolean;
  filters: PipelineFilters;
  onChange: (filters: PipelineFilters) => void;
  onReset: () => void;
  /** The choices, from the server (which reads them from the database). */
  options?: {types: string[]; states: string[]; owners: string[]};
};

const HEALTH: [string, string][] = [
  ['ok', 'On track'],
  ['risk', 'At risk'],
  ['stalled', 'Stalled'],
  ['nd', 'Next action overdue'],
  ['sm', 'First sample overdue'],
  ['rv', 'Review due'],
  ['quiet', 'Quiet account'],
];

export function PipelineFilterSheet({visible, onClose, corp, filters, onChange, onReset, options}: Props) {
  // Tapping the selected chip again clears that filter.
  const toggle = (key: keyof PipelineFilters) => (option: string) =>
    onChange({...filters, [key]: filters[key] === option ? '' : option});

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <Button variant="outline" title="Reset" onPress={onReset} />
          <Button title="Apply" onPress={onClose} />
        </>
      }>
      {!corp && (
        <ChoiceChips label="Business type" value={filters.ft} onChange={toggle('ft')} options={options?.types || []} />
      )}
      <ChoiceChips label="State" value={filters.fs} onChange={toggle('fs')} options={options?.states || []} />
      {/* A sales person only has their own leads, so there is no owner to choose. */}
      {(options?.owners || []).length > 1 && (
        <ChoiceChips label="Owner" value={filters.fo} onChange={toggle('fo')} options={options?.owners || []} />
      )}
      <ChoiceChips
        label="Health"
        value={HEALTH.find(entry => entry[0] === filters.fh)?.[1] || ''}
        onChange={label => toggle('fh')(HEALTH.find(entry => entry[1] === label)![0])}
        options={HEALTH.map(entry => entry[1])}
      />
    </Sheet>
  );
}
