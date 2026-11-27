import React, {useMemo, useState} from 'react';
import {Pressable, ScrollView, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Field, Icon, Screen, useToast} from '../../components/ui';
import {attendance} from '../../data';
import {useAppStore} from '../../store/AppStore';
import {colors, fs, ms, s, vs} from '../../theme';
import {CheckInSheet} from './CheckInSheet';
import {DcrCard} from './DcrCard';
import {KpiTile} from './KpiTile';
import {
  MONTHS,
  TODAY,
  WEEKDAYS,
  buildCsv,
  duplicateIndexes,
  isDateOrEmpty,
  isoDate,
  liveDcrs,
} from './helpers';

/** DCR Attendance: register of every field visit, day by day. */
export default function AttendanceScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const {visits} = useAppStore();

  // Live field visits come first, then the seeded register.
  const allDcrs: any[] = useMemo(() => [...liveDcrs(visits), ...attendance], [visits]);
  const employees: string[] = [...new Set(allDcrs.map(dcr => dcr.emp))];

  const [month, setMonth] = useState(new Date(2026, 10, 1));
  const [day, setDay] = useState('');
  const [employee, setEmployee] = useState('');
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [selected, setSelected] = useState<{dcr: any; checkIn: any} | null>(null);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  // A half-typed date is ignored rather than applied.
  const from = isDateOrEmpty(fromText) ? fromText : '';
  const to = isDateOrEmpty(toText) ? toText : '';

  const filtered = allDcrs
    .filter(
      dcr =>
        !(
          (employee && dcr.emp !== employee) ||
          (from && !(dcr.date >= from)) ||
          (to && !(dcr.date <= to)) ||
          (day && dcr.date !== day)
        ),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const shown = onlyFlagged
    ? filtered.filter(dcr => duplicateIndexes(dcr).size)
    : filtered;

  const checkInCount = filtered.reduce((sum, dcr) => sum + dcr.ci.length, 0);
  const photoCount = filtered.reduce(
    (sum, dcr) => sum + dcr.ci.filter((checkIn: any) => !checkIn.partial).length,
    0,
  );
  const flaggedCount = filtered.filter(dcr => duplicateIndexes(dcr).size).length;

  const exportCsv = () => {
    Share.share({message: buildCsv(filtered), title: 'dcr-attendance.csv'})
      .then(() => toast('CSV exported'))
      .catch(() => toast('CSV exported'));
  };

  const resetFilters = () => {
    setEmployee('');
    setFromText('');
    setToText('');
    setDay('');
    setOnlyFlagged(false);
  };

  return (
    <Screen
      title="DCR Attendance"
      subtitle="Register of every field visit, day by day"
      back
      onBack={() => navigation.goBack()}>
      <AppText sm muted style={styles.intro}>
        Geo-tagged field check-ins and check-outs: photos, times and locations for each
        daily call report.
      </AppText>
      <Button variant="outline" icon="download" title="Export CSV" onPress={exportCsv} />
      <View style={styles.gap} />

      <View style={styles.tiles}>
        <KpiTile
          label="DCRs shown"
          value={String(filtered.length)}
          sub={new Set(filtered.map(dcr => dcr.emp)).size + ' employees'}
        />
        <KpiTile
          label="Check-ins"
          value={String(checkInCount)}
          sub="geo-tagged field visits"
        />
        <KpiTile label="Photos" value={String(photoCount)} sub="captured at check-in" />
        <KpiTile
          hot
          on={onlyFlagged}
          label="Needs a look"
          value={String(flaggedCount)}
          sub={
            onlyFlagged
              ? 'showing only these, tap to clear'
              : 'DCRs with duplicate check-ins'
          }
          onPress={() => setOnlyFlagged(!onlyFlagged)}
        />
      </View>

      <Card style={styles.card}>
        <AppText bold style={styles.filterTitle}>
          Employee
        </AppText>
        <View style={styles.employees}>
          {['', ...employees].map(name => {
            const active = employee === name;
            return (
              <Pressable
                key={name}
                onPress={() => {
                  setEmployee(name);
                  setDay('');
                }}
                style={[
                  styles.employeeChip,
                  {
                    backgroundColor: active ? colors.green : colors.white,
                    borderColor: active ? colors.green : colors.fieldBorder,
                  },
                ]}>
                <AppText sm bold color={active ? colors.white : colors.ink}>
                  {name || 'All employees'}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.dates}>
          <View style={styles.flex}>
            <Field
              label="From date"
              value={fromText}
              onChangeText={text => {
                setFromText(text);
                setDay('');
              }}
              placeholder="YYYY-MM-DD"
              error={isDateOrEmpty(fromText) ? undefined : 'Use YYYY-MM-DD'}
            />
          </View>
          <View style={styles.flex}>
            <Field
              label="To date"
              value={toText}
              onChangeText={text => {
                setToText(text);
                setDay('');
              }}
              placeholder="YYYY-MM-DD"
              error={isDateOrEmpty(toText) ? undefined : 'Use YYYY-MM-DD'}
            />
          </View>
        </View>
        <Button variant="outline" title="Reset" onPress={resetFilters} />
      </Card>

      <View style={styles.monthRow}>
        <Pressable
          onPress={() => setMonth(new Date(year, monthIndex - 1, 1))}
          hitSlop={10}
          accessibilityLabel="Previous month"
          style={styles.monthBtn}>
          <Icon name="chevron-back" size={20} />
        </Pressable>
        <AppText bold style={styles.monthLabel}>
          {MONTHS[monthIndex]} {year}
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
            setMonth(new Date(2026, 10, 1));
            setDay(TODAY);
          }}
          style={styles.todayBtn}>
          <AppText sm bold color={colors.green}>
            Today
          </AppText>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.days}
        contentContainerStyle={styles.daysContent}>
        {Array.from({length: daysInMonth}, (_, index) => {
          const date = new Date(year, monthIndex, index + 1);
          const iso = isoDate(date);
          // The badge counts every DCR on that day, regardless of the filters.
          const count = allDcrs.filter(dcr => dcr.date === iso).length;
          const active = iso === day;
          const isToday = iso === TODAY;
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

      {shown.length ? (
        shown.map(dcr => (
          <DcrCard
            key={dcr.id}
            dcr={dcr}
            visits={visits}
            onOpenCheckIn={(openedDcr, checkIn) =>
              setSelected({dcr: openedDcr, checkIn})
            }
          />
        ))
      ) : (
        <Card style={styles.empty}>
          <AppText bold>No attendance records.</AppText>
          <AppText sm muted>
            Pick another day or clear the filters.
          </AppText>
        </Card>
      )}
      {shown.length > 0 && (
        <AppText sm muted style={styles.showing}>
          Showing {shown.length} DCR{shown.length > 1 ? 's' : ''}. Demo data from your
          screenshot; photos are placeholders.
        </AppText>
      )}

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
  empty: {alignItems: 'center', padding: ms(26)},
  showing: {marginTop: vs(6), textAlign: 'center'},
});
