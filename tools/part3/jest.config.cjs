module.exports = {
  rootDir: '../..',
  testEnvironment: 'node',
  moduleDirectories: ['node_modules', '<rootDir>/tools/part3/node_modules'],
  testMatch: ['<rootDir>/tests/auth-gateway/*.test.js'],
  collectCoverageFrom: ['src/auth-gateway/**/*.js'],
  coverageDirectory: '<rootDir>/docs/part3/evidence/coverage',
  coverageReporters: ['text', 'json-summary', 'lcov'],
};
