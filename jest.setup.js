/* Test doubles for native modules, so screens can be rendered under Jest. */
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  const {Text} = require('react-native');
  return {Ionicons: ({name}) => React.createElement(Text, null, `icon:${name}`)};
});

jest.mock('react-native-linear-gradient', () => {
  const React = require('react');
  const {View} = require('react-native');
  return ({children, style}) => React.createElement(View, {style}, children);
});

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);
