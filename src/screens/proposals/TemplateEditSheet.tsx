import React from 'react';
import {Pressable, ScrollView, StyleSheet} from 'react-native';
import {
  AppText,
  Button,
  Card,
  ChoiceChips,
  Field,
  Sheet,
} from '../../components/ui';
import {colors, ms, s, vs} from '../../theme';
import {BUILTIN_FIELDS, parseTemplate} from './proposalHelpers';

/** Chips that append a placeholder to the template text. */
const INSERTS: [string, string][] = [
  ['Client name', '{{client_name}}'],
  ['Contact', '{{client_contact}}'],
  ['Text field', '{{field_name|Label}}'],
  ['Number', '{{count|Label|number}}'],
  ['Date', '{{on_date|Label|date}}'],
  ['Long text', '{{notes|Label|long}}'],
  ['Choice', '{{choice|Label|select:A;B;C}}'],
  ['Items table', '\n\n{{items}}\n\n'],
  ['Rate card', '\n\n{{ratecard}}\n\n'],
];

type Props = {
  /** The template being created / edited; null when the sheet is closed. */
  template: any;
  /** The categories a template can be filed under (the server's). */
  categories: string[];
  error: string;
  saving?: boolean;
  onChange: (template: any) => void;
  onCancel: () => void;
  onSave: () => void;
};

export function TemplateEditSheet({
  template,
  categories,
  error,
  saving,
  onChange,
  onCancel,
  onSave,
}: Props) {
  const parsed = template ? parseTemplate(template.src) : null;
  const toFill = parsed
    ? parsed.f.filter(field => !BUILTIN_FIELDS[field.k])
    : [];
  return (
    <Sheet
      visible={!!template}
      onClose={onCancel}
      title={template && template.id ? 'Edit template' : 'New template'}
      footer={
        <>
          <Button variant="outline" title="Cancel" onPress={onCancel} />
          <Button
            variant="gold"
            title="Save template"
            loading={saving}
            onPress={onSave}
          />
        </>
      }>
      {template && parsed && (
        <>
          <Field
            label="Template name"
            value={template.name}
            onChangeText={name => onChange({...template, name})}
          />
          <ChoiceChips
            label="Category"
            value={template.cat}
            onChange={cat => onChange({...template, cat})}
            options={categories}
          />
          <Field
            label="Short description"
            value={template.desc}
            onChangeText={desc => onChange({...template, desc})}
          />
          <AppText sm muted style={styles.mb4}>
            Insert a fill-in field
          </AppText>
          <ScrollView
            bounces={false}
            overScrollMode="never"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.insertScroll}
            contentContainerStyle={styles.chipRow}>
            {INSERTS.map(([label, token]) => (
              <Pressable
                key={label}
                onPress={() =>
                  onChange({...template, src: template.src + token})
                }
                style={styles.chip}>
                <AppText sm bold>
                  {label}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
          <Field
            label="Template text"
            value={template.src}
            onChangeText={src => onChange({...template, src})}
            multiline
            hint="# Heading · ## Sub-heading · - list line · {{key|Label|type}} for anything the salesperson fills in"
          />
          <Card tint={0} style={styles.pad10}>
            <AppText sm bold>
              {toFill.length} field{toFill.length === 1 ? '' : 's'} the
              salesperson will fill
              {parsed.tbl
                ? ' · ' +
                  (parsed.tbl === 'ratecard' ? 'rate card' : 'items table')
                : ''}
            </AppText>
            <AppText sm muted>
              {toFill.map(field => field.l).join(' · ') || 'None'}
            </AppText>
          </Card>
          {!!error && <AppText color={colors.bad}>{error}</AppText>}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  mb4: {marginBottom: vs(4)},
  insertScroll: {flexGrow: 0, marginBottom: vs(8)},
  chipRow: {gap: ms(6)},
  chip: {
    paddingHorizontal: s(10),
    height: vs(32),
    borderRadius: ms(10),
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
  },
  pad10: {padding: ms(10)},
});
