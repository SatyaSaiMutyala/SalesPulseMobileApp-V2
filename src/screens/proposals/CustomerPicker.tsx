import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {
  AppText,
  Button,
  EmptyState,
  SearchBar,
  Sheet,
  Skeleton,
} from '../../components/ui';
import {useProposalCustomersInfiniteQuery} from '../../features/proposals/proposalsApi';
import type {ProposalCustomer} from '../../features/proposals/proposalsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, vs} from '../../theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  onPick: (customer: ProposalCustomer) => void;
};

/** Picks the business a proposal is for, from the pipeline contacts the person may see (searched on the server). */
export function CustomerPicker({visible, onClose, onPick}: Props) {
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<ProposalCustomer>(
    useProposalCustomersInfiniteQuery as any,
    {per_page: 20, search},
    {skip: !visible},
  );

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose the customer">
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search business or contact"
      />
      {list.isLoading ? (
        <Skeleton kind="rows" count={5} />
      ) : list.rows.length ? (
        list.rows.map((customer, index) => (
          <Pressable
            key={customer.id}
            onPress={() => {
              onPick(customer);
              onClose();
            }}
            style={[styles.row, index > 0 && styles.line]}>
            <AppText bold sm>
              {customer.org}
            </AppText>
            <AppText sm muted>
              {[customer.att, customer.des, customer.src]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          </Pressable>
        ))
      ) : (
        <EmptyState
          text={
            search
              ? 'No customer matches. You can also type the organisation yourself.'
              : 'No customers in your pipeline yet. Type the organisation yourself.'
          }
        />
      )}
      {list.hasMore && (
        <View style={styles.more}>
          <Button
            small
            variant="outline"
            title="Show more"
            loading={list.isLoadingMore}
            onPress={list.loadMore}
          />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {paddingVertical: vs(10)},
  line: {borderTopWidth: 1, borderColor: colors.line},
  more: {marginTop: vs(8)},
});
