import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {AppText, Button, Card, Grid, Icon, Kpi, Pill, Screen, Sheet} from '../../components/ui';
import {misReports} from '../../data';
import {ME, MIS} from '../../data/seed';
import {useAppStore} from '../../store/AppStore';
import {colors, fonts, fs, ms, s, vs} from '../../theme';

/** 365 MIS Reports is open to the CMD and the CEO only, and never in the employee preview. */
export const canMIS = (role: string): boolean => role === 'mgmt' && ['CMD', 'CEO'].includes(ME.pos);

export function MISScreen() {
  const navigation = useNavigation<any>();
  const {role} = useAppStore();
  const [openReport, setOpenReport] = useState<any>(null);
  const reports: any[] = misReports.reports;
  const readyCount = reports.filter(r => r.st === 'ready').length;

  if (!canMIS(role)) {
    return (
      <Screen title="365 MIS Reports" back onBack={() => navigation.goBack()} sample={false}>
        <Card style={styles.lockedCard}>
          <Icon name="lock-closed" color={colors.mute} size={34} />
          <AppText bold style={styles.lockedTitle}>
            Restricted
          </AppText>
          <AppText sm muted style={styles.lockedText}>
            365 MIS Reports is open to the CMD and the CEO only.
          </AppText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      title="365 MIS Reports"
      subtitle="CMD and CEO only"
      back
      onBack={() => navigation.goBack()}
      sample={false}>
      <View style={styles.hero}>
        <View style={styles.heroTag}>
          <Icon name="lock-closed" color="#FFD98A" size={16} />
          <AppText mono sm bold color="#FFD98A" style={styles.heroTagText}>
            RESTRICTED · CMD AND CEO
          </AppText>
        </View>
        <AppText color={colors.white} style={styles.heroCount}>
          {readyCount} of {reports.length} reports set up
        </AppText>
        <AppText sm color={colors.headerSub} style={styles.heroNote}>
          Reports are built in the web version. Each one appears here as soon as it is set up there.
        </AppText>
      </View>

      <AppText bold style={styles.heading}>
        Reports, macro to micro
      </AppText>
      <Card style={styles.listCard}>
        {reports.map((report, index) => (
          <Pressable
            key={report.id}
            onPress={() => setOpenReport(report)}
            accessibilityRole="button"
            accessibilityLabel={report.t}
            style={[styles.reportRow, {borderTopWidth: index ? 1 : 0}]}>
            <View style={styles.reportTile}>
              <Icon name={report.icon} color={colors.green} size={20} />
            </View>
            <View style={styles.flex}>
              <AppText bold>
                {index + 1}. {report.t}
              </AppText>
              <AppText sm muted>
                {report.d}
              </AppText>
            </View>
            <Pill
              label={report.st === 'ready' ? 'Ready' : 'Awaiting web set-up'}
              tone={report.st === 'ready' ? 'ok' : 'warn'}
            />
          </Pressable>
        ))}
      </Card>

      <AppText bold style={styles.monthHeading}>
        November so far
      </AppText>
      <AppText sm muted style={styles.monthNote}>
        SAMPLE figures, carried over from the earlier 365 MIS screen
      </AppText>
      <Grid>
        {MIS.map((kpi: any, index: number) => (
          <Kpi key={kpi.l} label={kpi.l} value={kpi.v} sub={kpi.t} tint={index} />
        ))}
      </Grid>

      <Sheet
        visible={!!openReport}
        onClose={() => setOpenReport(null)}
        title={openReport ? openReport.t : ''}
        footer={<Button variant="outline" title="Close" onPress={() => setOpenReport(null)} />}>
        {openReport && (
          <View style={styles.sheetBody}>
            <Icon name={openReport.icon} color={colors.green} size={40} />
            <AppText bold style={styles.sheetStatus}>
              {openReport.st === 'ready' ? 'Report ready' : 'Not set up yet'}
            </AppText>
            <AppText sm muted style={styles.sheetDesc}>
              {openReport.d}.
            </AppText>
            <AppText sm style={styles.sheetNote}>
              This report has not been filled in on the web yet. Once it is, its figures show here in the
              same layout.
            </AppText>
          </View>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  lockedCard: {alignItems: 'center', padding: ms(26)},
  lockedTitle: {marginTop: vs(8)},
  lockedText: {textAlign: 'center', marginTop: vs(4)},
  hero: {
    backgroundColor: '#0F4F47',
    borderRadius: ms(20),
    padding: ms(16),
    marginBottom: vs(14),
  },
  heroTag: {flexDirection: 'row', alignItems: 'center', gap: ms(8)},
  heroTagText: {letterSpacing: 1},
  heroCount: {fontSize: fs(24), fontFamily: fonts.bold, marginTop: vs(6)},
  heroNote: {marginTop: vs(4)},
  heading: {fontSize: fs(19), marginBottom: vs(10)},
  listCard: {padding: 0, overflow: 'hidden'},
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    padding: ms(14),
    borderColor: colors.line,
    minHeight: vs(64),
  },
  reportTile: {
    width: s(40),
    height: s(40),
    borderRadius: ms(12),
    backgroundColor: '#E3F1EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthHeading: {fontSize: fs(19), marginTop: vs(20)},
  monthNote: {marginBottom: vs(10)},
  sheetBody: {alignItems: 'center', padding: ms(14)},
  sheetStatus: {marginTop: vs(8)},
  sheetDesc: {textAlign: 'center', marginTop: vs(6)},
  sheetNote: {textAlign: 'center', marginTop: vs(10)},
});
