import React, {useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Field,
  Icon,
  Pill,
  Screen,
  Segmented,
  Sheet,
  useToast,
} from '../../components/ui';
import {colors, fs, ms, s, vs} from '../../theme';
import {MailSheet} from './MailSheet';
import {Paper} from './Paper';
import {
  BUILTIN_FIELDS,
  CATALOG,
  CLIENTS,
  MAX_DISCOUNT,
  addDays,
  checklist,
  fmtDate,
  lineAmount,
  money,
  parseTemplate,
  proposalText,
  totals,
} from './proposalHelpers';

const CLIENT_FIELDS: [string, string][] = [
  ['Organisation', 'org'],
  ['Contact person', 'att'],
  ['Designation', 'des'],
  ['Email', 'email'],
  ['City', 'city'],
];

type Props = {
  draft: any;
  /** Unsaved changes since the last save. */
  dirty: boolean;
  onChange: (draft: any) => void;
  /** Saves the draft, optionally moving it to a new status. */
  onSave: (status?: string) => any;
  /** Back to the template chooser. */
  onClose: () => void;
};

/** Fill in a proposal from its template, with the live document preview. */
export function ProposalEditor({draft, dirty, onChange, onSave, onClose}: Props) {
  const {toast} = useToast();
  const [tab, setTab] = useState('form');
  const [addOpen, setAddOpen] = useState(false);
  const [mail, setMail] = useState<any>(null);

  const parsed = parseTemplate(draft.src);
  const client = draft.cl;
  const details = parsed.f.filter(field => !BUILTIN_FIELDS[field.k]);
  const checks = checklist(draft);
  const sum = totals(draft);
  const rateCard = parsed.tbl === 'ratecard';
  const maxDisc = Math.max(0, ...draft.items.map((item: any) => +item.disc || 0));
  const validUntil = fmtDate(addDays(draft.date, +draft.days || 0));

  const setItem = (index: number, patch: any) =>
    onChange({
      ...draft,
      items: draft.items.map((item: any, i: number) =>
        i === index ? {...item, ...patch} : item,
      ),
    });

  return (
    <Screen
      title={draft.tname}
      subtitle={`${draft.ref} · ${draft.status}${dirty ? ' · unsaved changes' : ''}`}
      back
      onBack={() => {
        // Leaving with changes keeps them as a draft once there is a client (or it was saved before).
        if (dirty && (client.org.trim() || draft.id)) {
          onSave();
          toast('Saved as a draft');
        }
        onClose();
      }}
      scroll={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            {key: 'form', label: 'Fill in'},
            {key: 'paper', label: 'Preview'},
          ]}
        />
        <View style={styles.checks}>
          {checks.map(([label, done]) => (
            <Pill
              key={label}
              label={(done ? '✓ ' : '• ') + label}
              tone={done ? 'ok' : 'warn'}
            />
          ))}
        </View>

        {tab === 'paper' ? (
          <>
            <Paper s={draft} />
            <AppText sm muted style={styles.mt6}>
              Amber boxes are details still to fill in.
            </AppText>
          </>
        ) : (
          <>
            <Card>
              <AppText bold>
                1 · Client{' '}
                <AppText sm muted>
                  Pulls from your pipeline
                </AppText>
              </AppText>
              <AppText sm muted style={styles.mv6}>
                Customer
              </AppText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.clientScroll}
                contentContainerStyle={styles.chipRow}>
                {CLIENTS.map(c => {
                  const on = client.sel === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() =>
                        onChange({
                          ...draft,
                          cl: {
                            sel: c.id,
                            org: c.org,
                            att: c.att,
                            des: c.des,
                            email: c.email,
                            city: c.city,
                          },
                        })
                      }
                      style={[
                        styles.clientChip,
                        {backgroundColor: on ? colors.green : '#fff'},
                      ]}>
                      <AppText sm bold color={on ? '#fff' : colors.ink}>
                        {c.org}
                      </AppText>
                      <AppText
                        sm
                        color={on ? '#D9F1EC' : colors.mute}
                        style={styles.clientSrc}>
                        {c.src}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {CLIENT_FIELDS.map(([label, key]) => (
                <Field
                  key={key}
                  label={label}
                  value={client[key]}
                  onChangeText={text =>
                    onChange({
                      ...draft,
                      // Typing an organisation detaches it from the picked customer.
                      cl: {...client, [key]: text, sel: key === 'org' ? '' : client.sel},
                    })
                  }
                  placeholder={key === 'email' ? 'name@company.com' : undefined}
                  hint={
                    key === 'email' ? 'The proposal is sent to this address.' : undefined
                  }
                />
              ))}
              <Field
                label="Proposal date"
                value={draft.date}
                onChangeText={date => onChange({...draft, date})}
                hint="YYYY-MM-DD"
              />
              <Field
                label="Valid for (days)"
                value={String(draft.days)}
                onChangeText={text =>
                  onChange({...draft, days: +text.replace(/\D/g, '') || 0})
                }
                keyboardType="numeric"
                hint={'Valid until ' + validUntil}
              />
            </Card>

            {details.length > 0 && (
              <Card>
                <AppText bold style={styles.mb8}>
                  2 · Proposal details{' '}
                  <AppText sm muted>
                    {
                      details.filter(
                        field => String(draft.f[field.k] ?? '').trim() !== '',
                      ).length
                    }
                    /{details.length}
                  </AppText>
                </AppText>
                {details.map(field =>
                  field.t.startsWith('select:') ? (
                    <ChoiceChips
                      key={field.k}
                      label={field.l}
                      value={String(draft.f[field.k] ?? '')}
                      onChange={option =>
                        onChange({...draft, f: {...draft.f, [field.k]: option}})
                      }
                      options={field.t
                        .slice(7)
                        .split(';')
                        .map(option => option.trim())}
                    />
                  ) : (
                    <Field
                      key={field.k}
                      label={field.l}
                      value={String(draft.f[field.k] ?? '')}
                      onChangeText={text =>
                        onChange({
                          ...draft,
                          f: {
                            ...draft.f,
                            [field.k]:
                              field.t === 'number' ? text.replace(/[^0-9.]/g, '') : text,
                          },
                        })
                      }
                      keyboardType={field.t === 'number' ? 'numeric' : 'default'}
                      multiline={field.t === 'long'}
                      hint={field.t === 'date' ? 'YYYY-MM-DD' : undefined}
                    />
                  ),
                )}
              </Card>
            )}

            {parsed.tbl && (
              <Card>
                <AppText bold>
                  {details.length ? 3 : 2} · {rateCard ? 'Rate card' : 'Items & pricing'}
                </AppText>
                <AppText sm muted style={styles.mb8}>
                  {rateCard ? 'MRP less partner discount' : 'Quantity × rate, less discount'}
                </AppText>
                {draft.items.map((item: any, index: number) => (
                  <View key={index} style={styles.item}>
                    <View style={styles.itemHead}>
                      <View style={styles.flex}>
                        <AppText bold sm>
                          {item.n}
                        </AppText>
                        <AppText sm muted>
                          {item.c}
                        </AppText>
                      </View>
                      <Pressable
                        onPress={() =>
                          onChange({
                            ...draft,
                            items: draft.items.filter((_: any, i: number) => i !== index),
                          })
                        }>
                        <Icon name="close-circle" color={colors.bad} size={22} />
                      </Pressable>
                    </View>
                    <View style={styles.itemFields}>
                      {!rateCard && (
                        <View style={styles.flex}>
                          <Field
                            label="Qty"
                            value={String(item.qty)}
                            onChangeText={text =>
                              setItem(index, {qty: +text.replace(/\D/g, '') || 0})
                            }
                            keyboardType="numeric"
                          />
                        </View>
                      )}
                      <View style={styles.flex}>
                        <Field
                          label={rateCard ? 'MRP ₹' : 'Rate ₹'}
                          value={String(item.rate)}
                          onChangeText={text =>
                            setItem(index, {rate: +text.replace(/[^0-9.]/g, '') || 0})
                          }
                          keyboardType="numeric"
                        />
                      </View>
                      <View style={styles.flex}>
                        <Field
                          label="Disc %"
                          value={String(item.disc)}
                          onChangeText={text =>
                            setItem(index, {
                              disc: Math.min(100, +text.replace(/[^0-9.]/g, '') || 0),
                            })
                          }
                          keyboardType="numeric"
                          error={+item.disc > MAX_DISCOUNT ? 'Over 10%' : undefined}
                        />
                      </View>
                    </View>
                    <AppText sm bold style={styles.right}>
                      {money(lineAmount(item, rateCard))}
                    </AppText>
                  </View>
                ))}
                <Button
                  small
                  variant="outline"
                  title={rateCard ? '+ Add test' : '+ Add item'}
                  onPress={() => setAddOpen(true)}
                />
                {!rateCard && (
                  <View style={styles.mt10}>
                    <AppText sm>
                      Sub-total {money(sum.sub)}
                      {sum.ds ? ` · discount − ${money(sum.ds)}` : ''}
                      {+draft.gst ? ` · GST ${money(sum.gst)}` : ''}
                    </AppText>
                    <AppText bold lg>
                      Total {money(sum.tot)}
                    </AppText>
                    <View style={styles.gap8} />
                    <Field
                      label="GST (%)"
                      value={String(draft.gst)}
                      onChangeText={text =>
                        onChange({...draft, gst: +text.replace(/[^0-9.]/g, '') || 0})
                      }
                      keyboardType="numeric"
                      hint="Set to 0 for now. Confirm the GST treatment for diagnostic services with Finance."
                    />
                  </View>
                )}
                {maxDisc > MAX_DISCOUNT && (
                  <Card tint={3} style={styles.discWarn}>
                    <AppText sm>
                      A discount above {MAX_DISCOUNT}% needs a Special Pricing Request
                      before this proposal can be saved as complete.
                    </AppText>
                  </Card>
                )}
              </Card>
            )}

            <Card>
              <AppText bold style={styles.mb8}>
                Signatory
              </AppText>
              <Field
                label="Name"
                value={draft.signn}
                onChangeText={signn => onChange({...draft, signn})}
              />
              <Field
                label="Designation"
                value={draft.signd}
                onChangeText={signd => onChange({...draft, signd})}
              />
            </Card>
          </>
        )}

        <View style={styles.saveRow}>
          <Button
            variant="outline"
            title="Save draft"
            onPress={() => {
              onSave('Draft');
              toast('Draft saved');
            }}
          />
          {/* A missing email does not block saving as complete; it only blocks sending. */}
          <Button
            variant="gold"
            title="Save proposal"
            disabled={!checks.filter(c => c[0] !== 'Email').every(c => c[1])}
            onPress={() => {
              onSave('Completed');
              toast('Proposal saved. See it in Saved Proposals.');
            }}
          />
        </View>
        <View style={styles.shareRow}>
          <Button
            small
            variant="outline"
            icon="mail"
            title="Send via mail"
            onPress={() =>
              setMail({
                to: client.email,
                cc: '',
                su: 'Proposal ' + draft.ref + ' — ' + draft.tname + ' | TrustLab',
                bd: `Dear ${client.att || 'Sir / Madam'},\n\nPlease find attached our proposal ${
                  draft.ref
                } — ${
                  draft.tname
                }.\n\nIt is valid until ${validUntil}. Please let us know if you would like to discuss any part of it.\n\nRegards,\n${
                  draft.signn
                }\n${draft.signd}, TrustLab Diagnostics Private Limited`,
              })
            }
          />
          <Button
            small
            variant="outline"
            icon="share"
            title="Print / share"
            onPress={() => Share.share({message: proposalText(draft)}).catch(() => {})}
          />
        </View>
      </ScrollView>

      <Sheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title={rateCard ? 'Add a test' : 'Add an item'}>
        {/* A rate card lists individual tests only, not packages. */}
        {CATALOG.filter(entry => !rateCard || entry.t).map((entry, index) => (
          <Pressable
            key={entry.c}
            onPress={() => {
              onChange({
                ...draft,
                items: [
                  ...draft.items,
                  {c: entry.c, n: entry.n, d: entry.d, qty: 1, rate: entry.r, disc: 0},
                ],
              });
              setAddOpen(false);
            }}
            style={[styles.catalogRow, {borderTopWidth: index ? 1 : 0}]}>
            <View style={styles.between}>
              <AppText bold sm style={styles.flex}>
                {entry.n}
              </AppText>
              <AppText bold sm>
                {money(entry.r)}
              </AppText>
            </View>
            <AppText sm muted>
              {entry.c}
              {entry.d ? ' · ' + entry.d : ''}
            </AppText>
          </Pressable>
        ))}
      </Sheet>

      <MailSheet
        mail={mail}
        draft={draft}
        checks={checks}
        onChange={setMail}
        onCancel={() => setMail(null)}
        onSend={() => {
          onSave('Sent');
          setMail(null);
          toast('Marked as Sent and saved (demo: nothing is emailed)');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  right: {textAlign: 'right'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  content: {padding: ms(16), paddingBottom: vs(24)},
  checks: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6), marginBottom: vs(10)},
  mt6: {marginTop: vs(6)},
  mt10: {marginTop: vs(10)},
  mv6: {marginVertical: vs(6)},
  mb8: {marginBottom: vs(8)},
  gap8: {height: vs(8)},
  clientScroll: {flexGrow: 0, marginBottom: vs(10)},
  chipRow: {gap: ms(6)},
  clientChip: {
    paddingHorizontal: s(10),
    minHeight: vs(40),
    paddingVertical: vs(4),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  clientSrc: {fontSize: fs(10)},
  item: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(8)},
  itemHead: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  itemFields: {flexDirection: 'row', gap: ms(8), marginTop: vs(6)},
  discWarn: {padding: ms(10), marginTop: vs(8)},
  saveRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(6)},
  shareRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(8)},
  catalogRow: {paddingVertical: vs(10), borderColor: colors.line},
});
