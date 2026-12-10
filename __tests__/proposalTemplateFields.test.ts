/** Template fields as the website reads them: {{key|Label|type|default}}, "?type" optional, "Group · Label". */
import {checklist, fieldLabel, newDraft, parseTemplate, templateDefaults} from '../src/screens/proposals/proposalHelpers';

const SRC = [
  'Dear {{client_name}},',
  'Term: {{term|Terms · Term (years)|number|5}} years.',
  'Revenue share: {{share|Terms · Revenue share (%)|number|30}}%.',
  'Mode: {{mode|Terms · Billing mode|select:Monthly;Quarterly|Monthly}}.',
  'Remarks: {{remarks|Remarks|?long}}',
  'Site: {{site|Hospital site}}',
].join('\n\n');

test('type, default and optional are read apart', () => {
  const fields = parseTemplate(SRC).f.filter(f => f.k !== 'client_name');
  const byKey = Object.fromEntries(fields.map(f => [f.k, f]));
  expect(byKey.term).toMatchObject({t: 'number', d: '5', o: false, l: 'Terms · Term (years)'});
  expect(byKey.mode).toMatchObject({t: 'select:Monthly;Quarterly', d: 'Monthly'});
  expect(byKey.remarks).toMatchObject({t: 'long', d: '', o: true});
  expect(byKey.site).toMatchObject({t: 'text', o: false});
  // the select's options no longer carry the default as an extra option
  expect(byKey.mode.t.slice(7).split(';')).toEqual(['Monthly', 'Quarterly']);
});

test('a new proposal starts with the template defaults', () => {
  expect(templateDefaults(SRC)).toEqual({term: '5', share: '30', mode: 'Monthly'});
  const draft = newDraft({id: 1, name: 'HLM', cat: 'Hospital', src: SRC} as any, {today: '2026-12-05', me: {name: 'K Balaji', designation: 'TGM', code: 'TLC0169'}} as any);
  expect(draft.f).toEqual({term: '5', share: '30', mode: 'Monthly'});
});

test('only required details count; an optional one may stay blank', () => {
  const draft = newDraft({id: 1, name: 'HLM', cat: 'Hospital', src: SRC} as any, {today: '2026-12-05', me: {name: 'K Balaji', designation: 'TGM', code: 'TLC0169'}} as any);
  // term, share, mode (defaults) + site = 4 required; remarks is optional
  expect(checklist(draft).find(([label]) => label.startsWith('Details'))).toEqual(['Details 3/4', false]);
  draft.f.site = 'Begumpet';
  expect(checklist(draft).find(([label]) => label.startsWith('Details'))).toEqual(['Details 4/4', true]);
});

test('labels are grouped and optional ones say so', () => {
  const [term, , , remarks] = parseTemplate(SRC).f.filter(f => f.k !== 'client_name');
  expect(fieldLabel(term)).toEqual({group: 'Terms', label: 'Term (years)'});
  expect(fieldLabel(remarks)).toEqual({group: '', label: 'Remarks (optional)'});
});

test('the preview prints numbers and dates as the website, and a blank optional detail as nothing', () => {
  const {proposalText} = require('../src/screens/proposals/proposalHelpers');
  const src = 'Investment: {{inv|Capex (₹)|number|500000}}\n\nStart: {{start_date|Start date}}\n\nNote: {{remarks|Remarks|?text}}.';
  const draft = newDraft({id: 1, name: 'HLM', cat: 'Hospital', src} as any, {today: '2026-12-05', me: {name: 'K Balaji', designation: 'TGM', code: 'TLC0169'}} as any);
  draft.f.start_date = '2026-12-05';
  const text = proposalText(draft);
  expect(text).toContain('Investment: 5,00,000');
  expect(text).toContain('Start: 5 Dec 2026');
  expect(text).toContain('Note: .');
});
