import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  Icon,
  Pill,
  Screen,
  SearchBar,
  Sheet,
  useToast,
} from '../../components/ui';
import {colors, ms, vs} from '../../theme';
import {ActingAsSheet} from './ActingAsSheet';
import {ExternalProposalSheet} from './ExternalProposalSheet';
import {TemplateEditSheet} from './TemplateEditSheet';
import {
  BUILTIN_FIELDS,
  LEVEL_LABELS,
  TODAY,
  clone,
  fmtDate,
  parseTemplate,
} from './proposalHelpers';
import {setProposalsState, useProposalsState} from './proposalsStore';

const BLANK_TEMPLATE_SRC =
  '# Proposal for {{service|Service offered}}\n\nDear {{client_contact}},\n\nThank you for your interest in TrustLab Diagnostics.\n\n{{items}}\n\n## Terms & conditions\n\n{{terms|Terms & conditions|long}}';

type Props = {
  me: any;
  search: string;
  onSearch: (text: string) => void;
  onUse: (template: any) => void;
};

/** "New proposal": the template list, plus template management and external proposals. */
export function TemplateChooser({me, search, onSearch, onUse}: Props) {
  const navigation = useNavigation<any>();
  const {toast} = useToast();
  const state = useProposalsState();
  const [whoOpen, setWhoOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [external, setExternal] = useState<any>(null);
  const [error, setError] = useState('');

  // Only head office and management can add or change templates.
  const canManage = !!me.admin || me.lv === 'country' || me.lv === 'staff';

  const saveTemplate = () => {
    if (!editing.name.trim()) {
      setError('Give the template a name.');
      return;
    }
    if (!editing.src.trim()) {
      setError('The template has no text.');
      return;
    }
    const template = {
      ...editing,
      id: editing.id || 't-' + Date.now(),
      by: editing.by || me.n,
      on: editing.on || TODAY,
      file: editing.file || 'created in Sales Pulse',
    };
    setProposalsState({
      TL: editing.id
        ? state.TL.map(t => (t.id === template.id ? template : t))
        : [...state.TL, template],
    });
    setEditing(null);
    toast('Template saved');
  };

  const registerExternal = () => {
    if (!external.org.trim()) {
      setError('Enter the client.');
      return;
    }
    const id = state.P.reduce((max, p) => Math.max(max, p.id || 0), 0) + 1;
    setProposalsState({
      P: [
        {
          id,
          ref: external.ref.trim() || 'EXT-' + id,
          org: external.org.trim(),
          tn: 'External' + (external.fl ? ' · ' + external.fl : ''),
          value: external.val === '' ? null : +external.val,
          date: external.dt,
          status: external.st,
          ext: true,
          o: me.id,
        },
        ...state.P,
      ],
    });
    setExternal(null);
    toast('External proposal registered');
  };

  return (
    <Screen
      title="New proposal"
      subtitle="Choose a pre-drafted template"
      back
      onBack={() => navigation.goBack()}>
      <Pressable onPress={() => setWhoOpen(true)}>
        <Card style={styles.pad12}>
          <AppText mono sm muted bold>
            ACTING AS
          </AppText>
          <View style={styles.between}>
            <AppText bold style={styles.flex}>
              {me.n} · {LEVEL_LABELS[me.lv]}
            </AppText>
            <Icon name="chevron-down" size={20} />
          </View>
        </Card>
      </Pressable>

      <View style={styles.tools}>
        <Button
          small
          variant="outline"
          icon="albums"
          title="Templates"
          onPress={() => setTemplatesOpen(true)}
        />
        <Button
          small
          variant="outline"
          icon="cloud-upload"
          title="External"
          onPress={() => {
            setError('');
            setExternal({org: '', ref: '', dt: TODAY, val: '', st: 'Sent', fl: ''});
          }}
        />
        <Button
          small
          variant="outline"
          icon="bookmark"
          title="Saved"
          onPress={() => navigation.navigate('PSaved')}
        />
      </View>

      <SearchBar value={search} onChangeText={onSearch} placeholder="Search templates" />

      {state.TL.filter(
        t =>
          !search ||
          (t.name + t.cat + t.desc).toLowerCase().includes(search.toLowerCase()),
      ).map((template, index) => {
        const parsed = parseTemplate(template.src);
        const toFill = parsed.f.filter(field => !BUILTIN_FIELDS[field.k]);
        const table = parsed.tbl;
        return (
          <Card
            key={template.id}
            tint={index}
            onPress={() => onUse(template)}
            style={styles.pad14}>
            <View style={styles.between}>
              <AppText bold style={styles.flex}>
                {template.name}
              </AppText>
              <Pill label={template.cat} tone="neutral" />
            </View>
            <AppText sm muted>
              {template.desc}
            </AppText>
            <AppText sm style={styles.mt6}>
              {toFill.length} detail{toFill.length === 1 ? '' : 's'} to fill
              {table ? (table === 'ratecard' ? ' · rate card' : ' · priced items') : ''}
            </AppText>
            <AppText sm bold color={colors.green} style={styles.mt4}>
              Use this template →
            </AppText>
          </Card>
        );
      })}

      <ActingAsSheet
        who={state.who}
        visible={whoOpen}
        onClose={() => setWhoOpen(false)}
      />

      <Sheet
        visible={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        title="Templates"
        footer={
          <>
            {canManage && (
              <Button
                variant="gold"
                title="+ New template"
                onPress={() => {
                  setTemplatesOpen(false);
                  setError('');
                  setEditing({
                    id: null,
                    name: '',
                    cat: 'Other',
                    desc: '',
                    src: BLANK_TEMPLATE_SRC,
                  });
                }}
              />
            )}
            <Button
              variant="outline"
              title="Close"
              onPress={() => setTemplatesOpen(false)}
            />
          </>
        }>
        <AppText sm muted style={styles.mb8}>
          Pre-drafted proposals your sales team fills in.
          {canManage ? '' : ' Only head office and management can add or change templates.'}
        </AppText>
        {state.TL.map(template => (
          <Card key={template.id} style={styles.pad12}>
            <AppText bold>{template.name}</AppText>
            <AppText sm muted>
              {template.cat} · {template.file || 'created in Sales Pulse'} · by{' '}
              {template.by} on {fmtDate(template.on)}
            </AppText>
            <View style={styles.templateActions}>
              <Pressable
                onPress={() => {
                  setTemplatesOpen(false);
                  onUse(template);
                }}>
                <AppText sm bold color={colors.green}>
                  Use
                </AppText>
              </Pressable>
              {canManage && (
                <Pressable
                  onPress={() => {
                    setTemplatesOpen(false);
                    setError('');
                    setEditing(clone(template));
                  }}>
                  <AppText sm bold color={colors.green}>
                    Edit
                  </AppText>
                </Pressable>
              )}
              {/* Built-in templates cannot be deleted. */}
              {canManage && !template.seed && (
                <Pressable
                  onPress={() =>
                    setProposalsState({TL: state.TL.filter(t => t.id !== template.id)})
                  }>
                  <AppText sm bold color={colors.bad}>
                    Delete
                  </AppText>
                </Pressable>
              )}
            </View>
          </Card>
        ))}
      </Sheet>

      <TemplateEditSheet
        template={editing}
        error={error}
        onChange={setEditing}
        onCancel={() => setEditing(null)}
        onSave={saveTemplate}
      />

      <ExternalProposalSheet
        form={external}
        error={error}
        onChange={setExternal}
        onCancel={() => setExternal(null)}
        onRegister={registerExternal}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  pad12: {padding: ms(12)},
  pad14: {padding: ms(14)},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  tools: {flexDirection: 'row', gap: ms(8), marginBottom: vs(12)},
  mt4: {marginTop: vs(4)},
  mt6: {marginTop: vs(6)},
  mb8: {marginBottom: vs(8)},
  templateActions: {flexDirection: 'row', gap: ms(16), marginTop: vs(8)},
});
