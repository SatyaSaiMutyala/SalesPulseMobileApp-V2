import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  DateField,
  EmptyState,
  Field,
  Icon,
  Pill,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  Skeleton,
} from '../../components/ui';
import {
  useApprovalPreviewMutation,
  useProposalCatalogueInfiniteQuery,
} from '../../features/proposals/proposalsApi';
import type {
  CatalogueEntry,
  ProposalDetail,
  ProposalDraft,
  ProposalOptions,
  WhoApproves,
} from '../../features/proposals/proposalsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {GUTTER, colors, ms, s, vs} from '../../theme';
import {
  ApprovalOrder,
  ProposalHistory,
  TierPill,
  TierReasons,
} from './ApprovalParts';
import {CustomerPicker} from './CustomerPicker';
import {MailSheet} from './MailSheet';
import {Paper} from './Paper';
import {
  BUILTIN_FIELDS,
  addDays,
  checklist,
  fmtDate,
  fmtStamp,
  lineAmount,
  money,
  num,
  parseTemplate,
  proposalText,
  tierTint,
  toForm,
  totals, fieldLabel} from './proposalHelpers';

const CLIENT_FIELDS: [string, 'org' | 'att' | 'des' | 'email' | 'city'][] = [
  ['Organisation', 'org'],
  ['Contact person', 'att'],
  ['Designation', 'des'],
  ['Email', 'email'],
  ['City', 'city'],
];

/** Banner colours: [background, border, text]. */
const BANNER_TONE: Record<string, [string, string, string]> = {
  am: ['#FFF8E8', '#F0DCA8', '#6B4200'],
  rt: ['#FFF0E4', '#F3C9A6', '#7A3500'],
  no: ['#FFF2F0', '#F0C3BC', '#8A1F12'],
  ok: ['#EAF4EE', '#BFDCCB', '#1F4D3A'],
};

type Props = {
  /** The proposal as it is being edited. */
  draft: ProposalDraft;
  /** The proposal as the server last sent it; null until the first save. */
  saved: ProposalDetail | null;
  /** Unsaved changes since the last save. */
  dirty: boolean;
  /** A save, submit or other change is on its way. */
  busy: boolean;
  options: ProposalOptions | undefined;
  onChange: (draft: ProposalDraft) => void;
  /** Each of these resolves to false when the server refused. */
  onSave: () => Promise<boolean>;
  onSubmit: (note: string) => Promise<boolean>;
  onWithdraw: () => Promise<boolean>;
  onNewVersion: () => Promise<boolean>;
  /** Records the proposal as sent to this address. */
  onSend: (to: string) => Promise<boolean>;
  /** Back to the template chooser. */
  onClose: () => void;
};

/**
 * Fill in a proposal from its template, with the live document preview, then submit it for
 * approval. Once it is submitted the document is locked: it shows where the approval stands
 * and the paper, and can be mailed only after it is approved.
 *
 * The tier and the approvers shown while filling in come from the server, asked again a
 * moment after the prices or terms change.
 */
export function ProposalEditor({
  draft,
  saved,
  dirty,
  busy,
  options,
  onChange,
  onSave,
  onSubmit,
  onWithdraw,
  onNewVersion,
  onSend,
  onClose,
}: Props) {
  const [tab, setTab] = useState('form');
  const [addOpen, setAddOpen] = useState(false);
  const [pickCustomer, setPickCustomer] = useState(false);
  const [mail, setMail] = useState<any>(null);
  const [submit, setSubmit] = useState<{note: string} | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [catalogueQuery, setCatalogueQuery] = useState('');
  const [who, setWho] = useState<WhoApproves | null>(
    saved?.who_approves || null,
  );
  const [askWho] = useApprovalPreviewMutation();
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);

  const parsed = parseTemplate(draft.src);
  const client = draft.cl;
  const details = parsed.f.filter(field => !BUILTIN_FIELDS[field.k]);
  const checks = checklist(draft);
  const sum = totals(draft);
  const rateCard = parsed.tbl === 'ratecard';
  const maxDisc = Math.max(0, ...draft.items.map(item => +item.disc || 0));
  const validUntil = fmtDate(addDays(draft.date, +draft.days || 0));
  const ready = checks.every(check => check[1]);
  const fullAbove = options?.rules.disc.S;

  const status = saved?.status || draft.status;
  const locked = !!saved?.locked;
  const banner = saved?.banner || null;
  const can = saved?.can;

  // A new status or version changes the whole page, so it starts from the top again.
  useEffect(() => {
    scroll.current?.scrollTo({y: 0, animated: false});
  }, [status, draft.ver]);

  // Who approves depends on the prices, the value and the terms: ask the server a moment
  // after any of them changes. (A stale answer is dropped if a newer one was asked for.)
  const pricing = JSON.stringify([
    draft.items,
    draft.gst,
    draft.mval,
    draft.f.payment_terms,
  ]);
  const settled = useDebounced(pricing, 600);
  const asked = useRef(0);
  useEffect(() => {
    if (locked) {
      return;
    }
    const turn = ++asked.current;
    askWho({id: draft.id, form: toForm(draft)})
      .unwrap()
      .then(answer => {
        if (turn === asked.current) {
          setWho(answer);
        }
      })
      .catch(() => {
        // The card keeps what it last showed.
      });
    // Only the settled prices and terms start a new question, not every key typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, locked, draft.id, draft.tid]);

  // The catalogue is searched on the server; a rate card lists individual tests only, not packages.
  const catalogueSearch = useDebounced(catalogueQuery.trim(), 400);
  const catalogue = usePagedList<CatalogueEntry>(
    useProposalCatalogueInfiniteQuery as any,
    {
      per_page: 30,
      search: catalogueSearch,
      filter: {tests: rateCard ? 1 : undefined},
    },
    {skip: !addOpen},
  );

  const setItem = (index: number, patch: any) =>
    onChange({
      ...draft,
      items: draft.items.map((item, i) =>
        i === index ? {...item, ...patch} : item,
      ),
    });

  const share = () =>
    Share.share({message: proposalText(draft)}).catch(() => {});

  const openMail = () =>
    setMail({
      to: client.email,
      cc: '',
      su:
        'Proposal' +
        (draft.ref ? ' ' + draft.ref : '') +
        ' — ' +
        draft.tname +
        ' | TrustLab',
      bd: `Dear ${
        client.att || 'Sir / Madam'
      },\n\nPlease find attached our proposal ${draft.ref || ''} — ${
        draft.tname
      }.\n\nIt is valid until ${validUntil}. Please let us know if you would like to discuss any part of it.\n\nRegards,\n${
        draft.signn
      }\n${draft.signd}, TrustLab Diagnostics Private Limited`,
    });

  return (
    <Screen ownScroller
      title={draft.tname}
      subtitle={`${draft.ref || 'Not saved yet'} · ${status}${
        (draft.ver || 1) > 1 ? ' · v' + draft.ver : ''
      }${dirty ? ' · unsaved changes' : ''}`}
      back
      onBack={async () => {
        // Leaving with changes keeps them once there is a client (or it was saved before).
        // If the server refuses the save, the editor stays open so nothing typed is lost.
        if (
          !locked &&
          dirty &&
          (client.org.trim() || draft.id) &&
          !(await onSave())
        ) {
          return;
        }
        onClose();
      }}
      scroll={false}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
        ref={scroll}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.content}>
        {banner && (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: BANNER_TONE[banner.tone][0],
                borderColor: BANNER_TONE[banner.tone][1],
              },
            ]}>
            <AppText bold color={BANNER_TONE[banner.tone][2]}>
              {banner.title + (banner.at ? ' · ' + fmtStamp(banner.at) : '')}
            </AppText>
            <AppText sm color={BANNER_TONE[banner.tone][2]}>
              {banner.text}
            </AppText>
          </View>
        )}

        {locked && saved ? (
          <>
            <Card>
              <View style={styles.cardHead}>
                <AppText bold>Approval</AppText>
                {saved.approval && <TierPill tier={saved.approval.t} />}
              </View>
              {saved.approval ? (
                <ApprovalOrder stages={saved.approval.st} />
              ) : (
                <AppText sm muted>
                  No approval record.
                </AppText>
              )}
              <Button
                small
                variant="outline"
                icon="time-outline"
                title="History"
                onPress={() => setHistoryOpen(true)}
              />
            </Card>
            <Paper s={draft} />
            <View style={styles.lockedRow}>
              {can?.withdraw && (
                <Button
                  variant="outline"
                  title="Withdraw"
                  loading={busy}
                  onPress={onWithdraw}
                />
              )}
              {can?.send && (
                <Button
                  variant="primary"
                  icon="mail"
                  title="Send via mail"
                  onPress={openMail}
                />
              )}
            </View>
            <View style={styles.shareRow}>
              {can?.new_version && (
                <Button
                  small
                  variant="outline"
                  title={
                    status === 'Not approved'
                      ? 'Start a new version'
                      : 'Make changes'
                  }
                  loading={busy}
                  onPress={async () => {
                    if (await onNewVersion()) {
                      setTab('form');
                    }
                  }}
                />
              )}
              <Button
                small
                variant="outline"
                icon="share"
                title="Print / share"
                onPress={share}
              />
            </View>
          </>
        ) : (
          <>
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
                  <Button
                    small
                    variant="outline"
                    icon="search"
                    title="Choose from your pipeline"
                    onPress={() => setPickCustomer(true)}
                  />
                  <View style={styles.gap8} />
                  {CLIENT_FIELDS.map(([label, key]) => (
                    <Field
                      key={key}
                      label={label}
                      value={client[key]}
                      onChangeText={text =>
                        onChange({
                          ...draft,
                          // Typing an organisation detaches it from the picked customer.
                          cl: {
                            ...client,
                            [key]: text,
                            sel: key === 'org' ? '' : client.sel,
                          },
                        })
                      }
                      placeholder={
                        key === 'email' ? 'name@company.com' : undefined
                      }
                      hint={
                        key === 'email'
                          ? 'The proposal is sent to this address.'
                          : undefined
                      }
                    />
                  ))}
                  <DateField
                    label="Proposal date"
                    value={draft.date}
                    onChange={date => onChange({...draft, date})}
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
                        {details.filter(
                          field =>
                            !field.o &&
                            String(draft.f[field.k] ?? '').trim() !== '',
                        ).length +
                          '/' +
                          details.filter(field => !field.o).length}
                      </AppText>
                    </AppText>
                    {details.map((field, index) => {
                      // "Group · Label": a heading where the group changes (as the website).
                      const {group, label} = fieldLabel(field);
                      const before = index
                        ? fieldLabel(details[index - 1]).group
                        : null;
                      const heading =
                        group && group !== before ? (
                          <AppText
                            key={'g-' + field.k}
                            sm
                            bold
                            muted
                            style={styles.mb8}>
                            {group.toUpperCase()}
                          </AppText>
                        ) : null;
                      const input = field.t.startsWith('select:') ? (
                        <ChoiceChips
                          key={field.k}
                          label={label}
                          value={String(draft.f[field.k] ?? '')}
                          onChange={option =>
                            onChange({
                              ...draft,
                              f: {...draft.f, [field.k]: option},
                            })
                          }
                          options={field.t
                            .slice(7)
                            .split(';')
                            .map(option => option.trim())}
                        />
                      ) : field.t === 'date' ? (
                        <DateField
                          key={field.k}
                          label={label}
                          value={String(draft.f[field.k] ?? '')}
                          onChange={value =>
                            onChange({
                              ...draft,
                              f: {...draft.f, [field.k]: value},
                            })
                          }
                          clearable
                        />
                      ) : (
                        <Field
                          key={field.k}
                          label={label}
                          value={String(draft.f[field.k] ?? '')}
                          onChangeText={text =>
                            onChange({
                              ...draft,
                              f: {
                                ...draft.f,
                                [field.k]:
                                  field.t === 'number'
                                    ? text.replace(/[^0-9.]/g, '')
                                    : text,
                              },
                            })
                          }
                          keyboardType={
                            field.t === 'number' ? 'numeric' : 'default'
                          }
                          multiline={field.t === 'long'}
                        />
                      );
                      return (
                        <React.Fragment key={field.k}>
                          {heading}
                          {input}
                        </React.Fragment>
                      );
                    })}
                  </Card>
                )}

                {parsed.tbl && (
                  <Card>
                    <AppText bold>
                      {(details.length ? 3 : 2) +
                        ' · ' +
                        (rateCard ? 'Rate card' : 'Items & pricing')}
                    </AppText>
                    <AppText sm muted style={styles.mb8}>
                      {rateCard
                        ? 'MRP less partner discount'
                        : 'Quantity × rate, less discount'}
                    </AppText>
                    {draft.items.map((item, index) => (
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
                            accessibilityLabel={'Remove ' + item.n}
                            onPress={() =>
                              onChange({
                                ...draft,
                                items: draft.items.filter(
                                  (_, i) => i !== index,
                                ),
                              })
                            }>
                            <Icon
                              name="close-circle"
                              color={colors.bad}
                              size={22}
                            />
                          </Pressable>
                        </View>
                        <View style={styles.itemFields}>
                          {!rateCard && (
                            <View style={styles.flex}>
                              <Field
                                label="Qty"
                                value={String(item.qty)}
                                onChangeText={text =>
                                  setItem(index, {
                                    qty: +text.replace(/\D/g, '') || 0,
                                  })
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
                                setItem(index, {
                                  rate: +text.replace(/[^0-9.]/g, '') || 0,
                                })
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
                                  disc: Math.min(
                                    100,
                                    +text.replace(/[^0-9.]/g, '') || 0,
                                  ),
                                })
                              }
                              keyboardType="numeric"
                              error={
                                fullAbove != null && +item.disc > fullAbove
                                  ? 'Full tier'
                                  : undefined
                              }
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
                          {'Sub-total ' +
                            money(sum.sub) +
                            (sum.ds ? ` · discount − ${money(sum.ds)}` : '') +
                            (+draft.gst ? ` · GST ${money(sum.gst)}` : '')}
                        </AppText>
                        <AppText bold lg>
                          {'Total ' + money(sum.tot)}
                        </AppText>
                        <View style={styles.gap8} />
                        <Field
                          label="GST (%)"
                          value={String(draft.gst)}
                          onChangeText={text =>
                            onChange({
                              ...draft,
                              gst: +text.replace(/[^0-9.]/g, '') || 0,
                            })
                          }
                          keyboardType="numeric"
                          hint="Set to 0 for now. Confirm the GST treatment for diagnostic services with Finance."
                        />
                      </View>
                    )}
                    {rateCard && (
                      <View style={styles.mt10}>
                        <Field
                          label="Expected monthly business (₹)"
                          value={draft.mval == null ? '' : String(draft.mval)}
                          onChangeText={text =>
                            onChange({...draft, mval: text.replace(/\D/g, '')})
                          }
                          keyboardType="numeric"
                          hint="Used to decide who approves this rate card."
                        />
                      </View>
                    )}
                    {fullAbove != null && maxDisc > fullAbove && (
                      <Card tint={3} style={styles.discWarn}>
                        <AppText sm>
                          {`A discount above ${num(
                            fullAbove,
                          )}% puts this proposal in the Full tier. Raise a special price request as well.`}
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

                <Card>
                  <View style={styles.cardHead}>
                    <AppText bold>Who approves this</AppText>
                    {who && <TierPill tier={who.t} />}
                  </View>
                  {who ? (
                    <>
                      <TierReasons why={who.why} />
                      <ApprovalOrder stages={who.st} preview />
                    </>
                  ) : (
                    <Skeleton kind="lines" count={2} />
                  )}
                  <AppText sm muted>
                    The tier comes from the rules in Master › Approval Master
                    (set on the web). The highest tier any rule gives wins.
                  </AppText>
                </Card>
              </>
            )}

            <View style={styles.saveRow}>
              <Button
                variant="outline"
                title="Save draft"
                disabled={busy}
                onPress={onSave}
              />
              <Button
                variant="primary"
                title={
                  status === 'Returned' ? 'Submit again' : 'Submit for approval'
                }
                disabled={busy || !ready}
                onPress={() => setSubmit({note: ''})}
              />
            </View>
            <View style={styles.shareRow}>
              <Button
                small
                variant="outline"
                icon="share"
                title="Print / share (marked draft)"
                onPress={share}
              />
            </View>
            {!ready && (
              <AppText sm muted style={styles.mt6}>
                Fill in everything marked • above, then submit it for approval.
                A proposal can be mailed to the client only after it is
                approved.
              </AppText>
            )}
          </>
        )}
      </ScrollView>

      <Sheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title={rateCard ? 'Add a test' : 'Add an item'}>
        <SearchBar
          value={catalogueQuery}
          onChangeText={setCatalogueQuery}
          placeholder="Search the proposal catalogue"
        />
        {catalogue.isLoading ? (
          <Skeleton kind="rows" count={5} />
        ) : catalogue.rows.length ? (
          catalogue.rows.map((entry, index) => (
            <Pressable
              key={entry.c}
              onPress={() => {
                onChange({
                  ...draft,
                  items: [
                    ...draft.items,
                    {
                      c: entry.c,
                      n: entry.n,
                      d: entry.d,
                      qty: 1,
                      rate: entry.r,
                      disc: 0,
                    },
                  ],
                });
                setAddOpen(false);
              }}
              style={[styles.catalogRow, index > 0 && styles.catalogLine]}>
              <View style={styles.between}>
                <AppText bold sm style={styles.flex}>
                  {entry.n}
                </AppText>
                <AppText bold sm>
                  {money(entry.r)}
                </AppText>
              </View>
              <AppText sm muted>
                {entry.c + (entry.d ? ' · ' + entry.d : '')}
              </AppText>
            </Pressable>
          ))
        ) : (
          <EmptyState
            text={
              catalogueSearch
                ? 'Nothing in the proposal catalogue matches.'
                : 'The proposal catalogue has no items yet. They are added on the website.'
            }
          />
        )}
        {catalogue.hasMore && (
          <Button
            small
            variant="outline"
            title="Show more"
            loading={catalogue.isLoadingMore}
            onPress={catalogue.loadMore}
          />
        )}
      </Sheet>

      <CustomerPicker
        visible={pickCustomer}
        onClose={() => setPickCustomer(false)}
        onPick={customer =>
          onChange({
            ...draft,
            cl: {
              sel: customer.id,
              org: customer.org,
              att: customer.att,
              des: customer.des,
              email: customer.email,
              city: customer.city,
            },
          })
        }
      />

      <MailSheet
        mail={mail}
        draft={draft}
        checks={checks}
        sending={busy}
        onChange={setMail}
        onCancel={() => setMail(null)}
        onSend={async () => {
          if (await onSend(mail.to)) {
            setMail(null);
          }
        }}
      />

      <Sheet
        visible={!!submit}
        onClose={() => setSubmit(null)}
        title="Submit for approval"
        footer={
          <>
            <Button
              variant="outline"
              title="Cancel"
              onPress={() => setSubmit(null)}
            />
            <Button
              variant="primary"
              title={!who || who.first ? 'Submit' : 'Approve and finish'}
              loading={busy}
              onPress={async () => {
                if (submit && (await onSubmit(submit.note.trim()))) {
                  setSubmit(null);
                }
              }}
            />
          </>
        }>
        {submit && (
          <>
            {who ? (
              <>
                <Card tint={tierTint(who.t)} style={styles.pad12}>
                  <AppText mono sm muted bold>
                    THIS PROPOSAL IS
                  </AppText>
                  <AppText bold lg>
                    {who.tier + ' tier'}
                  </AppText>
                  <TierReasons why={who.why} />
                </Card>
                <AppText bold>Approval order</AppText>
                <ApprovalOrder stages={who.st} preview />
                <Card tint={1} style={styles.pad10}>
                  <AppText sm>
                    {who.first
                      ? `It goes to ${who.first} first. If a stage is not acted on within ${who.esc_hours} hours, the next position up can also act. CMD can act at any stage. It stays locked until a decision is made.`
                      : who.by_cmd
                      ? 'Proposals made by CMD need no approval.'
                      : `No approvers are set for the ${who.tier} tier, so it is approved as soon as you submit.`}
                  </AppText>
                </Card>
              </>
            ) : (
              <Skeleton kind="lines" count={3} />
            )}
            <Field
              label="Note for the approver (optional)"
              value={submit.note}
              onChangeText={note => setSubmit({note})}
              multiline
              placeholder="Why this pricing or these terms"
            />
            <AppText sm muted>
              Tier rules and approvers come from Master › Approval Master on the
              web.
            </AppText>
          </>
        )}
      </Sheet>

      <Sheet
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={'History · ' + draft.ref}
        footer={
          <Button
            variant="outline"
            title="Close"
            onPress={() => setHistoryOpen(false)}
          />
        }>
        {saved && <ProposalHistory proposal={saved} />}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  right: {textAlign: 'right'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  content: {
    paddingTop: ms(16),
    paddingHorizontal: s(GUTTER),
    paddingBottom: vs(24),
  },
  checks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(10),
  },
  mt6: {marginTop: vs(6)},
  mt10: {marginTop: vs(10)},
  mv6: {marginVertical: vs(6)},
  mb8: {marginBottom: vs(8)},
  gap8: {height: vs(8)},
  item: {borderTopWidth: 1, borderColor: colors.line, paddingVertical: vs(8)},
  itemHead: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  itemFields: {flexDirection: 'row', gap: ms(8), marginTop: vs(6)},
  discWarn: {padding: ms(10), marginTop: vs(8)},
  banner: {
    borderWidth: 1,
    borderRadius: ms(14),
    padding: ms(12),
    marginBottom: vs(12),
  },
  cardHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lockedRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(10)},
  pad10: {padding: ms(10)},
  pad12: {padding: ms(12)},
  saveRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(6)},
  shareRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(8)},
  catalogRow: {paddingVertical: vs(10)},
  catalogLine: {borderTopWidth: 1, borderColor: colors.line},
});
