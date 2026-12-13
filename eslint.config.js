import globals from 'globals';

export default [
  {
    files: ['packages/*/src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-undef': 'error',
      'no-const-assign': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',
      'no-duplicate-imports': 'error',
      'no-unreachable': 'error',
      'eqeqeq': ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'warn',
    },
  },
  {
    files: ['packages/web-components/src/ssr.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      'packages/html/**',
      '.idea/**',
      // Generated output — kept honest by the CI generate-diff gate, not lint.
      // (espree can't parse the generated TS wrappers anyway.)
      'packages/react/src/**',
      'packages/vue/src/**',
      'packages/svelte/src/**',
      'packages/angular/src/**',
      'packages/angular/[A-Z]*/**',
      'packages/solid/src/**',
      'packages/preact/src/**',
      'packages/icons/src/phosphor/**',
      'packages/icons/src/lucide/**',
      'packages/web-components/src/**/*.register.js',
      'packages/web-components/src/register.js',
      'packages/web-components/src/base.css',
    ],
  },
];
