import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['**/dist/', '**/coverage/']),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  // Plain JS config files are not part of any tsconfig, so skip type-aware rules.
  { files: ['**/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  // Last, so it can switch off any rule that would fight Prettier.
  prettier,
);
