import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  ChoiceChips,
  EmptyState,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  showSnack,
  Skeleton,
} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useContactsInfiniteQuery,
  useCreateContactMutation,
  useUpdateContactMutation,
} from '../../features/contacts/contactsApi';
import type {Contact, ContactCounts} from '../../features/contacts/contactsApi';
import {useLeadOptionsQuery} from '../../features/leads/leadsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {ContactCard} from './ContactCard';
import {ContactFormSheet} from './ContactFormSheet';
import {blankContact, digitsOf} from './contactUtils';

type SortKey = 'biz' | 'name' | 'dep';

const SORT_LABEL: Record<SortKey, string> = {
  biz: 'Business',
  name: 'Name',
  dep: 'Department',
};
/** What the server is asked to sort by. */
const SORT_PARAM: Record<SortKey, string> = {biz: 'business', name: 'name', dep: 'department'};
/** Tab → the server's "missing" filter. */
const MISSING: Record<string, string | undefined> = {nophone: 'phone', nodep: 'department', nodes: 'designation'};
const PAGE_SIZE = 20;
const NO_COUNTS: ContactCounts = {all: 0, with_phone: 0, nophone: 0, nodep: 0, nodes: 0};

/** Contacts directory. `corp` shows the corporate contacts list instead. */
export default function ContactsScreen({corp}: {corp?: boolean}) {
  const navigation = useNavigation<any>();
  const [segment, setSegment] = useState('all');
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('');
  const [authority, setAuthority] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('biz');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState<any | null>(null);
  const [errors, setErrors] = useState<{name?: string; ph?: string; biz?: string}>({});

  // The server is asked once typing pauses; it searches every contact, not only the ones loaded.
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<Contact>(useContactsInfiniteQuery as any, {
    per_page: PAGE_SIZE,
    search,
    sort: SORT_PARAM[sortBy],
    filter: {
      segment: corp ? 'corporate' : 'customer',
      department: department || undefined,
      authority: authority || undefined,
      missing: MISSING[segment],
    },
  });
  const [createContact, {isLoading: creating}] = useCreateContactMutation();
  const [updateContact, {isLoading: updating}] = useUpdateContactMutation();
  // The choices come from the server, which reads them from the Dropdown Master in the database.
  const {data: options} = useLeadOptionsQuery();
  const authorities = options?.authorities || [];
  const departments = options?.departments || [];
  const salutations = options?.salutations || [];

  const visible = list.rows;
  const counts = (list.counts as ContactCounts | undefined) || NO_COUNTS;
  const left = Math.max(0, list.total - visible.length);

  const openForm = (contact?: any) => {
    setErrors({});
    setDraft(contact ? {...contact} : blankContact());
  };

  const saveContact = () => {
    if (creating || updating) {
      return;
    }
    const found: {name?: string; ph?: string; biz?: string} = {};
    const digits = digitsOf(draft.ph);
    if (!draft.name.trim()) {
      found.name = 'Name is required.';
    }
    if (!draft.id && !draft.biz.trim()) {
      found.biz = 'Business is required.';
    }
    // Phone is optional; when given it must be 10 digits, or 91 + 10 digits.
    if (
      draft.ph &&
      digits.length !== 10 &&
      !(digits.length === 12 && digits.startsWith('91'))
    ) {
      found.ph = 'Enter a 10-digit mobile number.';
    }
    setErrors(found);
    if (Object.keys(found).length) {
      return;
    }
    const fields = {
      sal: draft.sal,
      name: draft.name.trim(),
      dep: draft.dep,
      des: draft.des,
      ph: draft.ph,
      auth: draft.auth,
    };
    const saving = draft.id
      ? updateContact({id: draft.id, changes: fields})
      : createContact({...fields, biz: draft.biz.trim(), segment: corp ? 'corporate' : 'customer'});
    saving
      .unwrap()
      .then(result => {
        setDraft(null);
        showSnack(result.message);
      })
      .catch(error => {
        // The snackbar has shown the message; put each problem under its field too.
        if (isApiError(error) && error.errors) {
          setErrors({
            name: error.errors.name?.[0],
            ph: error.errors.ph?.[0],
            biz: error.errors.biz?.[0],
          });
        }
      });
  };

  const activeFilters = [department, authority].filter(Boolean).length;

  return (
    <Screen
      title={corp ? 'Corporate contacts' : 'Your contacts'}
      subtitle={`${counts.all.toLocaleString('en-IN')} contacts`}
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      // Pull down to fetch the list again.
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={() => openForm()} accessibilityLabel="New contact">
          <View style={styles.newBtn}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              New
            </AppText>
          </View>
        </Pressable>
      }>
      <Grid>
        <Kpi label="Contacts" value={list.isLoading ? '…' : String(counts.all)} tint={0} />
        <Kpi label="With phone" value={String(counts.with_phone)} tint={2} />
        <Kpi label="Missing phone" value={String(counts.nophone)} tint={3} />
        <Kpi label="No department" value={String(counts.nodep)} tint={1} />
      </Grid>

      <Segmented
        value={segment}
        onChange={setSegment}
        options={[
          {key: 'all', label: 'All contacts', count: counts.all},
          {key: 'nophone', label: 'Missing phone', count: counts.nophone},
          {key: 'nodep', label: 'No department', count: counts.nodep},
          {key: 'nodes', label: 'No designation', count: counts.nodes},
        ]}
      />

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search name, phone or business"
      />

      <View style={styles.toolbar}>
        <Button
          small
          variant="outline"
          icon="options"
          title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
          onPress={() => setFiltersOpen(true)}
        />
        <Button
          small
          variant="outline"
          icon="swap-vertical"
          title={'Sort: ' + SORT_LABEL[sortBy]}
          onPress={() =>
            setSortBy(
              sortBy === 'biz' ? 'name' : sortBy === 'name' ? 'dep' : 'biz',
            )
          }
        />
      </View>

      {list.isLoading ? (
        <Skeleton kind="rows" />
      ) : list.error && !visible.length ? (
        <View style={styles.failed}>
          <Icon name="cloud-offline-outline" size={30} color={colors.mute} />
          <AppText bold style={styles.failedText}>
            {list.error.message}
          </AppText>
          <View style={styles.retry}>
            <Button small variant="outline" icon="refresh" title="Try again" onPress={list.refresh} />
          </View>
        </View>
      ) : visible.length ? (
        // Dimmed while a new search or filter is on its way.
        <View style={list.isSearching && styles.dimmed}>
          {visible.map(contact => (
            <ContactCard key={contact.id} contact={contact} onEdit={() => openForm(contact)} />
          ))}
          {list.hasMore && (
            <View style={styles.more}>
              <Button
                variant="outline"
                title={list.isLoadingMore ? 'Loading…' : `Show more (${left.toLocaleString('en-IN')} left)`}
                loading={list.isLoadingMore}
                onPress={list.loadMore}
              />
            </View>
          )}
        </View>
      ) : (
        <EmptyState
          text={
            query || department || authority || segment !== 'all'
              ? 'No contacts match your filters.'
              : 'No contacts yet. Tap New to add one.'
          }
        />
      )}

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            <Button
              variant="outline"
              title="Reset"
              onPress={() => {
                setDepartment('');
                setAuthority('');
              }}
            />
            <Button title="Apply" onPress={() => setFiltersOpen(false)} />
          </>
        }>
        <ChoiceChips
          label="Department"
          value={department}
          onChange={option => setDepartment(department === option ? '' : option)}
          options={departments}
        />
        <ChoiceChips
          label="Authority"
          value={authority}
          onChange={option => setAuthority(authority === option ? '' : option)}
          options={authorities}
        />
      </Sheet>

      <ContactFormSheet
        draft={draft}
        onChange={setDraft}
        errors={errors}
        authorities={authorities}
        departments={departments}
        salutations={salutations}
        saving={creating || updating}
        onSave={saveContact}
        onClose={() => setDraft(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  toolbar: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  loading: {paddingVertical: vs(40)},
  failed: {alignItems: 'center', padding: ms(24), gap: ms(6)},
  failedText: {textAlign: 'center'},
  // Button stretches with flex: 1, so it needs a row to size against.
  retry: {flexDirection: 'row', width: s(170), marginTop: vs(8)},
  dimmed: {opacity: 0.5},
  more: {flexDirection: 'row'},
});
