import { defineConfig } from '@playwright/test'
const base=process.env.SHUTTLE_SUBPATH ? '/shuttle/' : '/'
const origin='http://127.0.0.1:4173'
const pages=process.env.SHUTTLE_PUBLIC==='1'
export default defineConfig({
  testDir:'./e2e',
  timeout:45_000,
  workers:1,
  use:{
    channel:process.env.SHUTTLE_BROWSER==='edge'?'msedge':'chrome',
    baseURL:pages?'https://nguyen-ba-thanh.github.io/ShuttleMotion/':origin+base,
    launchOptions:{args:['--enable-unsafe-swiftshader']},
    viewport:{width:1366,height:768},
  },
  webServer:pages?undefined:process.env.SHUTTLE_PRIVATE?{
    command:'node server/start.mjs --private-racket',env:{PORT:'4173',SM_DB:':memory:',HOST:'127.0.0.1'},
    url:origin,reuseExistingServer:false
  }:{command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base '+base+(process.env.SHUTTLE_INDEPENDENT?' --outDir artifacts/pages':process.env.SHUTTLE_PAGES?' --outDir artifacts/pages-open':process.env.SHUTTLE_DEMO?' --outDir artifacts/web-demo':''),url:origin+base,reuseExistingServer:false},
})
