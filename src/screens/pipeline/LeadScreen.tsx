import React, {useCallback, useState} from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  DateField,
  Field,
  formatDate,
  KeyValue,
  Pill,
  Screen,
  SectionHeader,
  SelectField,
  Sheet,
  showSnack,
  Skeleton,
  useToast,
} from '../../components/ui';
import type {ApiError} from '../../api/types';
import {useLeadOptionsQuery, useLeadQuery, useUpdateLeadMutation} from '../../features/leads/leadsApi';
import {GUTTER, colors, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import CustomerRecord from './CustomerRecord';
import {LeadStagePanel} from './LeadStagePanel';
import {LostSheet} from './LostSheet';
import {
  ACCOUNT_STAGES,
  HEALTH_LABEL,
  HEALTH_TONE,
  ST,
  TODAY,
  daysInStage,
  daysSinceActivity,
  health,
} from './pipelineHelpers';

const EDIT_FIELDS: [string, string][] = [
  ['c', 'Contact person'],
  ['ph', 'Phone'],
  ['em', 'Email'],
  ['city', 'City'],
  ['addr', 'Address'],
  ['scope', 'Products / scope'],
  ['comp', 'Competitor'],
  ['val', 'Estimated value ₹'],
  ['wp', 'Win probability %'],
];

const orNotAdded = (value: any): string => (value ? String(value) : 'Not added');

/**
 * One lead. Loads it from the server, then shows stage progress and profile while it is in the
 * pipeline, or the customer record once it is an account.
 */
export function LeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const id: string = route.params.id;
  const {data: lead, error, isLoading, refetch} = useLeadQuery(id);
  const [updateLead] = useUpdateLeadMutation();

  /**
   * Saves a change to this lead; `logText` adds an activity-log entry dated today.
   * The screen shows the change at once. If the server refuses it, the change is
   * taken back and the reason appears in the snackbar.
   */
  const update = useCallback(
    (patch: any, logText?: string) => {
      updateLead({id, patch, log: logText})
        .unwrap()
        .then(result => {
          // Stage moves and the like come back with their own message.
          if (result.message && result.message !== 'Saved.') {
            showSnack(result.message);
          }
        })
        .catch(() => {});
    },
    [id, updateLead],
  );

  if (!lead) {
    const failure = error as ApiError | undefined;
    return (
      <Screen title="Lead" subtitle={id} back onBack={() => navigation.goBack()} sample={false}>
        {isLoading || !failure ? (
          <Skeleton kind="detail" />
        ) : (
          <Card style={styles.failed}>
            <AppText bold style={styles.failedText}>
              {failure.message}
            </AppText>
            {failure.status !== 403 && failure.status !== 404 && (
              <View style={styles.retry}>
                <Button small variant="outline" icon="refresh" title="Try again" onPress={refetch} />
              </View>
            )}
          </Card>
        )}
      </Screen>
    );
  }

  return <LeadView lead={lead} update={update} onRefresh={refetch} />;
}

function LeadView({
  lead,
  update,
  onRefresh,
}: {
  lead: any;
  update: (patch: any, logText?: string) => void;
  /** Fetches the lead again (pull down). */
  onRefresh: () => unknown;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = () => {
    setRefreshing(true);
    Promise.resolve(onRefresh()).finally(() => setRefreshing(false));
  };
  const navigation = useNavigation<any>();
  const {toast} = useToast();

  const [sheet, setSheet] = useState('');
  const [activityType, setActivityType] = useState('Call');
  const [note, setNote] = useState('');
  const [nextAction, setNextAction] = useState(lead.na || '');
  const [nextDate, setNextDate] = useState(lead.nd || '');
  const [nextDateError, setNextDateError] = useState('');
  const [lostOpen, setLostOpen] = useState(false);
  const [profile, setProfile] = useState<any>({});
  const {data: options} = useLeadOptionsQuery();

  const isAccount = ACCOUNT_STAGES.includes(lead.st);
  // The stage before this one, by name, for the "Move back" button.
  const previous = ST.find(stage => stage[0] === lead.previous_stage) || null;
  const state = health(lead);
  const quietDays = daysSinceActivity(lead);

  const openLogActivity = () => {
    setActivityType('Call');
    setNote('');
    setNextAction(lead.na || '');
    setNextDate(lead.nd || '');
    setNextDateError('');
    setSheet('act');
  };

  const saveActivity = () => {
    // A next action needs a date, and the date cannot be in the past.
    if (nextAction && !nextDate) {
      setNextDateError('Pick a date for the next action');
    } else if (nextDate && nextDate < TODAY) {
      setNextDateError('Pick today or a future date');
    } else {
      update(
        {na: nextAction, nd: nextAction ? nextDate : '', last: TODAY},
        activityType + (note ? ': ' + note : ''),
      );
      setSheet('');
      toast('Activity logged');
    }
  };

  const openEditProfile = () => {
    setProfile({
      c: lead.c,
      ph: lead.ph,
      em: lead.em,
      city: lead.city,
      addr: lead.addr,
      scope: lead.scope,
      comp: lead.comp,
      val: String(lead.val || ''),
      wp: String(lead.wp || ''),
      close: lead.close || '',
      t: lead.t || '',
      lt: lead.lt || '',
      src: lead.src || '',
      sal: lead.sal || '',
      dept: lead.dept || '',
      des: lead.des || '',
      auth: lead.auth || '',
    });
    setSheet('edit');
  };

  const saveProfile = () => {
    update(
      {
        c: profile.c,
        ph: profile.ph,
        em: profile.em,
        city: profile.city,
        addr: profile.addr,
        scope: profile.scope,
        comp: profile.comp,
        val: +profile.val || 0,
        wp: Math.min(100, +profile.wp || 0),
        close: profile.close,
        t: profile.t,
        lt: profile.lt,
        src: profile.src,
        sal: profile.sal,
        dept: profile.dept,
        des: profile.des,
        auth: profile.auth,
      },
      'Profile updated',
    );
    setSheet('');
  };

  return (
    <Screen ownScroller
      title={lead.n}
      subtitle={`${lead.id} · ${ST.find(entry => entry[0] === lead.st)![1]}`}
      back
      onBack={() => navigation.goBack()}
      sample={false}
      scroll={false}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
        // This screen can be pulled down to fetch the lead again.
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} colors={[colors.green]} />
        }
        contentContainerStyle={styles.content}>
        {isAccount ? (
          <CustomerRecord l={lead} up={update} toast={toast} logAct={openLogActivity} />
        ) : (
          <>
            <Card tint={state === 'stalled' ? 3 : state === 'risk' ? 1 : 0}>
              <View style={styles.statusHead}>
                <View>
                  <AppText mono sm muted>
                    IN STAGE
                  </AppText>
                  <AppText xl>{daysInStage(lead) + ' days'}</AppText>
                </View>
                {state !== 'na' && <Pill label={HEALTH_LABEL[state]} tone={HEALTH_TONE[state]} />}
              </View>
              <AppText sm muted style={styles.lastActivity}>
                Last activity {quietDays} day{quietDays === 1 ? '' : 's'} ago
                {lead.nd ? ` · next action ${lead.na || ''} on ${lead.nd}` : ''}
              </AppText>
              <View style={styles.statusActions}>
                <Button small variant="gold" icon="create" title="Log activity" onPress={openLogActivity} />
                <Button
                  small
                  variant="outline"
                  icon="call"
                  title="Call"
                  onPress={() => (lead.ph ? Linking.openURL('tel:' + lead.ph) : toast('No phone number added'))}
                />
              </View>
            </Card>

            <Card>
              <SectionHeader
                title="Profile"
                right={
                  // From Contract Verification to TDPL Approval only management changes the lead.
                  lead.can?.edit === false ? undefined : (
                    <Pressable onPress={openEditProfile}>
                      <AppText sm bold color={colors.green}>
                        Edit
                      </AppText>
                    </Pressable>
                  )
                }
              />
              <KeyValue label="Business type" value={orNotAdded(lead.t)} />
              <KeyValue label="Legal type" value={orNotAdded(lead.lt)} />
              <KeyValue label="State" value={orNotAdded(lead.s)} />
              <KeyValue label="Owner" value={lead.o} />
              <KeyValue label="Contact" value={orNotAdded([lead.sal, lead.c].filter(Boolean).join(' '))} />
              <KeyValue label="Department" value={orNotAdded(lead.dept)} />
              <KeyValue label="Designation" value={orNotAdded(lead.des)} />
              <KeyValue label="Authority" value={orNotAdded(lead.auth)} />
              <KeyValue label="Phone" value={orNotAdded(lead.ph)} />
              <KeyValue label="Email" value={orNotAdded(lead.em)} />
              <KeyValue label="PIN code" value={orNotAdded(lead.pin)} />
              <KeyValue label="Locality" value={orNotAdded(lead.loc)} />
              <KeyValue label="Sales territory" value={orNotAdded(lead.tr)} />
              <KeyValue label="Region" value={orNotAdded(lead.rg)} />
              <KeyValue label="Zone" value={orNotAdded(lead.zone)} />
              <KeyValue label="Street address" value={orNotAdded(lead.addr)} />
              <KeyValue label="Source" value={orNotAdded(lead.src)} />
              <KeyValue label="Scope" value={orNotAdded(lead.scope)} />
              <KeyValue label="Competitor" value={orNotAdded(lead.comp)} />
              <KeyValue label="Expected sale / month" value={lead.val ? INR(lead.val) : 'Not added'} />
              <KeyValue label="Expected samples / day" value={orNotAdded(lead.spd)} />
              <KeyValue label="Payment option expected" value={orNotAdded(lead.payp)} />
              <KeyValue label="Win probability" value={lead.wp ? lead.wp + '%' : 'Not added'} />
              <KeyValue label="Expected close" value={lead.close ? formatDate(lead.close) : 'Not added'} />
              {/* The opportunity record (My Opportunities onward), as the website. */}
              {(lead.st === 'opp' || !!lead.mix || !!lead.dm || !!lead.sw) && (
                <>
                  <KeyValue label="Test mix" value={orNotAdded(lead.mix)} />
                  <KeyValue label="Why they would switch" value={orNotAdded(lead.sw)} />
                  <KeyValue
                    label="Decision maker"
                    value={orNotAdded([lead.dm, lead.dmph].filter(Boolean).join(' · '))}
                  />
                  <KeyValue label="Pick-up route and TAT confirmed" value={+lead.route ? 'Yes' : 'No'} />
                  <KeyValue label="L2L price list shared" value={+lead.l2l ? 'Yes' : 'No'} />
                  <KeyValue label="Special needs" value={orNotAdded(lead.needs)} />
                </>
              )}
              {!!lead.code && <KeyValue label="Client code" value={lead.code} />}
            </Card>
          </>
        )}

        {!isAccount && <LeadStagePanel lead={lead} update={update} toast={toast} />}

        {/* One step back to fix something, or out of the pipeline for good. The server decides who may. */}
        {!isAccount && (lead.can?.move_back || lead.can?.mark_lost) && (
          <View style={styles.leadActions}>
            {lead.can?.mark_lost && (
              <Button small variant="danger" title="Mark lost" onPress={() => setLostOpen(true)} />
            )}
            {lead.can?.move_back && !!previous && (
              <Button
                small
                variant="outline"
                icon="arrow-back"
                title={'Move back to ' + previous[1]}
                // The server dates the move and writes it in the activity log.
                onPress={() => update({st: previous[0]})}
              />
            )}
          </View>
        )}
        <LostSheet
          visible={lostOpen}
          name={lead.n}
          reasons={((options as any)?.lost_reasons as string[]) || []}
          onClose={() => setLostOpen(false)}
          onConfirm={(reason, note) => {
            update({st: 'lost', why: reason, lostNote: note}, 'Marked lost: ' + reason);
            navigation.goBack();
          }}
        />

        {!isAccount && (
          <Card>
            <SectionHeader
              title="Activity"
              right={
                <Pressable onPress={openLogActivity}>
                  <AppText sm bold color={colors.green}>
                    + Log
                  </AppText>
                </Pressable>
              }
            />
            {(lead.log || [])
              .slice()
              .reverse()
              .slice(0, 12)
              .map((entry: [string, string], i: number) => (
                <View key={i} style={[styles.logRow, {borderTopWidth: i ? 1 : 0}]}>
                  <AppText sm muted style={styles.logDate}>
                    {entry[1]}
                  </AppText>
                  <AppText sm style={styles.flex}>
                    {entry[0]}
                  </AppText>
                </View>
              ))}
          </Card>
        )}
      </ScrollView>

      <Sheet
        visible={sheet === 'act'}
        onClose={() => setSheet('')}
        title="Log activity"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={() => setSheet('')} />
            <Button variant="gold" title="Save activity" onPress={saveActivity} />
          </>
        }>
        <ChoiceChips
          label="What happened"
          value={activityType}
          onChange={setActivityType}
          options={['Call', 'Visit', 'WhatsApp', 'Email', 'Meeting']}
        />
        <Field
          label="Note"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="What was discussed or agreed?"
        />
        <Field
          label="Next action"
          value={nextAction}
          onChangeText={setNextAction}
          placeholder="e.g. Send revised rate list"
        />
        <DateField
          label="Next action date"
          value={nextDate}
          onChange={date => {
            setNextDate(date);
            setNextDateError('');
          }}
          // A next action is today or later.
          min={TODAY}
          error={nextDateError}
        />
      </Sheet>

      <Sheet
        visible={sheet === 'edit'}
        onClose={() => setSheet('')}
        title="Edit profile"
        footer={
          <>
            <Button variant="outline" title="Cancel" onPress={() => setSheet('')} />
            <Button title="Save" onPress={saveProfile} />
          </>
        }>
        {/* The same dropdowns as the new-lead form; their choices come from the server. */}
        <SelectField
          label="Business type"
          value={profile.t || ''}
          onChange={t => setProfile({...profile, t})}
          options={options?.types || []}
          loading={!options}
          clearable={false}
        />
        <SelectField
          label="Legal business type"
          value={profile.lt || ''}
          onChange={lt => setProfile({...profile, lt})}
          options={options?.legal_types || []}
          loading={!options}
        />
        <SelectField
          label="Lead source"
          value={profile.src || ''}
          onChange={src => setProfile({...profile, src})}
          options={options?.sources || []}
          loading={!options}
        />
        <SelectField
          label="Salutation"
          value={profile.sal || ''}
          onChange={sal => setProfile({...profile, sal})}
          options={options?.salutations || []}
          loading={!options}
        />
        <Field
          label="Contact person"
          value={String(profile.c ?? '')}
          onChangeText={text => setProfile({...profile, c: text})}
        />
        <SelectField
          label="Department"
          value={profile.dept || ''}
          onChange={dept => setProfile({...profile, dept})}
          options={options?.departments || []}
          loading={!options}
        />
        <Field
          label="Designation"
          value={String(profile.des ?? '')}
          onChangeText={text => setProfile({...profile, des: text})}
        />
        <SelectField
          label="Authority"
          value={profile.auth || ''}
          onChange={auth => setProfile({...profile, auth})}
          options={options?.authorities || []}
          loading={!options}
        />
        <DateField
          label="Expected close date"
          value={profile.close || ''}
          onChange={close => setProfile({...profile, close})}
        />
        {EDIT_FIELDS.filter(([key]) => key !== 'c').map(([key, label]) => (
          <Field
            key={key}
            label={label}
            value={String(profile[key] ?? '')}
            onChangeText={text => setProfile({...profile, [key]: text})}
            keyboardType={['val', 'wp'].includes(key) ? 'numeric' : key === 'ph' ? 'phone-pad' : 'default'}
          />
        ))}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  leadActions: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  loading: {paddingVertical: vs(60)},
  failed: {alignItems: 'center', padding: ms(24)},
  failedText: {textAlign: 'center'},
  retry: {flexDirection: 'row', width: s(170), marginTop: vs(12)},
  flex: {flex: 1},
  content: {paddingTop: ms(16), paddingHorizontal: s(GUTTER), paddingBottom: vs(30)},
  statusHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  lastActivity: {marginTop: vs(6)},
  statusActions: {flexDirection: 'row', gap: ms(8), marginTop: vs(12)},
  logRow: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(6), borderColor: colors.line},
  logDate: {width: s(78)},
});
