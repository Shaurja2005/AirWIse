import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'public/**',
      'node_modules/**',
      'docs/**',
      '**/*.mjs',
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  // ── Server + shared: type-aware linting ────────────────────────────────────
  {
    files: ['src/server/**/*.ts', 'src/shared/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      complexity: ['error', { max: 10 }],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': [
        'error',
        { max: 40, skipBlankLines: true, skipComments: true, IIFEs: true },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/routes/**', '**/services/**', '**/adapters/**'],
              message: 'Domain and shared code cannot import routes, services, or adapters.',
            },
          ],
        },
      ],
    },
  },
  // ── Client: syntax/style only — type-aware rules disabled (separate tsconfig) ─
  {
    files: ['src/client/**/*.ts'],
    languageOptions: {
      // No projectService here — avoids the "not found by project service" error.
      // Type-correctness for client code is enforced by: npm run typecheck (tsc -p tsconfig.client.json)
      parserOptions: {},
    },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      // Disable type-aware rules that require a project
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      complexity: ['error', { max: 10 }],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      // Client event-wiring functions legitimately exceed 40 lines; size is bounded by max-lines
      'max-lines-per-function': 'off',
    },
  },
  // ── Domain purity rules ────────────────────────────────────────────────────
  {
    files: ['src/server/domain/**/*.ts', 'src/shared/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Date',
          property: 'now',
          message: 'Inject a Clock. Domain code must not call Date.now().',
        },
        {
          object: 'process',
          property: 'env',
          message: 'Domain code must not read process.env.',
        },
      ],
    },
  },
  // ── Allow cross-layer imports in wiring files ──────────────────────────────
  {
    files: [
      'src/server/routes/**/*.ts',
      'src/server/services/**/*.ts',
      'src/server/adapters/**/*.ts',
      'src/server/app.ts',
      'src/server/index.ts',
    ],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  // ── Tests and scripts ──────────────────────────────────────────────────────
  {
    files: ['tests/**/*.ts', 'scripts/**/*.ts'],
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      complexity: 'off',
      'no-console': 'off',
    },
  },
  // ── Allow underscore-prefixed unused vars/args everywhere ──────────────────
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', {
        varsIgnorePattern: '^_',
        argsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
    },
  },
);
