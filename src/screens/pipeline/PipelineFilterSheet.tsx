import React from 'react';
import {AppText, Button, ChoiceChips, Sheet} from '../../components/ui';
import {BUSINESS_TYPES, OWNERS, STATES} from './pipelineHelpers';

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
};

export function PipelineFilterSheet({visible, onClose, corp, filters, onChange, onReset}: Props) {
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
        <ChoiceChips label="Business type" value={filters.ft} onChange={toggle('ft')} options={BUSINESS_TYPES} />
      )}
      <ChoiceChips label="State" value={filters.fs} onChange={toggle('fs')} options={STATES} />
      <ChoiceChips label="Owner" value={filters.fo} onChange={toggle('fo')} options={OWNERS} />
      <ChoiceChips
        label="Health"
        value={filters.fh}
        onChange={toggle('fh')}
        options={['ok', 'risk', 'stalled', 'nd', 'rv', 'quiet']}
      />
      <AppText sm muted>
        ok = on track · risk = at risk · stalled · nd = next action overdue · rv = review due · quiet = no sample
        lately
      </AppText>
    </Sheet>
  );
}
