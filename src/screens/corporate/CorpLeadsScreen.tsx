import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  EmptyState,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  Skeleton,
  showSnack,
} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useConvertCorpLeadMutation,
  useCorpLeadOptionsQuery,
  useCorpLeadsInfiniteQuery,
  useSaveCorpLeadMutation,
} from '../../features/corporate/corpLeadsApi';
import type {CorpLead} from '../../features/corporate/corpLeadsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, ms, s, vs} from '../../theme';
import {CorpLeadCard} from './CorpLeadCard';
import {CorpLeadErrors, CorpLeadSheet} from './CorpLeadSheet';
import {applyCorpLeadOptions, blankLead, compact, LEAD_SOURCES} from './corpLeadUtils';

/** Sort chip → what the server is asked for. */
const SORTS: [string, string, string][] = [
  ['score', 'Score', '-score'],
  ['head', 'Headcount', '-head'],
  ['name', 'Name', 'name'],
];

/** Which step of the form a field is on, so a refused save opens the right one. */
const FIELD_STEP: Record<string, number> = {name: 0, gst: 0, mgr: 0, hc: 1, ehc: 1, loc: 1, arpe: 1, sites: 2, contacts: 3, st: 4, score: 4, fup: 4};

/**
 * Corporate leads: source tabs, search, sort, and a five-step add / edit form.
 *
 * Everything is on the server (features/corporate/corpLeadsApi.ts): the leads, the counts on the
 * tabs, the tiles and the form's choices. Search, source and sort are done there too.
 */
export default function CorpLeadsScreen() {
  const navigation = useNavigation<any>();
  const [source, setSource] = useState('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('score');
  const [draft, setDraft] = useState<any | null>(null);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<CorpLeadErrors>({});
  const [converting, setConverting] = useState<number | null>(null);

  const {data: options, isLoading: optionsLoading} = useCorpLeadOptionsQuery();
  if (options) {
    applyCorpLeadOptions(options);
  }
  const search = useDebounced(query.trim(), 400);
  const list = usePagedList<CorpLead>(useCorpLeadsInfiniteQuery as any, {
    per_page: 20,
    search,
    sort: SORTS.find(([key]) => key === sortBy)![2],
    filter: {source: source === 'All' ? undefined : source},
  });
  const [saveLead, {isLoading: saving}] = useSaveCorpLeadMutation();
  const [convertLead] = useConvertCorpLeadMutation();

  const counts = list.counts || {};
  const stats = list.stats || {};
  const open = stats.open || 0;

  const openForm = (lead?: any) => {
    setErrors({});
    setStep(0);
    setDraft(lead ? JSON.parse(JSON.stringify(lead)) : blankLead());
  };

  const convert = async (lead: CorpLead) => {
    setConverting(lead.id);
    try {
      const done = await convertLead(lead.id).unwrap();
      showSnack(done.message);
    } catch {
      // The snackbar has said why.
    }
    setConverting(null);
  };

  const next = () => {
    if (step === 0 && !draft.name.trim()) {
      setErrors({name: 'Employer name is required'});
    } else if (step === 0 && draft.gst && !/^[0-9A-Z]{15}$/.test(draft.gst.toUpperCase())) {
      setErrors({gst: 'GSTIN must be 15 letters and digits'});
    } else if (step === 1 && draft.ehc > draft.hc) {
      setErrors({ehc: 'Eligible lives cannot exceed total headcount'});
    } else {
      setErrors({});
      setStep(step + 1);
    }
  };

  const save = async () => {
    // The lead's own fields: its id goes in the address, and what the server works out stays there.
    const {id, ...form} = draft;
    delete form.can_convert;
    try {
      const saved = await saveLead({id, form}).unwrap();
      setDraft(null);
      showSnack(saved.message);
    } catch (reason) {
      // The snackbar has said why; the field at fault is shown on its own step.
      const field = isApiError(reason) ? Object.keys(reason.errors || {})[0] : undefined;
      if (field && isApiError(reason)) {
        setErrors({[field]: reason.errors![field][0]});
        setStep(FIELD_STEP[field] ?? step);
      }
    }
  };

  const loading = list.isLoading || optionsLoading;

  return (
    <Screen
      title="Corporate leads"
      subtitle={`${open} open leads`}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      right={
        <Pressable onPress={() => options && openForm()} accessibilityLabel="Add lead">
          <View style={styles.addBtn}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              Add lead
            </AppText>
          </View>
        </Pressable>
      }>
      <Grid>
        <Kpi label="Open leads" value={String(open)} tint={0} />
        <Kpi label="Lives in view" value={compact(stats.lives || 0)} tint={2} />
        <Kpi label="Avg score" value={String(stats.avg_score || 0)} tint={1} />
      </Grid>

      <Segmented
        value={source}
        onChange={setSource}
        options={['All', ...LEAD_SOURCES].map(option => ({
          key: option,
          label: option === 'All' ? 'All sources' : option,
          count: (option === 'All' ? counts.all : counts[option]) || 0,
        }))}
      />

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search employer or contact" />

      <View style={styles.sortRow}>
        {SORTS.map(([key, label]) => {
          const on = sortBy === key;
          return (
            <Pressable key={key} onPress={() => setSortBy(key)} style={[styles.sortChip, on && styles.sortChipOn]}>
              <AppText sm bold color={on ? colors.white : colors.ink}>
                {`Sort: ${label}`}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <Skeleton kind="cards" count={3} />
      ) : list.rows.length ? (
        list.rows.map(lead => (
          <CorpLeadCard
            key={lead.id}
            lead={lead}
            converting={converting === lead.id}
            onEdit={() => openForm(lead)}
            onConvert={() => convert(lead)}
          />
        ))
      ) : (
        <EmptyState
          text={
            open && (search || source !== 'All')
              ? 'No leads match. Try another source or clear the search.'
              : 'No corporate leads yet. Tap "Add lead" to add the first one.'
          }
        />
      )}
      {list.hasMore && <Button variant="outline" title="Show more" loading={list.isLoadingMore} onPress={list.loadMore} />}

      <CorpLeadSheet
        draft={draft}
        onChange={setDraft}
        step={step}
        errors={errors}
        onBack={() => setStep(step - 1)}
        onNext={next}
        onSave={save}
        saving={saving}
        onClose={() => setDraft(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gold,
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(12),
    gap: ms(4),
  },
  sortRow: {flexDirection: 'row', gap: ms(6), marginBottom: vs(12)},
  sortChip: {
    paddingHorizontal: s(12),
    height: vs(32),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sortChipOn: {backgroundColor: colors.green},
});
