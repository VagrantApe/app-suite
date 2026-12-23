import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// typescript-eslint 8 supports TypeScript below 6.1, which is why package.json
// pins typescript to 6.x. Move to 7 when typescript-eslint supports it.
export default tseslint.config(
  { ignores: ['dist/', 'test-results/', 'playwright-report/', 'artifacts/', 'scripts/inspect-canvas.mjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts', '*.ts'],
    languageOptions: { globals: globals.browser },
    rules: {
      // tsc already reports unused names (noUnusedLocals); one report is enough.
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/consistent-type-imports': ['error', { disallowTypeAnnotations: false }],
      eqeqeq: ['error', 'always'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'prefer-const': 'error',
    },
  },
  {
    // Gameplay randomness comes from ctx.rng, so a seed reproduces a run.
    files: ['src/features/**/*.ts', 'src/scenes/**/*.ts'],
    rules: {
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use ctx.rng, so a seed reproduces the run.' }],
    },
  },
  { files: ['scripts/**/*.mjs', '*.config.ts', '*.config.js'], languageOptions: { globals: globals.node } },
  // measure.mjs runs code inside the page, where window and requestAnimationFrame exist.
  { files: ['scripts/measure.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
);
