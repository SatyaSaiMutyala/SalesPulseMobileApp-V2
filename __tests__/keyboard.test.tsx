/** KeyboardAvoider on Android: the bottom edge moves up to the keyboard's top, worked out from the keyboard's height. */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Dimensions, Keyboard, Platform, Text, View} from 'react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 30, bottom: 24, left: 0, right: 0}),
}));

const {KeyboardAvoider} = require('../src/components/ui/KeyboardAvoider');

type Handler = (event: any) => void;
let handlers: Record<string, Handler[]>;
const keyboard = (name: string, event: any = {}) =>
  ReactTestRenderer.act(async () => (handlers[name] || []).forEach(handler => handler(event)));
const realOS = Platform.OS;

beforeEach(() => {
  handlers = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: Handler) => {
    (handlers[name] = handlers[name] || []).push(handler);
    return {remove: () => {}};
  }) as any);
  jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
  jest.spyOn(Dimensions, 'get').mockReturnValue({width: 400, height: 900, scale: 2, fontScale: 1});
  (Platform as any).OS = 'android';
});
afterEach(() => {
  (Platform as any).OS = realOS;
  jest.restoreAllMocks();
});

/** The avoider's own view sits at `y` and is `h` tall in the window. */
async function mount(y: number, h: number) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <KeyboardAvoider style={{flex: 1}}>
        <Text>Message</Text>
      </KeyboardAvoider>,
      {createNodeMock: () => ({measureInWindow: (done: any) => done(0, y, 400, h)})},
    );
  });
  // The test View does not measure: give the avoider's view where it sits in the window.
  const host = tree.root.findAllByType(View)[0];
  const measured = (done: any) => done(0, y, 400, h);
  if (host.instance) {
    host.instance.measureInWindow = measured;
  }
  const padding = () => {
    const root = tree.root.findAllByType(View)[0];
    const flat = Object.assign({}, ...[].concat(root.props.style).filter(Boolean));
    return flat.paddingBottom || 0;
  };
  return {tree, padding};
}

test('a full screen moves up by the keyboard and the navigation bar under it', async () => {
  // Screen 900 tall; keyboard 300 above a 24 navigation bar: its top is at 576.
  const {tree, padding} = await mount(0, 900);
  expect(padding()).toBe(0);
  await keyboard('keyboardDidShow', {endCoordinates: {height: 300, screenY: 900}});
  expect(padding()).toBe(324);
  await keyboard('keyboardDidHide', {endCoordinates: {height: 0, screenY: 900}});
  expect(padding()).toBe(0);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a tab screen that ends above the tab bar moves up only by what the keyboard covers of it', async () => {
  // Ends at 820 (the tab bar and navigation bar below): the keyboard covers 820 − 576 = 244 of it.
  const {tree, padding} = await mount(0, 820);
  await keyboard('keyboardDidShow', {endCoordinates: {height: 300, screenY: 900}});
  expect(padding()).toBe(244);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('a view already above the keyboard does not move', async () => {
  const {tree, padding} = await mount(100, 400);
  await keyboard('keyboardDidShow', {endCoordinates: {height: 300, screenY: 900}});
  expect(padding()).toBe(0);
  await ReactTestRenderer.act(async () => tree.unmount());
});
