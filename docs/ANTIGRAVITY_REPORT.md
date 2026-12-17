# Antigravity Independent QA Report — ShuttleMotion

## 1. Candidate & Environment

- **Role**: Independent QA Lead (Antigravity)
- **Candidate Revision**: Uncommitted working tree matching `docs/CURRENT_STATE.md` candidate fingerprint:
  - `dist/index.html` SHA-256: `c1bcbc55685ca1f4872ce8fea1f027958d861ee3ab242f577fd095512e12857b`
  - Entry chunk: `dist/assets/index-_9J2X3iI.js` (637.03 kB minified / 164.67 kB gzip)
  - `public/models/pose.task` SHA-256: `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`
- **Host Environment**: Windows, Node.js `v26.13.1`, Vitest `5.1.2`, Playwright `1.66.0` (Chrome & Edge channels), attached hardware `USB2.0 HD UVC WebCam` (detected via PnP; not accessed without explicit live participant consent).
- **Overall Release Verdict**: **BLOCKED** (and **FAIL** on implementation/physics/CV contract defects F-04 through F-10 below).

---

## 2. Independent Verification & Gate Audit

All build, lint, unit, E2E, and live browser falsification probes were executed independently without modifying product source code:

1. **Clean Install & Model Provisioning**: `npm ci` (156 packages, 0 vulnerabilities) and `npm run setup:vision` verified SHA-256 checksums for MediaPipe Pose Landmarker Lite v1 and local MediaPipe/ONNX Runtime Web WASM binaries.
2. **Static Analysis & Unit Suite**: `npm run typecheck` (0 errors), `npm run lint` (0 warnings/errors), `npm test` (5 test files, 18/18 tests passing in 448 ms).
3. **Production Build & E2E Matrix**: `npm run build` reproduced exact candidate bundle hashes (`index-_9J2X3iI.js`). `npm run test:e2e` passed 5/5 in Chrome at `/` (25.9 s) and 5/5 in Edge at `/shuttle/` (25.5 s).
4. **Privacy, Network & Export Audit**:
   - Observed **0 external network requests** across initial load, simulation drills, synthetic camera pose inference, and local ONNX worker execution (all requests stayed on `http://127.0.0.1:4173/` or `blob:`).
   - Camera permission denial (`NotAllowedError`) cleanly falls back to `Mô phỏng · Bàn phím` with `Quyền camera bị từ chối`.
   - Missing pose weights (`HTTP 404` on `/models/pose.task`) cleanly surfaces `Lỗi mô hình tư thế. Kiểm tra tệp mô hình cục bộ.` without crashing the UI.
   - Opt-in keypoint recording exports valid `shuttlemotion.json` and `shuttlemotion.csv` with relative timestamps and zero raw video frames.
5. **Skill Audits (`calibration-check`, `contact-check`, `release-check`)**:
   - **Viewport & Homography (`calibration-check`)**: Round-trip `read(draw(p))` pixel error is `0.00 px` across `340×218` and `740×530` containers, `4:3` (`640×480`) and `16:9` (`1280×720`) sources, and both `mirror` and `cover` states. Live pointer drag updated corner 0 (`0.16, 0.91` → `0.227, 0.859`) and persisted to `localStorage`, while self-crossing drags were rejected by `homography()`. However, inverse homography and the virtual athlete inset dot are missing (see **F-10**).
   - **Fixed-Step Determinism & Swept Contact (`contact-check`)**: Seed `42` defense replays at `30 FPS` and `60 FPS` produce identical hit/miss outcomes (`20/20` returns on active tracking; `1/20` returns and `19` height misses on scheduled tick replay) and identical final player coordinates (`x = 0.0000, z = 3.0500`). A `180 ms` delayed capture event (`at = game.time - 0.18`) resolves swept historical contact once, and duplicate event IDs are ignored.

| Gate | QA Status | Summary |
| --- | --- | --- |
| **G0** | **PASS** | Pinned lockfile, local WASM/model setup script, license & missing-asset disclosures in `ASSETS.md`. |
| **G1** | **PASS (with physics defects)** | Seeded `120 Hz` fixed-step court, deterministic 30/60/20 FPS replay, swept segment contact; see **F-04, F-06, F-07, F-11** for trajectory/reach/feedback defects. |
| **G2** | **UNVERIFIED (hardware) / PARTIAL** | Local MediaPipe WASM, mirrored guide, resize, permission denial, and pause-on-loss work in browser fixtures; live human participant validation pending (**F-03**) and virtual athlete inset dot missing (**F-10**). |
| **G3** | **BLOCKED / FAIL (heuristics)** | ONNX worker transport, manifest SHA-256 check, NMS, and JSON/CSV export work; blocked on genuine badminton ONNX weights (**F-01**), and heuristic recognizer has severe everyday-motion false positives (**F-05**) and replay disconnects (**F-09**). |
| **G4** | **FAIL** | Serve-to-rear cut and 20-feed defense loop work in simulation, but Free Practice (`Tập tự do`) violates its core no-pressure/no-timer contract (**F-08**), Power 5 sends clean strokes out of bounds (**F-04**), and left-handed mode is inaccessible in simulation (**F-13**). |
| **G5** | **BLOCKED** | Procedural box/sphere blockouts, simple oscillator beeps, and detached floating rackets (**F-02, F-14**) do not meet production visual/audio acceptance. |
| **G6** | **BLOCKED** | Clean build and Chrome/Edge subpath E2E pass, but release is blocked by **F-01..F-03** and implementation defects **F-04..F-10**. |

---

## 3. Prioritized Findings

### F-01 — [BLOCKER / CRITICAL] Missing Licensed Custom Badminton Racket ONNX Model & Held-Out Dataset
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/vision/racket.ts`, `scripts/racket/workflow.py` (Gate G3 / G6)
- **Steps to Reproduce**:
  1. Inspect `public/`, `ASSETS.md`, and `docs/RACKET_MODEL.md`.
  2. Open the running app, expand `Mô hình vợt`, and inspect `#equipment` (`Dùng chế độ có vợt`).
- **Expected**: Genuine custom `badminton_racket` ONNX weights, manifest, and athlete/session-disjoint held-out positive/negative smoke evaluation per `docs/modules/vision.md`.
- **Observed**: No `.onnx` badminton detector weights or training/smoke images exist in the repository. `#equipment` remains permanently disabled unless the user supplies external files; E2E only tests a zero-output `Constant` ONNX transport stub (`e2e/onnx-fixture.ts`).
- **Evidence**: `ASSETS.md:7`, `docs/RACKET_MODEL.md:19`, live DOM `#racketStatus = "Chưa có mô hình vợt"`.
- **Suggested Regression Test**: Once weights and held-out fixtures are supplied, run `python scripts/racket/workflow.py smoke ...` in CI for at least one held-out positive (`IoU >= 0.5`) and one empty-hand swing negative (`score < confidence`).

---

### F-02 — [BLOCKER / CRITICAL] Placeholder Procedural Blockout Mannequins & Missing GLB Rigs/Clips/Audio
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/render/arena.ts`, `src/render/rig.ts`, `src/sim/profiles.ts`, `src/audio/effects.ts` (Gate G5)
- **Steps to Reproduce**:
  1. Launch `http://127.0.0.1:4173/` at `1366×768` and `1920×1080`.
  2. Inspect the player and far-side attacker in rear view (`docs/evidence/chrome-setup.png`) and first-person serve view (`docs/evidence/chrome-serve.png`).
  3. Trigger a serve (`6`) and defense return (`4`) and inspect animation and audio.
- **Expected**: Three original realistic finger-rigged GLB athletes with authored `AnimationMixer` clips (split-step, shuffle, lunge, jump, land, 6 strokes + defensive block), hand-socketed rackets, layered impact audio (crack, swish, shoe squeak, hall reverb), and post-rally slow-motion replay (`docs/modules/visuals.md`).
- **Observed**: `roster` defines no `rig` specs (`src/sim/profiles.ts:5-9`). Characters are primitive boxes and spheres; first-person hands are featureless rectangular blocks; far-side feeds spawn at `y = 3.1 m` (`1.38 m` above the attacker's head in mid-air, `src/sim/drill.ts:102`); audio is a single raw `OscillatorNode` triangle/sine chirp (`src/audio/effects.ts:12-20`); no slow-motion replay or FOV pulse exists. Even if a GLB rig were configured, `Arena.render()` never attaches `this.racket` to `this.rig.socket` (`src/render/arena.ts:157-165`).
- **Evidence**: `docs/evidence/chrome-setup.png`, `docs/evidence/chrome-serve.png`, `src/render/arena.ts:11-21,157-165`.
- **Suggested Regression Test**: Add a Vitest/Playwright asset integration test loading a test GLB rig, asserting `AthleteRig.socket` world transform drives the visible racket mesh within tolerance of `racket()`.

---

### F-03 — [BLOCKER / HIGH] Unexecuted Consented Live Hardware Validation Protocol
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `docs/modules/release.md` (Gate G2 / G3 / G6)
- **Steps to Reproduce**:
  1. Review `docs/QA.md` and `docs/evidence/*`.
- **Expected**: Consented physical participant testing on the reference laptop covering left/right handedness, 10 attempts × 6 strokes, neutral movement negatives, 3 lanes, slow/fast racket motion, occlusion, 20-feed defense set, per-class confusion matrix, and 60-second render FPS / pose Hz / capture-to-event `p50`/`p95` (`< 150 ms` target).
- **Observed**: All browser camera tests use a synthetic `640×480` green-square canvas stream (`e2e/training.spec.ts:5-26`). Zero real human pose landmarks have been evaluated live.
- **Evidence**: `docs/QA.md:9,17,25`, `docs/evidence/chrome-camera-fixture.png`.
- **Suggested Regression Test**: Record anonymized opt-in real-session keypoint JSON fixtures from physical QA participants (with consent) and add an offline confusion-matrix benchmark test in Vitest.

---

### F-04 — [HIGH] High Stroke Power (Level 5 / Gia Huy Default) Scales Horizontal Velocity Without Re-Solving Trajectory, Causing Clean Returns to Fly Out of Bounds
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/drill.ts:137-139` (Physics / Simulation)
- **Steps to Reproduce**:
  1. Select attacking athlete **Gia Huy** (default `power = 5`, `values(levels).power = 1.20`, `gear = 1.20 / 1.06 = 1.132`).
  2. Start `Tập phòng thủ` with depth enabled (`seed = 42`). On Feed #3 (`cue.z = 4.10 m`, `ball.z ≈ 3.73 m`), execute a clean timed `clear`, `drive`, or `lift` aimed cross-court (`lane = 1` or `-1`).
- **Expected**: Higher power increases outgoing shot speed while keeping aimed legal returns inside the court (`|z| <= 6.70 m`), as required by `docs/modules/game.md` ("Cap solver adjustments so power remains measurable" / "Do not warp trajectories after launch").
- **Observed**: `launchReturn()` solves `v = solve(ball, {x: lane*1.45, y: 0, z: -5.6}, timeOfFlight[shot])` to land at `z = -5.60 m`, and then multiplies `v.x` and `v.z` by `gear = 1.132` **after** the solver while leaving `v.y` unchanged (`{x: v.x*gear, y: v.y, z: v.z*gear}`). Because flight duration is fixed by `v.y`, horizontal travel stretches by `+13.2%` across ~`9.3 m`, pushing landing depth past the back boundary (`z = -6.71 m` to `-6.87 m < -6.70 m`) and penalizing clean hits as **out** (`Cầu ra ngoài`)!
- **Seed & Evidence**: Deterministic reproduction on `player.z = 4.1 m`, `power = 5`:
  - `clear`: lands `out` at `(1.58, 0.00, -6.72)`
  - `drive`: lands `out` at `(1.57, 0.00, -6.71)`
  - `lift`: lands `out` at `(1.58, 0.00, -6.71)`
  - From `player.z = 5.5 m`, lands `out` at `z = -6.85 m` to `-6.87 m`.
- **Suggested Regression Test**: In `src/sim/drill.test.ts`, assert that for all 3 roster presets (`power` 1–5) and valid court depths (`z ∈ [1.5, 5.5]`), a clean centered contact for `clear`, `drive`, `lift`, `drop`, `smash`, and `serve` lands `'in'` while `power = 5` reduces time-of-flight (higher initial speed) via `solve(..., timeOfFlight / gear)` rather than post-multiplying `vx, vz`.

---

### F-05 — [HIGH] Heuristic Gesture Recognizer Suffers Severe False Positives on Everyday Motions & Contradicts Decision D04 on Jump Default
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/gestures/recognizer.ts:31-104`, `src/ui/template.ts:33` (Computer Vision / Gestures)
- **Steps to Reproduce**:
  1. **Raising arm from resting side**: Stand naturally with dominant wrist hanging at mid-thigh (`wrist.y = 0.65`, `hip.y = 0.58`, `shoulder.y = 0.40`), then raise arm upward (`y: 0.65 → 0.57 → 0.48` over `170 ms`) to prepare an overhead shot.
  2. **Lowering arm after calibration `reach`**: Hold hand overhead (`wrist.y = 0.26` for `reach` check `"Giơ tay cầm vợt lên"`), then casually lower arm back down (`y: 0.26 → 0.31 → 0.37` over `200 ms`).
  3. **Waving overhead**: Wave hand horizontally above shoulder height (`y = 0.28`, `x: 0.32 → 0.38 → 0.44` over `170 ms`).
  4. **Stepping forward/back with default jump setting**: Observe `#impact` (`Nhún gối để bật nhảy`) in `src/ui/template.ts:33` is `checked` by default (`lowImpact = true`). Step slightly closer to the webcam (body shifts `+0.05` downward in normalized image Y) and step back.
- **Expected**: Per `docs/modules/gestures.md` and `DECISIONS.md` (D04): reject walking, waving, setup, and arm elevation/repositioning; use elbow angle (`landmarks[13/14]`) to distinguish strokes from casual arm motion; default to deliberate two-foot hop (`lowImpact = false`) with low-impact knee-dip as an opt-in alternative.
- **Observed**:
  - Case 1 immediately misfires a **`lift`** (`quality: 0.98`), blocking overhead preparation from a natural stance.
  - Case 2 immediately misfires a **`smash`** (`quality: 0.73`) — or `drop` if slower — simply from lowering a raised hand.
  - Case 3 immediately misfires a **`clear`** (`direction: -1, quality: 0.84`) on a horizontal wave.
  - Case 4 misfires a **`jump`** (`quality: 0.75`) on perspective depth movement because `#impact` is `checked` by default (violating `D04`) and `lowImpact` checks uncalibrated image-space `hy` without verifying stationary feet or depth scale.
  - Elbow landmarks (`13`, `14`) are never read anywhere in `src/gestures/recognizer.ts`.
- **Evidence**: Reproducible synthetic pose sequences `5A–5D` against `Heuristic.update()`; `src/ui/template.ts:33`, `src/gestures/recognizer.ts:31,56,77,93-99`.
- **Suggested Regression Test**: Add negative gesture fixtures in `src/gestures/recognizer.test.ts` for overhead horizontal waving, arm-raise-to-overhead-prep, casual arm-lowering after `reach`, and forward/backward perspective translation. Uncheck `#impact` by default to match `D04`.

---

### F-06 — [HIGH] Flat-Footed Overhead Reach (`2.65 m`) Eliminates Jump Requirement and Causes High-Jump Athletes (`Jump = 5`) to Miss High Feeds Underneath Their Racket
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/drill.ts:9-13,103-105` (Physics / Gameplay)
- **Steps to Reproduce**:
  1. Run `Drill('defense', levels, 42)` up to Feed #5 (`feedHeights[4] = 2.65 m`).
  2. Compare `(a)` staying completely grounded (`jump` never pressed, `player.y = 0`) vs `(b)` jumping at apex with `jump = 5` (`0.65 m` jump height).
- **Expected**: Per `docs/modules/game.md:16`: *"Same high feed with low/high jump changes reach."* High overhead feeds (~`2.85–3.05 m`) should require jumping with higher jump stat to reach, while standing grounded or low-jump cannot reach them.
- **Observed**:
  - `heights.smash` is hardcoded to `2.65 m` **at `player.y = 0`** (even though the athlete's head is at `1.72 m`), and the highest incoming feed in `feedHeights` is also `2.65 m`!
  - Consequently, a **grounded player (`player.y = 0`) hits every high `2.65 m` feed with zero jump** (`socket.y = 2.65 m`).
  - Conversely, when an athlete with `jump = 5` (`player.y = 0.65 m`) jumps at apex to smash Feed #5, `socket.y` rises to `2.65 + 0.65 = 3.30 m` (`0.65 m > 0.29 m` contact radius above the `2.65 m` shuttle), causing the jumping smash to **miss over the shuttle** (`phase = recovery, feedback = height`)!
- **Seed & Evidence**: `seed = 42`, Feed #5 (`y = 2.65 m`):
  - Grounded (`player.y = 0.00 m`): `HIT` (`phase = return`)
  - Jump Level 1 (`player.y = 0.15 m`): `HIT` (`phase = return`)
  - Jump Level 5 (`player.y = 0.65 m`): `MISS` (`feedback = height`, `"Vợt lệch độ cao của cầu"`)
- **Suggested Regression Test**: Lower grounded overhead socket height to realistic standing reach (~`2.15–2.25 m`), include high feeds (`2.75–2.90 m`), and add the `game.md:16` test proving a high feed misses at `jump = 1` and succeeds at `jump = 5`.

---

### F-07 — [MEDIUM] Miss Feedback Misclassifies 4.5 m Lateral Wrong-Way Misses as Height Errors (`"Vợt lệch độ cao của cầu"`) and Uses Generic Non-Directional Messages
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/drill.ts:104,193-195`, `src/main.ts:72` (Simulation / UI Feedback)
- **Steps to Reproduce**:
  1. Start `Tập phòng thủ` (`seed = 42`). Feed #1 cues left (`Chuẩn bị bên trái`, `cue.x = -2.03 m`, `cue.z = 3.65 m`, `feedHeights[0] = 1.55 m` = exact `drive` height).
  2. Step the **wrong way** all the way right (`ArrowRight` to `player.x = +2.44 m`, over **4.5 meters** laterally away from the shuttle!) and press `4` (`drive`).
- **Expected**: Compact actionable lateral reach feedback (e.g., `"Cầu ngoài tầm vợt"` or `"Đến chậm bên trái"` per `docs/modules/visuals.md:12`).
- **Observed**: The HUD displays **`"Vợt lệch độ cao của cầu"`** (`height` miss)!
  - Root cause: `feed()` aims the ball's `1.55 m` height at `contact.z = cue.z - 0.37 = 3.28 m` (`src/sim/drill.ts:104`), but miss diagnosis at `src/sim/drill.ts:193` picks `closest` where `ball.z ≈ cue.z` (`3.65 m` — `0.37 m` **after** the contact plane, after the ball has already dropped to `y = 1.035 m`), and checks `Math.abs(socket.y - closest.ball.y) > 0.4` (`|1.55 - 1.035| = 0.515 > 0.4`) **before** checking horizontal distance (`|2.84 - (-1.72)| = 4.56 m > 0.45`)!
  - Furthermore, `feedback` messages in `src/main.ts:72` lack directional specificity (`"Vợt cao hơn cầu"` vs `"Vợt thấp hơn cầu"`, `"Đến chậm bên trái"` vs `"bên phải"`).
- **Seed & Evidence**: Live browser probe (`seed = 42`, Feed #1, `player.x = +2.44`, `ball.x = -1.72`): `#feedback = "Vợt lệch độ cao của cầu"`.
- **Suggested Regression Test**: Evaluate `closest` at the contact plane `z = cue.z - 0.37` (or minimum 3D distance to socket), prioritize large lateral `|dx|` over small `|dy|`, and test wrong-way left/right steps in `src/sim/drill.test.ts`.

---

### F-08 — [MEDIUM] Free Practice Mode (`"Tập tự do"`) Runs the Identical Timed Auto-Feed & Miss-Penalty Loop as Defense
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/drill.ts:6,174-178`, `src/main.ts:319` (Gameplay / Training Modes)
- **Steps to Reproduce**:
  1. Click `Tập tự do` (`data-mode="practice"`).
  2. Stand idle for 6 seconds without pressing any keys.
- **Expected**: Per `docs/modules/game.md:12`: *"Free rehearsal offers unlimited preparation and repeatable feeds, no timing pressure or score, while real moving feeds still require spatial contact."*
- **Observed**: `'practice'` never appears in `src/sim/drill.ts` logic except in the type union (`Mode`) and bypassing the 20-attempt `results` screen (`line 176`). It enforces the exact same `0.7 s` lead timer, auto-fires feeds continuously while the user is unprepared, increments internal `attempts`/`misses`, and flashes `"Đánh quá muộn"` (`late`) every ~2.3 seconds.
- **Evidence**: Live browser probe `practiceAfterNoInputFeedback = "Đánh quá muộn"`, `src/sim/drill.ts:174-178`.
- **Suggested Regression Test**: Add a `Drill('practice', ...)` unit test verifying repeatable same-cue feeds or on-demand/unlimited preparation without `"Đánh quá muộn"` timing pressure.

---

### F-09 — [MEDIUM] JSON/CSV Replay Does Not Drive Simulation Adapter and Leaves Game Controls Completely Frozen
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/main.ts:253,275-287,305` (Dataset Replay / Simulation Adapter)
- **Steps to Reproduce**:
  1. Expand `Ghi tọa độ động tác` and load a valid recorded `.json` or `.csv` clip into `#replay`.
  2. Observe `#source` switches to `"Mô phỏng · Phát lại"`.
  3. Click `Tập phòng thủ` or `Tập giao cầu` and attempt to play or watch the replay drive the athlete.
- **Expected**: Per `docs/modules/game.md:6`: *"Keyboard and replay adapters issue identical commands for development and camera-denied testing, visibly labeled."* Loading a replay should either drive `Drill` frames over time (issuing identical movement/jump/swing commands) or return cleanly to simulation input when starting a new drill.
- **Observed**: `#replay.onchange` (`src/main.ts:280-285`) runs `Heuristic.update()` synchronously in a tight loop with `game = undefined` (only counting predicted events in `#clipStatus`), never feeds commands to `Drill`, and leaves `input = 'replay'`. If the user starts any drill afterward, neither keyboard (`input !== 'sim'`, `line 253`) nor camera (`input !== 'camera'`, `line 164`) works — the player cannot serve, move, or jump until manually finding and clicking `Dùng bàn phím`.
- **Evidence**: Live browser probe (`replay-mode-frozen-controls.png`): after loading `clip.json` and starting `Tập giao cầu`, pressing `6` leaves `#phase = "Tập giao cầu · Góc nhìn thứ nhất"` and `#score = "0 hợp lệ · 0 lượt"`.
- **Suggested Regression Test**: Add an E2E test loading a recorded clip and verifying time-stepped replay drives `Drill` commands identically to live pose frames.

---

### F-10 — [MEDIUM] Virtual Athlete Position Dot & Inverse Homography Are Missing From the Live Camera Inset
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/calibration/mapping.ts`, `src/calibration/guide.ts:7,73`, `src/main.ts:163-224` (Vision / Calibration)
- **Steps to Reproduce**:
  1. Enable camera mode, complete calibration so the inset shrinks to in-play view, and start a drill.
  2. Inspect the camera overlay canvas (`#guide`) and search `src/` for `guide.athlete`.
- **Expected**: Per `docs/modules/vision.md:4` and `.agents/skills/calibration-check/SKILL.md`: *"Retain a live resizable inset in play, with a second dot for the virtual athlete"* mapped back through inverse ground-plane homography.
- **Observed**: `Guide` declares `athlete?: Point` (`src/calibration/guide.ts:7`) and renders `#81b9ff` when set (`line 73`), **but `guide.athlete` is never assigned anywhere in `src/main.ts`**, and `src/calibration/mapping.ts` implements no inverse homography from court coordinates `(player.x, player.z)` back to normalized guide image coordinates.
- **Evidence**: Static & runtime check of `src/main.ts` (`0` writes to `guide.athlete`) and `src/calibration/mapping.ts`.
- **Suggested Regression Test**: Export inverse homography in `src/calibration/mapping.ts`, verify `homography(quad)(inverseHomography(quad)(uv)) ≈ uv` in `mapping.test.ts`, and update `guide.athlete` each frame during active drills.

---

### F-11 — [MEDIUM] Unrealistic Shuttle Aerodynamics (`11×` Under-Damped Drag, Upward-Arcing `34 km/h` Smashes) and Unenforced BWF Service Rules
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/court.ts:14-27,31-51`, `src/sim/drill.ts:11,63-66,133-143,164,198` (Physics / Badminton Rules)
- **Steps to Reproduce**:
  1. Execute a `smash` from `y = 2.65 m, z = 3.28 m` (`timeOfFlight.smash = 0.97 s`) and inspect `Flight` velocity and apex.
  2. Enter `Tập giao cầu`, walk forward to `z = 1.10 m` (`0.88 m` in front of the `1.98 m` short service line), press `Space` to jump (`y = 0.65 m`), and press `6` to serve.
- **Expected**: Feathered shuttlecock quadratic drag (`c_d ≈ 0.20–0.22 m⁻¹`, terminal velocity ~`6.7 m/s`) producing fast initial exit speed with rapid deceleration and downward smash trajectories; serve mode enforcing legal BWF service stance behind `court.service` (`z >= 1.98 m`), grounded feet, and landing past the short service line (`z <= -1.98 m`).
- **Observed**:
  - Quadratic drag factor in `src/sim/court.ts:14` is `0.019` (`v_terminal = 22.7 m/s`, ~`11×` weaker than a real shuttlecock). With `timeOfFlight.smash = 0.97 s`, a smash from `y = 2.65 m` launches **upward** (`v.y = +1.94 m/s`, climbing to `2.83 m` apex!) at just `9.56 m/s` (`34 km/h`) like a slow lob. No low smash ever hits the net (`netCrossingY = 2.22 m` even from `y = 1.85 m`).
  - In `serve` mode, a player can walk to `z = 1.10 m` (in front of `z = 1.98 m`), jump mid-air to `player.y = 0.65 m` (`socket.y = 1.70 m`, well above the `1.15 m` BWF service height limit), serve into the forecourt, and still score `Trả cầu hợp lệ` (`hit`).
- **Seed & Evidence**: Deterministic physics probe: jump-serve at `(x: 0, y: 0.649, z: 1.10)` scored `hit` (`returns = 1`).
- **Suggested Regression Test**: Enforce `z >= court.service` and `player.y === 0` during `mode === 'serve'`, require served shuttles to land `z <= -court.service`, and reduce `timeOfFlight.smash` / tune drag so smashes travel downward (`v.y < 0`) and hit the net when struck too low (`y < 1.85 m`).

---

### F-12 — [LOW] Beginner/Slow-Athlete Defense Can Generate Unreachable Random Back-to-Back Wide Feeds
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/drill.ts:94-95,105` (Gameplay / Defense Pacing)
- **Steps to Reproduce**:
  1. Set athlete `speed = 1` (`2.58 m/s`), `Kiểu phát cầu = Ngẫu nhiên` (`random`), `Nhịp = Nhanh` (`1.14`), `Báo trước = 0.35 s`.
  2. Observe consecutive feeds switching from full left (`x = -2.03 m, z = 3.05 m`) to full right (`x = +2.03 m, z = 4.10 m`).
- **Expected**: Per `docs/modules/game.md:14`: *"Feed reachable lanes based on configured practice bounds... No impossible successive targets at beginner settings."*
- **Observed**: Travel distance across court is `4.19 m`, while `lead + flight = 0.35 + 1.18 = 1.53 s`; at max speed `2.58 m/s` (plus `16 m/s²` acceleration ramp), maximum travel is `< 3.75 m`, making successive opposite-corner random feeds physically unreachable without clamping target distance to `stats.speed * (lead + flightTime - margin)`.
- **Suggested Regression Test**: Add a reachability invariant test in `src/sim/drill.test.ts` verifying successive `cue` targets remain within `(lead + 1.35/pace) * stats.speed` for `speed = 1`.

---

### F-13 — [LOW] Left-Handed Selection & Debug Diagnostics Omit Simulation Access and Required HUD Overlays
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/ui/template.ts:28-38`, `src/main.ts:117-124,335-341`, `src/calibration/guide.ts:81-83` (UI / Accessibility / Diagnostics)
- **Steps to Reproduce**:
  1. In default keyboard/simulation mode (or after camera permission denial), attempt to switch `Tay cầm vợt` (`#hand`) to `Trái` (left-handed).
  2. Check `Chẩn đoán` (`#debug`) and compare displayed diagnostics against `docs/modules/visuals.md:12`.
- **Expected**: Left-handed athlete simulation should be testable when camera is denied/off; `Chẩn đoán` should expose raw/filtered skeleton, model status, elbow angle, direction, active racket volume, and 3D trajectory diagnostics.
- **Observed**:
  - `#hand` lives inside `#calibration`, which is `hidden` whenever `input !== 'camera'` (`src/main.ts:120`), making left-handed play unreachable for camera-denied/keyboard users.
  - `#metrics` only renders `FPS`, `Hz`, `recognizer.phase`, `p50`/`p95`, and `player.x → target.x` (`src/main.ts:340`); elbow angle, gesture direction, active `0.29 m` racket contact sphere, and full predicted trajectory arc are omitted.
- **Evidence**: Live probe `handVisibleInSim = false`, `metricsDuringPlay = "144 FPS · 0 Hz\nidle · p50 — · p95 —\nx 2.44 → 2.44"`.
- **Suggested Regression Test**: Move `#hand` outside `#calibration` (or keep it visible in `sim` mode) and assert left-handed first-person serve swap in Playwright without enabling camera.

---

### F-14 — [LOW] Swept Racket Path Uses Identical `1.25 m` Lateral Sweep Across All Strokes
- **Revision**: Candidate (`dist/index.html` `c1bcbc55...`)
- **Module**: `src/sim/drill.ts:12-14`, `src/render/arena.ts:140-158` (Physics / Visual Alignment)
- **Steps to Reproduce**:
  1. Inspect `racket(player, shot, time, hand)` for `time ∈ [-0.24, +0.24]` during overhead (`smash`, `clear`, `drop`) and underhand (`lift`) strokes.
- **Expected**: Stroke-specific 3D swing arcs (overhead front-to-back vertical arc for `smash`/`clear`/`drop`, low-to-high upward arc for `lift`, lateral sweep for `drive`) attached cleanly to the athlete's arm.
- **Observed**: Every stroke sweeps `x` laterally by `1.248 m` (`player.x - 0.224 m` to `player.x + 1.024 m`) while moving `y` by only `0.168 m` (`0.7 * 0.24`), visually detaching the racket floating above/beside the blockout arm during overhead smashes.
- **Suggested Regression Test**: Parameterize `racket()` per stroke family and assert `smash` sweeps predominantly along `-z` and `-y` rather than `1.25 m` laterally.

---

## 4. Verdict & Short Codex Repair List

**Verdict**: **BLOCKED** for production release (**FAIL** on G3/G4 simulation, gesture heuristic, and replay contracts).

### Codex Repair List (Next Revision Priority Order)
1. **Supply & Validate Production Assets (Blockers F-01, F-02, F-03)**:
   - Train/import a licensed `badminton_racket` ONNX detector and pass held-out positive/negative `workflow.py smoke` checks.
   - Integrate the three licensed finger-rigged GLB athletes + authored `AnimationMixer` clips, bind `this.racket` to `AthleteRig.socket`, spawn attacker feeds from the attacker's racket height, and add layered WebAudio + post-rally slow-motion replay.
   - Run and record the consented physical hardware protocol in `docs/modules/release.md`.
2. **Fix Trajectory Solver Power Scaling & Badminton Physics (F-04, F-06, F-11, F-14)**:
   - Apply `power` inside `solve()` via reduced flight time (`timeOfFlight[shot] / gear`) instead of post-scaling `v.x, v.z`, so Power 5 (`Gia Huy`) never sends clean returns out of bounds.
   - Lower grounded overhead reach (~`2.2 m`) so high feeds (`2.75–2.90 m`) genuinely require jumping and `jump = 5` no longer swings above `2.65 m` feeds.
   - Tune shuttle quadratic drag and `smash` flight time so smashes descend steeply (`v.y < 0`) and low smashes can hit the net; enforce grounded stance behind `z >= 1.98 m` and legal service box landing (`z <= -1.98 m`) in `serve` mode.
3. **Harden Gesture Heuristics & Default Jump Mode (F-05)**:
   - Incorporate elbow angle (`landmarks[13, 14]`) and stroke-plane constraints so raising an arm from the side, lowering an arm from `reach`, or waving overhead does not trigger `lift`, `smash`, or `clear`.
   - Uncheck `#impact` (`lowImpact`) by default per `DECISIONS.md` (`D04`), and require stationary ankle landmarks before firing a low-impact knee-dip jump.
4. **Fix Free Practice, Replay Adapter, Miss Diagnosis & Inset Athlete Dot (F-07, F-08, F-09, F-10, F-12, F-13)**:
   - Make `practice` mode truly untimed/repeatable without `"Đánh quá muộn"` penalties (`F-08`).
   - Connect `#replay` to drive time-stepped `Drill` movement/swing commands and allow clean exit back to keyboard/camera (`F-09`).
   - Compute miss diagnosis at `z = cue.z - 0.37` with directional Vietnamese messages (`"Đến chậm bên trái/phải"`, `"Vợt cao/thấp hơn cầu"`) (`F-07`), clamp successive random feeds to athlete reach (`F-12`), expose `#hand` in simulation mode (`F-13`), and compute inverse homography to render `guide.athlete` in the live camera inset (`F-10`).
