module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
    'plugin:boundaries/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs'],
  parser: '@typescript-eslint/parser',
  plugins: ['react-refresh', 'boundaries'],
  settings: {
    'boundaries/elements': [
      { type: 'main',    pattern: 'src/main.tsx',  mode: 'file' },
      { type: 'layout',  pattern: 'src/layouts',   mode: 'folder' },
      { type: 'module',  pattern: 'src/modules/*', mode: 'folder', capture: ['name'] },
      { type: 'shared',  pattern: 'src/shared/*',  mode: 'folder' },
      { type: 'global',  pattern: 'src/hooks',     mode: 'folder' },
      { type: 'legacy',  pattern: 'src/contexts',  mode: 'folder' },
      { type: 'legacy',  pattern: 'src/api',       mode: 'folder' },
      { type: 'legacy',  pattern: 'src/types',     mode: 'folder' },
    ],
    'import/resolver': { typescript: { project: './tsconfig.json' } },
  },
  rules: {
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    // Boundaries rules: off by default to keep existing `npm run lint` green.
    // Activate via `npm run lint:boundaries` which overrides to warn.
    'boundaries/element-types': 'off',
    'boundaries/no-unknown': 'off',
    'boundaries/no-unknown-files': 'off',
  },
};
