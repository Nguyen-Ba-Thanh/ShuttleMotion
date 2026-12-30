import tseslint from 'typescript-eslint'
export default tseslint.config({ ignores: ['**/.wrangler/**', '.racket-env/**', '.racket-work/**', '.agents/skills/**', 'artifacts/**', 'dist/**', 'public/**', 'test-results/**', 'playwright-report/**'] }, ...tseslint.configs.recommended)
