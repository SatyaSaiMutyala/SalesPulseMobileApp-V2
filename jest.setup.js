/* eslint-env jest */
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

/* Secure storage: an in-memory stand-in for the Keychain / Keystore. */
jest.mock('react-native-keychain', () => {
  let stored = null;
  return {
    ACCESSIBLE: {AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AfterFirstUnlockThisDeviceOnly'},
    setGenericPassword: jest.fn(async (username, password) => {
      stored = {username, password};
      return true;
    }),
    getGenericPassword: jest.fn(async () => stored || false),
    resetGenericPassword: jest.fn(async () => {
      stored = null;
      return true;
    }),
  };
});

/* File pickers: native screens that cannot open under Jest. */
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(async () => []),
  types: {pdf: 'application/pdf', images: 'image/*'},
  errorCodes: {OPERATION_CANCELED: 'OPERATION_CANCELED'},
  isErrorWithCode: () => false,
}));
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({didCancel: true})),
  launchImageLibrary: jest.fn(async () => ({didCancel: true})),
}));

/* GPS: a fixed position, so check-in can be tested without a phone. */
jest.mock('@react-native-community/geolocation', () => ({
  setRNConfiguration: jest.fn(),
  requestAuthorization: jest.fn(success => success && success()),
  getCurrentPosition: jest.fn(success =>
    success({coords: {latitude: 17.4435, longitude: 78.461, accuracy: 18}, mocked: false, timestamp: Date.now()}),
  ),
}));
