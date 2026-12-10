import React from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import {AppText, Card, Icon} from '../../../components/ui';
import {colors, fs, ms, vs} from '../../../theme';
import {CardHeader, PAY_LABEL, SectionProps} from './helpers';

type Props = SectionProps;

/** Step state: 1 = done, 2 = not applicable, 0 = still open. */
type Step = [0 | 1 | 2, string, string];

/** "Approvals & client creation" tab. */
export function ApprovalsSection({lead, toast}: Props) {
  const checks = lead.ck || {};
  // The parked price is the server's: the latest approved or accepted quote of the lead.
  const park = lead.park;
  const verified = lead.vs && lead.vby;
  // Client code = state (2 letters) + sequence (3 digits) + business type (2 letters) + payment option.
  const codeParts = /^([A-Z]{2})(\d{3})([A-Z]{2})(CA|PR|PP|CR)$/.exec(
    lead.code || '',
  );
  const steps: Step[] = [
    [
      park || lead.pp === 'same' ? 1 : 2,
      'Prices agreed',
      lead.pp === 'same'
        ? 'L2L Prices, no special approval needed'
        : park
        ? 'Special prices ' +
          park.id +
          (park.v ? ' v' + park.v : '') +
          ' approved · ' +
          park.avg +
          ' avg. discount'
        : 'No special-price approval on file',
    ],
    [
      verified ? 1 : 0,
      'Contract verified at HQ',
      verified
        ? 'Checked and signed off by ' +
          lead.vby +
          (lead.vat ? ' on ' + lead.vat : '')
        : 'Not recorded',
    ],
    [
      lead.cs ? 1 : 0,
      'Client e-signed the contract',
      lead.cs ? 'Signed on ' + lead.cs : 'Not recorded',
    ],
    [
      checks.ts ? 1 : 0,
      'TDPL authorised signatory signed',
      checks.ts
        ? lead.tsd
          ? 'Signed on ' + lead.tsd
          : 'Signed (date not recorded)'
        : 'Not recorded',
    ],
    [
      checks.em ? 1 : 0,
      'Signed copy emailed to the client',
      checks.em
        ? 'Sent automatically to ' + (lead.em || 'the client')
        : 'Not recorded',
    ],
    [
      lead.code ? 1 : 0,
      'Client code created',
      lead.code
        ? lead.code + (lead.cdt ? ' · ' + lead.cdt : '')
        : 'Not created yet',
    ],
    [
      checks.rl && checks.bp ? 1 : 0,
      'Client set-up in LIS and billing',
      checks.rl && checks.bp
        ? 'Rate list loaded · billing profile set up'
        : 'Not recorded',
    ],
    [
      lead.fs ? 1 : 0,
      'First sample received',
      lead.fs ? 'On ' + lead.fs : 'Not received yet',
    ],
  ];

  return (
    <Card>
      <CardHeader
        title="Approvals & client creation"
        subtitle="How this customer was approved and set up"
      />
      {codeParts && (
        <View style={styles.codeBox}>
          <View style={styles.codeTop}>
            <View style={styles.flex}>
              <AppText mono sm color={colors.headerSub}>
                CLIENT CODE
              </AppText>
              <AppText sm color={colors.white}>
                Generated automatically when TDPL signed
                {lead.cdt ? ' on ' + lead.cdt : ''}
              </AppText>
            </View>
            <Pressable
              onPress={() => {
                Share.share({message: lead.code}).catch(() => {});
                toast('Client code copied');
              }}>
              <AppText sm bold color={colors.gold}>
                Copy
              </AppText>
            </Pressable>
          </View>
          <View style={styles.codeParts}>
            {[
              [codeParts[1], 'State'],
              [codeParts[2], 'Sequence'],
              [codeParts[3], 'Business type'],
              [codeParts[4], PAY_LABEL[codeParts[4]]],
            ].map(([part, meaning]) => (
              <View key={meaning} style={styles.codePart}>
                <AppText bold lg color={colors.white}>
                  {part}
                </AppText>
                <AppText sm color={colors.headerSub} style={styles.codeMeaning}>
                  {meaning.toUpperCase()}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      )}
      {steps.map(([state, title, detail]) => (
        <View key={title} style={styles.step}>
          <Icon
            name={
              state === 1
                ? 'checkmark-circle'
                : state === 2
                ? 'remove-circle'
                : 'alert-circle'
            }
            color={
              state === 1 ? colors.ok : state === 2 ? colors.mute : colors.gold
            }
            size={22}
          />
          <View style={styles.flex}>
            <AppText bold sm>
              {title}
            </AppText>
            <AppText sm muted>
              {detail}
            </AppText>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  codeBox: {
    backgroundColor: colors.deep,
    borderRadius: ms(14),
    padding: ms(12),
    marginBottom: vs(10),
  },
  codeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  codeParts: {flexDirection: 'row', gap: ms(6), marginTop: vs(8)},
  codePart: {
    flex: 1,
    backgroundColor: '#ffffff22',
    borderRadius: ms(10),
    padding: ms(8),
    alignItems: 'center',
  },
  codeMeaning: {fontSize: fs(10), textAlign: 'center'},
  step: {
    flexDirection: 'row',
    gap: ms(10),
    paddingVertical: vs(8),
    borderTopWidth: 1,
    borderColor: colors.line,
  },
});
