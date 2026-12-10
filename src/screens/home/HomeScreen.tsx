import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { AppText, Bone, Button, Card, Icon, Screen } from '../../components/ui';
import { selectUser } from '../../features/auth/authSlice';
import type { Visit } from '../../features/dcr/dcrApi';
import {
  useHomeApprovalsQuery,
  useHomeAttentionQuery,
  useHomeCampResultsDueQuery,
  useHomeDayQuery,
  useHomePerformanceQuery,
  useHomePipelineQuery,
} from '../../features/home/homeApi';
import { useUnreadNotificationsQuery } from '../../features/notifications/notificationsApi';
import { useAppSelector } from '../../store/hooks';
import { colors, fonts, fs, ms, s, vs } from '../../theme';
import { INR } from '../../utils/format';
import WelcomeSheet, { usePerf } from './WelcomeSheet';
import { useHomePopups } from './BroadcastPopup';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const PIPELINE_STAGES: [string, string][] = [
  ['leads', 'Leads'],
  ['opp', 'Opportunities'],
  ['neg', 'Negotiation'],
  ['con', 'Contract'],
  ['acc', 'Accounts'],
];

/** [title, subtitle, icon, route, tile colour, icon colour] */
const QUICK_ACTIONS: [string, string, string, string, string, string][] = [
  [
    'Broadcast',
    'Messages from management',
    'megaphone',
    'Broadcast',
    '#E3F1EE',
    colors.green,
  ],
  [
    'New lead',
    'Add to the pipeline',
    'person-add',
    'Pipeline',
    colors.goldSoft,
    '#8A5A00',
  ],
  [
    'Price request',
    'Ask for a special price',
    'pricetag',
    'NewQuote',
    colors.blueBg,
    colors.blue,
  ],
  [
    'Camp request',
    'Plan a health camp',
    'flask',
    'CampNew',
    '#F3E9F8',
    '#6A3A8C',
  ],
];

const asPercent = (fraction: number) => (100 * fraction).toFixed(1) + '%';

/** "Tue 24 Nov" */
const shortDate = (iso: string) => {
  const date = new Date(iso + 'T00:00:00');
  return (
    WEEKDAYS[date.getDay()] +
    ' ' +
    date.getDate() +
    ' ' +
    MONTHS[date.getMonth()]
  );
};

function HomeSection({
  title,
  link,
  onLink,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
}) {
  return (
    <View style={styles.section}>
      <AppText bold style={styles.sectionTitle}>
        {title}
      </AppText>
      {!!link && (
        <Pressable onPress={onLink} hitSlop={10} accessibilityRole="button">
          <AppText sm bold color={colors.green}>
            {link} ›
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

/*
 * Shimmer placeholders, one per part of Home, each laid out like the part it stands in for.
 */

/** Today in the field: the count circle with two lines, the progress strip and the two buttons. */
function FieldSkeleton() {
  return (
    <Card style={styles.pad14}>
      <View style={styles.row12}>
        <Bone w={s(54)} h={s(54)} r={99} />
        <View style={styles.flex}>
          <Bone w="70%" h={vs(16)} />
          <Bone w="50%" h={vs(12)} style={styles.boneGap} />
        </View>
      </View>
      <Bone h={vs(8)} r={99} style={styles.boneStrip} />
      <View style={styles.fieldActions}>
        <Bone h={vs(46)} r={ms(14)} style={styles.flex} />
        <Bone h={vs(46)} r={ms(14)} style={styles.flex} />
      </View>
    </Card>
  );
}

/** A list card of rows: a square tile (Waiting for you) or a date block (Coming up), then two lines. */
function RowsSkeleton({
  count,
  tile,
}: {
  count: number;
  tile: 'square' | 'date';
}) {
  return (
    <Card style={styles.listCard}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={[styles.boneRow, index > 0 && styles.boneLine]}
        >
          <Bone
            w={s(tile === 'date' ? 44 : 38)}
            h={s(tile === 'date' ? 44 : 38)}
            r={ms(10)}
          />
          <View style={styles.flex}>
            <Bone w="65%" h={vs(15)} />
            <Bone w="45%" h={vs(11)} style={styles.boneGap} />
          </View>
          {tile === 'square' && <Bone w={s(30)} h={s(26)} r={99} />}
        </View>
      ))}
    </Card>
  );
}

/** Pipeline: the label, the big value, the note and one bar per stage. */
function PipelineSkeleton() {
  return (
    <Card style={styles.pad14}>
      <Bone w="35%" h={vs(11)} />
      <Bone w="55%" h={vs(26)} style={styles.boneGap} />
      <Bone w="70%" h={vs(11)} style={styles.boneGap} />
      {PIPELINE_STAGES.map(([key]) => (
        <View key={key} style={styles.stageRow}>
          <Bone w={s(104)} h={vs(12)} />
          <Bone h={vs(10)} r={99} style={styles.flex} />
          <Bone w={s(26)} h={vs(12)} />
        </View>
      ))}
    </Card>
  );
}

export function HomeScreen() {
  const navigation = useNavigation<any>();
  const user = useAppSelector(selectUser);
  const [welcomeOpen, setWelcomeOpen] = useState(true);
  // Broadcasts not yet acknowledged pop up first (only "Got it" closes them), then Welcome.
  const popups = useHomePopups(welcomeOpen);
  const [refreshing, setRefreshing] = useState(false);
  // The pace card: the month's sales against target, worked out by the server (GET /home/performance).
  const p = usePerf();
  const performance = useHomePerformanceQuery();

  /*
   * Everything below the pace card is the server's too:
   *   today's visits and what is booked ahead   GET /dcr/day
   *   what waits for me                         GET /approvals, /camps, /leads/attention, /notifications/unread
   *   the pipeline card                         GET /leads (stage counts, and the value of the open stages)
   * The numbers refresh when the screen is pulled down, and whenever one of those lists changes.
   */
  const day = useHomeDayQuery();
  const inbox = useHomeApprovalsQuery();
  const campResults = useHomeCampResultsDueQuery();
  const attention = useHomeAttentionQuery();
  const pipeline = useHomePipelineQuery();
  // The bell's number; the watcher at the app root keeps it fresh.
  const { data: bell } = useUnreadNotificationsQuery();

  const unread = bell?.unread || 0;
  const approvalCounts = inbox.data || { all: 0, quote: 0, camp: 0, lead: 0 };
  const approvals = approvalCounts.all;
  const stalled = attention.data?.stalled || 0;
  // Approved and packed camps that have no results recorded yet.
  const campsToRecord = campResults.data || 0;

  const todayVisits: Visit[] = day.data?.visits || [];
  const doneToday = todayVisits.filter(v => v.st === 'done').length;
  const inMeeting = todayVisits.find(v => v.st === 'in');
  const nextPlanned = todayVisits.find(v => v.st === 'planned');
  const reportsToFinish = todayVisits.filter(v => v.st === 'out').length;
  const comingUp = (day.data?.upcoming || [])
    .slice()
    .sort((a, b) =>
      (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')),
    )
    .slice(0, 3);

  const stageTotals = pipeline.data?.stages || {};
  const openValue = pipeline.data?.value || 0;
  const openValued = pipeline.data?.valued || 0;
  const stageCounts = PIPELINE_STAGES.map(([key, label]) => ({
    key,
    label,
    count: stageTotals[key] || 0,
  }));
  const maxStageCount = Math.max(1, ...stageCounts.map(stage => stage.count));

  // First load of the three sources behind "Waiting for you".
  const waitingLoading =
    inbox.isLoading || campResults.isLoading || attention.isLoading;

  const refreshAll = () => {
    setRefreshing(true);
    Promise.all([
      day.refetch(),
      inbox.refetch(),
      campResults.refetch(),
      attention.refetch(),
      pipeline.refetch(),
      performance.refetch(),
    ]).finally(() => setRefreshing(false));
  };

  const now = new Date();
  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();
  const paceRatio = p.pace ? p.pct / p.pace : 0;
  const behindBy = p.tg * p.pace - p.ach;
  const paceColor =
    paceRatio >= 1 ? '#7BE0A8' : paceRatio >= 0.8 ? '#FFD27A' : '#FFB1A6';

  /** [count, title, subtitle, icon, route] — only the rows with something waiting are shown. */
  const waiting = (
    [
      [
        approvals,
        'Approvals waiting for you',
        `${approvalCounts.quote || 0} price · ${
          approvalCounts.camp || 0
        } camp · ${approvalCounts.lead || 0} lead`,
        'checkmark-done',
        'Approvals',
      ],
      [
        reportsToFinish,
        'Visit reports to finish',
        'Checked out, report not written',
        'create',
        'Dcr',
      ],
      [
        campsToRecord,
        'Camp results to record',
        'Packed and ready, results not entered',
        'clipboard',
        'Camps',
      ],
      [
        stalled,
        'Stalled in the pipeline',
        'Too long in stage or no activity',
        'warning',
        'Pipeline',
      ],
      [unread, 'Unread notifications', '', 'notifications', 'Notifications'],
    ] as [number, string, string, string, string][]
  ).filter(row => row[0] > 0);

  return (
    <Screen
      title={`Hello, ${(user?.name || '').split(' ')[0]}`}
      // One line under the name, like every other tab: the short designation, then today.
      subtitle={[
        user?.designation_short || user?.designation || '',
        new Date()
          .toLocaleDateString('en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
          .replace(',', ''),
      ]
        .filter(Boolean)
        .join(' · ')}
      // Every figure on Home is the server's now, so no "SAMPLE DATA" marker.
      sample={false}
      onRefresh={refreshAll}
      refreshing={refreshing}
      right={
        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          hitSlop={10}
          accessibilityLabel="Notifications"
        >
          <Icon name="notifications" color={colors.white} />
          {unread > 0 && (
            <View style={styles.badge}>
              <AppText sm bold color={colors.white} style={styles.badgeText}>
                {unread}
              </AppText>
            </View>
          )}
        </Pressable>
      }
    >
      {popups.popup}
      <WelcomeSheet
        show={popups.shown === 'welcome'}
        onClose={() => setWelcomeOpen(false)}
        goInc={() => {
          setWelcomeOpen(false);
          navigation.navigate('Incentives');
        }}
      />

      {/* Pace card */}
      <Pressable
        onPress={() => setWelcomeOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Performance this month"
        style={styles.pace}
      >
        <View style={styles.paceHead}>
          <AppText mono sm bold color="#B9DDD5" style={styles.paceEyebrow}>
            {`${now
              .toLocaleDateString('en-GB', { month: 'long' })
              .toUpperCase()} · DAY ${now.getDate()} OF ${daysInMonth}`}
          </AppText>
          <View style={styles.paceChip}>
            <AppText sm bold color={paceColor}>
              {paceRatio >= 1
                ? 'Ahead of pace'
                : paceRatio >= 0.8
                ? 'Slightly behind'
                : 'Behind pace'}
            </AppText>
          </View>
        </View>
        <View style={styles.paceFigure}>
          <AppText color={colors.white} style={styles.pacePct}>
            {asPercent(p.pct)}
          </AppText>
          <AppText color={colors.headerSub} style={styles.paceOf}>
            of the monthly target
          </AppText>
        </View>
        <View style={styles.paceTrack}>
          <View
            style={[
              styles.paceFill,
              {
                backgroundColor: paceColor,
                width: `${Math.min(100, 100 * p.pct)}%`,
              },
            ]}
          />
          <View
            style={[
              styles.paceToday,
              { left: `${Math.min(100, 100 * p.pace)}%` },
            ]}
          />
        </View>
        <AppText sm color="#B9DDD5" style={styles.paceNote}>
          White mark: where today should be ({asPercent(p.pace)})
        </AppText>
        <View style={styles.paceStats}>
          {[
            ['Achieved', INR(p.ach)],
            ['Target', INR(p.tg)],
            [
              behindBy > 0 ? 'Needed a day' : 'Landing',
              INR(behindBy > 0 ? p.need : p.land),
            ],
          ].map(([label, value]) => (
            <View key={label} style={styles.flex}>
              <AppText mono color="#B9DDD5" style={styles.paceStatLabel}>
                {label.toUpperCase()}
              </AppText>
              <AppText bold color={colors.white} style={styles.paceStatValue}>
                {value}
              </AppText>
            </View>
          ))}
        </View>
        <AppText sm bold color="#FFD98A" style={styles.paceMore}>
          See the full picture ›
        </AppText>
      </Pressable>

      {/* Today in the field: shown only on a day that has visits. */}
      {day.isLoading ? (
        <>
          <HomeSection title="Today in the field" />
          <FieldSkeleton />
        </>
      ) : (
        todayVisits.length > 0 && (
          <>
            <HomeSection
              title="Today in the field"
              link="Open DCR"
              onLink={() => navigation.navigate('Dcr')}
            />
            <Card style={styles.pad14}>
              <View style={styles.row12}>
                <View style={styles.visitCount}>
                  <AppText
                    bold
                    color={colors.green}
                    style={styles.visitCountText}
                  >
                    {doneToday}/{todayVisits.length}
                  </AppText>
                </View>
                <View style={styles.flex}>
                  <AppText bold>
                    {todayVisits.length
                      ? `${doneToday} of ${todayVisits.length} visits done`
                      : 'No visits planned today'}
                  </AppText>
                  <AppText sm muted>
                    {inMeeting
                      ? `In a meeting at ${inMeeting.client}`
                      : nextPlanned
                      ? `Next: ${nextPlanned.client}`
                      : todayVisits.length
                      ? 'All visits for today are complete'
                      : 'Publish a tour plan or add a visit'}
                  </AppText>
                </View>
              </View>
              {todayVisits.length > 0 && (
                <View style={styles.segments}>
                  {todayVisits.map(visit => (
                    <View
                      key={visit.id}
                      style={[
                        styles.segment,
                        {
                          backgroundColor:
                            visit.st === 'done'
                              ? colors.green
                              : visit.st === 'planned'
                              ? colors.line
                              : colors.gold,
                        },
                      ]}
                    />
                  ))}
                </View>
              )}
              <View style={styles.fieldActions}>
                <View style={styles.flex}>
                  <Button
                    variant="gold"
                    icon={inMeeting ? 'log-out' : 'camera'}
                    title={inMeeting ? 'Check out' : 'Check in'}
                    onPress={() => navigation.navigate('Dcr')}
                  />
                </View>
                <View style={styles.flex}>
                  <Button
                    variant="outline"
                    icon="calendar"
                    title="Tour plan"
                    onPress={() => navigation.navigate('Tour')}
                  />
                </View>
              </View>
            </Card>
          </>
        )
      )}

      <HomeSection title="Quick actions" />
      <View style={styles.quickGrid}>
        {QUICK_ACTIONS.map(
          ([title, subtitle, icon, routeName, tileColor, iconColor]) => (
            <Pressable
              key={title}
              onPress={() => navigation.navigate(routeName)}
              accessibilityRole="button"
              accessibilityLabel={title}
              style={styles.quick}
            >
              <View style={[styles.quickTile, { backgroundColor: tileColor }]}>
                <Icon name={icon} color={iconColor} size={22} />
              </View>
              <AppText bold>{title}</AppText>
              <AppText sm muted>
                {subtitle}
              </AppText>
            </Pressable>
          ),
        )}
      </View>

      {/* Waiting for you: shown only when something is waiting. */}
      {waitingLoading ? (
        <>
          <HomeSection title="Waiting for you" />
          <RowsSkeleton count={3} tile="square" />
        </>
      ) : (
        waiting.length > 0 && (
          <>
            <HomeSection title="Waiting for you" />
            <Card style={styles.listCard}>
              {waiting.map(
                ([count, title, subtitle, icon, routeName], index) => (
                  <Pressable
                    key={title}
                    onPress={() => navigation.navigate(routeName)}
                    accessibilityRole="button"
                    style={[styles.waitRow, { borderTopWidth: index ? 1 : 0 }]}
                  >
                    <View style={styles.waitTile}>
                      <Icon name={icon} color="#8A5A00" size={20} />
                    </View>
                    <View style={styles.flex}>
                      <AppText bold>{title}</AppText>
                      {!!subtitle && (
                        <AppText sm muted>
                          {subtitle}
                        </AppText>
                      )}
                    </View>
                    <View style={styles.waitCount}>
                      <AppText bold color={colors.white}>
                        {count}
                      </AppText>
                    </View>
                    <Icon
                      name="chevron-forward"
                      size={16}
                      color={colors.mute}
                    />
                  </Pressable>
                ),
              )}
            </Card>
          </>
        )
      )}

      {/* Pipeline: shown only when the person has leads. */}
      {pipeline.isLoading ? (
        <>
          <HomeSection title="Pipeline" />
          <PipelineSkeleton />
        </>
      ) : (
        stageCounts.some(stage => stage.count > 0) && (
          <>
            <HomeSection
              title="Pipeline"
              link="Open"
              onLink={() => navigation.navigate('Pipeline')}
            />
            <Card
              style={styles.pad14}
              onPress={() => navigation.navigate('Pipeline')}
            >
              <AppText mono sm muted bold>
                OPEN PIPELINE
              </AppText>
              <AppText bold style={styles.pipelineValue}>
                {INR(openValue)}
              </AppText>
              <AppText sm muted style={styles.pipelineNote}>
                {`${openValued} ${
                  openValued === 1 ? 'opportunity' : 'opportunities'
                } with a value · a month`}
              </AppText>
              {stageCounts.map(stage => (
                <View key={stage.key} style={styles.stageRow}>
                  <AppText sm style={styles.stageLabel}>
                    {stage.label}
                  </AppText>
                  <View style={styles.stageTrack}>
                    <View
                      style={[
                        styles.stageFill,
                        {
                          backgroundColor:
                            stage.key === 'acc' ? colors.gold : colors.green2,
                          width: `${Math.max(
                            stage.count ? 4 : 0,
                            (stage.count / maxStageCount) * 100,
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                  <AppText sm bold style={styles.stageCount}>
                    {stage.count}
                  </AppText>
                </View>
              ))}
            </Card>
          </>
        )
      )}

      {/* Coming up: shown only when something is booked ahead. */}
      {day.isLoading ? (
        <>
          <HomeSection title="Coming up" />
          <RowsSkeleton count={2} tile="date" />
        </>
      ) : (
        comingUp.length > 0 && (
          <>
            <HomeSection
              title="Coming up"
              link="Tour plan"
              onLink={() => navigation.navigate('Tour')}
            />
            <Card style={styles.listCard}>
              {comingUp.map((visit, index) => (
                <Pressable
                  key={visit.id}
                  onPress={() => navigation.navigate('Dcr')}
                  style={[styles.upRow, { borderTopWidth: index ? 1 : 0 }]}
                >
                  <View style={styles.upDate}>
                    <AppText bold>
                      {new Date(visit.date + 'T00:00:00').getDate()}
                    </AppText>
                    <AppText sm muted style={styles.upMonth}>
                      {shortDate(visit.date).slice(-3)}
                    </AppText>
                  </View>
                  <View style={styles.flex}>
                    <AppText bold>{visit.client}</AppText>
                    <AppText sm muted>
                      {shortDate(visit.date).slice(0, 3)}
                      {visit.time ? ' · ' + visit.time : ''}
                      {visit.src === 'followup' ? ' · Follow-up' : ''}
                      {visit.purpose ? ' · ' + visit.purpose : ''}
                    </AppText>
                  </View>
                </Pressable>
              ))}
            </Card>
          </>
        )
      )}

      <Pressable
        onPress={() => navigation.navigate('Incentives')}
        accessibilityRole="button"
        style={styles.incentive}
      >
        <Icon name="trophy" color="#8A5A00" size={26} />
        <View style={styles.flex}>
          <AppText mono sm bold color="#8A5A00">
            TEAM INCENTIVE THIS QUARTER
          </AppText>
          <AppText bold style={styles.incentiveValue}>
            {INR(p.inc)}
          </AppText>
        </View>
        <Icon name="chevron-forward" size={18} color="#8A5A00" />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  boneGap: { marginTop: vs(8) },
  boneStrip: { marginTop: vs(14) },
  boneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    padding: ms(14),
  },
  boneLine: { borderTopWidth: 1, borderColor: colors.line },
  flex: { flex: 1 },
  pad14: { padding: ms(14) },
  listCard: { padding: 0, overflow: 'hidden' },
  row12: { flexDirection: 'row', alignItems: 'center', gap: ms(12) },

  badge: {
    position: 'absolute',
    top: vs(-6),
    right: s(-8),
    backgroundColor: colors.bad,
    borderRadius: s(9),
    minWidth: s(18),
    height: s(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: fs(11) },

  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: vs(20),
    marginBottom: vs(10),
  },
  sectionTitle: { fontSize: fs(19) },

  pace: { backgroundColor: '#0F4F47', borderRadius: ms(22), padding: ms(18) },
  paceHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paceEyebrow: { letterSpacing: 1 },
  paceChip: {
    backgroundColor: '#FFFFFF22',
    borderRadius: ms(10),
    paddingHorizontal: s(9),
    paddingVertical: vs(3),
  },
  paceFigure: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: ms(8),
    marginTop: vs(8),
  },
  pacePct: { fontSize: fs(46), fontFamily: fonts.bold, lineHeight: fs(50) },
  paceOf: { marginBottom: vs(8) },
  paceTrack: {
    height: vs(12),
    borderRadius: ms(6),
    backgroundColor: '#FFFFFF2E',
    marginTop: vs(10),
  },
  paceFill: { height: vs(12), borderRadius: ms(6) },
  // The white "today" marker overhangs the 12px track by 4px above and below.
  paceToday: {
    position: 'absolute',
    top: vs(-4),
    width: s(3),
    height: vs(20),
    borderRadius: 2,
    backgroundColor: colors.white,
  },
  paceNote: { marginTop: vs(6) },
  paceStats: {
    flexDirection: 'row',
    marginTop: vs(14),
    borderTopWidth: 1,
    borderColor: '#FFFFFF26',
    paddingTop: vs(12),
  },
  paceStatLabel: { fontSize: fs(10) },
  paceStatValue: { fontSize: fs(15) },
  paceMore: { marginTop: vs(10) },

  visitCount: {
    width: s(54),
    height: s(54),
    borderRadius: s(27),
    backgroundColor: '#E3F1EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visitCountText: { fontSize: fs(18) },
  segments: { flexDirection: 'row', gap: ms(5), marginTop: vs(12) },
  segment: { flex: 1, height: vs(8), borderRadius: ms(4) },
  fieldActions: { flexDirection: 'row', gap: ms(10), marginTop: vs(14) },

  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: ms(10) },
  quick: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: ms(18),
    padding: ms(14),
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: vs(104),
  },
  quickTile: {
    width: s(42),
    height: s(42),
    borderRadius: ms(13),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: vs(10),
  },

  waitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    padding: ms(14),
    borderColor: colors.line,
    minHeight: vs(60),
  },
  waitTile: {
    width: s(38),
    height: s(38),
    borderRadius: ms(12),
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitCount: {
    minWidth: s(30),
    height: s(30),
    borderRadius: s(15),
    backgroundColor: colors.deep,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: s(8),
  },

  pipelineValue: { fontSize: fs(26) },
  pipelineNote: { marginBottom: vs(10) },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    marginTop: vs(7),
  },
  stageLabel: { width: s(104) },
  stageTrack: {
    flex: 1,
    height: vs(10),
    borderRadius: ms(5),
    backgroundColor: colors.neutralPill,
  },
  stageFill: { height: vs(10), borderRadius: ms(5) },
  stageCount: { width: s(26), textAlign: 'right' },

  upRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    padding: ms(14),
    borderColor: colors.line,
  },
  upDate: {
    width: s(46),
    alignItems: 'center',
    backgroundColor: colors.neutralPill,
    borderRadius: ms(10),
    paddingVertical: vs(5),
  },
  upMonth: { fontSize: fs(11) },

  incentive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(12),
    backgroundColor: colors.goldSoft,
    borderRadius: ms(18),
    padding: ms(14),
    marginTop: vs(20),
    borderWidth: 1,
    borderColor: '#EBD49A',
  },
  incentiveValue: { fontSize: fs(20) },
});
