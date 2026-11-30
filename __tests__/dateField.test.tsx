/** The reusable date picker: what it shows, what it returns, and its limits. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {DateField, formatDate} from '../src/components/ui';
import {todayISO} from '../src/utils/dates';

type Tree = ReactTestRenderer.ReactTestRenderer;

async function mount(props: Partial<React.ComponentProps<typeof DateField>> = {}) {
  const onChange = jest.fn();
  let tree!: Tree;
  const render = (value: string) => (
    <SafeAreaProvider>
      <DateField label="Expected close date" value={value} onChange={onChange} {...props} />
    </SafeAreaProvider>
  );
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(render(props.value ?? ''));
  });
  return {tree, onChange};
}

const byLabel = (tree: Tree, label: string) =>
  tree.root.findAll(node => typeof node.props.onPress === 'function' && node.props.accessibilityLabel === label).pop()!;
const press = (tree: Tree, label: string) => ReactTestRenderer.act(async () => byLabel(tree, label).props.onPress());
const textOf = (node: ReactTestRenderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('');
const pressText = (tree: Tree, text: string) =>
  ReactTestRenderer.act(async () =>
    tree.root
      .findAll(node => typeof node.props.onPress === 'function' && textOf(node) === text)
      .pop()!
      .props.onPress(),
  );
/** Whether a day can be tapped. */
const canPick = (tree: Tree, label: string) => !byLabel(tree, label).props.disabled;
const field = (tree: Tree) =>
  tree.root.find(node => (node.type as any) === 'View' && node.props.accessibilityRole === 'button' && node.props.accessibilityLabel === 'Expected close date');

test('formatDate turns the saved value into something a person reads', () => {
  expect(formatDate('2026-11-28')).toBe('28 Nov 2026');
  expect(formatDate('2027-01-05')).toBe('5 Jan 2027');
  expect(formatDate('')).toBe('');
  expect(formatDate('next week')).toBe('next week');
});

test('shows the chosen date, opens on its month, and returns YYYY-MM-DD', async () => {
  const {tree, onChange} = await mount({value: '2026-12-15'});
  expect(field(tree).props.accessibilityValue.text).toBe('15 Dec 2026');

  await press(tree, 'Expected close date');
  expect(JSON.stringify(tree.toJSON())).toContain('December 2026');
  expect(byLabel(tree, '15 Dec 2026').props.accessibilityState.selected).toBe(true);

  await press(tree, '24 Dec 2026');
  expect(onChange).toHaveBeenCalledWith('2026-12-24');
});

test('moves between months and jumps by month and year', async () => {
  const {tree, onChange} = await mount({value: '2026-12-15'});
  await press(tree, 'Expected close date');

  await press(tree, 'Next month');
  expect(JSON.stringify(tree.toJSON())).toContain('January 2027');
  await press(tree, 'Previous month');
  await press(tree, 'Previous month');
  expect(JSON.stringify(tree.toJSON())).toContain('November 2026');

  // Jump: tap the month name, go forward a year, pick March.
  await press(tree, 'Change month and year');
  await press(tree, 'Next year');
  await press(tree, 'March 2027');
  expect(JSON.stringify(tree.toJSON())).toContain('March 2027');
  await press(tree, '9 Mar 2027');
  expect(onChange).toHaveBeenCalledWith('2027-03-09');
});

test('days outside the allowed range cannot be picked', async () => {
  const {tree, onChange} = await mount({value: '2026-11-20', min: '2026-11-18', max: '2026-11-25'});
  await press(tree, 'Expected close date');

  expect(canPick(tree, '17 Nov 2026')).toBe(false);
  expect(canPick(tree, '18 Nov 2026')).toBe(true);
  expect(canPick(tree, '25 Nov 2026')).toBe(true);
  expect(canPick(tree, '26 Nov 2026')).toBe(false);
  // The range is inside one month, so there is no other month to go to.
  expect(byLabel(tree, 'Previous month').props.disabled).toBe(true);
  expect(byLabel(tree, 'Next month').props.disabled).toBe(true);

  await press(tree, '18 Nov 2026');
  expect(onChange).toHaveBeenCalledWith('2026-11-18');
});

test('Today and Clear', async () => {
  const today = todayISO();
  const {tree, onChange} = await mount({value: '2020-01-01'});
  await press(tree, 'Expected close date');
  await pressText(tree, 'Today');
  expect(onChange).toHaveBeenLastCalledWith(today);

  await press(tree, 'Expected close date');
  await pressText(tree, 'Clear');
  expect(onChange).toHaveBeenLastCalledWith('');
});

test('Today is not offered when it is outside the range, and an empty field opens on the first allowed month', async () => {
  const {tree} = await mount({min: '2031-05-10'});
  expect(field(tree).props.accessibilityValue.text).toBe('Select date');
  await press(tree, 'Expected close date');
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('May 2031');
  expect(text).not.toContain('"Today"');
  expect(text).not.toContain('"Clear"');
});
