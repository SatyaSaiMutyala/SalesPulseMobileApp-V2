import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Switch, TextInput, View} from 'react-native';
import {AppText, Button, DateField, Field, Icon, Sheet} from '../../components/ui';
import type {Visit} from '../../features/dcr/dcrApi';
import {colors, fonts, fs, ms, s, vs} from '../../theme';
import {t12} from '../../services/visits';
import {todayISO} from '../../utils/dates';

/** What the check-out form sends. */
export type CheckOutForm = {
  meeting: boolean;
  /** YYYY-MM-DD, or null for "Do not follow up". */
  followUp: string | null;
  tasks: {text: string; done: boolean}[];
  notes: string;
};

type Props = {
  /** The visit being checked out of; null hides the sheet. */
  visit: Visit | null;
  onClose: () => void;
  onSubmit: (form: CheckOutForm) => void;
  /** The server is saving. */
  saving: boolean;
  /** Shown above the buttons when saving failed. */
  error?: string;
};

/**
 * Check Out, as in the previous app: was the meeting completed, the next follow-up date (or
 * "Do not follow up"), the tasks to do before that meeting, and notes. Nothing is compulsory.
 * Submitting it closes the visit.
 */
export function CheckOutSheet({visit, onClose, onSubmit, saving, error}: Props) {
  const [meeting, setMeeting] = useState(false);
  const [date, setDate] = useState('');
  const [noFollowUp, setNoFollowUp] = useState(false);
  const [tasks, setTasks] = useState<{text: string; done: boolean}[]>([]);
  const [notes, setNotes] = useState('');

  const visitId = visit?.id;
  useEffect(() => {
    setMeeting(false);
    setDate('');
    setNoFollowUp(false);
    setTasks([]);
    setNotes('');
  }, [visitId]);

  const submit = () =>
    onSubmit({
      meeting,
      // "Do not follow up" wins over a date picked earlier.
      followUp: noFollowUp || !date ? null : date,
      // An empty task row is simply left out.
      tasks: tasks.map(task => ({text: task.text.trim(), done: task.done})).filter(task => task.text),
      notes: notes.trim(),
    });

  const setTask = (index: number, changes: Partial<{text: string; done: boolean}>) =>
    setTasks(list => list.map((task, i) => (i === index ? {...task, ...changes} : task)));

  return (
    <Sheet
      visible={!!visit}
      onClose={() => !saving && onClose()}
      title="Check Out"
      footer={
        <>
          <Button variant="outline" title="Cancel" disabled={saving} onPress={onClose} />
          <Button variant="gold" title="Submit Check-Out" loading={saving} onPress={submit} />
        </>
      }>
      {visit && (
        <>
          <AppText bold>{visit.client}</AppText>
          {!!visit.in && (
            <AppText sm muted style={styles.when}>
              {'Checked in at ' + t12(visit.in.t)}
            </AppText>
          )}

          <AppText bold style={styles.label}>
            Meeting Completed
          </AppText>
          <View style={styles.chips}>
            {[
              ['Yes', true, '#16A34A'],
              ['No', false, '#DC2626'],
            ].map(([text, value, tint]) => {
              const on = meeting === value;
              return (
                <Pressable
                  key={String(text)}
                  onPress={() => setMeeting(value as boolean)}
                  accessibilityRole="button"
                  accessibilityLabel={'Meeting completed ' + text}
                  accessibilityState={{selected: on}}
                  style={[styles.chip, on && {backgroundColor: tint as string, borderColor: tint as string}]}>
                  <AppText sm bold color={on ? colors.white : colors.ink}>
                    {String(text)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <DateField
            label="Next Follow-up Date"
            value={noFollowUp ? '' : date}
            onChange={setDate}
            min={todayISO()}
            disabled={noFollowUp}
            placeholder="Pick a date"
          />
          <View style={styles.switchRow}>
            <AppText style={styles.flex}>Do not follow up</AppText>
            <Switch
              value={noFollowUp}
              onValueChange={setNoFollowUp}
              accessibilityLabel="Do not follow up"
              trackColor={{true: colors.green, false: colors.line}}
              thumbColor={colors.white}
            />
          </View>

          <AppText bold style={styles.label}>
            Task/s before Follow-up Meeting
          </AppText>
          {tasks.length === 0 && (
            <AppText sm muted style={styles.noTasks}>
              No tasks yet. Tap + to add one.
            </AppText>
          )}
          {tasks.map((task, index) => (
            <View key={index} style={styles.taskRow}>
              <Pressable
                onPress={() => setTask(index, {done: !task.done})}
                accessibilityRole="checkbox"
                accessibilityLabel={'Task ' + (index + 1) + ' done'}
                accessibilityState={{checked: task.done}}
                hitSlop={6}
                style={[styles.checkbox, task.done && styles.checkboxOn]}>
                {task.done && <Icon name="checkmark" size={16} color={colors.white} />}
              </Pressable>
              <TextInput
                value={task.text}
                onChangeText={text => setTask(index, {text})}
                placeholder="Enter task"
                placeholderTextColor={colors.placeholder}
                accessibilityLabel={'Task ' + (index + 1)}
                style={styles.taskInput}
              />
              <Pressable
                onPress={() => setTasks(list => list.filter((_, i) => i !== index))}
                accessibilityLabel={'Remove task ' + (index + 1)}
                hitSlop={8}>
                <Icon name="close-circle" size={24} color={colors.bad} />
              </Pressable>
            </View>
          ))}
          <View style={styles.addTask}>
            <Button
              small
              variant="outline"
              icon="add"
              title="Add Task"
              disabled={tasks.length >= 20}
              onPress={() => setTasks(list => [...list, {text: '', done: false}])}
            />
          </View>

          <Field label="Add Notes" value={notes} onChangeText={setNotes} multiline placeholder="Add your note here" />

          {!!error && (
            <AppText sm bold color={colors.bad}>
              {error}
            </AppText>
          )}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  when: {marginBottom: vs(12)},
  label: {fontSize: fs(14), marginBottom: vs(6)},
  chips: {flexDirection: 'row', gap: ms(8), marginBottom: vs(14)},
  chip: {
    paddingHorizontal: s(26),
    height: vs(40),
    borderRadius: ms(10),
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.white,
  },
  switchRow: {flexDirection: 'row', alignItems: 'center', marginTop: vs(-4), marginBottom: vs(14)},
  noTasks: {marginBottom: vs(8)},
  taskRow: {flexDirection: 'row', alignItems: 'center', gap: ms(10), marginBottom: vs(8)},
  checkbox: {
    width: s(24),
    height: s(24),
    borderRadius: ms(6),
    borderWidth: 1.5,
    borderColor: '#8A857A',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxOn: {backgroundColor: colors.green, borderColor: colors.green},
  taskInput: {
    flex: 1,
    minHeight: vs(46),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: ms(12),
    paddingHorizontal: s(12),
    paddingVertical: vs(8),
    fontFamily: fonts.regular,
    fontSize: fs(15),
    color: colors.ink,
    backgroundColor: colors.white,
  },
  addTask: {flexDirection: 'row', width: s(150), marginBottom: vs(14)},
});
