import React from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon, Pill} from '../../../components/ui';
import {geoLookup} from '../../../services/geo';
import {colors, ms, s, vs} from '../../../theme';
import {
  CardHeader,
  Cell,
  PAY_LABEL,
  SEGMENT_CODE,
  SectionProps,
  SubHeader,
  Val,
  initials,
} from './helpers';
import {CreditLimitCard} from './CreditLimitCard';
import type {ContactDraft, RecordEdit} from './RecordSheets';

type Props = SectionProps & {
  /** Opens one of the edit sheets with its starting values. */
  onEdit: (edit: RecordEdit) => void;
  /** Opens the add / edit sheet for an "other contact". */
  onEditContact: (draft: ContactDraft) => void;
  onMarkLost: () => void;
};

/** "Business, contact & address" tab. */
export function BusinessSection({
  lead,
  update,
  onEdit,
  onEditContact,
  onMarkLost,
}: Props) {
  const dormant = lead.st === 'dor';
  const otherContacts: any[] = lead.cts || [];
  const primaryRole = [lead.des, lead.dept].filter(Boolean);

  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroAvatar}>
            <AppText bold lg color={colors.white}>
              {initials(lead.n)}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText mono sm color={colors.headerSub}>
              CUSTOMER RECORD
            </AppText>
            <AppText bold lg color={colors.white}>
              {lead.n}
            </AppText>
          </View>
        </View>
        <View style={styles.heroPills}>
          <Pill
            label={dormant ? 'DORMANT' : 'ACTIVE'}
            tone={dormant ? 'neutral' : 'ok'}
          />
          <Pill label={'LEAD ' + lead.id} tone="neutral" />
          {!!lead.code && <Pill label={'CLIENT ' + lead.code} tone="neutral" />}
          <Pill label={'TYPE ' + lead.t} tone="neutral" />
        </View>
        <AppText mono sm color={colors.headerSub} style={styles.heroOwnerLabel}>
          ACCOUNT OWNER
        </AppText>
        <AppText bold color={colors.white}>
          {lead.o}
        </AppText>
      </View>

      <Card style={styles.compactCard}>
        <View style={styles.wrapRow}>
          <Cell label="First sample" value={lead.fs} />
          <Cell label="Last sample" value={lead.ls} />
          <Cell
            label="Customer type"
            value={lead.pay ? (lead.pay === 'CR' ? 'PP' : lead.pay) + ' · ' + (PAY_LABEL[lead.pay] || '') : ''}
          />
          <Cell label="Segment" value={SEGMENT_CODE[lead.t] || 'OC'} />
          <Cell label="Lead source" value={lead.src} />
        </View>
      </Card>

      <Card>
        <CardHeader
          title="Business details"
          right={
            <Pressable
              onPress={() =>
                onEdit({
                  k: 'biz',
                  lt: lead.lt || '',
                  t: lead.t || '',
                  scope: lead.scope || '',
                  comp: lead.comp || '',
                })
              }>
              <AppText sm bold color={colors.green}>
                ✎ Edit
              </AppText>
            </Pressable>
          }
        />
        <View style={styles.wrapRow}>
          <Cell label="Legal type" value={lead.lt} />
          <Cell label="Business type" value={lead.t} />
        </View>
        <View style={styles.block}>
          <AppText mono sm muted>
            PRODUCTS / SCOPE OF INTEREST
          </AppText>
          <Val value={lead.scope} />
        </View>
        <View style={styles.block}>
          <AppText mono sm muted>
            COMPETITOR
          </AppText>
          <Val value={lead.comp} />
        </View>
        <Pressable onPress={onMarkLost} style={styles.lostLink}>
          <AppText sm bold color={colors.bad} style={styles.underline}>
            Mark as lost
          </AppText>
        </Pressable>
      </Card>

      {/* Postpaid customers: the Credit limit card (the website's, on Business details). */}
      {(lead.pay === 'PP' || lead.pay === 'CR') && <CreditLimitCard lead={lead} />}

      <Card>
        <CardHeader
          title="Contacts"
          right={
            <Pressable
              onPress={() =>
                onEditContact({i: -1, n: '', des: '', dept: '', ph: '', em: ''})
              }>
              <AppText sm bold color={colors.green}>
                + Add
              </AppText>
            </Pressable>
          }
        />
        <View style={styles.primary}>
          <View style={styles.primaryAvatar}>
            <AppText bold color={colors.white}>
              {initials(lead.c || lead.n)}
            </AppText>
          </View>
          <View style={styles.flex}>
            {lead.c ? (
              <AppText bold>{lead.c}</AppText>
            ) : (
              <AppText muted style={styles.italic}>
                No contact added
              </AppText>
            )}
            <AppText sm muted>
              Primary contact
              {primaryRole.length ? ' · ' + primaryRole.join(' · ') : ''}
            </AppText>
          </View>
          <Pressable
            onPress={() =>
              onEdit({
                k: 'con',
                c: lead.c || '',
                des: lead.des || '',
                dept: lead.dept || '',
                ph: lead.ph || '',
                em: lead.em || '',
              })
            }>
            <AppText sm bold color={colors.green}>
              ✎ Edit
            </AppText>
          </Pressable>
        </View>
        <View style={styles.reachRow}>
          <Pressable
            disabled={!lead.ph}
            onPress={() => Linking.openURL('tel:' + lead.ph)}
            style={styles.reach}>
            <Icon name="call" color={colors.green} size={18} />
            <View>
              <AppText mono sm muted>
                MOBILE
              </AppText>
              <Val value={lead.ph} />
            </View>
          </Pressable>
          <Pressable
            disabled={!lead.em}
            onPress={() => Linking.openURL('mailto:' + lead.em)}
            style={styles.reach}>
            <Icon name="mail" color={colors.green} size={18} />
            <View style={styles.flex}>
              <AppText mono sm muted>
                EMAIL
              </AppText>
              <Val value={lead.em} />
            </View>
          </Pressable>
        </View>
        {otherContacts.length > 0 && (
          <>
            <SubHeader title={`Other contacts · ${otherContacts.length}`} />
            {otherContacts.map((contact, index) => (
              <View key={index} style={styles.otherContact}>
                <View style={styles.flex}>
                  <AppText bold sm>
                    {contact.n}
                  </AppText>
                  <AppText sm muted>
                    {[contact.des, contact.dept, contact.ph, contact.em]
                      .filter(Boolean)
                      .join(' · ') || 'No details'}
                  </AppText>
                </View>
                <Pressable
                  onPress={() => onEditContact({i: index, ...contact})}>
                  <AppText sm bold color={colors.green}>
                    Edit
                  </AppText>
                </Pressable>
                <Pressable
                  onPress={() =>
                    update(
                      {cts: otherContacts.filter((_, i) => i !== index)},
                      'Contact removed: ' + contact.n,
                    )
                  }>
                  <AppText sm bold color={colors.bad}>
                    Remove
                  </AppText>
                </Pressable>
              </View>
            ))}
          </>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Address & territory"
          right={
            <Pressable
              onPress={() =>
                onEdit({
                  k: 'adr',
                  addr: lead.addr || '',
                  city: lead.city || '',
                  pin: lead.pin || '',
                  loc: lead.loc || '',
                  tr: lead.tr || '',
                  rg: lead.rg || '',
                })
              }>
              <AppText sm bold color={colors.green}>
                ✎ Edit
              </AppText>
            </Pressable>
          }
        />
        {lead.addr ? (
          <AppText>{lead.addr}</AppText>
        ) : (
          <AppText muted style={styles.italic}>
            Address not added
          </AppText>
        )}
        <View style={styles.addressPills}>
          {[lead.city, lead.s, lead.pin].filter(Boolean).map(text => (
            <Pill key={text} label={text} tone="neutral" />
          ))}
        </View>
        <View style={styles.wrapRow}>
          {(
            [
              ['Locality', lead.loc],
              ['Sales territory', lead.tr],
              ['Region', lead.rg],
              ['State', lead.s],
              [
                'Zone',
                lead.zone || geoLookup(lead.pin).z,
              ],
            ] as [string, any][]
          ).map(([label, value]) => (
            <Cell key={label} label={label} value={value} />
          ))}
        </View>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  italic: {fontStyle: 'italic'},
  underline: {textDecorationLine: 'underline'},
  wrapRow: {flexDirection: 'row', flexWrap: 'wrap'},
  hero: {
    backgroundColor: colors.deep,
    borderRadius: ms(18),
    padding: ms(16),
    marginBottom: vs(12),
  },
  heroTop: {flexDirection: 'row', gap: ms(12), alignItems: 'center'},
  heroAvatar: {
    width: s(56),
    height: s(56),
    borderRadius: ms(16),
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginTop: vs(10),
  },
  heroOwnerLabel: {marginTop: vs(10)},
  compactCard: {padding: ms(12)},
  block: {paddingVertical: vs(6)},
  lostLink: {alignSelf: 'flex-end', marginTop: vs(6)},
  primary: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    backgroundColor: '#F7F5EE',
    borderRadius: ms(14),
    padding: ms(12),
  },
  primaryAvatar: {
    width: s(40),
    height: s(40),
    borderRadius: ms(12),
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reachRow: {flexDirection: 'row', gap: ms(8), marginTop: vs(8)},
  reach: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(12),
    padding: ms(10),
    flexDirection: 'row',
    gap: ms(8),
    alignItems: 'center',
  },
  otherContact: {
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
    paddingVertical: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  addressPills: {
    flexDirection: 'row',
    gap: ms(6),
    flexWrap: 'wrap',
    marginVertical: vs(8),
  },
});
