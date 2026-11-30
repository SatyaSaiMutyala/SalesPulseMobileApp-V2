import React, {useState} from 'react';
import {ActivityIndicator, Alert, Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon, showSnack} from '../../components/ui';
import {
  useLeadDocumentLinkMutation,
  useLeadOptionsQuery,
  useRemoveLeadDocumentMutation,
  useUpdateLeadMutation,
  useUploadLeadDocumentMutation,
} from '../../features/leads/leadsApi';
import {pickDocument} from '../../services/filePicker';
import {colors, ms, s, vs} from '../../theme';
import {CONTRACT_DOCS, DOC_MAX_MB, docLabel, docRequired} from './pipelineHelpers';

type Props = {
  lead: any;
  /** The files can be added, replaced and removed (Generate Contract). False = view only. */
  canChange: boolean;
};

/** "118 KB", "2.4 MB" */
const sizeText = (bytes?: number): string =>
  !bytes ? '' : bytes >= 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

/**
 * The contract documents of a lead. Each one is a real file: attached from the camera, the
 * photos or the Files app, uploaded to the server, and opened or removed from here.
 */
export function LeadDocuments({lead, canChange}: Props) {
  const [upload] = useUploadLeadDocumentMutation();
  const [remove] = useRemoveLeadDocumentMutation();
  const [getLink] = useLeadDocumentLinkMutation();
  const [updateLead] = useUpdateLeadMutation();
  const {data: options} = useLeadOptionsQuery();
  /** Largest file for each document, in MB (the server's figures). */
  const maxMb: Record<string, number> = (options as any)?.doc_max_mb || DOC_MAX_MB;
  const noGst = !!lead.nogst;
  /** The document being uploaded, removed or opened right now, so only its row shows a spinner. */
  const [busy, setBusy] = useState('');

  const attach = (key: string, label: string) => {
    if (busy) {
      return;
    }
    pickDocument({title: label})
      .then(file => {
        if (!file) {
          return; // cancelled
        }
        // Each document has its own size limit; checked here so a large file is not sent for nothing.
        if (file.size && maxMb[key] && file.size > maxMb[key] * 1024 * 1024) {
          showSnack(`${label} can be up to ${maxMb[key]} MB. This file is larger.`, 'error');
          return;
        }
        setBusy(key);
        return upload({id: lead.id, key, file})
          .unwrap()
          .then(result => showSnack(result.message))
          .catch(() => {}) // the snackbar has said why
          .finally(() => setBusy(''));
      })
      // Wrong kind of file, too large, or no camera: the picker's own sentence.
      .catch(error => showSnack(error?.message || 'The file could not be read.', 'error'));
  };

  const confirmRemove = (key: string, label: string) =>
    Alert.alert('Remove this document?', label + ' will be removed from this lead.', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setBusy(key);
          remove({id: lead.id, key})
            .unwrap()
            .then(result => showSnack(result.message))
            .catch(() => {})
            .finally(() => setBusy(''));
        },
      },
    ]);

  const open = (key: string) => {
    if (busy) {
      return;
    }
    setBusy(key);
    getLink({id: lead.id, key})
      .unwrap()
      // The phone's own viewer opens the file through a link that lasts 10 minutes.
      .then(result => Linking.openURL(result.data.url))
      .catch(() => {})
      .finally(() => setBusy(''));
  };

  return (
    <View>
      {CONTRACT_DOCS.map(doc => {
        const key = doc[0];
        const label = docLabel(lead, doc);
        const required = docRequired(lead, doc);
        const file = lead.docs && lead.docs[key];
        const hasFile = !!(file && file.name);
        const working = busy === key;
        // The client has no GST registration: nothing to attach, and the rule is met.
        const waived = key === 'gst' && noGst && !file;
        return (
          <View key={key} style={styles.doc}>
            <Icon
              name={file || waived ? 'checkmark-circle' : required ? 'alert-circle' : 'ellipse-outline'}
              color={file || waived ? colors.ok : required ? colors.gold : colors.mute}
              size={22}
            />
            <View style={styles.flex}>
              <AppText>{label}</AppText>
              <AppText sm muted numberOfLines={1}>
                {hasFile
                  ? file.name + (file.size ? ' · ' + sizeText(file.size) : '')
                  : file
                  ? 'Ticked as collected · no file'
                  : waived
                  ? 'Client has no GST certificate'
                  : required
                  ? (key === 'gst' ? 'Certificate or “No GST” required' : 'Required') + ` · up to ${maxMb[key]} MB`
                  : `Optional · up to ${maxMb[key]} MB`}
              </AppText>
              {(hasFile || canChange) && (
                <View style={styles.actions}>
                  {working ? (
                    <ActivityIndicator color={colors.green} />
                  ) : (
                    <>
                      {hasFile && (
                        <Pressable onPress={() => open(key)} hitSlop={8} accessibilityRole="button" accessibilityLabel={'View ' + label}>
                          <AppText sm bold color={colors.green}>
                            View
                          </AppText>
                        </Pressable>
                      )}
                      {canChange && (
                        <Pressable
                          onPress={() => attach(key, label)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={(file ? 'Replace ' : 'Attach ') + label}>
                          <AppText sm bold color={colors.green}>
                            {file ? 'Replace' : 'Attach'}
                          </AppText>
                        </Pressable>
                      )}
                      {canChange && key === 'gst' && (
                        <Pressable
                          onPress={() =>
                            updateLead({
                              id: lead.id,
                              patch: {nogst: noGst ? 0 : 1},
                              log: noGst ? 'GST certificate needed again' : 'Client has no GST certificate',
                            })
                              .unwrap()
                              .catch(() => {})
                          }
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityState={{selected: noGst}}
                          accessibilityLabel="No GST Certificate">
                          <AppText sm bold color={noGst ? colors.warn : colors.green}>
                            {noGst ? '✓ No GST Certificate' : 'No GST Certificate'}
                          </AppText>
                        </Pressable>
                      )}
                      {canChange && !!file && (
                        <Pressable
                          onPress={() => confirmRemove(key, label)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={'Remove ' + label}>
                          <AppText sm bold color={colors.bad}>
                            Remove
                          </AppText>
                        </Pressable>
                      )}
                    </>
                  )}
                </View>
              )}
            </View>
          </View>
        );
      })}
      {canChange && (
        <AppText sm muted style={styles.note}>
          PDF, JPG or PNG. Take a photo, pick one, or choose a PDF from your files. A client with no GST
          registration: tap “No GST Certificate”.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  doc: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(8), borderTopWidth: 1, borderColor: colors.line},
  actions: {flexDirection: 'row', alignItems: 'center', gap: s(22), marginTop: vs(6), minHeight: vs(22)},
  note: {marginTop: vs(8)},
});
