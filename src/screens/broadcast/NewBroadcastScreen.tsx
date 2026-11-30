import React, {useMemo, useState} from 'react';
import {FlatList, Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  DateField,
  Field,
  Icon,
  Screen,
  SearchBar,
  SelectField,
  Sheet,
  TimeField,
  showSnack,
} from '../../components/ui';
import {fieldError} from '../../api/types';
import {useBroadcastOptionsQuery, useBroadcastPeopleInfiniteQuery, useSendBroadcastMutation} from '../../features/broadcast/broadcastApi';
import type {Person, Priority} from '../../features/broadcast/broadcastApi';
import {useDebounced} from '../../hooks/useDebounced';
import {usePagedList} from '../../hooks/usePagedList';
import {pickDocument} from '../../services/filePicker';
import type {PickedFile} from '../../services/filePicker';
import {colors, ms, s, vs} from '../../theme';
import {fileSize} from './chatHelpers';

const LEVEL_LABEL: Record<string, string> = {
  Country: 'Everyone',
  Zone: 'A zone',
  State: 'A state',
  Region: 'A region',
  Territory: 'A territory',
  Employee: 'Chosen people',
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Management writes a broadcast: who it is for (everyone, a place, or chosen people), the
 * message, and whether it goes now or later. Route 'BroadcastNew'.
 *
 * The places and the people come from the server (Employee Master), with how many people each
 * place has, so the button can say how many will receive it.
 */
export default function NewBroadcastScreen() {
  const navigation = useNavigation<any>();
  const {data: options, isLoading: loadingOptions} = useBroadcastOptionsQuery();
  const [send, {isLoading: sending, error}] = useSendBroadcastMutation();

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [level, setLevel] = useState('Country');
  const [scope, setScope] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [prio, setPrio] = useState<Priority>('Normal');
  const [ack, setAck] = useState(false);
  const [reply, setReply] = useState(true);
  const [later, setLater] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [picking, setPicking] = useState(false);
  const [tried, setTried] = useState(false);

  const isPlace = level !== 'Country' && level !== 'Employee';
  const places = useMemo(() => (isPlace ? options?.places[level] || [] : []), [options, level, isPlace]);
  const reach =
    level === 'Country' ? options?.everyone ?? 0 : level === 'Employee' ? people.length : places.find(p => p.name === scope)?.people ?? 0;

  // What is missing, said under the field once "Send" has been tried.
  const missing = {
    subject: !subject.trim() && 'Please enter a subject.',
    body: !body.trim() && !file && 'Please type the message.',
    scope: isPlace && !scope && `Choose the ${level.toLowerCase()}.`,
    people: level === 'Employee' && !people.length && 'Choose at least one person.',
    when: later && (!date || !time) && 'Choose the date and the time.',
  };
  const complete = !Object.values(missing).some(Boolean);

  const attach = async () => {
    try {
      const picked = await pickDocument({title: 'Attach to the broadcast', maxMb: options?.file.max_mb || 25});
      if (picked) {
        setFile(picked);
      }
    } catch (e: any) {
      showSnack(e?.message || 'The file could not be attached.', 'error');
    }
  };

  const submit = async () => {
    setTried(true);
    if (!complete) {
      return;
    }
    let sendAt = '';
    if (later) {
      // Sent with its time zone, so the server reads the time as this phone means it.
      const [y, m, d] = date.split('-').map(Number);
      const [h, min] = time.split(':').map(Number);
      sendAt = new Date(y, m - 1, d, h, min).toISOString();
    }
    try {
      const answer = await send({
        subject: subject.trim(),
        body: body.trim(),
        level,
        scope: isPlace ? scope : '',
        people: level === 'Employee' ? people.map(p => p.code) : [],
        prio,
        ack,
        reply,
        send_at: sendAt,
        file,
      }).unwrap();
      showSnack(answer.message);
      navigation.goBack();
    } catch {
      // The snackbar has said why; field messages show under the fields.
    }
  };

  const err = (field: keyof typeof missing | 'send_at' | 'level') =>
    fieldError(error, field === 'when' ? 'send_at' : field) || (tried && field in missing ? (missing as any)[field] : undefined) || undefined;

  return (
    <Screen title="New broadcast" subtitle="A message to the sales team" back onBack={() => navigation.goBack()} sample={false}>
      <Card style={styles.card}>
        <SelectField
          label="Send to"
          value={level}
          onChange={value => {
            setLevel(value || 'Country');
            setScope('');
          }}
          options={(options?.levels || ['Country']).map(l => ({value: l, label: LEVEL_LABEL[l] || l}))}
          loading={loadingOptions}
          clearable={false}
          searchable={false}
          error={fieldError(error, 'level')}
        />
        {isPlace && (
          <SelectField
            label={level}
            value={scope}
            onChange={setScope}
            options={places.map(p => ({value: p.name, label: p.name, note: `${p.people} ${p.people === 1 ? 'person' : 'people'}`}))}
            placeholder={places.length ? `Choose the ${level.toLowerCase()}` : `No ${level.toLowerCase()} has people yet`}
            disabled={!places.length}
            error={err('scope')}
          />
        )}
        {level === 'Employee' && (
          <View style={styles.block}>
            <View style={styles.chosen}>
              {people.map(p => (
                <Pressable key={p.code} onPress={() => setPeople(list => list.filter(x => x.code !== p.code))} style={styles.person} accessibilityLabel={`Remove ${p.name}`}>
                  <AppText sm bold>
                    {p.name}
                  </AppText>
                  <Icon name="close" size={14} color={colors.mute} />
                </Pressable>
              ))}
            </View>
            <Button title={people.length ? 'Add or remove people' : 'Choose people'} icon="people" small variant="outline" onPress={() => setPicking(true)} />
            {!!err('people') && (
              <AppText sm color={colors.bad} style={styles.error}>
                {err('people')}
              </AppText>
            )}
          </View>
        )}
      </Card>

      <Card style={styles.card}>
        <Field label="Subject" value={subject} onChangeText={setSubject} placeholder="What is this about?" error={err('subject')} />
        <Field label="Message" value={body} onChangeText={setBody} placeholder="Type the message" multiline error={err('body')} />
        {file ? (
          <View style={styles.file}>
            <Icon name={file.type.startsWith('image/') ? 'image' : 'document-text'} size={20} color={colors.green} />
            <View style={styles.flex}>
              <AppText sm bold numberOfLines={1}>
                {file.name}
              </AppText>
              {!!file.size && (
                <AppText sm muted>
                  {fileSize(file.size)}
                </AppText>
              )}
            </View>
            <Pressable onPress={() => setFile(null)} hitSlop={10} accessibilityLabel="Remove the attachment">
              <Icon name="close-circle" size={22} color={colors.mute} />
            </Pressable>
          </View>
        ) : (
          <Button title="Attach a photo or PDF" icon="attach" small variant="outline" onPress={attach} />
        )}
      </Card>

      <Card style={styles.card}>
        <ChoiceChips label="Priority" value={prio} onChange={value => setPrio(value as Priority)} options={options?.priorities || ['Normal', 'Important', 'Urgent']} />
        <Check on={ack} onPress={() => setAck(v => !v)} label={'Ask everyone to tap "Got it"'} />
        <Check on={reply} onPress={() => setReply(v => !v)} label="Let people reply to me" />
      </Card>

      <Card style={styles.card}>
        <ChoiceChips label="When" value={later ? 'Later' : 'Now'} onChange={value => setLater(value === 'Later')} options={['Now', 'Later']} />
        {later && (
          <View style={styles.when}>
            <View style={styles.flex}>
              <DateField label="Date" value={date} onChange={setDate} min={today()} clearable={false} />
            </View>
            <View style={styles.flex}>
              <TimeField label="Time" value={time} onChange={setTime} clearable={false} />
            </View>
          </View>
        )}
        {!!err('when') && (
          <AppText sm color={colors.bad} style={styles.error}>
            {err('when')}
          </AppText>
        )}
      </Card>

      <View style={styles.submit}>
        <Button
          title={later ? 'Schedule' : reach ? `Send to ${reach} ${reach === 1 ? 'person' : 'people'}` : 'Send'}
          icon={later ? 'time' : 'send'}
          loading={sending}
          onPress={submit}
        />
      </View>

      <PeopleSheet visible={picking} chosen={people} onDone={list => {
          setPeople(list);
          setPicking(false);
        }} onClose={() => setPicking(false)} />
    </Screen>
  );
}

function Check({on, label, onPress}: {on: boolean; label: string; onPress: () => void}) {
  return (
    <Pressable onPress={onPress} style={styles.check} accessibilityRole="checkbox" accessibilityState={{checked: on}}>
      <Icon name={on ? 'checkbox' : 'square-outline'} color={on ? colors.green : colors.mute} size={24} />
      <AppText style={styles.flex}>{label}</AppText>
    </Pressable>
  );
}

/** Pick people one by one. The search runs on the server, over everyone active. */
function PeopleSheet({visible, chosen, onDone, onClose}: {visible: boolean; chosen: Person[]; onDone: (people: Person[]) => void; onClose: () => void}) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Person[]>(chosen);
  const search = useDebounced(text.trim(), 400);
  const list = usePagedList<Person>(useBroadcastPeopleInfiniteQuery as any, {search: search || undefined, per_page: 30}, {skip: !visible});

  // Start from what the form has each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPicked(chosen);
      setText('');
    }
  }

  const toggle = (p: Person) => setPicked(now => (now.some(x => x.code === p.code) ? now.filter(x => x.code !== p.code) : [...now, p]));

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Choose people"
      footer={<Button title={picked.length ? `Done · ${picked.length} chosen` : 'Done'} onPress={() => onDone(picked)} />}>
      <SearchBar value={text} onChangeText={setText} placeholder="Search name, code or designation" />
      <FlatList
        data={list.rows}
        keyExtractor={p => p.code}
        scrollEnabled={false}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <AppText muted style={styles.empty}>
            {list.isLoading ? 'Loading…' : 'Nobody matches.'}
          </AppText>
        }
        ListFooterComponent={
          list.hasMore ? (
            <View style={styles.more}>
              <Button title="Show more" small variant="outline" loading={list.isLoadingMore} onPress={list.loadMore} />
            </View>
          ) : undefined
        }
        renderItem={({item}) => {
          const on = picked.some(x => x.code === item.code);
          return (
            <Pressable onPress={() => toggle(item)} style={styles.pick} accessibilityRole="checkbox" accessibilityState={{checked: on}}>
              <Icon name={on ? 'checkbox' : 'square-outline'} color={on ? colors.green : colors.mute} size={24} />
              <View style={styles.flex}>
                <AppText bold numberOfLines={1}>
                  {item.name}
                </AppText>
                <AppText sm muted numberOfLines={1}>
                  {[item.role, item.code].filter(Boolean).join(' · ')}
                </AppText>
              </View>
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  card: {padding: ms(12), marginBottom: vs(12), gap: vs(4)},
  block: {gap: vs(8), marginTop: vs(4)},
  chosen: {flexDirection: 'row', flexWrap: 'wrap', gap: ms(6)},
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(4),
    backgroundColor: colors.okBg,
    borderRadius: 99,
    paddingHorizontal: s(10),
    paddingVertical: vs(5),
  },
  error: {marginTop: vs(2)},
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    backgroundColor: colors.bg,
    borderRadius: ms(10),
    padding: ms(10),
  },
  check: {flexDirection: 'row', gap: ms(10), paddingVertical: vs(7), alignItems: 'center'},
  when: {flexDirection: 'row', gap: ms(10)},
  submit: {flexDirection: 'row', marginTop: vs(4)},
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(10),
    paddingVertical: vs(9),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  empty: {textAlign: 'center', paddingVertical: vs(24)},
  more: {flexDirection: 'row', marginTop: vs(10)},
});
