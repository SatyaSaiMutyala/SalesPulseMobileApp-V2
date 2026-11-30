/** The shimmer loading placeholder: every shape draws, and it says "Loading" to a screen reader. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Bone, Skeleton} from '../src/components/ui';
import type {SkeletonKind} from '../src/components/ui';

const render = async (element: React.ReactElement) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(element);
  });
  return tree;
};
const bones = (tree: ReactTestRenderer.ReactTestRenderer) => tree.root.findAllByType(Bone).length;

test.each<[SkeletonKind, number]>([
  ['cards', 4 * 8],
  ['rows', 6 * 3],
  ['tiles', 4 * 3],
  ['day', 3 * 4],
  ['lines', 5],
])('%s draws its blocks', async (kind, expected) => {
  const tree = await render(<Skeleton kind={kind} />);
  expect(bones(tree)).toBe(expected);
  const box = tree.root.findByProps({accessibilityLabel: 'Loading'});
  expect(box.props.accessibilityState).toEqual({busy: true});
});

test('count sets how many cards or lines are drawn', async () => {
  expect(bones(await render(<Skeleton kind="cards" count={2} />))).toBe(16);
  expect(bones(await render(<Skeleton kind="lines" count={3} />))).toBe(3);
  expect(bones(await render(<Skeleton kind="detail" />))).toBeGreaterThan(15);
});
