import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  EmptyState,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  useToast,
} from '../../components/ui';
import {corporateLeads} from '../../data';
import {colors, ms, s, vs} from '../../theme';
import {CorpLeadCard} from './CorpLeadCard';
import {CorpLeadErrors, CorpLeadSheet} from './CorpLeadSheet';
import {
  blankLead,
  compact,
  LEAD_SOURCES,
  primaryContact,
} from './corpLeadUtils';

const SORTS: [string, string][] = [
  ['score', 'Score'],
  ['head', 'Headcount'],
  ['name', 'Name'],
];

/** Corporate leads: source tabs, search, sort, and a five-step add / edit wizard. */
export default function CorpLeadsScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const [leads, setLeads] = useState<any[]>(() => corporateLeads);
  const [source, setSource] = useState('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('score');
  const [draft, setDraft] = useState<any | null>(null);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<CorpLeadErrors>({});

  const needle = query.trim().toLowerCase();
  const visible = leads
    .filter(
      lead =>
        (source === 'All' || lead.src === source) &&
        (!needle ||
          (lead.name + ' ' + primaryContact(lead).name)
            .toLowerCase()
            .includes(needle)),
    )
    .sort((a, b) =>
      sortBy === 'score'
        ? b.score - a.score
        : sortBy === 'head'
        ? b.hc - a.hc
        : a.name.localeCompare(b.name),
    );

  const openForm = (lead?: any) => {
    setErrors({});
    setStep(0);
    setDraft(lead ? JSON.parse(JSON.stringify(lead)) : blankLead());
  };

  const convert = (lead: any) => {
    setLeads(list => list.filter(item => item.id !== lead.id));
    toast(lead.name + ' moved to Opportunities');
  };

  const next = () => {
    if (step === 0 && !draft.name.trim()) {
      setErrors({name: 'Employer name is required'});
    } else if (
      step === 0 &&
      draft.gst &&
      !/^[0-9A-Z]{15}$/.test(draft.gst.toUpperCase())
    ) {
      setErrors({gst: 'GSTIN must be 15 characters'});
    } else if (step === 1 && draft.ehc > draft.hc) {
      setErrors({ehc: 'Eligible lives cannot exceed total headcount'});
    } else {
      setErrors({});
      setStep(step + 1);
    }
  };

  const save = () => {
    setLeads(list =>
      draft.id
        ? list.map(lead => (lead.id === draft.id ? draft : lead))
        : [
            {
              ...draft,
              id: Math.max(0, ...list.map(lead => lead.id)) + 1,
              name: draft.name.trim(),
            },
            ...list,
          ],
    );
    setDraft(null);
    toast('Lead saved');
  };

  return (
    <Screen
      title="Corporate leads"
      subtitle={`${leads.length} open leads`}
      back
      onBack={() => navigation.goBack()}
      right={
        <Pressable onPress={() => openForm()} accessibilityLabel="Add lead">
          <View style={styles.addBtn}>
            <Icon name="add" size={18} color={colors.goldInk} />
            <AppText sm bold color={colors.goldInk}>
              Add lead
            </AppText>
          </View>
        </Pressable>
      }>
      <Grid>
        <Kpi label="Open leads" value={String(leads.length)} tint={0} />
        <Kpi
          label="Lives in view"
          value={compact(leads.reduce((sum, lead) => sum + lead.hc, 0))}
          tint={2}
        />
        <Kpi
          label="Avg score"
          value={String(
            leads.length
              ? Math.round(
                  leads.reduce((sum, lead) => sum + lead.score, 0) /
                    leads.length,
                )
              : 0,
          )}
          tint={1}
        />
      </Grid>

      <Segmented
        value={source}
        onChange={setSource}
        options={['All', ...LEAD_SOURCES].map(option => ({
          key: option,
          label: option === 'All' ? 'All sources' : option,
          count:
            option === 'All'
              ? leads.length
              : leads.filter(lead => lead.src === option).length,
        }))}
      />

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search employer or contact"
      />

      <View style={styles.sortRow}>
        {SORTS.map(([key, label]) => {
          const on = sortBy === key;
          return (
            <Pressable
              key={key}
              onPress={() => setSortBy(key)}
              style={[styles.sortChip, on && styles.sortChipOn]}>
              <AppText sm bold color={on ? colors.white : colors.ink}>
                Sort: {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {visible.length ? (
        visible.map(lead => (
          <CorpLeadCard
            key={lead.id}
            lead={lead}
            onEdit={() => openForm(lead)}
            onConvert={() => convert(lead)}
          />
        ))
      ) : (
        <EmptyState text="No leads match. Try another source or clear the search." />
      )}

      <CorpLeadSheet
        draft={draft}
        onChange={setDraft}
        step={step}
        errors={errors}
        onBack={() => setStep(step - 1)}
        onNext={next}
        onSave={save}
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
