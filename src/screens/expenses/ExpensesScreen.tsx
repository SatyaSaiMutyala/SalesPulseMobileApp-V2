import React, {useState} from 'react';
import {Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Screen, useToast} from '../../components/ui';
import {expenses} from '../../data';
import {colors, fs, ms, vs} from '../../theme';
import {EmployeeCard} from './EmployeeCard';
import {EmployeeDetailSheet} from './EmployeeDetailSheet';
import {FilterChip, HoldSwitch, SummaryTile} from './ExpenseParts';
import {DEFAULT_MONTH, MONTHS, POLICY_SLABS, rupees} from './helpers';

/** Expenses: field allowance earned from daily calls, by employee and month. */
export default function ExpensesScreen() {
  const navigation = useNavigation<any>();
  const {toast} = useToast();

  // Working copy, so holds can be toggled without touching the seed data.
  const [byMonth, setByMonth] = useState<Record<string, any[]>>(() =>
    JSON.parse(JSON.stringify(expenses)),
  );
  const [month, setMonth] = useState(DEFAULT_MONTH);
  const [employee, setEmployee] = useState('');
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const monthRows: any[] = byMonth[month] || [];
  const rows = monthRows.filter(e => !employee || e.name === employee);
  const monthLabel = (MONTHS.find(m => m[0] === month) || ['', ''])[1];

  const daysFiled = rows.reduce((sum, e) => sum + e.days, 0);
  const daysPaid = rows.reduce((sum, e) => sum + e.paid, 0);
  const totalCalls = rows.reduce((sum, e) => sum + e.calls, 0);
  const fullDays = rows.reduce((sum, e) => sum + e.full, 0);
  const totalEarned = rows.reduce((sum, e) => sum + e.earned, 0);
  const heldAmount = rows
    .filter(e => e.hold)
    .reduce((sum, e) => sum + e.earned, 0);
  const allHeld = rows.length > 0 && rows.every(e => e.hold);

  const opened = openIndex != null ? monthRows[openIndex] : null;

  const setHold = (index: number, hold: boolean) => {
    setByMonth(prev => ({
      ...prev,
      [month]: prev[month].map((e, i) => (i === index ? {...e, hold} : e)),
    }));
    toast(monthRows[index].name + (hold ? ' held' : ' hold released'));
  };

  // "Hold all" applies to the employees currently shown (respects the employee filter).
  const setHoldAll = (hold: boolean) => {
    setByMonth(prev => ({
      ...prev,
      [month]: prev[month].map(e =>
        employee && e.name !== employee ? e : {...e, hold},
      ),
    }));
    toast(hold ? 'All employees on hold' : 'All holds released');
  };

  // The prototype prints the page on web; on device the same report is shared as text.
  const exportReport = () => {
    Share.share({
      message:
        'Expenses — ' +
        monthLabel +
        '\n' +
        rows
          .map(
            e =>
              `${e.name} (${e.code}): ${e.days} days filed, ${e.paid} paid, ${
                e.calls
              } calls, avg ${e.avg}, ${e.full} full days, ${
                e.earned ? rupees(e.earned) : 'no allowance'
              }, ${e.hold ? 'ON HOLD' : 'PENDING'}`,
          )
          .join('\n') +
        `\nTotal: ${rupees(totalEarned)}`,
    }).catch(() => {});
  };

  const totals: [string, string][] = [
    ['Days filed', daysFiled + ' · ' + daysPaid + ' paid'],
    ['Calls', String(totalCalls)],
    ['Avg / day', String(daysFiled ? (totalCalls / daysFiled).toFixed(1) : 0)],
    ['Full days', String(fullDays)],
    ['Total earned', rupees(totalEarned)],
    ['On hold', String(rows.filter(e => e.hold).length)],
    ['Paid', '0'],
  ];

  return (
    <Screen
      title="Expenses"
      subtitle="Field allowance from daily calls"
      back
      onBack={() => navigation.goBack()}>
      <AppText sm muted style={styles.intro}>
        Field allowance earned from daily calls, by employee and month. Review,
        hold or export.
      </AppText>
      <Button
        variant="gold"
        icon="document-text"
        title="Export PDF"
        onPress={exportReport}
      />
      <View style={styles.spacer} />

      <Card style={styles.panel}>
        <AppText bold style={styles.filterTitle}>
          Month
        </AppText>
        <View style={styles.chips}>
          {MONTHS.map(([key, label]) => (
            <FilterChip
              key={key}
              on={month === key}
              label={label}
              onPress={() => setMonth(key)}
            />
          ))}
        </View>
        <AppText bold style={styles.filterTitle}>
          Employee
        </AppText>
        <View style={styles.chips}>
          {['', ...(expenses[DEFAULT_MONTH] || []).map((e: any) => e.name)].map(
            (name: string) => (
              <FilterChip
                key={name}
                on={employee === name}
                label={name || 'All employees'}
                onPress={() => setEmployee(name)}
              />
            ),
          )}
        </View>
        <Button
          variant="outline"
          title="Reset"
          onPress={() => {
            setMonth(DEFAULT_MONTH);
            setEmployee('');
          }}
        />
      </Card>

      <View style={styles.tiles}>
        <SummaryTile
          icon="people"
          color="#2E8B7A"
          bg="#DDF1EA"
          label="Employees"
          value={String(rows.length)}
          sub={`${daysFiled} days filed in ${monthLabel}`}
        />
        <SummaryTile
          icon="call"
          color="#E9A23B"
          bg="#FCEBC8"
          label="Total calls"
          value={String(totalCalls)}
          sub={`Avg ${
            daysFiled ? (totalCalls / daysFiled).toFixed(1) : '0'
          } calls per filed day`}
        />
        <SummaryTile
          icon="trophy"
          color="#2E9E6B"
          bg="#DDF1E6"
          label="Full-day achievements"
          value={String(fullDays)}
          sub="Days with 8+ calls"
        />
        <SummaryTile
          icon="₹"
          color="#6B4FB8"
          bg="#EDE7F8"
          label="Earned allowance"
          value={rupees(totalEarned)}
          sub={`${daysPaid} of ${daysFiled} days qualified${
            heldAmount ? ' · ' + rupees(heldAmount) + ' on hold' : ''
          }`}
        />
      </View>

      <AppText bold style={styles.heading}>
        Employee summary — {monthLabel}
      </AppText>
      <AppText sm muted style={styles.intro}>
        Tap an employee for details, or use the Hold switch
      </AppText>

      <Card style={styles.panel}>
        <AppText bold sm style={styles.policyTitle}>
          As per policy TDPL/HR/POL-026
        </AppText>
        <View style={styles.tiles}>
          {POLICY_SLABS.map(([range, rule, bg, fg]) => (
            <View key={range} style={[styles.slab, {backgroundColor: bg}]}>
              <AppText sm bold color={fg}>
                {range}
              </AppText>
              <AppText sm color={fg} style={styles.slabRule}>
                {rule}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      {rows.length > 0 && (
        <View style={styles.holdAll}>
          <AppText sm bold>
            Hold all
          </AppText>
          <HoldSwitch on={allHeld} onChange={setHoldAll} label="Hold all employees" />
        </View>
      )}

      {rows.length ? (
        rows.map(emp => {
          const index = monthRows.indexOf(emp);
          return (
            <EmployeeCard
              key={emp.code}
              emp={emp}
              onOpen={() => {
                setOpenIndex(index);
                setSelectedDay(emp.dd.length ? emp.dd[0].d : null);
              }}
              onHold={hold => setHold(index, hold)}
            />
          );
        })
      ) : (
        <Card style={styles.empty}>
          <AppText bold>No filings for this selection.</AppText>
          <AppText sm muted>
            Pick another month or employee.
          </AppText>
        </Card>
      )}

      {rows.length > 0 && (
        <View style={styles.totalBox}>
          <AppText bold color="#fff">
            TOTAL — {rows.length} EMPLOYEE{rows.length > 1 ? 'S' : ''}
          </AppText>
          <View style={styles.totalGrid}>
            {totals.map(([label, value]) => (
              <View key={label} style={styles.totalCell}>
                <AppText mono sm color="#B9DDD5" style={styles.caps}>
                  {label.toUpperCase()}
                </AppText>
                <AppText sm bold color="#fff">
                  {value}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      )}

      <EmployeeDetailSheet
        emp={opened}
        monthLabel={monthLabel}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
        onHold={hold => {
          if (openIndex != null) {
            setHold(openIndex, hold);
          }
        }}
        onClose={() => setOpenIndex(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {marginBottom: vs(10)},
  spacer: {height: vs(12)},
  panel: {padding: ms(12)},
  filterTitle: {fontSize: fs(14), marginBottom: vs(6)},
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ms(6),
    marginBottom: vs(12),
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  heading: {fontSize: fs(18)},
  policyTitle: {marginBottom: vs(8)},
  slab: {
    width: '48.5%',
    borderRadius: ms(10),
    padding: ms(8),
    marginBottom: vs(6),
  },
  slabRule: {fontSize: fs(11.5)},
  holdAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: ms(10),
    marginBottom: vs(8),
  },
  empty: {alignItems: 'center', padding: ms(26)},
  totalBox: {
    backgroundColor: colors.deep,
    borderRadius: ms(16),
    padding: ms(14),
    marginBottom: vs(12),
  },
  totalGrid: {flexDirection: 'row', flexWrap: 'wrap', marginTop: vs(8)},
  totalCell: {width: '33.3%', paddingVertical: vs(5)},
  caps: {fontSize: fs(10)},
});
