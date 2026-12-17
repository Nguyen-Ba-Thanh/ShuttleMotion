import tseslint from 'typescript-eslint'
export default tseslint.config({ ignores: ['.agents/skills/**', 'dist/**', 'public/**', 'test-results/**', 'playwright-report/**'] }, ...tseslint.configs.recommended)
