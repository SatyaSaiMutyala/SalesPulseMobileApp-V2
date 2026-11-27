import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Field} from '../../components/ui';
import {inr} from '../../services/partnering';
import {colors, ms, vs} from '../../theme';
import {clone, RequestForm} from './helpers';

/**
 * Editable schedule of line items.
 * Capex lines (`cx`) are [name, 'Asset' | 'Expense', amount]; opex lines (`ox`) are [name, per month].
 */
export default function LineItems({form, listKey}: {form: RequestForm; listKey: 'cx' | 'ox'}) {
  const {request, result, readOnly, change} = form;
  const isCapex = listKey === 'cx';
  const amountAt = isCapex ? 2 : 1;
  const lines: any[][] = request[listKey];

  return (
    <>
      {lines.map((line, index) => (
        <Card key={index} style={styles.card}>
          <Field
            label="Line item"
            value={line[0]}
            onChangeText={text => {
              if (readOnly) {
                return;
              }
              const next = clone(request);
              next[listKey][index][0] = text;
              change(next);
            }}
          />
          {isCapex && (
            <View style={styles.kinds}>
              {['Asset', 'Expense'].map(kind => (
                <Pressable
                  key={kind}
                  disabled={readOnly}
                  onPress={() => {
                    const next = clone(request);
                    next[listKey][index][1] = kind;
                    change(next);
                  }}
                  style={[styles.kind, {backgroundColor: line[1] === kind ? colors.green : colors.white}]}>
                  <AppText sm bold color={line[1] === kind ? colors.white : colors.ink}>
                    {kind}
                  </AppText>
                </Pressable>
              ))}
            </View>
          )}
          <Field
            label={isCapex ? 'Amount (₹)' : 'Per month (₹)'}
            value={String(line[amountAt])}
            keyboardType="numeric"
            onChangeText={text => {
              if (readOnly) {
                return;
              }
              const next = clone(request);
              next[listKey][index][amountAt] = +text.replace(/\D/g, '') || 0;
              change(next);
            }}
          />
          {!readOnly && (
            <Pressable
              onPress={() => {
                const next = clone(request);
                next[listKey].splice(index, 1);
                change(next);
              }}>
              <AppText sm bold color={colors.bad}>
                Remove line
              </AppText>
            </Pressable>
          )}
        </Card>
      ))}
      {!readOnly && (
        <Button
          small
          variant="outline"
          title="+ Add line"
          onPress={() => {
            const next = clone(request);
            next[listKey].push(isCapex ? ['New line', 'Expense', 0] : ['New line', 0]);
            change(next);
          }}
        />
      )}
      <Card tint={1} style={styles.total}>
        <AppText bold>
          {isCapex ? 'Total capex' : 'Total fixed cost / month'}: {inr(isCapex ? result.capex : result.fixed)}
        </AppText>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: {padding: ms(10)},
  kinds: {flexDirection: 'row', gap: ms(8), marginBottom: vs(10)},
  kind: {
    flex: 1,
    height: vs(36),
    borderRadius: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  total: {padding: ms(10), marginTop: vs(8)},
});
