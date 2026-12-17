import { defineConfig } from '@playwright/test'
const base=process.env.SHUTTLE_SUBPATH ? '/shuttle/' : '/'
const origin='http://127.0.0.1:4173'
export default defineConfig({
  testDir:'./e2e',
  timeout:45_000,
  workers:1,
  use:{
    channel:process.env.SHUTTLE_BROWSER==='edge'?'msedge':'chrome',
    baseURL:origin+base,
    launchOptions:{args:['--enable-unsafe-swiftshader']},
    viewport:{width:1366,height:768},
  },
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base '+base,url:origin+base,reuseExistingServer:false},
})
