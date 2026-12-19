module.exports = {
  preset: 'jest-expo',
  resolver: '<rootDir>/jest-resolver.js',
  setupFiles: [
    'react-native-unistyles/mocks',
    // Gesture Handler's own mocks of its native module and native components.
    'react-native-gesture-handler/jestSetup.js',
    './src/unistyles.ts',
    './jest-setup.js',
  ],
  testMatch: ['**/?(*.)+(spec|test).ts?(x)'],
  // .maestro holds the Maestro flows (screen and visual tests): they run on a device, never in Jest.
  testPathIgnorePatterns: ['/node_modules/', '/.maestro/'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.stories.tsx',
    '!src/gallery/**',
    '!**/coverage/**',
    '!**/node_modules/**',
    '!**/babel.config.js',
    '!**/jest.setup.js',
    '!**/docs/**',
    '!**/cli/**',
  ],
  moduleFileExtensions: ['js', 'ts', 'tsx'],
  // immer's `exports` sends the `react-native` condition to its ES module build (10 and 11 alike), which
  // use-store-immer.spec.ts loads through zustand's immer middleware.
  transformIgnorePatterns: [
    `node_modules/(?!(?:.pnpm/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|@sentry/.*|native-base|standard-navigation|@shopify/flash-list|react-native-svg|@storybook/.*|storybook|immer))`,
  ],
  // coverageReporters: ['json-summary', ['text', { file: 'coverage.txt' }]],
  // reporters: [
  //   'default',
  //   ['github-actions', { silent: false }],
  //   'summary',
  //   [
  //     'jest-junit',
  //     {
  //       outputDirectory: 'coverage',
  //       outputName: 'jest-junit.xml',
  //       ancestorSeparator: ' › ',
  //       uniqueOutputName: 'false',
  //       suiteNameTemplate: '{filepath}',
  //       classNameTemplate: '{classname}',
  //       titleTemplate: '{title}',
  //     },
  //   ],
  // ],
  coverageDirectory: '<rootDir>/coverage/',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // lucide-react-native's `exports` sends the `react-native` condition to its ES module build (.mjs), which
    // Jest does not transform. Metro bundles that build; Jest gets the CommonJS one.
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
}
