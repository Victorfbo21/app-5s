import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// De fora, uma feature só é acessada pela API pública: '@/features/<feature>'.
const featureInternals = {
  group: ['@/features/*/*'],
  message:
    "Importe a feature pelo index público ('@/features/<feature>'), nunca arquivos internos.",
};

// Código genérico não pode depender de features, páginas, layouts ou rotas.
const appLayers = {
  group: ['@/features/*', '@/pages/*', '@/layouts/*', '@/routes/*'],
  message:
    'Código genérico (components, hooks, lib, services, stores, types) não importa camadas de app.',
};

export default tseslint.config(
  { ignores: ['dist', 'coverage'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-restricted-imports': ['error', { patterns: [featureInternals] }],
    },
  },
  {
    files: ['src/{components,hooks,lib,services,stores,types}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [featureInternals, appLayers] }],
    },
  },
  {
    // Gerados pelo shadcn/ui: exportam variantes (ex.: buttonVariants) junto dos componentes.
    files: ['src/components/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
);
