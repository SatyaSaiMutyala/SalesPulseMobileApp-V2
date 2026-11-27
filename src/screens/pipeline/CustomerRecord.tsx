import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText, Button, Card, Icon} from '../../components/ui';
import {leadRecords} from '../../data';
import {colors, fs, ms, s, vs} from '../../theme';
import {ActivitySection} from './record/ActivitySection';
import {ApprovalsSection} from './record/ApprovalsSection';
import {BusinessSection} from './record/BusinessSection';
import {CommitmentSection, useCommitmentView} from './record/CommitmentSection';
import {ContractsSection} from './record/ContractsSection';
import {LedgerSection} from './record/LedgerSection';
import {PricesSection, usePriceBook} from './record/PricesSection';
import {RecordSheets} from './record/RecordSheets';
import type {ContactDraft, RecordEdit} from './record/RecordSheets';
import {SalesSection} from './record/SalesSection';
import {
  CURRENT_FY,
  QUIET_DAYS,
  RECORD_TABS,
  RecordTabKey,
  SectionProps,
  TODAY,
  daysBetween,
} from './record/helpers';

/**
 * Props of the customer record. The names are the ones the Lead screen passes.
 */
export type CustomerRecordProps = {
  /** The lead / account being shown (a row of the pipeline list). */
  l: any;
  /**
   * Patches the lead in the store. When `logText` is given it is also added to
   * the lead's activity log with today's date.
   */
  up: (patch: Record<string, any>, logText?: string) => void;
  /** Shows a toast on the Lead screen. */
  toast: (message: string) => void;
  /** Opens the Lead screen's "Log activity" sheet. */
  logAct: () => void;
};

/**
 * The full customer record shown on the Lead screen once a lead has become an
 * account (active or dormant): status strip, eight tabs and their sheets.
 */
export default function CustomerRecord({
  l: lead,
  up: update,
  toast,
  logAct,
}: CustomerRecordProps) {
  const record = leadRecords[lead.id] || null;
  const [tab, setTab] = useState<RecordTabKey>('biz');
  // Sales and Ledger share the chosen financial year.
  const [fy, setFy] = useState<number>(CURRENT_FY);
  const [edit, setEdit] = useState<RecordEdit | null>(null);
  const [contact, setContact] = useState<ContactDraft | null>(null);
  const [lostOpen, setLostOpen] = useState(false);
  const priceBook = usePriceBook(lead, record);
  const commitmentView = useCommitmentView();

  const dormant = lead.st === 'dor';
  const daysSinceLastSample = lead.ls ? daysBetween(TODAY, lead.ls) : null;
  const quiet =
    lead.st === 'acc' &&
    !!lead.ls &&
    daysBetween(TODAY, lead.ls) >= QUIET_DAYS;

  const section: SectionProps = {lead, record, update, toast};

  const renderTab = () => {
    switch (tab) {
      case 'biz':
        return (
          <BusinessSection
            {...section}
            onEdit={setEdit}
            onEditContact={setContact}
            onMarkLost={() => setLostOpen(true)}
          />
        );
      case 'prc':
        return <PricesSection {...section} book={priceBook} />;
      case 'ctr':
        return <ContractsSection {...section} onEdit={setEdit} />;
      case 'apr':
        return <ApprovalsSection {...section} />;
      case 'sal':
        return <SalesSection {...section} fy={fy} setFy={setFy} />;
      case 'led':
        return <LedgerSection {...section} fy={fy} setFy={setFy} />;
      case 'cmt':
        return <CommitmentSection {...section} view={commitmentView} />;
      case 'act':
        return <ActivitySection {...section} onLogActivity={logAct} />;
    }
  };

  return (
    <>
      <Card tint={dormant ? 3 : 0} style={styles.status}>
        <AppText sm>
          <AppText sm bold>
            {dormant ? 'Dormant account' : 'Active account'}
          </AppText>
          {' · First sample '}
          {lead.fs || '—'}
          {daysSinceLastSample !== null
            ? ' · last sample ' + daysSinceLastSample + ' days ago'
            : ''}
          {quiet ? ' · quiet 45+ days' : ''}
        </AppText>
        <View style={styles.gap8} />
        {dormant ? (
          <Button
            small
            title="Reactivate · sample received"
            onPress={() => {
              update(
                {st: 'acc', since: TODAY, last: TODAY, ls: TODAY},
                'Reactivated · sample received',
              );
              toast('Back to My Accounts');
            }}
          />
        ) : (
          <Button
            small
            variant="outline"
            title="Mark dormant"
            onPress={() => {
              update({st: 'dor', since: TODAY, last: TODAY}, 'Marked dormant');
              toast('Marked dormant');
            }}
          />
        )}
      </Card>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabs}
        contentContainerStyle={styles.tabsContent}>
        {RECORD_TABS.map(([key, label, icon]) => {
          const on = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityLabel={label}
              style={[
                styles.tab,
                {backgroundColor: on ? colors.gold : colors.deep},
              ]}>
              <Icon
                name={icon}
                color={on ? colors.goldInk : colors.white}
                size={22}
              />
              <AppText
                sm
                bold
                color={on ? colors.goldInk : colors.white}
                style={styles.tabLabel}>
                {label.split(/[,&]/)[0].trim()}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {renderTab()}

      <RecordSheets
        lead={lead}
        update={update}
        toast={toast}
        edit={edit}
        setEdit={setEdit}
        contact={contact}
        setContact={setContact}
        lostOpen={lostOpen}
        setLostOpen={setLostOpen}
      />
    </>
  );
}

const styles = StyleSheet.create({
  status: {padding: ms(12)},
  gap8: {height: vs(8)},
  tabs: {flexGrow: 0, marginBottom: vs(12)},
  tabsContent: {gap: ms(8)},
  tab: {
    width: s(92),
    height: vs(70),
    borderRadius: ms(16),
    alignItems: 'center',
    justifyContent: 'center',
    padding: ms(6),
    backgroundColor: colors.deep,
  },
  tabLabel: {fontSize: fs(10), textAlign: 'center', marginTop: vs(3)},
});
