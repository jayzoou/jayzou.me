import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { importBoundaries } from './scripts/import-boundaries.mjs'

export default tseslint.config(
  { ignores: ['dist', 'build', 'playwright-report', 'test-results'] },
  {
    files: ['**/*.{ts,tsx}', 'scripts/**/*.mjs'],
    plugins: { project: { rules: { 'import-boundaries': importBoundaries } } },
    rules: { 'project/import-boundaries': 'error' },
  },
  {
    files: ['scripts/**/*.mjs'],
    ...js.configs.recommended,
    languageOptions: { globals: globals.node },
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['playwright.config.ts', 'server/**/*.ts', 'tests/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
)
