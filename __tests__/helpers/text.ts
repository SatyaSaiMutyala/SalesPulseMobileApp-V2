import type ReactTestRenderer from 'react-test-renderer';

/**
 * Everything drawn on screen, as one string to search in. Props that hold other
 * elements (a list's pull-to-refresh control) are left out: they are not text
 * and cannot be written as JSON.
 */
/** Props that hold elements, not text. What they draw is in the tree anyway. */
const ELEMENT_PROPS = ['refreshControl', 'ListHeaderComponent', 'ListFooterComponent', 'ListEmptyComponent'];

export const screenText = (tree: ReactTestRenderer.ReactTestRenderer): string =>
  JSON.stringify(tree.toJSON(), (key, value) => (ELEMENT_PROPS.includes(key) ? undefined : value));
