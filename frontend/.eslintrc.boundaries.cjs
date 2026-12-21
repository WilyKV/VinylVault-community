/**
 * ESLint boundaries configuration — enforced in error mode.
 * Run via: npm run lint:boundaries
 * Also integrated into the standard `npm run lint` CI step.
 */
module.exports = {
  extends: ['./.eslintrc.cjs'],
  rules: {
    'boundaries/element-types': [
      'error',
      {
        default: 'disallow',
        rules: [
          // Entry point can import anything
          { from: 'main', allow: ['*'] },
          // Layout can use modules, shared, global and legacy
          { from: 'layout', allow: ['module', 'shared', 'global', 'legacy'] },
          // Each module can use shared, global, and same module only
          {
            from: 'module',
            allow: [
              'shared',
              'global',
              'legacy',
              ['module', { name: '${from.name}' }],
            ],
          },
          // Shared can only use shared and global (no cross-module imports)
          { from: 'shared', allow: ['shared', 'global'] },
          // Global hooks can use shared and global
          { from: 'global', allow: ['shared', 'global'] },
          // Legacy code can use anything (migration in progress)
          { from: 'legacy', allow: ['shared', 'module', 'global', 'legacy'] },
        ],
      },
    ],
    'boundaries/no-unknown': 'warn',
    'boundaries/no-unknown-files': 'off',
  },
};
