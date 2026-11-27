import React, {useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {Screen} from '../../components/ui';
import {QUARTER_SHORT, QuarterKey, SortKey} from './incentiveHelpers';
import {QuarterTabs} from './IncentiveParts';
import PersonIncentives from './PersonIncentives';
import TeamTable from './TeamTable';

const PAGE_SIZE = 12;

/** Incentives: the team for a quarter, drilling down to one sales person. */
export default function IncentivesScreen() {
  const navigation = useNavigation<any>();
  const [quarter, setQuarter] = useState<QuarterKey>('q3');
  const [personIndex, setPersonIndex] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('total');
  const [monthFilter, setMonthFilter] = useState('all');
  const [shown, setShown] = useState(PAGE_SIZE);
  const [sheetMonth, setSheetMonth] = useState<number | null>(null);

  const resetTransactions = () => {
    setMonthFilter('all');
    setShown(PAGE_SIZE);
  };

  const quarterTabs = (
    <QuarterTabs
      quarter={quarter}
      onChange={key => {
        setQuarter(key);
        resetTransactions();
      }}
    />
  );

  if (personIndex == null) {
    return (
      <Screen
        title="Incentives"
        subtitle={'Field Force · ' + QUARTER_SHORT[quarter]}
        back
        onBack={() => navigation.goBack()}>
        <TeamTable
          quarter={quarter}
          quarterTabs={quarterTabs}
          search={search}
          onSearch={setSearch}
          sort={sort}
          onSort={setSort}
          onOpenPerson={index => {
            setPersonIndex(index);
            resetTransactions();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      title="Incentives"
      subtitle={'Field Force · ' + QUARTER_SHORT[quarter]}
      back
      onBack={() => setPersonIndex(null)}>
      <PersonIncentives
        personIndex={personIndex}
        quarter={quarter}
        quarterTabs={quarterTabs}
        onBackToTeam={() => setPersonIndex(null)}
        monthFilter={monthFilter}
        onMonthFilter={key => {
          setMonthFilter(key);
          setShown(PAGE_SIZE);
        }}
        shown={shown}
        onShowMore={() => setShown(shown + PAGE_SIZE)}
        sheetMonth={sheetMonth}
        onSheetMonth={setSheetMonth}
      />
    </Screen>
  );
}
