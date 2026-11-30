import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Pill,
  Screen,
  SearchBar,
  Sheet,
  Skeleton,
  showSnack,
} from '../../components/ui';
import {isApiError} from '../../api/types';
import {
  useDeleteProposalTemplateMutation,
  useProposalTemplatesQuery,
  useRegisterExternalProposalMutation,
  useSaveProposalTemplateMutation,
} from '../../features/proposals/proposalsApi';
import type {
  ProposalOptions,
  ProposalTemplate,
} from '../../features/proposals/proposalsApi';
import {useDebounced} from '../../hooks/useDebounced';
import {colors, ms, vs} from '../../theme';
import {ExternalProposalSheet, NEXT_STEPS} from './ExternalProposalSheet';
import {TemplateEditSheet} from './TemplateEditSheet';
import {fmtDate} from './proposalHelpers';

const BLANK_TEMPLATE_SRC =
  '# Proposal for {{service|Service offered}}\n\nDear {{client_contact}},\n\nThank you for your interest in TrustLab Diagnostics.\n\n{{items}}\n\n## Terms & conditions\n\n{{terms|Terms & conditions|long}}';

type Props = {
  /** The server's choices and who is signed in; undefined while loading. */
  options: ProposalOptions | undefined;
  onUse: (template: ProposalTemplate) => void;
};

/** "New proposal": the template list (from the server), plus template management and external proposals. */
export function TemplateChooser({options, onUse}: Props) {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [external, setExternal] = useState<any>(null);
  const [error, setError] = useState('');

  const search = useDebounced(query.trim(), 400);
  const {
    data: templates,
    isLoading,
    isError,
    refetch,
  } = useProposalTemplatesQuery(search || undefined);
  // The "Templates" sheet lists every template, whatever is typed in the search.
  const {data: allTemplates} = useProposalTemplatesQuery(undefined, {
    skip: !templatesOpen,
  });
  const [saveTemplate, {isLoading: savingTemplate}] =
    useSaveProposalTemplateMutation();
  const [deleteTemplate] = useDeleteProposalTemplateMutation();
  const [registerExternal, {isLoading: registering}] =
    useRegisterExternalProposalMutation();

  // Only management can add or change templates.
  const canManage = !!options?.can_manage_templates;

  const submitTemplate = async () => {
    if (!editing.name.trim()) {
      setError('Give the template a name.');
      return;
    }
    if (!editing.src.trim()) {
      setError('The template has no text.');
      return;
    }
    try {
      const saved = await saveTemplate({
        id: editing.id,
        name: editing.name,
        cat: editing.cat,
        desc: editing.desc,
        src: editing.src,
      }).unwrap();
      setEditing(null);
      showSnack(saved.message);
    } catch (reason) {
      setError(
        isApiError(reason)
          ? reason.message
          : 'The template could not be saved.',
      );
    }
  };

  const submitExternal = async () => {
    if (!external.org.trim()) {
      setError('Enter the client.');
      return;
    }
    try {
      const saved = await registerExternal({
        org: external.org,
        ref: external.ref,
        date: external.dt,
        value: external.val,
        file: external.fl,
        submit: external.st === NEXT_STEPS[0],
      }).unwrap();
      setExternal(null);
      showSnack(saved.message);
    } catch (reason) {
      setError(
        isApiError(reason)
          ? reason.message
          : 'The proposal could not be registered.',
      );
    }
  };

  return (
    <Screen
      title="New proposal"
      subtitle="Choose a pre-drafted template"
      back
      onBack={() => navigation.goBack()}
      sample={false}
      onRefresh={refetch}>
      {!!options && (
        <Card style={styles.pad12}>
          <AppText mono sm muted bold>
            PREPARED BY
          </AppText>
          <AppText bold>
            {options.me.name +
              (options.me.designation ? ' · ' + options.me.designation : '')}
          </AppText>
        </Card>
      )}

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
            if (!options) {
              return;
            }
            setError('');
            setExternal({
              org: '',
              ref: '',
              dt: options.today,
              val: '',
              st: NEXT_STEPS[0],
              fl: '',
            });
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

      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder="Search templates"
      />

      {isLoading || !options ? (
        <Skeleton kind="cards" count={4} />
      ) : isError ? (
        <>
          <EmptyState text="The templates could not be loaded." />
          <Button variant="outline" title="Try again" onPress={refetch} />
        </>
      ) : templates && templates.length ? (
        templates.map((template, index) => (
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
              {`${template.to_fill} detail${
                template.to_fill === 1 ? '' : 's'
              } to fill` +
                (template.table
                  ? template.table === 'ratecard'
                    ? ' · rate card'
                    : ' · priced items'
                  : '')}
            </AppText>
            <AppText sm bold color={colors.green} style={styles.mt4}>
              Use this template →
            </AppText>
          </Card>
        ))
      ) : (
        <EmptyState
          text={
            search
              ? 'No template matches. Clear the search to see them all.'
              : 'There are no proposal templates yet.'
          }
        />
      )}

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
                    cat: options?.categories.slice(-1)[0] || 'Other',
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
          {'Pre-drafted proposals your sales team fills in.' +
            (canManage ? '' : ' Only management can add or change templates.')}
        </AppText>
        {!allTemplates ? (
          <Skeleton kind="rows" count={4} />
        ) : (
          allTemplates.map(template => (
            <Card key={template.id} style={styles.pad12}>
              <AppText bold>{template.name}</AppText>
              <AppText sm muted>
                {`${template.cat} · ${
                  template.file || 'created in Sales Pulse'
                } · by ${template.by} on ${fmtDate(template.on)}`}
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
                {/* A template designed on the website (rich layout) is changed there. */}
                {template.can.edit && (
                  <Pressable
                    onPress={() => {
                      setTemplatesOpen(false);
                      setError('');
                      setEditing({
                        id: template.id,
                        name: template.name,
                        cat: template.cat,
                        desc: template.desc,
                        src: template.src,
                      });
                    }}>
                    <AppText sm bold color={colors.green}>
                      Edit
                    </AppText>
                  </Pressable>
                )}
                {/* Built-in templates cannot be deleted. */}
                {template.can.delete && (
                  <Pressable
                    onPress={() =>
                      deleteTemplate(template.id)
                        .unwrap()
                        .then(done => showSnack(done.message))
                        .catch(() => {})
                    }>
                    <AppText sm bold color={colors.bad}>
                      Delete
                    </AppText>
                  </Pressable>
                )}
              </View>
            </Card>
          ))
        )}
      </Sheet>

      <TemplateEditSheet
        template={editing}
        categories={options?.categories || []}
        error={error}
        saving={savingTemplate}
        onChange={setEditing}
        onCancel={() => setEditing(null)}
        onSave={submitTemplate}
      />

      <ExternalProposalSheet
        form={external}
        tier={options ? options.tiers[options.rules.ext] : ''}
        error={error}
        saving={registering}
        onChange={setExternal}
        onCancel={() => setExternal(null)}
        onRegister={submitExternal}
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
