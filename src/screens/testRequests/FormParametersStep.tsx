import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Field } from '../../components/ui';
import { ms, vs } from '../../theme';
import { EntryHead, PathField, StepProps } from './formBits';
import { blankParameter } from './helpers';
import { EdosTestSheet } from './Lookups';
import { CheckRow, TwoWay } from './parts';

const noop = () => {};

/** Step 2 — every parameter in the request. */
export function FormParametersStep({ request, setValue, mutate }: StepProps) {
  const bind = { request, setValue };
  /** The parameter whose eDOS test is being looked up. */
  const [findFor, setFindFor] = useState<number | null>(null);
  const total = request.params.length;
  const newCount = request.params.filter((param: any) => param.isNew).length;
  const inHouse = request.params.filter(
    (param: any) => param.proc === 'in',
  ).length;
  return (
    <>
      <AppText bold lg>
        Parameters
      </AppText>
      <AppText sm muted>
        List every parameter in the request. Price and evidence lift the score;
        margin and cost are set later by Finance.
      </AppText>
      <AppText sm bold style={styles.summary}>
        {total} parameter{total === 1 ? '' : 's'} · {newCount} new ·{' '}
        {total - newCount} existing · {inHouse} in-house · {total - inHouse}{' '}
        referred out
      </AppText>
      {request.params.map((param: any, index: number) => (
        <Card key={index} tint={index % 2 ? 2 : undefined} style={styles.card}>
          <EntryHead
            title={`Parameter ${index + 1}${
              param.name ? ' — ' + param.name : ''
            }`}
            onRemove={
              total > 1
                ? () => mutate(draft => draft.params.splice(index, 1))
                : undefined
            }
          />
          <PathField
            {...bind}
            label="Parameter name *"
            path={`params.${index}.name`}
            placeholder="e.g. Anti-TPO"
          />
          <TwoWay
            label="New or existing"
            value={param.isNew}
            onChange={value => setValue(`params.${index}.isNew`, value)}
            options={[
              [true, 'New'],
              [false, 'Existing in eDOS'],
            ]}
          />
          {param.isNew ? (
            <Field
              label="eDOS code"
              value="Allocated on approval"
              onChangeText={noop}
              readOnly
            />
          ) : (
            <>
              <PathField
                {...bind}
                label="eDOS code"
                path={`params.${index}.code`}
                placeholder="Existing code"
              />
              <View style={styles.lookup}>
                <Button small variant="outline" icon="search" title="Find it in eDOS" onPress={() => setFindFor(index)} />
              </View>
            </>
          )}
          <TwoWay
            label="Processing"
            value={param.proc}
            onChange={value => setValue(`params.${index}.proc`, value)}
            options={[
              ['in', 'In-house'],
              ['out', 'Referred out'],
            ]}
          />
          <PathField
            {...bind}
            label="Proposed price (₹)"
            path={`params.${index}.price`}
            numeric
          />
          <PathField
            {...bind}
            label="Clinical evidence"
            path={`params.${index}.evid`}
            placeholder="Guideline, paper or lab-practice reference"
            hint="Without it the utility score is cut to 60%."
          />
          <CheckRow
            on={!!param.alone}
            title="Doctors would order this on its own"
            sub="Switch off if it only rides on the panel. It is then flagged as a passenger."
            onToggle={() => setValue(`params.${index}.alone`, !param.alone)}
          />
        </Card>
      ))}
      <Button
        variant="outline"
        title="＋ Add another parameter"
        onPress={() =>
          mutate(draft => draft.params.push(blankParameter(request.proc)))
        }
      />
      <EdosTestSheet
        visible={findFor !== null}
        onClose={() => setFindFor(null)}
        onPick={item =>
          mutate(draft => {
            const param = draft.params[findFor as number];
            if (!param) {
              return;
            }
            // The code is eDOS's; name and price are filled only when nothing was typed yet.
            param.code = item.code;
            if (!String(param.name || '').trim()) {
              param.name = item.name;
            }
            if ((param.price === '' || param.price == null || +param.price === 0) && item.mrp != null) {
              param.price = item.mrp;
            }
          })
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  summary: { marginVertical: vs(8) },
  card: { padding: ms(12) },
  lookup: { marginTop: vs(-4), marginBottom: vs(12), alignItems: 'flex-start' },
});
