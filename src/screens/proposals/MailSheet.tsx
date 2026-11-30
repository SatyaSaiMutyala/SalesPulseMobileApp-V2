import React from 'react';
import {StyleSheet} from 'react-native';
import {AppText, Button, Card, Field, Sheet} from '../../components/ui';
import {ms, vs} from '../../theme';

type Props = {
  /** {to, cc, su, bd}; null when the sheet is closed. */
  mail: any;
  draft: any;
  /** Readiness checklist; every entry must pass before sending. */
  checks: [string, boolean][];
  onChange: (mail: any) => void;
  onCancel: () => void;
  onSend: () => void;
  sending?: boolean;
};

/** "Send proposal by mail": the server does not email yet, so sending records the proposal as Sent. */
export function MailSheet({
  mail,
  draft,
  checks,
  sending,
  onChange,
  onCancel,
  onSend,
}: Props) {
  const notReady = checks.some(c => !c[1]);
  return (
    <Sheet
      visible={!!mail}
      onClose={onCancel}
      title="Send proposal by mail"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onCancel} />
          <Button
            variant="gold"
            icon="mail"
            title="Send proposal"
            loading={sending}
            disabled={notReady}
            onPress={onSend}
          />
        </>
      }>
      {mail && (
        <>
          <AppText sm muted style={styles.mb8}>
            {(draft.ref || 'Not saved yet') +
              ' · ' +
              (draft.cl.org || 'No client')}
          </AppText>
          {notReady && (
            <Card tint={3} style={styles.pad10}>
              <AppText sm>
                Not ready to send. Please fix:{' '}
                <AppText sm bold>
                  {checks
                    .filter(c => !c[1])
                    .map(c => c[0])
                    .join(', ')}
                </AppText>
                .
              </AppText>
            </Card>
          )}
          <Field
            label="To"
            value={mail.to}
            onChangeText={to => onChange({...mail, to})}
          />
          <Field
            label="Cc"
            value={mail.cc}
            onChangeText={cc => onChange({...mail, cc})}
            placeholder="Optional"
          />
          <Field
            label="Subject"
            value={mail.su}
            onChangeText={su => onChange({...mail, su})}
          />
          <Field
            label="Message"
            value={mail.bd}
            onChangeText={bd => onChange({...mail, bd})}
            multiline
          />
          <Card style={styles.pad10}>
            <AppText sm bold>
              {(draft.ref || 'Proposal') + '.pdf'}
            </AppText>
            <AppText sm muted>
              generated from the proposal
            </AppText>
          </Card>
          <AppText sm muted>
            Sales Pulse does not send email yet. Only approved proposals can be
            sent. This marks the proposal as Sent and saves it; send the
            document from your own mail with Print / share.
          </AppText>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  mb8: {marginBottom: vs(8)},
  pad10: {padding: ms(10)},
});
