module.exports = {
  preset: '@react-native/jest-preset',
  // Cached server data is kept on timers (up to a day for the picker lists); do not wait for them.
  forceExit: true,
  // The screen tests wait real milliseconds for the stand-in server. With every core busy those
  // waits run out before the answer is drawn, so the files are run two at a time.
  maxWorkers: 2,
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/helpers/'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-size-matters|react-native-screens|react-native-safe-area-context|react-native-linear-gradient|react-native-keychain|react-native-image-picker|@react-native-documents|@react-native-vector-icons|@reduxjs/toolkit|react-redux|immer|redux|reselect|redux-thunk)/)',
  ],
};
