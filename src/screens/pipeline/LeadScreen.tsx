import React, {useState} from 'react';
import {Linking, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Field,
  KeyValue,
  Pill,
  Screen,
  SectionHeader,
  Sheet,
  useToast,
} from '../../components/ui';
import {useAppStore} from '../../store/AppStore';
import {colors, ms, s, vs} from '../../theme';
import {INR} from '../../utils/format';
import CustomerRecord from './CustomerRecord';
import {LeadStagePanel} from './LeadStagePanel';
import {
  ACCOUNT_STAGES,
  BUSINESS_TYPES,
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
  ['close', 'Expected close (YYYY-MM-DD)'],
];

const orNotAdded = (value: any): string => (value ? String(value) : 'Not added');

/** One lead: stage progress and profile while in the pipeline, the customer record once it is an account. */
export function LeadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {pl, setPl} = useAppStore();
  const {toast} = useToast();
  const lead = pl.find(item => item.id === route.params.id);

  /** Patches this lead and marks it changed; `logText` adds an activity-log entry dated today. */
  const update = (patch: any, logText?: string) =>
    setPl(list =>
      list.map(item =>
        item.id === lead.id
          ? {...item, ...patch, dirty: 1, log: logText ? [...(item.log || []), [logText, TODAY]] : item.log}
          : item,
      ),
    );

  const [sheet, setSheet] = useState('');
  const [activityType, setActivityType] = useState('Call');
  const [note, setNote] = useState('');
  const [nextAction, setNextAction] = useState(lead.na || '');
  const [nextDate, setNextDate] = useState(lead.nd || '');
  const [nextDateError, setNextDateError] = useState('');
  const [profile, setProfile] = useState<any>({});

  const isAccount = ACCOUNT_STAGES.includes(lead.st);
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
      t: lead.t,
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
      },
      'Profile updated',
    );
    setSheet('');
  };

  return (
    <Screen
      title={lead.n}
      subtitle={`${lead.id} · ${ST.find(entry => entry[0] === lead.st)![1]}`}
      back
      onBack={() => navigation.goBack()}
      scroll={false}>
      <ScrollView contentContainerStyle={styles.content}>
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
                  <Pressable onPress={openEditProfile}>
                    <AppText sm bold color={colors.green}>
                      Edit
                    </AppText>
                  </Pressable>
                }
              />
              <KeyValue label="Business type" value={orNotAdded(lead.t)} />
              <KeyValue label="State" value={orNotAdded(lead.s)} />
              <KeyValue label="Owner" value={lead.o} />
              <KeyValue label="Contact" value={orNotAdded(lead.c)} />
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
              <KeyValue label="Expected close" value={orNotAdded(lead.close)} />
              {!!lead.code && <KeyValue label="Client code" value={lead.code} />}
            </Card>
          </>
        )}

        {!isAccount && <LeadStagePanel lead={lead} update={update} toast={toast} />}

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
        <Field
          label="Next action date"
          value={nextDate}
          onChangeText={setNextDate}
          error={nextDateError}
          hint="YYYY-MM-DD, today or later"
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
        <ChoiceChips
          label="Business type"
          value={profile.t || ''}
          onChange={option => setProfile({...profile, t: option})}
          options={BUSINESS_TYPES}
        />
        {EDIT_FIELDS.map(([key, label]) => (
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
  flex: {flex: 1},
  content: {padding: ms(16), paddingBottom: vs(30)},
  statusHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  lastActivity: {marginTop: vs(6)},
  statusActions: {flexDirection: 'row', gap: ms(8), marginTop: vs(12)},
  logRow: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(6), borderColor: colors.line},
  logDate: {width: s(78)},
});
