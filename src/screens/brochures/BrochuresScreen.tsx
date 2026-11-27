import React, {useState} from 'react';
import {Pressable, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  Screen,
  SearchBar,
  Segmented,
  useToast,
} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {BrochureCard} from './BrochureCard';
import {
  BrochurePreviewSheet,
  EmailBrochureSheet,
  UploadAccessSheet,
  UploadBrochureSheet,
  ViewingAsSheet,
} from './BrochureSheets';
import {
  BROCHURE_USERS,
  Brochure,
  CATEGORY_COLORS,
  DEFAULT_UPLOADERS,
  EmailDraft,
  INITIAL_BROCHURES,
  LEVEL_LABELS,
  SORT_OPTIONS,
  UploadDraft,
  isEmail,
  pdfFileName,
} from './brochureHelpers';

/** Brochure library: everyone downloads; uploads are limited to the people the admin ticks. */
export default function BrochuresScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const [brochures, setBrochures] = useState<Brochure[]>(INITIAL_BROCHURES);
  const [viewerId, setViewerId] = useState('u14');
  const [uploaders, setUploaders] = useState<string[]>(DEFAULT_UPLOADERS);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('new');
  const [viewerOpen, setViewerOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<UploadDraft | null>(null);
  const [preview, setPreview] = useState<Brochure | null>(null);
  const [emailDraft, setEmailDraft] = useState<EmailDraft | null>(null);
  const [error, setError] = useState('');

  const viewer = BROCHURE_USERS.find(user => user.id === viewerId)!;
  const canUpload = uploaders.includes(viewerId) || !!viewer.admin;

  const countIn = (cat: string) =>
    cat === 'All' ? brochures.length : brochures.filter(b => b.cat === cat).length;
  // Only categories that currently hold a brochure get a tab.
  const categories = ['All', ...Object.keys(CATEGORY_COLORS).filter(cat => countIn(cat))];

  const shown = brochures
    .filter(
      b =>
        (category === 'All' || b.cat === category) &&
        (!query || (b.title + b.desc + b.cat).toLowerCase().includes(query.toLowerCase())),
    )
    .sort((a, b) =>
      sort === 'az'
        ? a.title.localeCompare(b.title)
        : sort === 'big'
        ? b.size - a.size
        : b.date.localeCompare(a.date),
    );

  const download = (brochure: Brochure) => {
    Share.share({message: `${brochure.title} (${pdfFileName(brochure)})`}).catch(() => {});
    toast('Downloading ' + pdfFileName(brochure) + ' (placeholder file in this build)');
  };

  const openEmail = (brochure: Brochure) => {
    setError('');
    setEmailDraft({
      b: brochure,
      to: '',
      cc: '',
      s: 'TrustLab – ' + brochure.title,
      m: `Dear Sir/Madam,\n\nThank you for your time. Please find attached our ${brochure.title} for your reference.\n\nWe would be happy to discuss it further whenever convenient.\n\nRegards,\n${viewer.n}\nTrustLab Diagnostics`,
      me: true,
    });
  };

  const upload = () => {
    if (!uploadDraft) {
      return;
    }
    if (!uploadDraft.t.trim()) {
      setError('Please enter a title.');
      return;
    }
    if (!uploadDraft.f.trim()) {
      setError('Please choose a PDF file.');
      return;
    }
    if (!/\.pdf$/i.test(uploadDraft.f.trim())) {
      setError('Only PDF files can be uploaded.');
      return;
    }
    const added: Brochure = {
      id: 'b' + Date.now(),
      title: uploadDraft.t.trim(),
      desc: uploadDraft.d.trim(),
      cat: uploadDraft.c,
      size: 512e3,
      date: '2026-11-23',
      by: viewer.n,
    };
    setBrochures(list => [added, ...list]);
    setUploadDraft(null);
    toast('Brochure uploaded');
  };

  const sendEmail = () => {
    if (!emailDraft) {
      return;
    }
    const to = emailDraft.to.split(/[,;\s]+/).filter(Boolean);
    const cc = emailDraft.cc.split(/[,;\s]+/).filter(Boolean);
    const badTo = to.find(address => !isEmail(address));
    if (badTo) {
      setError(`“${badTo}” is not a valid email address.`);
      return;
    }
    const badCc = cc.find(address => !isEmail(address));
    if (badCc) {
      setError(`“${badCc}” is not a valid email address in Cc.`);
      return;
    }
    if (!to.length) {
      setError('Add at least one email address in To.');
      return;
    }
    if (!emailDraft.s.trim()) {
      setError('Please enter a subject.');
      return;
    }
    const title = emailDraft.b.title;
    setEmailDraft(null);
    toast(
      `Email with “${title}” sent to ${to.length} ${
        to.length === 1 ? 'address' : 'addresses'
      } (demo: nothing is actually sent)`,
    );
  };

  return (
    <Screen
      title="Brochure library"
      subtitle={`${brochures.length} brochures · everyone can download`}
      back
      onBack={() => navigation.goBack()}>
      <Pressable onPress={() => setViewerOpen(true)}>
        <Card style={styles.viewerCard}>
          <AppText mono sm muted bold>
            VIEWING AS
          </AppText>
          <View style={styles.viewerRow}>
            <AppText bold style={styles.flex}>
              {viewer.n} · {LEVEL_LABELS[viewer.lv]}
            </AppText>
            <Icon name="chevron-down" size={20} />
          </View>
        </Card>
      </Pressable>

      {(!!viewer.admin || canUpload) && (
        <View style={styles.adminRow}>
          {!!viewer.admin && (
            <Button
              small
              variant="outline"
              icon="people"
              title="Upload access"
              onPress={() => setAccessOpen(true)}
            />
          )}
          {canUpload && (
            <Button
              small
              variant="gold"
              icon="cloud-upload"
              title="Upload brochure"
              onPress={() => {
                setError('');
                setUploadDraft({t: '', d: '', c: 'Franchise', f: ''});
              }}
            />
          )}
        </View>
      )}

      <Segmented
        value={category}
        onChange={setCategory}
        options={categories.map(cat => ({key: cat, label: cat, count: countIn(cat)}))}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search brochures…" />

      <View style={styles.sortRow}>
        {SORT_OPTIONS.map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setSort(key)}
            style={[styles.sortChip, sort === key && styles.sortChipOn]}>
            <AppText sm bold color={sort === key ? colors.white : colors.ink}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      {shown.length ? (
        shown.map(brochure => (
          <BrochureCard
            key={brochure.id}
            brochure={brochure}
            canUpload={canUpload}
            onPreview={() => setPreview(brochure)}
            onDownload={() => download(brochure)}
            onEmail={() => openEmail(brochure)}
            onRemove={() => {
              setBrochures(list => list.filter(b => b.id !== brochure.id));
              toast('Brochure removed');
            }}
          />
        ))
      ) : (
        <EmptyState text="No brochures match." />
      )}

      <ViewingAsSheet
        visible={viewerOpen}
        onClose={() => setViewerOpen(false)}
        viewerId={viewerId}
        uploaders={uploaders}
        onPick={id => {
          setViewerId(id);
          setViewerOpen(false);
        }}
      />
      <UploadAccessSheet
        visible={accessOpen}
        onClose={() => setAccessOpen(false)}
        uploaders={uploaders}
        onChange={setUploaders}
      />
      <UploadBrochureSheet
        draft={uploadDraft}
        error={error}
        onChange={setUploadDraft}
        onClose={() => setUploadDraft(null)}
        onUpload={upload}
      />
      <BrochurePreviewSheet
        brochure={preview}
        onClose={() => setPreview(null)}
        onDownload={download}
      />
      <EmailBrochureSheet
        draft={emailDraft}
        error={error}
        onChange={setEmailDraft}
        onClose={() => setEmailDraft(null)}
        onSend={sendEmail}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  viewerCard: {padding: ms(12)},
  viewerRow: {flexDirection: 'row', justifyContent: 'space-between'},
  adminRow: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  sortRow: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  sortChip: {
    paddingHorizontal: s(12),
    height: vs(34),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sortChipOn: {backgroundColor: colors.green},
});
