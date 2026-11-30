import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Button, EmptyState, SearchBar, Sheet, Skeleton } from '../../components/ui';
import { useContactsInfiniteQuery } from '../../features/contacts/contactsApi';
import type { Contact } from '../../features/contacts/contactsApi';
import { useCatalogueItemsQuery, useQuoteCustomersInfiniteQuery } from '../../features/quotes/quotesApi';
import type { CatalogueItem, QuoteCustomer } from '../../features/quotes/quotesApi';
import { useDebounced } from '../../hooks/useDebounced';
import { usePagedList } from '../../hooks/usePagedList';
import { colors, vs } from '../../theme';

/*
 * The pickers of the "Raise a request" form. Each one searches on the server, so it finds a
 * row wherever it is in the list:
 *   EdosTestSheet        a test already in eDOS (the live catalogue)
 *   DoctorSheet          a doctor from the contacts of the person's leads and accounts
 *   CustomerAccountSheet a lead or account from the pipeline
 * Picking is a shortcut: every field it fills can still be typed by hand.
 */

type SheetProps<Row> = { visible: boolean; onClose: () => void; onPick: (row: Row) => void };

function Row({ title, sub, first, onPress }: { title: string; sub: string; first: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.row, !first && styles.line]}>
      <AppText bold sm>
        {title}
      </AppText>
      {!!sub && (
        <AppText sm muted>
          {sub}
        </AppText>
      )}
    </Pressable>
  );
}

/** A test, profile or package that is already in eDOS. Type at least 2 letters. */
export function EdosTestSheet({ visible, onClose, onPick }: SheetProps<CatalogueItem>) {
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), 400);
  const ready = search.length >= 2;
  const { data, isFetching, isError } = useCatalogueItemsQuery({ search }, { skip: !visible || !ready });
  const items = ready && data ? data.items : [];

  return (
    <Sheet visible={visible} onClose={onClose} title="Find the test in eDOS">
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search test name or code" />
      {!ready ? (
        <EmptyState text="Type at least 2 letters of the test name or its code." />
      ) : isFetching && !items.length ? (
        <Skeleton kind="rows" count={5} />
      ) : isError ? (
        <EmptyState text="The eDOS list could not be loaded. You can type the code yourself." />
      ) : items.length ? (
        items.map((item, index) => (
          <Row
            key={item.code}
            first={index === 0}
            title={item.name}
            sub={[item.code, item.kind, item.department, item.mrp != null ? 'MRP ₹' + item.mrp.toLocaleString('en-IN') : ''].filter(Boolean).join(' · ')}
            onPress={() => {
              onPick(item);
              onClose();
            }}
          />
        ))
      ) : (
        <EmptyState text="No test in eDOS matches. If it is new, choose “New — not in eDOS”." />
      )}
      {!!data && ready && data.meta.has_more && (
        <AppText sm muted style={styles.more}>
          {`Showing the first ${items.length} of ${data.meta.total}. Type more to narrow it down.`}
        </AppText>
      )}
    </Sheet>
  );
}

/** A doctor from the contacts of the leads and accounts this person may see. */
export function DoctorSheet({ visible, onClose, onPick }: SheetProps<Contact>) {
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<Contact>(useContactsInfiniteQuery as any, { per_page: 20, search }, { skip: !visible });

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose from your contacts">
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search doctor or business" />
      {list.isLoading ? (
        <Skeleton kind="rows" count={5} />
      ) : list.rows.length ? (
        list.rows.map((contact, index) => (
          <Row
            key={contact.id}
            first={index === 0}
            title={[contact.sal, contact.name].filter(Boolean).join(' ')}
            sub={[contact.biz, contact.des || contact.dep].filter(Boolean).join(' · ')}
            onPress={() => {
              onPick(contact);
              onClose();
            }}
          />
        ))
      ) : (
        <EmptyState text={search ? 'No contact matches. You can type the doctor yourself.' : 'You have no contacts yet. Type the doctor yourself.'} />
      )}
      {list.hasMore && (
        <View style={styles.more}>
          <Button small variant="outline" title="Show more" loading={list.isLoadingMore} onPress={list.loadMore} />
        </View>
      )}
    </Sheet>
  );
}

/** A lead or account from the pipeline, for the doctor's customer account. */
export function CustomerAccountSheet({ visible, onClose, onPick }: SheetProps<QuoteCustomer>) {
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<QuoteCustomer>(useQuoteCustomersInfiniteQuery as any, { per_page: 20, search }, { skip: !visible });

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose the customer account">
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search business name or code" />
      {list.isLoading ? (
        <Skeleton kind="rows" count={5} />
      ) : list.rows.length ? (
        list.rows.map((customer, index) => (
          <Row
            key={customer.lead}
            first={index === 0}
            title={customer.name}
            sub={[customer.is_account ? 'Account' : 'Lead', customer.code, customer.place].filter(Boolean).join(' · ')}
            onPress={() => {
              onPick(customer);
              onClose();
            }}
          />
        ))
      ) : (
        <EmptyState text={search ? 'No lead or account matches. You can type the name yourself.' : 'You have no leads or accounts yet.'} />
      )}
      {list.hasMore && (
        <View style={styles.more}>
          <Button small variant="outline" title="Show more" loading={list.isLoadingMore} onPress={list.loadMore} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: vs(10) },
  line: { borderTopWidth: 1, borderColor: colors.line },
  more: { marginTop: vs(8) },
});
