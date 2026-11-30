import React, {useMemo, useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  DateField,
  Icon,
  Screen,
  SelectField,
  Sheet,
  showSnack,
  Skeleton,
} from '../../components/ui';
import type {SelectOption} from '../../components/ui';
import {useDcrAttendanceInfiniteQuery, useDcrDaysQuery} from '../../features/dcr/dcrApi';
import type {DcrReport, DcrStats} from '../../features/dcr/dcrApi';
import {useTourPeopleQuery} from '../../features/tour/tourApi';
import {usePagedList} from '../../hooks/usePagedList';
import {colors, fs, ms, s, vs} from '../../theme';
import {todayISO} from '../../utils/dates';
import {CheckInSheet} from './CheckInSheet';
import {DcrCard} from './DcrCard';
import {KpiTile} from './KpiTile';
import {AttendanceRow, CheckInTile, MONTHS, WEEKDAYS, buildCsv, isoDate, toRow} from './helpers';

const PAGE_SIZE = 10;
const NO_STATS: DcrStats = {reports: 0, employees: 0, calls: 0, busiest: 0, look: 0, checkins: 0, photos: 0, duplicates: 0};
const NO_DAYS: Record<string, number> = {};

/**
 * DCR Attendance: register of every field visit, day by day.
 * Attendance is not entered anywhere: it is the check-ins of the Daily Call Reports,
 * read from the server with the filters run there.
 */
export default function AttendanceScreen() {
  const navigation = useNavigation<any>();
  const today = todayISO();

  const [month, setMonth] = useState(() => new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, 1));
  const [day, setDay] = useState('');
  const [employee, setEmployee] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<{dcr: AttendanceRow; checkIn: CheckInTile} | null>(null);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const list = usePagedList<DcrReport>(useDcrAttendanceInfiniteQuery as any, {
    per_page: PAGE_SIZE,
    filter: {
      employee: employee || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      day: day || undefined,
      duplicates: onlyFlagged ? 1 : undefined,
    },
  });
  // The badge on each day counts that day's reports for the employee chosen, whatever the dates.
  const {data: dayCounts = NO_DAYS} = useDcrDaysQuery({
    month: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
    employee: employee || undefined,
  });
  const {data: people = []} = useTourPeopleQuery();

  const shown = useMemo(() => list.rows.map(toRow), [list.rows]);
  const stats = (list.stats as DcrStats | undefined) || NO_STATS;
  const left = Math.max(0, list.total - shown.length);
  const activeFilters = [employee, fromDate || toDate].filter(Boolean).length;

  const employeeOptions: SelectOption[] = people.map(person => ({
    label: person.name,
    value: person.code || person.name,
    note: [person.code, person.role].filter(Boolean).join(' · ') || undefined,
  }));

  const exportCsv = () => {
    if (!shown.length) {
      showSnack('Nothing to export in this view.', 'error');
      return;
    }
    Share.share({message: buildCsv(shown), title: 'dcr-attendance.csv'})
      .then(() => showSnack(left ? `Exported the ${shown.length} DCRs loaded so far.` : 'CSV exported'))
      .catch(() => showSnack('The CSV could not be shared.', 'error'));
  };

  const resetFilters = () => {
    setEmployee('');
    setFromDate('');
    setToDate('');
    setDay('');
    setOnlyFlagged(false);
  };

  return (
    <Screen
      title="DCR Attendance"
      subtitle="Register of every field visit, day by day"
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={list.refresh}
      refreshing={list.isRefreshing}
      onBack={() => navigation.goBack()}>
      <View style={styles.tiles}>
        <KpiTile
          label="DCRs shown"
          value={list.isLoading ? '…' : String(stats.reports)}
          sub={stats.employees + ' employees'}
        />
        <KpiTile
          label="Check-ins"
          value={String(stats.checkins)}
          sub="geo-tagged field visits"
        />
        <KpiTile label="Photos" value={String(stats.photos)} sub="captured at check-in" />
        <KpiTile
          hot
          on={onlyFlagged}
          label="Needs a look"
          value={String(stats.duplicates)}
          sub={
            onlyFlagged
              ? 'showing only these, tap to clear'
              : 'DCRs with duplicate check-ins'
          }
          onPress={() => setOnlyFlagged(!onlyFlagged)}
        />
      </View>

      <View style={styles.toolbar}>
        <Button
          small
          variant="outline"
          icon="options"
          title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
          onPress={() => setFiltersOpen(true)}
        />
        <Button small variant="outline" icon="download" title="Export CSV" onPress={exportCsv} />
      </View>

      <View style={styles.monthRow}>
        <Pressable
          onPress={() => setMonth(new Date(year, monthIndex - 1, 1))}
          hitSlop={10}
          accessibilityLabel="Previous month"
          style={styles.monthBtn}>
          <Icon name="chevron-back" size={20} />
        </Pressable>
        <AppText bold style={styles.monthLabel}>
          {MONTHS[monthIndex] + ' ' + year}
        </AppText>
        <Pressable
          onPress={() => setMonth(new Date(year, monthIndex + 1, 1))}
          hitSlop={10}
          accessibilityLabel="Next month"
          style={styles.monthBtn}>
          <Icon name="chevron-forward" size={20} />
        </Pressable>
        <View style={styles.flex} />
        <Pressable
          onPress={() => {
            setMonth(new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, 1));
            setDay(today);
          }}
          style={styles.todayBtn}>
          <AppText sm bold color={colors.green}>
            Today
          </AppText>
        </Pressable>
      </View>

      <ScrollView bounces={false} overScrollMode="never"
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.days}
        contentContainerStyle={styles.daysContent}>
        {Array.from({length: daysInMonth}, (_, index) => {
          const date = new Date(year, monthIndex, index + 1);
          const iso = isoDate(date);
          const count = dayCounts[iso] || 0;
          const active = iso === day;
          const isToday = iso === today;
          return (
            <Pressable
              key={iso}
              onPress={() => setDay(active ? '' : iso)}
              accessibilityLabel={`${index + 1} ${MONTHS[monthIndex]}${
                count ? ', ' + count + ' reports' : ''
              }`}
              style={[
                styles.day,
                {
                  backgroundColor: active ? colors.green : count ? '#EAF4EE' : colors.white,
                  borderWidth: isToday ? 2 : 1.5,
                  borderColor: isToday ? colors.gold : active ? colors.green : colors.line,
                },
              ]}>
              <AppText
                sm
                muted
                color={active ? colors.white : colors.mute}
                style={styles.tiny}>
                {WEEKDAYS[date.getDay()]}
              </AppText>
              <AppText bold color={active ? colors.white : colors.ink}>
                {index + 1}
              </AppText>
              {count > 0 && (
                <View style={styles.badge}>
                  <AppText sm bold color={colors.goldInk} style={styles.tiny}>
                    {count}
                  </AppText>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {list.isLoading ? (
        <Skeleton kind="day" count={2} />
      ) : shown.length ? (
        shown.map(dcr => (
          <DcrCard
            key={dcr.id}
            dcr={dcr}
            onOpenCheckIn={(openedDcr, checkIn) => setSelected({dcr: openedDcr, checkIn})}
          />
        ))
      ) : list.error ? (
        <Card style={styles.empty}>
          <AppText bold>{list.error.message}</AppText>
          <View style={styles.more}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={list.refresh} />
          </View>
        </Card>
      ) : (
        <Card style={styles.empty}>
          <AppText bold>No attendance records.</AppText>
          <AppText sm muted>
            Pick another day or clear the filters.
          </AppText>
        </Card>
      )}
      {left > 0 && (
        <View style={styles.more}>
          <Button
            variant="outline"
            title={list.isLoadingMore ? 'Loading…' : `Show more (${left.toLocaleString('en-IN')} left)`}
            disabled={list.isLoadingMore}
            onPress={list.loadMore}
          />
        </View>
      )}
      {shown.length > 0 && (
        <AppText sm muted style={styles.showing}>
          {`Showing ${shown.length} of ${list.total} DCRs.`}
        </AppText>
      )}

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            <Button variant="outline" title="Reset" onPress={resetFilters} />
            <Button title="Apply" onPress={() => setFiltersOpen(false)} />
          </>
        }>
        {employeeOptions.length > 1 && (
          <SelectField
            label="Employee"
            value={employee}
            options={employeeOptions}
            onChange={value => {
              setEmployee(value);
              setDay('');
            }}
            placeholder="All employees"
          />
        )}
        <View style={styles.dates}>
          <View style={styles.flex}>
            <DateField
              label="From date"
              value={fromDate}
              max={toDate || undefined}
              onChange={date => {
                setFromDate(date);
                setDay('');
              }}
              placeholder="Any date"
            />
          </View>
          <View style={styles.flex}>
            <DateField
              label="To date"
              value={toDate}
              min={fromDate || undefined}
              onChange={date => {
                setToDate(date);
                setDay('');
              }}
              placeholder="Any date"
            />
          </View>
        </View>
      </Sheet>

      <CheckInSheet selected={selected} onClose={() => setSelected(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  intro: {marginBottom: vs(10)},
  gap: {height: vs(12)},
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {padding: ms(12)},
  filterTitle: {fontSize: fs(14), marginBottom: vs(6)},
  employees: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(12),
  },
  employeeChip: {
    paddingHorizontal: s(12),
    height: vs(38),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  dates: {flexDirection: 'row', gap: ms(10)},
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    marginBottom: vs(8),
  },
  monthBtn: {
    width: s(38),
    height: s(38),
    borderRadius: ms(10),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {fontSize: fs(18)},
  todayBtn: {
    paddingHorizontal: s(14),
    height: vs(36),
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: colors.green,
    justifyContent: 'center',
  },
  days: {flexGrow: 0, marginBottom: vs(12)},
  daysContent: {gap: ms(6), paddingTop: vs(6)},
  day: {
    width: s(48),
    height: vs(60),
    borderRadius: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tiny: {fontSize: fs(10.5)},
  badge: {
    position: 'absolute',
    top: vs(-6),
    right: s(-4),
    minWidth: s(18),
    height: s(18),
    borderRadius: 99,
    paddingHorizontal: s(4),
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {alignItems: 'center', padding: ms(26), gap: ms(6)},
  toolbar: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  more: {flexDirection: 'row', marginTop: vs(4)},
  showing: {marginTop: vs(6), textAlign: 'center'},
});
