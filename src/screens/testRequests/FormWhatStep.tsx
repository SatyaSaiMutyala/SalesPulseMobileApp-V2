import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, ChoiceChips, Field, SelectField } from '../../components/ui';
import { vs } from '../../theme';
import { PathField, StepProps } from './formBits';
import { EdosTestSheet } from './Lookups';
import {
  BRANCHES,
  DISCIPLINES,
  DONE_TODAY,
  METHODS,
  formatDate,
} from './helpers';
import { TwoWay } from './parts';

const noop = () => {};

/** Step 1 — what the test is. */
export function FormWhatStep({ request, setValue, mutate }: StepProps) {
  const bind = { request, setValue };
  const [findTest, setFindTest] = useState(false);
  return (
    <>
      <AppText bold lg>
        What is it?
      </AppText>
      <AppText sm muted style={styles.intro}>
        Describe the test, parameter or panel you want added to eDOS.
      </AppText>
      <TwoWay
        label="New to eDOS, or already in it?"
        value={request.isNew}
        onChange={value => setValue('isNew', value)}
        options={[
          [true, 'New — not in eDOS'],
          [false, 'Already in eDOS'],
        ]}
      />
      <TwoWay
        label="How should it be processed?"
        value={request.proc}
        onChange={value => setValue('proc', value)}
        options={[
          ['in', 'In-house — we run it'],
          ['out', 'Referred out'],
        ]}
      />
      <AppText sm muted style={styles.note}>
        The default for each parameter. You can change it per parameter in step
        2.
      </AppText>
      {request.isNew ? (
        <Field
          label="eDOS test code"
          value="Allocated on approval"
          onChangeText={noop}
          readOnly
        />
      ) : (
        <>
          <PathField
            {...bind}
            label="eDOS test code"
            path="code"
            placeholder="e.g. BIO-0123"
          />
          <View style={styles.lookup}>
            <Button small variant="outline" icon="search" title="Find it in eDOS" onPress={() => setFindTest(true)} />
          </View>
        </>
      )}
      <PathField
        {...bind}
        label="Test / parameter / panel name *"
        path="name"
        placeholder="e.g. Female Fertility & Ovarian Reserve Panel"
      />
      <SelectField
        label="Discipline"
        value={request.disc}
        onChange={value => setValue('disc', value)}
        options={DISCIPLINES}
        placeholder="Choose the discipline"
      />
      <SelectField
        label="Test method"
        value={request.meth}
        onChange={value => setValue('meth', value)}
        options={METHODS}
        placeholder="Choose the method"
      />
      {request.meth === 'Other' ? (
        <PathField {...bind} label="If method is other" path="methO" />
      ) : (
        <Field
          label="If method is other"
          value=""
          onChangeText={noop}
          readOnly
          placeholder="—"
        />
      )}
      <ChoiceChips
        label="Where is it done today?"
        value={request.pos}
        onChange={value => setValue('pos', value)}
        options={DONE_TODAY}
      />
      <TwoWay
        label="How will doctors order it?"
        value={request.ord}
        onChange={value => setValue('ord', value)}
        options={[
          ['panel', 'As a panel'],
          ['indiv', 'Each on its own'],
        ]}
      />
      <AppText sm muted style={styles.note}>
        A panel is ordered as one. Parameters that only ride on it are flagged
        “passengers”.
      </AppText>
      <PathField
        {...bind}
        label="What is it for? *"
        path="purpose"
        multiline
        placeholder="The clinical question this answers, in plain language."
      />
      <Field
        label="Requestor"
        value={request.by}
        onChangeText={noop}
        readOnly
      />
      <Field
        label="Raised on"
        value={formatDate(request.date)}
        onChangeText={noop}
        readOnly
      />
      <SelectField
        label="Branch / territory"
        value={request.branch}
        onChange={value => setValue('branch', value)}
        options={BRANCHES}
        placeholder="Choose the branch"
      />
      <EdosTestSheet
        visible={findTest}
        onClose={() => setFindTest(false)}
        onPick={item =>
          mutate(draft => {
            // The code is eDOS's; the name is filled only when nothing was typed yet.
            draft.code = item.code;
            if (!String(draft.name || '').trim()) {
              draft.name = item.name;
            }
          })
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: vs(10) },
  note: { marginTop: vs(-6), marginBottom: vs(10) },
  lookup: { marginTop: vs(-4), marginBottom: vs(12), alignItems: 'flex-start' },
});
