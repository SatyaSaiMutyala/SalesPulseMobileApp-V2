import React, {useMemo, useState} from 'react';
import {Linking, Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSelector} from 'react-redux';
import {AppText, Button, EmptyState, Screen, SearchBar, Segmented, Skeleton, showSnack} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useBrochureLinkMutation,
  useBrochuresInfiniteQuery,
  useEmailBrochureMutation,
  useRemoveBrochureMutation,
  useUploadBrochureMutation,
} from '../../features/brochures/brochuresApi';
import {useDebounced} from '../../hooks/useDebounced';
import {pickPdf} from '../../services/filePicker';
import {colors, ms, s, vs} from '../../theme';
import {BrochureCard} from './BrochureCard';
import {BrochureDetailsSheet, EmailBrochureSheet, RemoveBrochureSheet, UploadAccessSheet, UploadBrochureSheet} from './BrochureSheets';
import {Brochure, EmailDraft, SORT_OPTIONS, UploadDraft, addresses, isEmail} from './brochureHelpers';

/**
 * Brochure library: everyone opens the PDFs; management and the people it ticks upload and remove.
 *
 * Everything is on the server (features/brochures/brochuresApi.ts): the brochures, their files,
 * the categories, the counts on the tabs and who may upload. Search, category and sort are done there.
 */
export default function BrochuresScreen() {
  const navigation = useNavigation<any>();
  const me = useSelector((state: any) => state.auth.user);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('new');
  const [accessOpen, setAccessOpen] = useState(false);
  const [uploadDraft, setUploadDraft] = useState<UploadDraft | null>(null);
  const [details, setDetails] = useState<Brochure | null>(null);
  const [emailDraft, setEmailDraft] = useState<EmailDraft | null>(null);
  const [removeFor, setRemoveFor] = useState<Brochure | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const search = useDebounced(query.trim(), 400);
  const list = useBrochuresInfiniteQuery({search, sort, category: category === 'All' ? undefined : category});
  const [getLink] = useBrochureLinkMutation();
  const [uploadBrochure, {isLoading: uploading}] = useUploadBrochureMutation();
  const [removeBrochure, {isLoading: removing}] = useRemoveBrochureMutation();
  const [emailBrochure, {isLoading: sending}] = useEmailBrochureMutation();
  const [refreshing, setRefreshing] = useState(false);

  const first = list.data?.pages[0];
  const brochures = useMemo(() => (list.data ? list.data.pages.flatMap(page => page.rows) : []), [list.data]);
  const counts = first?.counts || {};
  const can = first?.can || {upload: false, manage_access: false};
  const allCategories = first?.categories || [];
  // Only categories that currently hold a brochure get a tab (plus any the admin has since renamed).
  const tabs = ['All', ...allCategories.filter(cat => counts[cat]), ...Object.keys(counts).filter(cat => cat !== 'all' && !allCategories.includes(cat))];

  /** Asks the server for a short-lived link and hands it to the phone's PDF viewer. */
  const openPdf = async (brochure: Brochure) => {
    setOpeningId(brochure.id);
    try {
      const link = await getLink(brochure.id).unwrap();
      await Linking.openURL(link.data.url);
    } catch (reason) {
      if (!isApiError(reason)) {
        showSnack('This phone could not open the PDF.', 'error');
      }
    }
    setOpeningId(null);
  };

  const openEmail = (brochure: Brochure) => {
    setError('');
    setEmailDraft({
      b: brochure,
      to: '',
      cc: '',
      s: 'TrustLab – ' + brochure.title,
      m: `Dear Sir/Madam,\n\nThank you for your time. Please find attached our ${brochure.title} for your reference.\n\nWe would be happy to discuss it further whenever convenient.\n\nRegards,\n${me?.name || ''}\nTrustLab Diagnostics`,
      me: true,
    });
  };

  const chooseFile = async () => {
    if (!uploadDraft) {
      return;
    }
    try {
      const file = await pickPdf(25);
      if (file) {
        setError('');
        setUploadDraft({...uploadDraft, file});
      }
    } catch (reason: any) {
      setError(reason?.message || 'The file could not be opened.');
    }
  };

  const upload = async () => {
    if (!uploadDraft) {
      return;
    }
    if (!uploadDraft.t.trim()) {
      setError('Please enter a title.');
      return;
    }
    if (!uploadDraft.c) {
      setError('Please choose the category.');
      return;
    }
    if (!uploadDraft.file) {
      setError('Please choose a PDF file.');
      return;
    }
    try {
      const done = await uploadBrochure({title: uploadDraft.t.trim(), desc: uploadDraft.d.trim(), cat: uploadDraft.c, file: uploadDraft.file}).unwrap();
      setUploadDraft(null);
      showSnack(done.message);
    } catch (reason) {
      setError(isApiError(reason) ? reason.message : 'The brochure could not be uploaded.');
    }
  };

  const sendEmail = async () => {
    if (!emailDraft) {
      return;
    }
    const to = addresses(emailDraft.to);
    const cc = addresses(emailDraft.cc);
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
    try {
      const done = await emailBrochure({id: emailDraft.b.id, to, cc, subject: emailDraft.s.trim(), message: emailDraft.m, copy_me: emailDraft.me}).unwrap();
      setEmailDraft(null);
      showSnack(done.message);
    } catch (reason) {
      setError(isApiError(reason) ? reason.message : 'The email could not be sent.');
    }
  };

  const remove = async () => {
    if (!removeFor) {
      return;
    }
    try {
      const done = await removeBrochure(removeFor.id).unwrap();
      showSnack(done.message);
    } catch {
      // The snackbar has said why.
    }
    setRemoveFor(null);
  };

  return (
    <Screen
      title="Brochure library"
      subtitle={`${counts.all || 0} brochures · everyone can open them`}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={() => {
        setRefreshing(true);
        Promise.resolve(list.refetch()).finally(() => setRefreshing(false));
      }}
      refreshing={refreshing}>
      {(can.manage_access || can.upload) && (
        <View style={styles.adminRow}>
          {can.manage_access && <Button small variant="outline" icon="people" title="Upload access" onPress={() => setAccessOpen(true)} />}
          {can.upload && (
            <Button
              small
              variant="gold"
              icon="cloud-upload"
              title="Upload brochure"
              onPress={() => {
                setError('');
                setUploadDraft({t: '', d: '', c: allCategories[0] || '', file: null});
              }}
            />
          )}
        </View>
      )}

      <Segmented
        value={category}
        onChange={setCategory}
        options={tabs.map(cat => ({key: cat, label: cat, count: (cat === 'All' ? counts.all : counts[cat]) || 0}))}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search brochures…" />
      <View style={styles.sortRow}>
        {SORT_OPTIONS.map(([key, label]) => (
          <Pressable key={key} onPress={() => setSort(key)} style={[styles.sortChip, sort === key && styles.sortChipOn]}>
            <AppText sm bold color={sort === key ? colors.white : colors.ink}>
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      {list.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : brochures.length ? (
        brochures.map(brochure => (
          <BrochureCard
            key={brochure.id}
            brochure={brochure}
            opening={openingId === brochure.id}
            onDetails={() => setDetails(brochure)}
            onOpen={() => openPdf(brochure)}
            onEmail={() => openEmail(brochure)}
            onRemove={() => setRemoveFor(brochure)}
          />
        ))
      ) : (
        <EmptyState
          text={
            counts.all || search || category !== 'All'
              ? 'No brochures match.'
              : can.upload
              ? 'The library is empty. Tap "Upload brochure" to add the first one.'
              : 'The library is empty.'
          }
        />
      )}
      {list.hasNextPage && <Button variant="outline" title="Show more" loading={list.isFetchingNextPage} onPress={() => list.fetchNextPage()} />}

      <UploadAccessSheet visible={accessOpen} onClose={() => setAccessOpen(false)} />
      <UploadBrochureSheet
        draft={uploadDraft}
        categories={allCategories}
        error={error}
        uploading={uploading}
        onChange={setUploadDraft}
        onChooseFile={chooseFile}
        onClose={() => setUploadDraft(null)}
        onUpload={upload}
      />
      <BrochureDetailsSheet brochure={details} opening={!!details && openingId === details.id} onClose={() => setDetails(null)} onOpen={openPdf} />
      <EmailBrochureSheet draft={emailDraft} error={error} sending={sending} onChange={setEmailDraft} onClose={() => setEmailDraft(null)} onSend={sendEmail} />
      <RemoveBrochureSheet brochure={removeFor} removing={removing} onClose={() => setRemoveFor(null)} onRemove={remove} />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
