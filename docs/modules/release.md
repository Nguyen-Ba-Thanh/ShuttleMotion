# Integration and evidence
At G0 consult official docs for installed versions. Check existing projects for patterns, document what was actually inspected and how the new implementation differs. Never copy unlicensed code, footage or assets.
- https://threejs.org/examples/#webgl_animation_skinning_blending — blending and locomotion
- https://github.com/nitocode/nitomatch — study local racket-sport tracking and HUD concepts, verify fit independently
- https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js
- https://docs.ultralytics.com/tasks/pose/ — distinguish human pose from custom racket training
- https://onnxruntime.ai/docs/get-started/with-javascript/web.html

Keep ASSETS.md with exact sources, author, terms, redistribution status, checksums and versions for models, WASM, textures, audio, rigs and clips. Check model and runtime license compatibility before packaging. Use same-origin assets where permitted. Provide checksum-verified setup for excluded assets. Use WebGL2, worker inference where supported, WASM fallback and bounded queues. Start with adaptive 720p capture and conservative racket cadence. Profile bottlenecks before changing stack.

Provide npm scripts dev, typecheck, lint, test, test:e2e, build and preview. Verify npm ci from lockfile, all scripts, production preview at root and subpath, correct WASM/model loading, HTTPS or localhost, camera denied, missing model, no camera, lost tracking, device change, resize, pause and restart. No API secrets. Provide a static hosting walkthrough with base path, MIME types and camera permissions. Do not deploy automatically.

Use Vitest and Playwright with seeded fixtures. Exercise a complete defense set and serve-to-rear-camera flow, failure and recovery, edits and resets, CSV/JSON replay and no outgoing frame data. Save actual screenshots of setup, first-person serve, attack, defense, high miss and results. Review animation with synthetic motion clips. Do not save personal webcam images by default.

Manual protocol: with consent, test left/right setups, 10 attempts per stroke, neutral movement negatives, 3 lanes, slow/fast racket motion, occlusion and a 20-feed defense set. Log per-class confusion, false triggers, direction accuracy, equipment misses, hit reasons and latency. Record actual device/browser, quality, render FPS, pose Hz and capture-to-event p50/p95 over 60 seconds. Provisional targets 60 render FPS, 24 pose Hz and under 150 ms p95 on the reference laptop. Distinguish processing delay from end-to-end latency. Never infer real accuracy from synthetic data.

Deliver docs/QA.md with gate status, reproducible steps, test environment, evidence paths, limitations and next actions. Mark technical demo, hardware validation and visual acceptance separately. Release only after all required gates pass. If a real camera, model or assets are unavailable, still deliver the working partial build and accurate status.