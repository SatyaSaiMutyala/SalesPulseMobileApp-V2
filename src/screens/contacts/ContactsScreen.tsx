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
  useToast,
} from '../../components/ui';
import {contacts as contactsSeed} from '../../data';
import {colors, ms, s, vs} from '../../theme';
import {ContactCard} from './ContactCard';
import {ContactFormSheet} from './ContactFormSheet';
import {
  AUTHORITIES,
  blankContact,
  CORPORATE_CONTACTS,
  DEPARTMENTS,
  digitsOf,
} from './contactUtils';

type SortKey = 'biz' | 'name' | 'dep';

const SORT_LABEL: Record<SortKey, string> = {
  biz: 'Business',
  name: 'Name',
  dep: 'Department',
};

/** Contacts directory. `corp` shows the corporate contacts list instead. */
export default function ContactsScreen({corp}: {corp?: boolean}) {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const [contacts, setContacts] = useState<any[]>(() =>
    corp ? CORPORATE_CONTACTS : contactsSeed,
  );
  const [segment, setSegment] = useState('all');
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('');
  const [authority, setAuthority] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('biz');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState<any | null>(null);
  const [errors, setErrors] = useState<{name?: string; ph?: string}>({});

  const withPhone = contacts.filter(c => c.ph).length;
  const missingPhone = contacts.filter(c => !c.ph).length;
  const noDepartment = contacts.filter(c => !c.dep).length;
  const noDesignation = contacts.filter(c => !c.des).length;

  const needle = query.trim().toLowerCase();
  const sortValue = (c: any): string =>
    sortBy === 'name'
      ? c.name.toLowerCase()
      : sortBy === 'dep'
      ? (c.dep || '~').toLowerCase() // "~" sorts contacts without a department last
      : c.biz.toLowerCase();

  const visible = contacts
    .filter(
      c =>
        (!needle ||
          (c.sal + ' ' + c.name + ' ' + c.biz + ' ' + c.ph)
            .toLowerCase()
            .includes(needle) ||
          // a search of 3+ digits also matches phone numbers ignoring spaces / dashes
          (digitsOf(needle).length > 2 &&
            digitsOf(c.ph).includes(digitsOf(needle)))) &&
        (!department || c.dep === department) &&
        (!authority || c.auth === authority) &&
        (segment === 'all' ||
          (segment === 'nophone' && !c.ph) ||
          (segment === 'nodep' && !c.dep) ||
          (segment === 'nodes' && !c.des)),
    )
    .sort((a, b) =>
      sortValue(a) < sortValue(b) ? -1 : sortValue(a) > sortValue(b) ? 1 : 0,
    );

  const openForm = (contact?: any) => {
    setErrors({});
    setDraft(contact ? {...contact} : blankContact());
  };

  const saveContact = () => {
    const found: {name?: string; ph?: string} = {};
    const digits = digitsOf(draft.ph);
    if (!draft.name.trim()) {
      found.name = 'Name is required';
    }
    // Phone is optional; when given it must be 10 digits, or 91 + 10 digits.
    if (
      draft.ph &&
      digits.length !== 10 &&
      !(digits.length === 12 && digits.startsWith('91'))
    ) {
      found.ph = 'Enter a 10-digit mobile number';
    }
    setErrors(found);
    if (Object.keys(found).length) {
      return;
    }
    if (draft.id) {
      setContacts(list => list.map(c => (c.id === draft.id ? draft : c)));
    } else {
      setContacts(list => [
        {...draft, id: Math.max(0, ...list.map(c => c.id)) + 1},
        ...list,
      ]);
    }
    setDraft(null);
    toast('Contact saved');
  };

  const activeFilters = [department, authority].filter(Boolean).length;

  return (
    <Screen
      title={corp ? 'Corporate contacts' : 'Your contacts'}
      subtitle={`${contacts.length} contacts`}
      back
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
        <Kpi label="Contacts" value={String(contacts.length)} tint={0} />
        <Kpi label="With phone" value={String(withPhone)} tint={2} />
        <Kpi label="Missing phone" value={String(missingPhone)} tint={3} />
        <Kpi label="No department" value={String(noDepartment)} tint={1} />
      </Grid>

      <Segmented
        value={segment}
        onChange={setSegment}
        options={[
          {key: 'all', label: 'All contacts', count: contacts.length},
          {key: 'nophone', label: 'Missing phone', count: missingPhone},
          {key: 'nodep', label: 'No department', count: noDepartment},
          {key: 'nodes', label: 'No designation', count: noDesignation},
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

      {visible.length ? (
        visible.map(contact => (
          <ContactCard
            key={contact.id}
            contact={contact}
            onEdit={() => openForm(contact)}
          />
        ))
      ) : (
        <EmptyState text="No contacts match your filters." />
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
          options={DEPARTMENTS}
        />
        <ChoiceChips
          label="Authority"
          value={authority}
          onChange={option => setAuthority(authority === option ? '' : option)}
          options={AUTHORITIES}
        />
      </Sheet>

      <ContactFormSheet
        draft={draft}
        onChange={setDraft}
        errors={errors}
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
});
