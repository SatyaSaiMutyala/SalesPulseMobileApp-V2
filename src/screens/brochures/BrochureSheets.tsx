import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, ChoiceChips, Field, Icon, Logo, Sheet} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {
  BROCHURE_USERS,
  Brochure,
  CATEGORY_COLORS,
  EmailDraft,
  LEVEL_LABELS,
  UploadDraft,
  formatDate,
  formatSize,
  pdfFileName,
} from './brochureHelpers';

type ViewingAsProps = {
  visible: boolean;
  onClose: () => void;
  viewerId: string;
  uploaders: string[];
  onPick: (id: string) => void;
};

/** Role switch: pick whose eyes the library is seen through. */
export function ViewingAsSheet({visible, onClose, viewerId, uploaders, onPick}: ViewingAsProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Viewing as">
      {BROCHURE_USERS.map((user, index) => (
        <Pressable
          key={user.id}
          onPress={() => onPick(user.id)}
          style={[styles.userRow, styles.viewerRow, {borderTopWidth: index ? 1 : 0}]}>
          <Icon
            name={viewerId === user.id ? 'radio-button-on' : 'radio-button-off'}
            color={colors.green}
            size={22}
          />
          <View style={styles.flex}>
            <AppText bold sm>
              {user.n}
            </AppText>
            <AppText sm muted>
              {LEVEL_LABELS[user.lv]}
              {uploaders.includes(user.id) || user.admin ? ' · can upload' : ''}
            </AppText>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}

type UploadAccessProps = {
  visible: boolean;
  onClose: () => void;
  uploaders: string[];
  onChange: (uploaders: string[]) => void;
};

/** Admin-only: tick who may upload. The admin is always allowed and locked. */
export function UploadAccessSheet({visible, onClose, uploaders, onChange}: UploadAccessProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Upload access"
      footer={<Button title="Done" onPress={onClose} />}>
      <AppText sm muted style={styles.intro}>
        Choose who may upload brochures. Everyone can download.
      </AppText>
      {BROCHURE_USERS.map((user, index) => {
        const allowed = uploaders.includes(user.id) || !!user.admin;
        return (
          <Pressable
            key={user.id}
            disabled={!!user.admin}
            onPress={() =>
              onChange(allowed ? uploaders.filter(id => id !== user.id) : [...uploaders, user.id])
            }
            style={[
              styles.userRow,
              styles.accessRow,
              {borderTopWidth: index ? 1 : 0, opacity: user.admin ? 0.6 : 1},
            ]}>
            <Icon
              name={allowed ? 'checkbox' : 'square-outline'}
              color={allowed ? colors.green : colors.mute}
              size={24}
            />
            <View style={styles.flex}>
              <AppText bold sm>
                {user.n}
              </AppText>
              <AppText sm muted>
                {LEVEL_LABELS[user.lv]}
                {user.admin ? ' · always allowed' : ''}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </Sheet>
  );
}

type UploadProps = {
  draft: UploadDraft | null;
  error: string;
  onChange: (draft: UploadDraft) => void;
  onClose: () => void;
  onUpload: () => void;
};

export function UploadBrochureSheet({draft, error, onChange, onClose, onUpload}: UploadProps) {
  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title="Upload a brochure"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" title="Upload" onPress={onUpload} />
        </>
      }>
      {draft && (
        <>
          <AppText sm muted style={styles.intro}>
            Visible to the whole sales team once uploaded
          </AppText>
          <Field
            label="Title"
            value={draft.t}
            onChangeText={text => onChange({...draft, t: text})}
            placeholder="Brochure title"
          />
          <Field
            label="Short description"
            value={draft.d}
            onChangeText={text => onChange({...draft, d: text})}
            multiline
            placeholder="What this brochure is for"
          />
          <ChoiceChips
            label="Category"
            value={draft.c}
            onChange={option => onChange({...draft, c: option})}
            options={Object.keys(CATEGORY_COLORS)}
          />
          <Field
            label="PDF file name"
            value={draft.f}
            onChangeText={text => onChange({...draft, f: text})}
            placeholder="brochure.pdf"
            hint="PDF only, up to 8 MB. The phone build will open the file picker here."
          />
          {!!error && <AppText color={colors.bad}>{error}</AppText>}
        </>
      )}
    </Sheet>
  );
}

type PreviewProps = {
  brochure: Brochure | null;
  onClose: () => void;
  onDownload: (brochure: Brochure) => void;
};

export function BrochurePreviewSheet({brochure, onClose, onDownload}: PreviewProps) {
  return (
    <Sheet
      visible={!!brochure}
      onClose={onClose}
      title={brochure ? brochure.title : ''}
      footer={
        brochure && (
          <>
            <Button variant="outline" title="Close" onPress={onClose} />
            <Button title="Download" onPress={() => onDownload(brochure)} />
          </>
        )
      }>
      {brochure && (
        <>
          <View style={styles.page}>
            <Logo height={44} />
            <View style={styles.pageGap} />
            <AppText bold lg>
              {brochure.title}
            </AppText>
            <AppText sm muted style={styles.pageNote}>
              Placeholder file made by the Sales Pulse 365 mock-up.
            </AppText>
            <AppText sm muted>
              The real brochure PDF replaces this.
            </AppText>
          </View>
          <AppText sm muted style={styles.pageMeta}>
            {brochure.cat} · PDF · {formatSize(brochure.size)} · {formatDate(brochure.date)}
          </AppText>
        </>
      )}
    </Sheet>
  );
}

type EmailProps = {
  draft: EmailDraft | null;
  error: string;
  onChange: (draft: EmailDraft) => void;
  onClose: () => void;
  onSend: () => void;
};

export function EmailBrochureSheet({draft, error, onChange, onClose, onSend}: EmailProps) {
  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title="Send via email"
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onClose} />
          <Button variant="gold" icon="mail" title="Send email" onPress={onSend} />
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
          />
          <Field
            label="Cc (optional)"
            value={draft.cc}
            onChangeText={text => onChange({...draft, cc: text})}
            placeholder="colleague@trustlab.in"
          />
          <Field
            label="Subject"
            value={draft.s}
            onChangeText={text => onChange({...draft, s: text})}
          />
          <Field
            label="Message"
            value={draft.m}
            onChangeText={text => onChange({...draft, m: text})}
            multiline
          />
          <Card style={styles.attachment}>
            <AppText sm bold>
              {pdfFileName(draft.b)}
            </AppText>
            <AppText sm muted>
              PDF · {formatSize(draft.b.size)}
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

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(8)},
  userRow: {
    borderColor: colors.line,
    flexDirection: 'row',
    gap: ms(10),
    alignItems: 'center',
  },
  viewerRow: {paddingVertical: vs(10)},
  accessRow: {paddingVertical: vs(9)},
  page: {
    height: vs(320),
    borderRadius: ms(12),
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    padding: ms(20),
  },
  pageGap: {height: vs(14)},
  pageNote: {marginTop: vs(16)},
  pageMeta: {marginTop: vs(8)},
  attachment: {padding: ms(10)},
  copyRow: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  emailError: {marginTop: vs(8)},
});
