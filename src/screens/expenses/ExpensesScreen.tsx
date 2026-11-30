import React, {useState} from 'react';
import {Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Screen, SelectField, Sheet, Skeleton, showSnack} from '../../components/ui';
import type {SelectOption} from '../../components/ui';
import type {ApiError} from '../../api/types';
import {useExpensePersonQuery, useExpensesQuery, useHoldExpenseMutation} from '../../features/expenses/expensesApi';
import type {ExpenseRow, ExpenseTotals} from '../../features/expenses/expensesApi';
import {useTourPeopleQuery} from '../../features/tour/tourApi';
import {colors, fs, ms, vs} from '../../theme';
import {EmployeeCard} from './EmployeeCard';
import {EmployeeDetailSheet} from './EmployeeDetailSheet';
import {HoldSwitch, SummaryTile} from './ExpenseParts';
import {MONTHS_LONG, SLAB_COLOURS, rupees} from './helpers';

const NO_ROWS: ExpenseRow[] = [];
const NO_TOTALS: ExpenseTotals = {employees: 0, days: 0, paid_days: 0, calls: 0, avg: 0, full: 0, earned: 0, held: 0, held_amount: 0, paid: 0};

/**
 * Expenses: field allowance earned from daily calls, by employee and month.
 * Nothing is typed in here: the server works the amounts out from the DCR check-ins
 * (features/expenses/expensesApi.ts). Only management can hold a payment.
 */
export default function ExpensesScreen() {
  const navigation = useNavigation<any>();

  /** '' = the current month, as the server sees it. */
  const [month, setMonth] = useState('');
  const [employee, setEmployee] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  /** The person whose month is open (code, or name when there is no code). */
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const query = useExpensesQuery({month: month || undefined, employee: employee || undefined});
  const data = query.data;
  const {data: people = []} = useTourPeopleQuery();
  const [holdExpense] = useHoldExpenseMutation();

  const rows = data?.rows || NO_ROWS;
  const totals = data?.totals || NO_TOTALS;
  const shownMonth = data?.month || month;
  const monthLabel =
    data?.months.find(m => m.key === shownMonth)?.label ||
    (shownMonth ? MONTHS_LONG[+shownMonth.slice(5) - 1] + ' ' + shownMonth.slice(0, 4) : '');
  const canHold = !!data?.can.hold;
  const allHeld = rows.length > 0 && rows.every(row => row.hold || row.status === 'Paid');

  const keyOf = (row: ExpenseRow) => row.code || row.name;
  const openedRow = openKey ? rows.find(row => keyOf(row) === openKey) || null : null;
  // The calls of each day come with the person's own detail.
  const {data: detail} = useExpensePersonQuery({month: shownMonth, employee: openKey || ''}, {skip: !openedRow || !shownMonth});
  const opened = openedRow && detail && keyOf(detail) === openKey ? {...detail, hold: openedRow.hold, status: openedRow.status} : openedRow;

  const setHold = (row: ExpenseRow, hold: boolean) =>
    holdExpense({month: shownMonth, employee: keyOf(row), hold})
      .unwrap()
      .then(result => showSnack(result.message))
      .catch(() => {});

  // "Hold all" applies to the employees currently shown (respects the employee filter).
  const setHoldAll = (hold: boolean) =>
    (employee ? holdExpense({month: shownMonth, employee, hold}) : holdExpense({month: shownMonth, all: true, hold}))
      .unwrap()
      .then(result => showSnack(result.message))
      .catch(() => {});

  const exportReport = () => {
    if (!rows.length) {
      showSnack('Nothing to export for this selection.', 'error');
      return;
    }
    Share.share({
      message:
        'Expenses — ' +
        monthLabel +
        '\n' +
        rows
          .map(
            e =>
              `${e.name} (${e.code || 'no code'}): ${e.days} days filed, ${e.paid} paid, ${e.calls} calls, avg ${e.avg}, ${
                e.full
              } full days, ${e.earned ? rupees(e.earned) : 'no allowance'}, ${e.status.toUpperCase()}`,
          )
          .join('\n') +
        `\nTotal: ${rupees(totals.earned)}`,
    }).catch(() => {});
  };

  const totalCells: [string, string][] = [
    ['Days filed', totals.days + ' · ' + totals.paid_days + ' paid'],
    ['Calls', String(totals.calls)],
    ['Avg / day', String(totals.avg)],
    ['Full days', String(totals.full)],
    ['Total earned', rupees(totals.earned)],
    ['On hold', String(totals.held)],
    ['Paid', String(totals.paid)],
  ];

  const monthOptions: SelectOption[] = (data?.months || []).map(m => ({label: m.label, value: m.key}));
  const employeeOptions: SelectOption[] = people.map(person => ({
    label: person.name,
    value: person.code || person.name,
    note: [person.code, person.role].filter(Boolean).join(' · ') || undefined,
  }));
  const activeFilters = (employee ? 1 : 0) + (month ? 1 : 0);
  const failure = query.error as ApiError | undefined;

  return (
    <Screen
      title="Expenses"
      subtitle="Field allowance from daily calls"
      back
      // Real data from the server, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={() => query.refetch()}
      refreshing={query.isFetching && !query.isLoading}
      onBack={() => navigation.goBack()}>
      <View style={styles.toolbar}>
        <Button
          small
          variant="outline"
          icon="options"
          title={activeFilters ? `Filters (${activeFilters})` : 'Filters'}
          onPress={() => setFiltersOpen(true)}
        />
        <Button small variant="gold" icon="document-text" title="Export" onPress={exportReport} />
      </View>

      <View style={styles.tiles}>
        <SummaryTile
          icon="people"
          color="#2E8B7A"
          bg="#DDF1EA"
          label="Employees"
          value={query.isLoading ? '…' : String(totals.employees)}
          sub={`${totals.days} days filed in ${monthLabel}`}
        />
        <SummaryTile
          icon="call"
          color="#E9A23B"
          bg="#FCEBC8"
          label="Total calls"
          value={String(totals.calls)}
          sub={`Avg ${totals.avg} calls per filed day`}
        />
        <SummaryTile
          icon="trophy"
          color="#2E9E6B"
          bg="#DDF1E6"
          label="Full-day achievements"
          value={String(totals.full)}
          sub={`Days with ${data?.policy.full_day_calls ?? 8}+ calls`}
        />
        <SummaryTile
          icon="₹"
          color="#6B4FB8"
          bg="#EDE7F8"
          label="Earned allowance"
          value={rupees(totals.earned)}
          sub={`${totals.paid_days} of ${totals.days} days qualified${
            totals.held_amount ? ' · ' + rupees(totals.held_amount) + ' on hold' : ''
          }`}
        />
      </View>

      <AppText bold style={styles.heading}>
        {'Employee summary — ' + monthLabel}
      </AppText>
      <AppText sm muted style={styles.intro}>
        {canHold ? 'Tap an employee for details, or use the Hold switch' : 'Tap an employee for details'}
      </AppText>

      {!!data && (
        <Card style={styles.panel}>
          <AppText bold sm style={styles.policyTitle}>
            {'As per policy ' + data.policy.code}
          </AppText>
          <View style={styles.tiles}>
            {data.policy.slabs.map((slab, index) => {
              const [bg, fg] = SLAB_COLOURS[index] || SLAB_COLOURS[0];
              return (
                <View key={slab.range} style={[styles.slab, {backgroundColor: bg}]}>
                  <AppText sm bold color={fg}>
                    {slab.range}
                  </AppText>
                  <AppText sm color={fg} style={styles.slabRule}>
                    {slab.rule}
                  </AppText>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      {canHold && rows.length > 0 && (
        <View style={styles.holdAll}>
          <AppText sm bold>
            Hold all
          </AppText>
          <HoldSwitch on={allHeld} onChange={setHoldAll} label="Hold all employees" />
        </View>
      )}

      {query.isLoading ? (
        <Skeleton kind="cards" count={3} />
      ) : failure && !data ? (
        <Card style={styles.empty}>
          <AppText bold>{failure.message}</AppText>
          <View style={styles.retry}>
            <Button title="Try again" icon="refresh" small variant="outline" onPress={() => query.refetch()} />
          </View>
        </Card>
      ) : rows.length ? (
        rows.map(emp => (
          <EmployeeCard
            key={keyOf(emp)}
            emp={emp}
            canHold={canHold}
            onOpen={() => {
              setOpenKey(keyOf(emp));
              setSelectedDay(emp.dd.length ? emp.dd[0].d : null);
            }}
            onHold={hold => setHold(emp, hold)}
          />
        ))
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
            {`TOTAL — ${totals.employees} EMPLOYEE${totals.employees > 1 ? 'S' : ''}`}
          </AppText>
          <View style={styles.totalGrid}>
            {totalCells.map(([label, value]) => (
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

      <Sheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            <Button
              variant="outline"
              title="Reset"
              onPress={() => {
                setMonth('');
                setEmployee('');
              }}
            />
            <Button title="Apply" onPress={() => setFiltersOpen(false)} />
          </>
        }>
        <SelectField
          label="Month"
          value={shownMonth}
          options={monthOptions}
          onChange={value => setMonth(value)}
          clearable={false}
          searchable={false}
        />
        {employeeOptions.length > 1 && (
          <SelectField
            label="Employee"
            value={employee}
            options={employeeOptions}
            onChange={setEmployee}
            placeholder="All employees"
          />
        )}
      </Sheet>

      <EmployeeDetailSheet
        emp={opened}
        month={shownMonth}
        monthLabel={monthLabel}
        canHold={canHold}
        selectedDay={selectedDay}
        onSelectDay={setSelectedDay}
        onHold={hold => {
          if (openedRow) {
            setHold(openedRow, hold);
          }
        }}
        onClose={() => setOpenKey(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {marginBottom: vs(10)},
  spacer: {height: vs(12)},
  toolbar: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  retry: {flexDirection: 'row', width: ms(170), marginTop: vs(8)},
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
