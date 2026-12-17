# Static hosting

Use npm ci with the checked-in lockfile, npm run setup:vision, then npm run build. Serve dist as static files. Keep the public directory structure and the trailing slash for subpath deployments such as /shuttle/. Vite uses relative entry assets. Serve JavaScript, WASM and model files as JavaScript, application/wasm and application/octet-stream respectively. App navigation stays on one page. Missing model files should return 404.

Use localhost or HTTPS for the webcam. Permit same-origin camera access and disable microphones via Permissions-Policy: camera=(self), microphone=(). The site needs same-origin workers and WASM compilation when a Content-Security-Policy is present. No cross-origin isolation is required for single-threaded racket WASM. Set static asset cache rules consistent with model versions and rebuild after changing package or model files.

License review, physical QA and production rigs remain release gates. The local dist is a technical candidate. Consult ASSETS.md before distributing model files. No automatic publishing is configured.

## Candidate commands

```powershell
npm ci
npm run setup:vision
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
$env:SHUTTLE_BROWSER='edge'
$env:SHUTTLE_SUBPATH='1'
npm run test:e2e
Remove-Item Env:SHUTTLE_BROWSER,Env:SHUTTLE_SUBPATH
npm run preview -- --host 127.0.0.1
```

## Independent review inputs

Run prompts/ANTIGRAVITY_QA.md against the same candidate. Use the lockfile and build fingerprint recorded in CURRENT_STATE.md to identify the candidate. The local model installer must be run before preview or webcam checks. Review screenshots as synthetic evidence and keep any physical participant logs separate.

