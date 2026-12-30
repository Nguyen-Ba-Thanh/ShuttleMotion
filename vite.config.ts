import { defineConfig } from 'vite'
import { attach } from './server/hub.mjs'
export default defineConfig(({mode})=>({
  plugins:[{
    name:'shuttle-live',
    configureServer(server){if(server.httpServer)attach(server.httpServer)},
    configurePreviewServer(server){attach(server.httpServer,':memory:')},
  }],
  build:{copyPublicDir:mode!=='demo'&&mode!=='pages'},
  base: './',
  worker: { format: 'es' },
  server: {
    watch: { ignored: ['**/.racket-work/**','**/.racket-env/**','**/.shuttle-data/**','**/artifacts/**'] },
    // Preserve Vite's default exclusions and keep local model preparation private.
    fs: { deny: ['**/.wrangler/**','**/.dev.vars*','**/.shuttle-data/**','**/artifacts/**','.env','.env.*','*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc','.yarnrc.yml',
      '**/.git/**','**/.racket-work/**','**/.racket-env/**'] },
  },
}))
