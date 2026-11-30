import React, {useState} from 'react';
import {ActivityIndicator, Alert, Linking, Pressable, StyleSheet, View} from 'react-native';
import {AppText, Icon, showSnack} from '../../components/ui';
import {
  useLeadDocumentLinkMutation,
  useRemoveLeadDocumentMutation,
  useUploadLeadDocumentMutation,
} from '../../features/leads/leadsApi';
import {pickDocument} from '../../services/filePicker';
import {colors, ms, s, vs} from '../../theme';
import {CONTRACT_DOCS, docRequired} from './pipelineHelpers';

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
        const [key, label] = doc;
        const required = docRequired(lead, doc);
        const file = lead.docs && lead.docs[key];
        const hasFile = !!(file && file.name);
        const working = busy === key;
        return (
          <View key={key} style={styles.doc}>
            <Icon
              name={file ? 'checkmark-circle' : required ? 'alert-circle' : 'ellipse-outline'}
              color={file ? colors.ok : required ? colors.gold : colors.mute}
              size={22}
            />
            <View style={styles.flex}>
              <AppText>{label}</AppText>
              <AppText sm muted numberOfLines={1}>
                {hasFile
                  ? file.name + (file.size ? ' · ' + sizeText(file.size) : '')
                  : file
                  ? 'Ticked as collected · no file'
                  : required
                  ? 'Required'
                  : 'Optional'}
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
          PDF, JPG or PNG, up to 10 MB each. Take a photo, pick one, or choose a PDF from your files.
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
