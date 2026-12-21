import globals from 'globals';
export default [
  { ignores: ['dist/**', 'public/**', 'android/**', 'ios/**', '.data-cache/**'] },
  { files: ['src/**/*.js'], languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: globals.browser }, rules: { 'no-undef': 'error', 'no-unused-vars': 'error' } },
  { files: ['tests/**/*.mjs', 'scripts/**/*.mjs'], languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node, ...globals.browser } }, rules: { 'no-undef': 'error', 'no-unused-vars': 'error' } },
];
