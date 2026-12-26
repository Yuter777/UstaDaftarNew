import pluginVue from 'eslint-plugin-vue';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import skipFormatting from 'eslint-config-prettier';

export default defineConfigWithVueTs(
  {
    ignores: [
      '**/dist-android/**',
      'apps/web/android/**',
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      'design/**',
      'docs/**',
    ],
  },
  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/require-default-prop': 'off',
    },
  },
  skipFormatting,
);
