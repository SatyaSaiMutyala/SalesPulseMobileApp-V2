import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, EmptyState, Field, Icon, SearchBar, SelectField, Sheet, Skeleton, showSnack} from '../../components/ui';
import {useBrochureUploadersInfiniteQuery, useSetBrochureUploaderMutation} from '../../features/brochures/brochuresApi';
import type {BrochureUploader} from '../../features/brochures/brochuresApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, vs} from '../../theme';
import {Brochure, EmailDraft, UploadDraft, formatDate, formatSize} from './brochureHelpers';

type UploadAccessProps = {visible: boolean; onClose: () => void};

/**
 * Management only: tick who may upload. The people are the active ones of the Employee Master,
 * searched on the server; management itself can always upload.
 */
export function UploadAccessSheet({visible, onClose}: UploadAccessProps) {
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<BrochureUploader>(useBrochureUploadersInfiniteQuery as any, {per_page: 30, search}, {skip: !visible});
  const [setUploader] = useSetBrochureUploaderMutation();
  const [saving, setSaving] = useState('');

  const toggle = async (person: BrochureUploader) => {
    setSaving(person.code);
    try {
      const done = await setUploader({code: person.code, allowed: !person.can_upload}).unwrap();
      showSnack(done.message);
    } catch {
      // The snackbar has said why.
    }
    setSaving('');
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Upload access" footer={<Button title="Done" onPress={onClose} />}>
      <AppText sm muted style={styles.intro}>
        Choose who may upload brochures. Everyone can open them, and management can always upload.
      </AppText>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search name, code or designation" />
      {list.isLoading ? (
        <Skeleton kind="rows" count={6} />
      ) : list.rows.length ? (
        list.rows.map((person, index) => (
          <Pressable
            key={person.code}
            disabled={saving === person.code}
            onPress={() => toggle(person)}
            accessibilityLabel={`Upload access for ${person.name}`}
            style={[styles.userRow, index > 0 && styles.line, saving === person.code && styles.faded]}>
            <Icon name={person.can_upload ? 'checkbox' : 'square-outline'} color={person.can_upload ? colors.green : colors.mute} size={24} />
            <View style={styles.flex}>
              <AppText bold sm>
                {person.name}
              </AppText>
              <AppText sm muted>
                {[person.designation, person.code].filter(Boolean).join(' · ')}
              </AppText>
            </View>
          </Pressable>
        ))
      ) : (
        <EmptyState text={search ? 'No one matches.' : 'The Employee Master has no active people yet.'} />
      )}
      {list.hasMore && (
        <View style={styles.more}>
          <Button small variant="outline" title="Show more" loading={list.isLoadingMore} onPress={list.loadMore} />
        </View>
      )}
    </Sheet>
  );
}

type UploadProps = {
  draft: UploadDraft | null;
  /** The categories a brochure can be filed under (the server's). */
  categories: string[];
  error: string;
  uploading: boolean;
  onChange: (draft: UploadDraft) => void;
  /** Opens the phone's file chooser. */
  onChooseFile: () => void;
  onClose: () => void;
  onUpload: () => void;
};

export function UploadBrochureSheet({draft, categories, error, uploading, onChange, onChooseFile, onClose, onUpload}: UploadProps) {
  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title="Upload a brochure"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" title="Upload" loading={uploading} onPress={onUpload} />
        </>
      }>
      {draft && (
        <>
          <AppText sm muted style={styles.intro}>
            Visible to the whole sales team once uploaded
          </AppText>
          <Field label="Title" value={draft.t} onChangeText={text => onChange({...draft, t: text})} placeholder="Brochure title" />
          <Field
            label="Short description"
            value={draft.d}
            onChangeText={text => onChange({...draft, d: text})}
            multiline
            placeholder="What this brochure is for"
          />
          <SelectField
            label="Category"
            value={draft.c}
            onChange={option => onChange({...draft, c: option})}
            options={categories}
            placeholder="Choose the category"
          />
          <Card style={styles.attachment}>
            {draft.file ? (
              <>
                <AppText sm bold>
                  {draft.file.name}
                </AppText>
                <AppText sm muted>
                  {'PDF' + (draft.file.size ? ' · ' + formatSize(draft.file.size) : '')}
                </AppText>
              </>
            ) : (
              <AppText sm muted>
                No file chosen yet. PDF only, up to 25 MB.
              </AppText>
            )}
            <View style={styles.choose}>
              <Button small variant="outline" icon="document-attach" title={draft.file ? 'Choose another PDF' : 'Choose a PDF'} onPress={onChooseFile} />
            </View>
          </Card>
          {!!error && <AppText color={colors.bad}>{error}</AppText>}
        </>
      )}
    </Sheet>
  );
}

type DetailsProps = {
  brochure: Brochure | null;
  opening: boolean;
  onClose: () => void;
  onOpen: (brochure: Brochure) => void;
};

/** What a brochure is, with the button that opens its PDF in the phone's viewer. */
export function BrochureDetailsSheet({brochure, opening, onClose, onOpen}: DetailsProps) {
  return (
    <Sheet
      visible={!!brochure}
      onClose={onClose}
      title={brochure ? brochure.title : ''}
      footer={
        brochure && (
          <>
            <Button variant="outline" title="Close" onPress={onClose} />
            {brochure.has_file && <Button title="Open PDF" loading={opening} onPress={() => onOpen(brochure)} />}
          </>
        )
      }>
      {brochure && (
        <>
          {!!brochure.desc && <AppText style={styles.intro}>{brochure.desc}</AppText>}
          {(
            [
              ['Category', brochure.cat],
              ['File', brochure.fileName],
              ['Size', formatSize(brochure.size)],
              ['Added on', formatDate(brochure.date)],
              ['Added by', brochure.by || '—'],
            ] as [string, string][]
          ).map(([label, value], index) => (
            <View key={label} style={[styles.detailRow, index > 0 && styles.line]}>
              <AppText sm muted>
                {label}
              </AppText>
              <AppText sm bold style={styles.detailValue}>
                {value}
              </AppText>
            </View>
          ))}
          {!brochure.has_file && (
            <AppText sm color={colors.warn} style={styles.pageMeta}>
              No file was attached to this brochure, so there is nothing to open.
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

type EmailProps = {
  draft: EmailDraft | null;
  error: string;
  sending: boolean;
  onChange: (draft: EmailDraft) => void;
  onClose: () => void;
  onSend: () => void;
};

export function EmailBrochureSheet({draft, error, sending, onChange, onClose, onSend}: EmailProps) {
  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title="Send via email"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" icon="mail" title="Send email" loading={sending} onPress={onSend} />
        </>
      }>
      {draft && (
        <>
          <AppText sm muted style={styles.intro}>
            Share this brochure with a client as an attachment
          </AppText>
          <Field
            label="To"
            value={draft.to}
            onChangeText={text => onChange({...draft, to: text})}
            placeholder="client@company.com"
            hint="Separate several addresses with a comma"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Cc (optional)"
            value={draft.cc}
            onChangeText={text => onChange({...draft, cc: text})}
            placeholder="colleague@company.com"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field label="Subject" value={draft.s} onChangeText={text => onChange({...draft, s: text})} />
          <Field label="Message" value={draft.m} onChangeText={text => onChange({...draft, m: text})} multiline />
          <Card style={styles.attachment}>
            <AppText sm bold>
              {draft.b.fileName}
            </AppText>
            <AppText sm muted>
              {'PDF · ' + formatSize(draft.b.size)}
            </AppText>
          </Card>
          <Pressable onPress={() => onChange({...draft, me: !draft.me})} style={styles.copyRow}>
            <Icon name={draft.me ? 'checkbox' : 'square-outline'} color={colors.green} size={24} />
            <AppText>Send me a copy</AppText>
          </Pressable>
          {!!error && (
            <AppText color={colors.bad} style={styles.emailError}>
              {error}
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

type RemoveProps = {brochure: Brochure | null; removing: boolean; onClose: () => void; onRemove: () => void};

/** Removing takes the brochure away from everyone, so it is asked first. */
export function RemoveBrochureSheet({brochure, removing, onClose, onRemove}: RemoveProps) {
  return (
    <Sheet
      visible={!!brochure}
      onClose={onClose}
      title="Remove this brochure?"
      footer={
        <>
          <Button variant="outline" title="Keep it" onPress={onClose} />
          <Button variant="danger" title="Remove" loading={removing} onPress={onRemove} />
        </>
      }>
      {brochure && <AppText>{`“${brochure.title}” and its PDF will be removed for the whole sales team. It cannot be brought back.`}</AppText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(8)},
  userRow: {flexDirection: 'row', gap: ms(10), alignItems: 'center', paddingVertical: vs(9)},
  line: {borderTopWidth: 1, borderColor: colors.line},
  faded: {opacity: 0.5},
  more: {marginTop: vs(8)},
  attachment: {padding: ms(10)},
  choose: {marginTop: vs(8), alignItems: 'flex-start'},
  detailRow: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(12), paddingVertical: vs(8)},
  detailValue: {flex: 1, textAlign: 'right'},
  pageMeta: {marginTop: vs(8)},
  copyRow: {flexDirection: 'row', alignItems: 'center', gap: ms(8), marginTop: vs(4)},
  emailError: {marginTop: vs(8)},
});
