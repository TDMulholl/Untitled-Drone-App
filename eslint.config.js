const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['node_modules/*', 'android/*', '.expo/*', 'dist/*', '.superpowers/*'] },
  // Calculations stay free of phone code, so the later web app can reuse them.
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react*', 'expo*', '**/data/*', '**/ui/*'] }],
    },
  },
  // Stand-ins for phone parts must be loaded with require.
  { files: ['test/**'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
]);
