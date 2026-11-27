import React from 'react';
import {Button, ChoiceChips, Field, Sheet} from '../../components/ui';
import {PERIOD_LABELS} from './commitmentCalc';
import {COMMITMENT_CUSTOMERS} from './commitmentData';

const ALL_CUSTOMERS = 'All customers with commitments';

type Props = {
  visible: boolean;
  onClose: () => void;
  onClear: () => void;
  periodLabel: string;
  onPeriodIndex: (index: number) => void;
  from: string;
  onFrom: (text: string) => void;
  to: string;
  onTo: (text: string) => void;
  tolerance: string;
  onTolerance: (text: string) => void;
  /** 'all' or a customer id as text. */
  customer: string;
  onCustomer: (customer: string) => void;
};

export default function CommitFilterSheet({
  visible,
  onClose,
  onClear,
  periodLabel,
  onPeriodIndex,
  from,
  onFrom,
  to,
  onTo,
  tolerance,
  onTolerance,
  customer,
  onCustomer,
}: Props) {
  const selected = COMMITMENT_CUSTOMERS.find(c => c.id === +customer);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Period and filters"
      footer={
        <>
          <Button variant="outline" title="Clear" onPress={onClear} />
          <Button title="Apply" onPress={onClose} />
        </>
      }>
      <ChoiceChips
        label="Period"
        value={periodLabel}
        onChange={option => onPeriodIndex(PERIOD_LABELS.indexOf(option))}
        options={PERIOD_LABELS}
      />
      <Field label="From" value={from} onChangeText={onFrom} hint="YYYY-MM-DD" />
      <Field label="To" value={to} onChangeText={onTo} hint="YYYY-MM-DD" />
      <Field
        label="Tolerance (%)"
        value={tolerance}
        onChangeText={text => onTolerance(text.replace(/\D/g, ''))}
        keyboardType="numeric"
      />
      <ChoiceChips
        label="Customer"
        value={
          customer === 'all' || !selected
            ? ALL_CUSTOMERS
            : selected.name + ' · ' + selected.code
        }
        onChange={option => {
          const match = COMMITMENT_CUSTOMERS.find(c =>
            option.startsWith(c.name),
          );
          onCustomer(match ? String(match.id) : 'all');
        }}
        options={[
          ALL_CUSTOMERS,
          ...COMMITMENT_CUSTOMERS.map(c => c.name + ' · ' + c.code),
        ]}
      />
    </Sheet>
  );
}
