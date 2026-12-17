# QA report

Technical demo candidate. Production visual acceptance and physical validation pending.

| Gate | Status | Evidence |
| --- | --- | --- |
| G0 | PASS | Windows runtime inventory, exact npm lockfile, official references, original geometry provenance and missing asset inventory in ASSETS.md. Vite dev returned HTTP 200. |
| G1 | PASS | Seed 42 court and shuttle rendered. Fixed-step 20-feed replay at 60/20 Hz, true moving contact, center camping miss and legal return trajectory verified in Vitest. |
| G2 | UNVERIFIED | Crop, resize, mirror, inverse and invalid quads pass unit fixtures. Real MediaPipe task and WASM run on a synthetic camera in Chrome and Edge. Permission denial and track teardown verified. Windows detects USB2.0 HD UVC WebCam. Physical calibration, step accuracy, device swapping and live reacquisition require a participant. |
| G3 | BLOCKED | All six synthetic gesture cues pass; one-handed serve, dropouts and missing corroboration rejected. Local ONNX worker loads a tensor transport fixture. Box decoding/NMS, JSON/CSV replay and export verified. Needs a licensed custom badminton ONNX checkpoint, held-out positive/negative images and consented player sessions. |
| G4 | PASS for simulation | Playwright verifies serve and rear view, settings/reset, pause, full defense set and retry. Ground/jump dynamics and power affect simulation fixtures. Real two-handed timing and defense response remain under G2/G3. |
| G5 | BLOCKED | Inspected rendered frames at 1366×768 and captured 1920×1080 results. Blockout characters, geometric arena, contact effects and an optional GLB loader are supplied. Requires three original licensed realistic finger-rigged athletes, authored locomotion and shot clips, and impact/footwork visual review. |
| G6 | BLOCKED for production | Clean install, static build, Chrome root and Edge subpath fixture matrix. Manual accuracy/latency, final asset review and independent Antigravity pass pending. |

## Reproduction

Windows, Node 26.13.1, npm 11.20.0, Chrome 159.0.8154.60, Edge 159.0.4402.55. Browser checks use headless Chromium with software WebGL enabled. The defense results test accelerates the render clock while the simulation continues in fixed steps. Fixture timing figures are unsuitable for hardware acceptance.

Run npm ci with development and preview servers stopped, npm run setup:vision, npm run typecheck, npm run lint, npm test, npm run build and npm run test:e2e. For the subpath, set SHUTTLE_BROWSER=edge and SHUTTLE_SUBPATH=1, then run npm run test:e2e. Browser checks observed only local resource requests in the simulation and synthetic camera paths. The sole build warning concerns the Three.js entry bundle size.

Frames are in docs/evidence. Files tagged camera-fixture show a generated camera stream. No personal webcam frames were saved. Review entry/serve/return/defense/results for scale, visibility and UI state.

## Remaining acceptance work

- Conduct the consented protocol in docs/modules/release.md on the reference laptop. Record confusion, timing, live loss/recovery, per-lane footwork, real racket association and capture-to-event percentiles. Confirm browser/device change and long-run render/pose metrics.
- Obtain genuine weights and data using docs/RACKET_MODEL.md. Verify license and the held-out positive/negative smoke cases before any equipment accuracy claim.
- Replace the blockouts with the reviewed rigs and animations. Validate socket, clip/contact, grip, replay and both camera views.
- Independent Antigravity review pending. The desktop package is present, but a supported autonomous local review interface was not established. prompts/ANTIGRAVITY_QA.md is the prepared brief for the exact candidate revision.

Historical indoor verification covered 18 Vitest tests, 5 Playwright tests in Chrome at root and 5 in Edge at /shuttle/. The final camera fixture uses a browser-generated canvas MediaStream for repeatability. The automatic build completed and retains a size warning for the entry chunk. Python racket workflow syntax was verified; the genuine training and held-out smoke runs await data and weights.

## Outdoors revision — current status

This section supersedes the original indoor candidate. The local build is playable with the two new locations. Visual parity with the examples and physical acceptance remain open.

| Milestone | Status | Reproduction and evidence |
| --- | --- | --- |
| M0 | PASS | The initial renderer produced 72 average draw calls per frame in the short 1120×675 sample in evidence/outdoors/base.json. No Blender executable on PATH. See ASSETS.md for the downloaded HDRIs, generator and original exports. |
| M1 | PASS for technical slice | Spring haze, light, trees, flower beds, shadows, a timber surround, woven court and an articulated player. The assisted command test originally failed at 30/60/120 FPS. The contact tests now pass. |
| M2 | PASS for controls | Select scenes 0–3 and vary weather and dusk. Each season has a distinct directional image, particle shapes, light and vegetation. A common HDR lights the forest. See 0.jpg to 3.jpg, day-0.jpg and sunset-0.jpg. |
| M3 | PASS for technical slice | Choose Vịnh biển. Trigger fish and boat, then move and jump. Inspect marine.jpg, step-4.jpg and rally-4.webm. Ring centers follow shoe transforms with a distance fallback. The shader approximates reflection and wave motion. It lacks real refraction and reflected players. |
| M4 | PARTIAL | Three fictional athletes, 12 clips each. Six stroke arcs, arm correction, mirrored grips, jump timing, landing, alternate ready postures. Stylized anatomy, rigid grip fingers, foot sliding and transitions between clip and runtime animation still need review. |
| M5 | PASS for automated checks | 38 Vitest tests, typecheck, lint, production build, eight Chrome flows at root and eight Edge flows at /shuttle/ with a local video fixture. Both browsers returned a feed with F, decoded the two local recordings, loaded all three GLBs and completed 10 scene changes. Synthetic camera and transport tests are separate from live validation. |

### Gameplay and input evidence

Run the commands in RELEASE.md. With Vite at 127.0.0.1:5173, run the following from the repository root. The [local gallery](evidence/outdoors/index.html) opens saved screenshots and clips.

- node scripts/look.mjs 0 1 2 3 4 captures the same preview framing for each environment, with short draw-call samples. Do not use these short samples for the sustained frame-rate target.
- node scripts/outdoor-contact.mjs produces serve.jpg, smash-hit.jpg, jump-miss.jpg and contacts.json with the live renderer and seeded, injected flight states. The high shuttle was returned at an elevation of 0.525 m. At the same input time the low shuttle passed below the racket. These are fixture elevations above the court, not physical jump measurements. Reviewing both images exposed a stale hit ring after a drill switch. The effect now checks the active return flight. The second capture also confirms a cork-down serve and a visible handle.
- node scripts/outdoor-review.mjs records two 60-second keyboard runs with an opening canvas-only MediaRecorder excerpt. This includes the cost of encoding, excludes the HTML HUD, audio and webcam, and uses default quality. The 1920×1080 measurements use the GPU named in each profile JSON.
- node scripts/outdoor-resources.mjs observed 444 live buffers, 41 textures, 34 programs, no workers and one audio context across ten additional warm switches. Heap size and the number of individual audio nodes were not measured.
- src/sim/assist.test.ts tests six sequential center feeds, with movement to each required depth and a single drive request 1.1 s into each feed. All six landed legally at 30, 60 and 120 FPS. The solver can meet a falling shuttle at drive height before or after the cue. Separate low, medium and high flight fixtures cover the adaptation. The browser test waits for the first visible feed frame before timing F. A prior version polled the label too late and missed.

An isolated Windows copy ran npm ci --offline --ignore-scripts, npm run setup:vision and npm run build. The regenerated index.html matched SHA-256 089430571fad65717f69b0d73180cb358369db958b295893a99720ae29d323be. The Vite entry-size warning remains, primarily from bundled tree assets. No external deployment was made.

### Sports research and visual review

The roster uses original identities and proportions. The role references were [Chen Long and defensive play](https://badmintonbites.com/our-top-picks-for-the-2021-tokyo-olympics-mens-singles-badminton-gold-medalist/), [Shi Yuqi and attacking play](https://annualreport.bwfbadminton.com/2018/static/_content/bwf_annual_report_2018.pdf#page=19) and [Lin Dan and all-round play](https://www.olympics.com/ioc/news/lin-dan-and-the-quest-for-an-olympic-hat-trick). The profiles in profiles.ts are game design choices. They do not measure the named players.

The video search identified [Malaysia Open 2019 final](https://www.youtube.com/watch?v=bACp9Fpnwtg), [Shi Yuqi vs Lin Dan in 2018](https://www.youtube.com/watch?v=ge3g-GT9j00) and [BWF forehand smash coaching](https://www.youtube.com/watch?v=n75rOLa0r0I). Titles were verified through YouTube metadata. Frame observations and specific timecodes could not be verified. Those titles are reference links only. The newer fitted animation uses the separate CC BY dataset described below.

Compared with the two references in the Outdoors brief, the new framing keeps a full-size court behind a compact side panel and uses separate seasonal light, ground materials, close foliage, reflected water and visible depth layers. Mountain and island distances use projected imagery with no translational parallax. Nearby rocks and plants show repetitions. The player proportions and facial detail remain stylized. The shuttle can lose contrast against the pale sky or bright specular water. Environmental recordings, synthesized contact and panned footsteps are active. Speaker placement and headphone perception have not been verified by a listener.

### Earlier forecast and motion revision

**Trajectory.** Before this change the yellow cue was the target for the player's feet. A racket contacts a shuttle ahead and to the side of that position. An unreturned shuttle continues to travel. src/sim/forecast.ts clones the live position and velocity and advances the same 120 Hz Flight integrator until the first ground or net collision. src/render/flightGuide.ts places gold time samples and their court projection plus an amber landing target, with a red rim for an out. There is no floor ring at a net interception. The cyan marker is the receiving position. A new outgoing flight replaces the previous projection. These are virtual shuttle predictions without measured spin or real-world wind.

**Regression.** src/sim/forecast.test.ts covers all six center and side feeds for both hands at 30, 60 and 120 Hz. At each rendered sample the future simulation position agreed within 1e-8 m. No divergent physics tick was found for these fixtures. Net clipping, out and non-mutation checks passed. The original terminal height could be just above zero due to floating-point rounding. The integrator now snaps only the clipped coordinate to the collision plane. See forecast.jpg, forecast-near.jpg and forecast-forest.jpg. A camera with slightly more rear distance keeps the drop zone visible. Overlap with a player's body remains possible.

**Animation.** The earlier fit covered 16 source segments, 278 observations and 15 curves fitted across three game roles and five returns. An offline regression uses shoulder rotation, hip height, knee alignment, stance, elbow and both wrists. Normalized speed and leg flexion adjust how clips contribute to each role. This is lightweight fitting with a pretrained pose estimator. No neural checkpoint was trained and no professional athlete was reproduced. The default serve is hand-authored. All six stroke slots accept a local video override. The drill predicts a preparatory movement while preserving the command requirement. An early visual review showed the lift wrist tucked near the shoulder. Moving the virtual lift contact to 94 cm ahead and drive to 70 cm ahead opened the stroke. The new assets were baked again.

**Local video.** With SHUTTLE_MOTION_CLIP pointing to the prepared 12.webm, run the browser checks in RELEASE.md. The extra test opens the clip, fits the near-side player's movements, verifies persistence after reload and separation by role, then restores the default. An early test saw MediaPipe request an external telemetry URL. The page now restricts connections. The final test asserts no off-origin HTTP request during this scenario. The earlier attempt was not inspected for payload content. A second video element also exposed a broad selector in the webcam test. It now targets #cameraPanel video explicitly. Timed keyboard reception accounts for capped per-frame simulation deltas.

**Scene review.** scripts/scene-check.mjs checks the cyan target, trajectory and close projection on the forest and bay. The first distant tree row looked geometric. It was replaced with lower, irregular branching silhouettes over a 3D ridge. Near trees mix ash, aspen, pine, oak and bushes with additional fern geometry and petals. The fish uses a curved striped surface, gills and oscillating tail. The sailboat has curved sail and hull panels, railings, stays, cabin glazing, reef bands, a pennant and a wake. These are authored models with approximate water dynamics. Distant mountains and islands still use projected imagery. Run scripts/motion-reel.mjs to record the slow-motion preview and 18 sampled poses. Run scripts/outdoor-contact.mjs separately for the jump and serve fixtures.


### Sustained measurements for this revision

Chrome using Intel UHD via ANGLE and Direct3D 11, keyboard only, 1920×1080 and default quality. The 60-second runs include recording and screenshot overhead. The sea exceeds the average target while the forest falls short. Both have slow frames. Select Nhẹ on slower systems. The existing low-quality profile predates this revision and is excluded.

| Scene | Average FPS | p95 frame interval | Samples |
| --- | ---: | ---: | --- |
| Spring | 50.93 | 42.1 ms | [3056](evidence/outdoors/profile-0.json) |
| Bay | 90.48 | 21.6 ms | [5429](evidence/outdoors/profile-4.json) |

The local gallery at http://127.0.0.1:5173/docs/evidence/outdoors/index.html includes nine locations and details, the trajectory pairs, three contact fixtures, the 720p slow-motion reel and two 1080p gameplay clips. Sampled video frames and stills were inspected. The forest recording was trimmed to the first 14.4 s. These clips capture the Three.js canvas without UI overlays or audio. The trajectory screenshots include the HUD.

### Shared movement and command assist · 17 December 2026

The [processing notes and six video references](MOTION_VI.md) supersede the earlier per-role motion weights. Three GLBs were inspected for the 16 named clips, including split, retreat, recover and scissor. The [footwork reel](evidence/outdoors/footwork.webm) and [stroke reel](evidence/outdoors/athletes.webm) are recorded in Chrome with 1280 × 720 canvas output. Reviewed preparation, impact and recovery frames. The [jump fixtures](evidence/outdoors/contacts.json) returned the high feed while the low one passed under the racket.

**Regression.** Original behavior failed five access cases. After the fix, a diagonal receive and controlled return passed at 30, 60 and 120 Hz for both hands. A separate late receive succeeds 50 ms after nominal arrival at small lateral offset. The high shot at 0.69 s into a level five jump is now reachable. The same shot at 0.82 s misses. No command, a canceled ground command, a low jump feed and the distant lane stay misses.

**Sweep.** Run node scripts/assist-sweep.mjs with Vite on port 5173. The [1,680 fixtures](evidence/outdoors/assist-sweep.json) cross six feed types, two hands, two sides, five distances, seven command times and assist on or off. Each cell counts legal returns out of 24. Distances are offsets from the target position with depth fixed. Times are relative to nominal arrival. The F command requests drive and can adapt to another technique with assist enabled. This measures technical coverage of one command and does not estimate human success rates.

| Offset | −600 ms | −400 ms | −200 ms | −100 ms | 0 ms | +50 ms | +100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 m | 24 | 24 | 24 | 24 | 24 | 24 | 8 |
| 0.5 m | 24 | 24 | 24 | 24 | 24 | 20 | 0 |
| 1 m | 24 | 24 | 24 | 24 | 0 | 0 | 0 |
| 1.25 m | 24 | 24 | 24 | 8 | 0 | 0 | 0 |
| 2.05 m | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Initial off-center contact reached 18.8 cm for a late command. Retargeting the arm through the remaining playable area reduced simulated face error to below 1e-6 m for scheduled contacts. Maximum radial grip error in a static reconstruction of these poses was 4.33 mm. These values describe the game model, not anatomical measurements or camera-tracking accuracy. The sweep checks both tolerances and the near and distant cases.

**Live capture.** [Three assisted returns on the bay](evidence/outdoors/assisted.webm) from scripts/assist-reel.mjs run at two-thirds game speed on a 720p canvas. Commands are scripted at simulation ticks 98, 98 and 132 after release. The [contact data](evidence/outdoors/assisted.json) records the live cue, shot, timing, player position and score for each. Reviewed drive, lift and airborne smash images. All three showed the hint and scored.

**Final verification.** Typecheck, project ESLint, 47 Vitest checks, production build, eight Edge subpath tests and eight Chrome root tests passed with local clip import enabled. An earlier Edge pass timed out waiting for the import button during concurrent browser work. Repeated both complete suites sequentially with unchanged timeouts. Vision checks used synthetic camera or local file input. A separate clean Windows folder with npm ci --offline --ignore-scripts, setup:vision and build reproduced the identical dist/index.html digest. The Vite bundle-size warning remains.
