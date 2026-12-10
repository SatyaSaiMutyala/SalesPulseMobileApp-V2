import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Icon, Pill} from '../../../components/ui';
import {colors, ms, vs} from '../../../theme';
import {
  CONTRACT_DOCS,
  CardHeader,
  Cell,
  PAY_LABEL,
  SIGNING_AUTHORITIES,
  SectionProps,
  SubHeader,
  paymentText,
} from './helpers';
import type {RecordEdit} from './RecordSheets';

type Props = SectionProps & {onEdit: (edit: RecordEdit) => void};

/** "Contracts signed" tab. */
export function ContractsSection({lead, onEdit}: Props) {
  // Contract serial: the last three digits of the lead number.
  const serial = String((+String(lead.id).slice(5) || 0) % 1e3).padStart(3, '0');
  const authority = SIGNING_AUTHORITIES.find(a => a[0] === lead.sa);

  return (
    <Card>
      <CardHeader
        title="Contracts signed"
        subtitle="Every contract signed with this customer"
      />
      {lead.code ? (
        <View style={styles.contract}>
          <View style={styles.contractTop}>
            <View style={styles.flex}>
              <AppText bold>
                Laboratory Service Agreement - {PAY_LABEL[lead.pay] || ''}
              </AppText>
              <AppText mono sm muted>
                TDPL/LEGAL/LSAC/26-27/{serial}
              </AppText>
            </View>
            <Pill label="Fully executed" tone="ok" />
          </View>
          <View style={styles.cells}>
            <Cell label="Payment option" value={paymentText(lead)} />
            <Cell label="Raised on" value={lead.sent} />
            <Cell label="Client signed" value={lead.cs} />
            <Cell label="TDPL signed" value={lead.tsd} />
            <Cell label="Signing authority" value={authority ? authority[1] : ''} />
          </View>
          <Button
            small
            variant="outline"
            title="Show contract"
            onPress={() => onEdit({k: 'vcon', nn: serial})}
          />
        </View>
      ) : (
        <AppText sm muted>
          No signed contract on file.
        </AppText>
      )}
      <AppText sm muted style={styles.note}>
        Renewals and amendments will be listed here as separate contracts.
      </AppText>
      <SubHeader title="Documents collected before the contract" />
      {CONTRACT_DOCS.map(doc => {
        const file = lead.docs && lead.docs[doc[0]];
        // A cancelled cheque is only required from postpaid (credit) customers.
        const required = doc[2] || (doc[0] === 'chq' && (lead.pay === 'PP' || lead.pay === 'CR'));
        return file || required ? (
          <View key={doc[0]} style={styles.docRow}>
            <Icon
              name={file ? 'checkmark-circle' : 'alert-circle'}
              color={file ? colors.ok : colors.gold}
              size={20}
            />
            <View style={styles.flex}>
              <AppText sm>{doc[1]}</AppText>
              <AppText sm muted>
                {file
                  ? file.mark
                    ? 'held outside the system'
                    : file.name
                  : 'not on file'}
              </AppText>
            </View>
          </View>
        ) : null;
      })}
      <View style={styles.authorityRow}>
        <Icon
          name={authority ? 'checkmark-circle' : 'alert-circle'}
          color={authority ? colors.ok : colors.gold}
          size={20}
        />
        <AppText sm style={styles.flex}>
          {authority
            ? 'Signing authority: ' + authority[1]
            : 'Signing authority not ticked'}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  contract: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: ms(14),
    padding: ms(12),
  },
  contractTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: ms(8),
  },
  cells: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(6)},
  note: {marginTop: vs(10)},
  docRow: {
    flexDirection: 'row',
    gap: ms(8),
    paddingVertical: vs(6),
    alignItems: 'flex-start',
  },
  authorityRow: {flexDirection: 'row', gap: ms(8), paddingVertical: vs(6)},
});
