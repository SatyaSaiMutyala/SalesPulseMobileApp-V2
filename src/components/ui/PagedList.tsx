import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  RefreshControl,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import type {PagedList as PagedListState} from '../../hooks/usePagedList';
import {colors, ms, vs} from '../../theme';
import {AppText} from './AppText';
import {Button} from './Button';
import {EmptyState} from './EmptyState';
import {Icon} from './Icon';
import {Skeleton} from './Skeleton';

type Props<Row> = {
  /** From `usePagedList(...)`. */
  list: PagedListState<Row>;
  renderItem: ListRenderItem<Row>;
  keyExtractor: (row: Row, index: number) => string;
  /** Shown when the server has no rows for this search. */
  emptyText?: string;
  /** Anything above the rows that should scroll with them (search box, tabs). */
  header?: React.ReactElement | null;
  contentContainerStyle?: StyleProp<ViewStyle>;
};

/**
 * A list fed by a paged API: first-load spinner, more rows as you scroll,
 * pull to refresh, an empty message, and an error with "Try again".
 */
export function PagedList<Row>({
  list,
  renderItem,
  keyExtractor,
  emptyText = 'Nothing here yet.',
  header,
  contentContainerStyle,
}: Props<Row>) {
  const {rows, isLoading, isLoadingMore, isRefreshing, error, loadMore, refresh} = list;

  const empty = isLoading ? (
    <Skeleton kind="cards" />
  ) : error ? (
    <View style={styles.center}>
      <Icon name="cloud-offline-outline" size={34} color={colors.mute} />
      <AppText bold style={styles.errorTitle}>
        {error.message}
      </AppText>
      <View style={styles.retry}>
        <Button title="Try again" icon="refresh" small variant="outline" onPress={refresh} />
      </View>
    </View>
  ) : (
    <EmptyState text={emptyText} />
  );

  return (
    <FlatList
      data={rows}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty}
      ListFooterComponent={
        isLoadingMore ? <ActivityIndicator color={colors.green} style={styles.more} /> : undefined
      }
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.green} colors={[colors.green]} />
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      // Rows are drawn a screenful at a time, which keeps long lists smooth.
      initialNumToRender={12}
      windowSize={9}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  content: {flexGrow: 1, paddingBottom: vs(32)},
  center: {alignItems: 'center', justifyContent: 'center', paddingVertical: vs(60), gap: ms(6)},
  errorTitle: {textAlign: 'center', marginTop: vs(6), paddingHorizontal: ms(24)},
  retry: {flexDirection: 'row', width: ms(170), marginTop: vs(10)},
  more: {paddingVertical: vs(16)},
});
