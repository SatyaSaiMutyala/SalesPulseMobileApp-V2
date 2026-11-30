import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  Icon,
  Pill,
  Screen,
  SearchBar,
  Sheet,
} from '../../components/ui';
import {aiAnalysis} from '../../data';
import {colors, ms, s, vs} from '../../theme';
import {AIFilters, AIQuestion, AIResult} from './AIResult';

const TABS: any[] = aiAnalysis.TABS;

type AskedResult = {id: number; q: AIQuestion; t: any; f: AIFilters};

type QuestionCardProps = {
  question: AIQuestion;
  tab: any;
  /** Show the tab name under the question (search results span tabs). */
  showTab?: boolean;
  onAsk: (question: AIQuestion, tab: any) => void;
};

function QuestionCard({question, tab, showTab, onAsk}: QuestionCardProps) {
  return (
    <Pressable onPress={() => onAsk(question, tab)}>
      <Card style={styles.questionCard}>
        <View style={styles.questionRow}>
          <View style={styles.glyph}>
            <AppText bold>{question[3]}</AppText>
          </View>
          <View style={styles.flex}>
            <AppText bold sm>
              {question[0]}
            </AppText>
            <AppText sm muted>
              {question[1]}
            </AppText>
            {showTab && (
              <AppText sm bold color={colors.green}>
                {tab.n}
              </AppText>
            )}
          </View>
          <Icon name="arrow-forward" color={colors.green} size={18} />
        </View>
      </Card>
    </Pressable>
  );
}

/** AI Sales Analysis: pick a canned question, get a sample-data answer card. */
export default function AIScreen() {
  const navigation = useNavigation<any>();
  const [tabIndex, setTabIndex] = useState(0);
  const [filters, setFilters] = useState<AIFilters>({
    p: 'This month',
    l: 'All labs',
    m: 'Company-wide',
  });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AskedResult[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Each answer keeps a snapshot of the filters it was asked with.
  const ask = (question: AIQuestion, tab: any) =>
    setResults(list => [
      {id: Date.now() + Math.random(), q: question, t: tab, f: {...filters}},
      ...list,
    ]);

  const needle = query.trim().toLowerCase();
  const matches: {q: AIQuestion; t: any}[] | null = needle
    ? TABS.flatMap(tab =>
        tab.q
          .filter((question: AIQuestion) =>
            (question[0] + question[1] + tab.n).toLowerCase().includes(needle),
          )
          .map((question: AIQuestion) => ({q: question, t: tab})),
      )
    : null;
  const tab = TABS[tabIndex];

  return (
    <Screen
      title="AI Sales Analysis"
      subtitle="Pick a question to get the answer"
      back
      onBack={() => navigation.goBack()}>
      <Pressable onPress={() => setFiltersOpen(true)}>
        <Card style={styles.filterCard}>
          <AppText mono sm muted bold>
            FILTERS
          </AppText>
          <View style={styles.filterRow}>
            <AppText bold sm style={styles.flex}>
              {filters.p} · {filters.l} · {filters.m}
            </AppText>
            <Icon name="options" size={20} />
          </View>
        </Card>
      </Pressable>

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search all questions, e.g. pace, customers, region"
      />

      {matches ? (
        matches.length ? (
          matches.map((match, index) => (
            <QuestionCard key={index} question={match.q} tab={match.t} showTab onAsk={ask} />
          ))
        ) : (
          <EmptyState text="No questions match." />
        )
      ) : (
        <>
          <ScrollView bounces={false} overScrollMode="never"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabs}
            contentContainerStyle={styles.tabsContent}>
            {TABS.map((item, index) => (
              <Pressable
                key={item.n}
                onPress={() => setTabIndex(index)}
                style={[styles.tab, tabIndex === index && styles.tabOn]}>
                <AppText sm bold>
                  {item.n}
                  {item.crm ? ' · CRM' : ''}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
          <AppText sm muted style={styles.tabNote}>
            {tab.d}
          </AppText>
          {tab.q.map((question: AIQuestion) => (
            <QuestionCard key={question[0]} question={question} tab={tab} onAsk={ask} />
          ))}
        </>
      )}

      <View style={styles.resultsHead}>
        <AppText mono sm muted bold>
          {'RESULTS · '}
          {results.length
            ? results.length + (results.length > 1 ? ' results · newest first' : ' result')
            : 'newest first'}
        </AppText>
        {results.length > 0 && (
          <Pressable onPress={() => setResults([])}>
            <AppText sm bold color={colors.bad}>
              Clear all
            </AppText>
          </Pressable>
        )}
      </View>

      {results.length ? (
        results.map(result => (
          <Card key={result.id}>
            <View style={styles.resultHead}>
              <AppText bold style={styles.flex}>
                {result.q[0]}
              </AppText>
              <Pressable
                onPress={() =>
                  setResults(list =>
                    list.map(item =>
                      item.id === result.id ? {...item, f: {...filters}} : item,
                    ),
                  )
                }>
                <AppText sm bold color={colors.green}>
                  Re-run
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => setResults(list => list.filter(item => item.id !== result.id))}
                accessibilityLabel="Remove result">
                <Icon name="close" size={20} />
              </Pressable>
            </View>
            <View style={styles.pills}>
              {[
                result.t.n,
                // CRM tabs are not period-based.
                result.t.crm ? 'Ignores period' : result.f.p,
                result.f.l,
                result.f.m,
              ].map(label => (
                <Pill key={label} label={label} tone="neutral" />
              ))}
              <Pill label="Sample data" tone="warn" />
            </View>
            <AIResult question={result.q} filters={result.f} />
          </Card>
        ))
      ) : (
        <EmptyState text="Nothing asked yet. Tap a question above." />
      )}

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={<Button title="Done" onPress={() => setFiltersOpen(false)} />}>
        <ChoiceChips
          label="Period"
          value={filters.p}
          onChange={option => setFilters({...filters, p: option})}
          options={Object.keys(aiAnalysis.PM)}
        />
        <ChoiceChips
          label="Lab"
          value={filters.l}
          onChange={option => setFilters({...filters, l: option})}
          options={Object.keys(aiAnalysis.LM)}
        />
        <ChoiceChips
          label="Sales manager"
          value={filters.m}
          onChange={option => setFilters({...filters, m: option})}
          options={Object.keys(aiAnalysis.SM)}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  filterCard: {padding: ms(12)},
  filterRow: {flexDirection: 'row', justifyContent: 'space-between'},
  questionCard: {padding: ms(12)},
  questionRow: {flexDirection: 'row', gap: ms(10), alignItems: 'center'},
  glyph: {
    width: s(36),
    height: s(36),
    borderRadius: ms(10),
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    flexGrow: 0,
    marginBottom: vs(10),
    backgroundColor: colors.gold,
    borderRadius: ms(14),
    padding: ms(4),
  },
  tabsContent: {gap: ms(4)},
  tab: {
    paddingHorizontal: s(12),
    height: vs(36),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  tabOn: {backgroundColor: colors.white},
  tabNote: {marginBottom: vs(8)},
  resultsHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: vs(8),
    marginBottom: vs(6),
  },
  resultHead: {flexDirection: 'row', justifyContent: 'space-between', gap: ms(8)},
  pills: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(5), marginVertical: vs(8)},
});
