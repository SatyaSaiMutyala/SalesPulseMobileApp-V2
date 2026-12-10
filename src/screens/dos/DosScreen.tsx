import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {DownloadError, downloadAndOpen} from '../../services/fileOpen';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  Grid,
  Icon,
  Kpi,
  Screen,
  SearchBar,
  Segmented,
  Sheet,
  Skeleton,
  showSnack,
} from '../../components/ui';
import {
  DosItem,
  DosType,
  useDosDownloadMutation,
  useDosInfiniteQuery,
  useRefreshDosMutation,
} from '../../features/dos/dosApi';
import {selectIsManagement} from '../../features/auth/authSlice';
import {useAppSelector} from '../../store/hooks';
import {useDebounced} from '../../hooks/useDebounced';
import {colors, fs, ms, s, vs} from '../../theme';

const LP_COLOR = '#1F8A5B';
const OUTHOUSE_COLOR = '#D9981F';

const TYPE_TONE: Record<DosType, [string, string]> = {
  Test: ['#E3F1EE', '#0F5A4C'],
  Profile: ['#EDE7F8', '#4A2F86'],
  Package: ['#FCEBC8', '#6B4200'],
};

const TYPES = ['All', 'Test', 'Profile', 'Package'] as const;
type TypeFilter = (typeof TYPES)[number];
type PlaceFilter = 'All' | 'LP' | 'OH';

const count = (value: number | undefined) =>
  value == null ? '…' : value.toLocaleString('en-IN');

const rupees = (value: number | null | undefined) =>
  value == null ? '—' : '₹' + Number(value).toLocaleString('en-IN');

/**
 * The TAT exactly as eDOS writes it ("Day 3, by 9 PM"). A TAT in stages ("After 24 Hours (Prelim); After 48 Hours
 * (Intermediate); ...") gets one line per stage. The outhouse day is a note under it, not added in. Sorting still
 * uses tat_days.
 */
const tatText = (item: DosItem) => {
  const stages = (item.tat || '')
    .split(';')
    .map(part => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return stages.length ? stages.join('\n') : '—';
};

/** "30 Nov, 10:05 am" */
const stamp = (iso: string | null) => {
  const date = iso ? new Date(iso) : null;
  return date && !isNaN(+date)
    ? date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : '';
};

/**
 * DOS: the directory of services (tests, profiles and packages) with method, sample, TAT and
 * prices, and which lab processes each one.
 *
 * Everything comes from the server, which reads eDOS (features/dos/dosApi.ts). Search, the
 * type tabs and the lab are applied there, over the whole DOS, not only the rows loaded.
 */
export default function DosScreen() {
  const navigation = useNavigation<any>();

  const [type, setType] = useState<TypeFilter>('All');
  const [query, setQuery] = useState('');
  const [openCode, setOpenCode] = useState<string | null>(null);
  const [labCode, setLabCode] = useState('');
  const [place, setPlace] = useState<PlaceFilter>('All');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [labSearch, setLabSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const search = useDebounced(query.trim(), 400);
  const list = useDosInfiniteQuery({
    search,
    type: type === 'All' ? undefined : type,
    lab: labCode || undefined,
    place: place === 'LP' ? 'lp' : place === 'OH' ? 'outhouse' : undefined,
  });
  const [refreshDos] = useRefreshDosMutation();
  const [makeDownload, {isLoading: preparing}] = useDosDownloadMutation();
  // The PDF coming down to the phone, after the server made the link.
  const [fetching, setFetching] = useState(false);
  const isManagement = useAppSelector(selectIsManagement);

  const first = list.data?.pages[0];
  const rows = useMemo(
    () => (list.data ? list.data.pages.flatMap(page => page.rows) : []),
    [list.data],
  );
  const counts = first?.counts;
  const labs = first?.labs || [];
  // The lab the rows on screen belong to (the one chosen, once the server has answered for it).
  const lab = first?.lab || null;
  const matched = first?.matched || null;
  const total = first?.meta.total ?? 0;
  // A person with a lab location of their own gets that lab from the server and cannot change it.
  const fixed = !!first?.lab_fixed && !!lab;
  const atLab = fixed && lab ? lab.code : labCode;
  const chosenName =
    (fixed && lab ? lab.name : labs.find(l => l.code === labCode)?.name) ||
    lab?.name ||
    '';
  const countOf = (t: TypeFilter) =>
    !counts
      ? undefined
      : t === 'All'
      ? counts.all
      : counts[t.toLowerCase() as 'test' | 'profile' | 'package'];

  const labChoices = [
    {code: '', name: 'Full DOS · no location'},
    ...labs,
  ].filter(
    l =>
      !labSearch.trim() ||
      l.name.toLowerCase().includes(labSearch.trim().toLowerCase()),
  );

  return (
    <Screen
      title="DOS"
      subtitle="Directory of services from eDOS"
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={() => {
        setRefreshing(true);
        refreshDos()
          .unwrap()
          .catch(() => {
            // The snackbar has said why.
          })
          .finally(() => setRefreshing(false));
      }}
      refreshing={refreshing}>
      <Grid>
        <Kpi
          label="Tests"
          value={count(counts?.test)}
          sub="one parameter each"
          tint={0}
        />
        <Kpi
          label="Profiles"
          value={count(counts?.profile)}
          sub="several parameters"
          tint={1}
        />
        <Kpi
          label="Packages"
          value={count(counts?.package)}
          sub="profiles and tests"
          tint={2}
        />
        <Kpi
          label="In the DOS"
          value={count(counts?.all)}
          sub="all entries"
          tint={3}
        />
      </Grid>

      <Card style={styles.labCard}>
        <AppText mono sm bold style={styles.labLabel}>
          LAB LOCATION
        </AppText>
        {fixed ? (
          <>
            <AppText bold>{chosenName}</AppText>
            <AppText sm muted style={styles.labFixedNote}>
              Your DOS is fixed to your lab location. Its LP DOS comes first,
              then its outhouse tests.
            </AppText>
          </>
        ) : (
          <>
            <Pressable
              onPress={() => {
                setLabSearch('');
                setPickerOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Lab location"
              style={styles.labPicker}>
              <AppText bold>
                {labCode ? chosenName : 'Full DOS · no location'}
              </AppText>
              <Icon name="chevron-down" size={18} color={colors.mute} />
            </Pressable>
            <AppText sm muted style={styles.labNote}>
              {labCode
                ? `Showing the LP DOS of ${chosenName} first, then its outhouse tests.`
                : 'The full DOS shows. Choose a location to see its LP DOS first, then its outhouse tests.'}
            </AppText>
          </>
        )}
        {/* Download: the DOS of the person's own lab (the server decides), else of the lab chosen. */}
        <View style={styles.download}>
          <Button
            small
            variant="outline"
            icon="download"
            title={
              fixed || labCode
                ? `Download ${chosenName || 'lab'} DOS`
                : isManagement
                ? 'Download full DOS'
                : 'Download DOS'
            }
            loading={preparing || fetching}
            disabled={!fixed && !labCode && !isManagement}
            onPress={() =>
              makeDownload(fixed ? {} : {lab: labCode || undefined})
                .unwrap()
                .then(async made => {
                  // Opens inside the app (Quick Look on iPhone, the PDF viewer on Android).
                  setFetching(true);
                  try {
                    await downloadAndOpen(made.url, made.file);
                  } catch (problem) {
                    showSnack(problem instanceof DownloadError ? problem.message : 'Could not open the DOS. Try again.');
                  } finally {
                    setFetching(false);
                  }
                })
                .catch(() => {})
            }
          />
          <AppText sm muted style={styles.downloadNote}>
            {!fixed && !labCode && !isManagement
              ? 'Choose a lab location first. The DOS is downloaded for one lab.'
              : 'A PDF with the TrustLab logo: every test with its method, sample type, TAT, MRP and L2L price' +
                (fixed || labCode ? ', and whether this lab does it or sends it out.' : '.')}
          </AppText>
        </View>
        {!!atLab && (
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, {backgroundColor: LP_COLOR}]} />
              <AppText sm>LP DOS: processed here</AppText>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, {backgroundColor: OUTHOUSE_COLOR}]}
              />
              <AppText sm>Outhouse: sent to another lab</AppText>
            </View>
          </View>
        )}
      </Card>

      {!!atLab && (
        <Segmented<PlaceFilter>
          value={place}
          onChange={setPlace}
          options={[
            {key: 'All', label: 'All', count: count(counts?.all)},
            {key: 'LP', label: 'LP DOS', count: count(lab?.lp)},
            {key: 'OH', label: 'Outhouse', count: count(lab?.outhouse)},
          ]}
        />
      )}

      <Sheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Lab location"
        footer={
          <Button
            variant="outline"
            title="Close"
            onPress={() => setPickerOpen(false)}
          />
        }>
        {labs.length > 7 && (
          <SearchBar
            value={labSearch}
            onChangeText={setLabSearch}
            placeholder="Search location"
          />
        )}
        {labChoices.map((choice, index) => {
          const selected = labCode === choice.code;
          return (
            <Pressable
              key={choice.code}
              onPress={() => {
                setLabCode(choice.code);
                setPlace('All');
                setPickerOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={'Location ' + choice.name}
              style={[styles.labRow, index > 0 && styles.labRowLine]}>
              <AppText
                bold={selected}
                color={selected ? colors.green : colors.ink}>
                {choice.name}
              </AppText>
              {selected && (
                <Icon name="checkmark" color={colors.green} size={20} />
              )}
            </Pressable>
          );
        })}
      </Sheet>

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search number, name, method or sample"
      />
      <Segmented<TypeFilter>
        value={type}
        onChange={setType}
        options={TYPES.map(t => ({
          key: t,
          label: t,
          count: count(countOf(t)),
        }))}
      />

      {list.isLoading ? (
        <Skeleton kind="cards" count={4} />
      ) : (
        <>
          <AppText sm muted style={styles.showing}>
            {`Showing ${rows.length.toLocaleString(
              'en-IN',
            )} of ${total.toLocaleString('en-IN')}` +
              (counts && total !== counts.all
                ? ` matching (${counts.all.toLocaleString('en-IN')} in the DOS)`
                : '') +
              (lab && matched
                ? ` · ${matched.lp} LP DOS, ${matched.outhouse} outhouse`
                : '')}
          </AppText>

          {rows.length ? (
            rows.map((item, index) => {
              const open = openCode === item.code;
              const local = lab ? !!item.local : null;
              const startsGroup =
                !!lab && (index === 0 || !!rows[index - 1].local !== local);
              const extra = item.extra_days || 0;
              const tiles: [string, string, string, string, string, string][] =
                [
                  [
                    'TAT',
                    tatText(item),
                    '#E8EEF8',
                    '#2457A6',
                    '#16336B',
                    extra > 0 ? '+1 day outhouse' : '',
                  ],
                  [
                    'MRP',
                    rupees(item.mrp),
                    '#FDF1E2',
                    '#C97A12',
                    '#6B4200',
                    '',
                  ],
                  [
                    'L2L PRICE',
                    rupees(item.l2l),
                    '#E6F2EC',
                    '#1F6B4A',
                    '#0F4A2C',
                    '',
                  ],
                ];
              return (
                <React.Fragment key={item.code}>
                  {startsGroup && lab && (
                    <View
                      style={[
                        styles.group,
                        {backgroundColor: local ? LP_COLOR : OUTHOUSE_COLOR},
                        index > 0 && styles.groupGap,
                      ]}>
                      <AppText bold color={local ? '#fff' : '#2B1D00'}>
                        {(local ? 'LP DOS' : 'OUTHOUSE TESTS') +
                          (matched
                            ? ' · ' + (local ? matched.lp : matched.outhouse)
                            : '')}
                      </AppText>
                      <AppText sm color={local ? '#E3F5EB' : '#4A3200'}>
                        {local
                          ? 'Processed at ' + lab.name
                          : 'Sent from ' +
                            lab.name +
                            ' to another TrustLab lab'}
                      </AppText>
                    </View>
                  )}
                  <Card
                    style={[
                      styles.item,
                      !!lab && (local ? styles.itemLocal : styles.itemOuthouse),
                    ]}
                    onPress={() => setOpenCode(open ? null : item.code)}>
                    <View style={styles.itemHead}>
                      <View style={styles.flex}>
                        <AppText mono sm bold color={colors.green}>
                          {item.code}
                        </AppText>
                        <AppText bold style={styles.itemName}>
                          {item.name}
                        </AppText>
                      </View>
                      <View
                        style={[
                          styles.typeTag,
                          {backgroundColor: TYPE_TONE[item.type][0]},
                        ]}>
                        <AppText
                          sm
                          bold
                          color={TYPE_TONE[item.type][1]}
                          style={styles.tagText}>
                          {item.type}
                        </AppText>
                      </View>
                    </View>

                    <View style={styles.facts}>
                      <AppText sm>
                        <AppText sm muted>
                          {'Method  '}
                        </AppText>
                        {item.method || '—'}
                      </AppText>
                      <AppText sm>
                        <AppText sm muted>
                          {'Sample  '}
                        </AppText>
                        {item.sample_type || '—'}
                      </AppText>
                      {open && (
                        <AppText sm>
                          <AppText sm muted>
                            {'Department  '}
                          </AppText>
                          {item.department || '—'}
                        </AppText>
                      )}
                    </View>

                    {!!lab && (
                      <View
                        style={[
                          styles.placeTag,
                          local ? styles.placeLocal : styles.placeOuthouse,
                        ]}>
                        <AppText
                          sm
                          bold
                          color={local ? '#fff' : '#6B4200'}
                          style={styles.tagText}>
                          {local
                            ? 'LP · ' + lab.name
                            : 'Outhouse → ' +
                              (item.sent_to || 'another TrustLab lab')}
                        </AppText>
                      </View>
                    )}

                    <View style={styles.tiles}>
                      {tiles.map(([label, value, bg, accent, ink, note]) => (
                        <View
                          key={label}
                          accessibilityLabel={label + ' ' + value}
                          style={[
                            styles.tile,
                            // The TAT is a few words ("Same day, by 9 PM"), so its tile is a little wider.
                            label === 'TAT' && styles.tatTile,
                            {backgroundColor: bg, borderColor: accent},
                          ]}>
                          <AppText
                            mono
                            sm
                            bold
                            color={accent}
                            style={styles.tileLabel}>
                            {label}
                          </AppText>
                          <AppText
                            bold
                            color={ink}
                            style={[
                              styles.tileValue,
                              label === 'TAT' &&
                                (value.includes('\n') ? styles.tatStages : styles.tatValue),
                            ]}>
                            {value}
                          </AppText>
                          {!!note && (
                            <AppText sm color="#6B4200" style={styles.tileNote}>
                              {note}
                            </AppText>
                          )}
                        </View>
                      ))}
                    </View>
                  </Card>
                </React.Fragment>
              );
            })
          ) : (
            <Card style={styles.empty}>
              {counts && counts.all > 0 ? (
                <>
                  <AppText bold>Nothing in the DOS matches</AppText>
                  <AppText sm muted style={styles.emptyNote}>
                    Try a different word, or clear the filter.
                  </AppText>
                </>
              ) : (
                <>
                  <AppText bold>The DOS could not be loaded</AppText>
                  <AppText sm muted style={styles.emptyNote}>
                    Pull down to try again.
                  </AppText>
                </>
              )}
            </Card>
          )}

          {list.hasNextPage && (
            <Button
              variant="outline"
              title="Show more"
              loading={list.isFetchingNextPage}
              onPress={() => list.fetchNextPage()}
            />
          )}

          {!!first && (
            <View
              style={[
                styles.source,
                first.source !== 'edos' && styles.sourceWarn,
              ]}>
              <AppText
                sm
                color={first.source === 'edos' ? colors.mute : '#7A4800'}>
                {first.source === 'edos'
                  ? 'Live from eDOS' +
                    (stamp(first.fetched_at)
                      ? ', fetched ' + stamp(first.fetched_at)
                      : '') +
                    '. Which lab processes what comes from eDOS locations.'
                  : 'eDOS could not be reached, so this is the price master: no MRP, TAT or processing labs.'}
              </AppText>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  labCard: {padding: ms(12)},
  labLabel: {marginBottom: vs(6)},
  download: {marginTop: vs(12), gap: vs(6)},
  downloadNote: {lineHeight: fs(17)},
  labPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: vs(48),
    paddingHorizontal: s(14),
    borderRadius: ms(12),
    borderWidth: 1.5,
    borderColor: '#C9C2AC',
    backgroundColor: colors.white,
  },
  labNote: {marginTop: vs(8)},
  labFixedNote: {marginTop: vs(2)},
  legend: {
    flexDirection: 'row',
    gap: ms(14),
    marginTop: vs(10),
    flexWrap: 'wrap',
  },
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: ms(6)},
  legendDot: {width: ms(14), height: ms(14), borderRadius: 4},
  labRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: vs(52),
    paddingHorizontal: s(6),
    borderColor: colors.line,
  },
  labRowLine: {borderTopWidth: 1},
  showing: {marginBottom: vs(8)},
  group: {
    borderRadius: ms(10),
    paddingHorizontal: s(12),
    paddingVertical: vs(8),
    marginBottom: vs(8),
  },
  groupGap: {marginTop: vs(6)},
  item: {padding: ms(14)},
  itemLocal: {
    borderLeftWidth: 6,
    borderLeftColor: LP_COLOR,
    backgroundColor: '#F1F9F4',
  },
  itemOuthouse: {
    borderLeftWidth: 6,
    borderLeftColor: OUTHOUSE_COLOR,
    backgroundColor: '#FFF8E8',
  },
  placeLocal: {backgroundColor: LP_COLOR},
  placeOuthouse: {
    backgroundColor: '#FCEBC8',
    borderWidth: 1,
    borderColor: OUTHOUSE_COLOR,
  },
  itemHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: ms(10),
  },
  itemName: {fontSize: fs(16), marginTop: 1},
  typeTag: {
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
    borderRadius: ms(8),
  },
  tagText: {fontSize: fs(11.5)},
  facts: {marginTop: vs(8), gap: vs(3)},
  placeTag: {
    alignSelf: 'flex-start',
    marginTop: vs(8),
    borderRadius: ms(8),
    paddingHorizontal: s(8),
    paddingVertical: vs(3),
  },
  tiles: {flexDirection: 'row', gap: ms(8), marginTop: vs(12)},
  tile: {
    flex: 1,
    borderRadius: ms(12),
    borderTopWidth: 4,
    paddingHorizontal: s(10),
    paddingTop: vs(8),
    paddingBottom: vs(9),
    minHeight: vs(66),
  },
  tileLabel: {fontSize: fs(10.5), letterSpacing: 0.6},
  tileValue: {fontSize: fs(16.5), marginTop: vs(2)},
  tatTile: {flex: 1.45},
  // The full eDOS text wraps inside the tile; a TAT in stages is a line per stage, smaller.
  tatValue: {fontSize: fs(14), lineHeight: fs(18)},
  tatStages: {fontSize: fs(11.5), lineHeight: fs(15)},
  tileNote: {fontSize: fs(10.5), lineHeight: fs(13)},
  empty: {alignItems: 'center', padding: ms(24)},
  emptyNote: {textAlign: 'center', marginTop: vs(4)},
  source: {marginTop: vs(10)},
  sourceWarn: {
    backgroundColor: '#FFF3D6',
    borderRadius: ms(12),
    padding: ms(12),
  },
});
