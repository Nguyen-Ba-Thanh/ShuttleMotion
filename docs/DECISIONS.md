# Decisions
D01 | Use a browser-only runtime for static distribution. Keep high-frequency tracking separate from DOM updates.
D02 | Physical footwork controls position. Preset clips control strokes. User height does not scale athlete stats.
D03 | Racket detection is required. Racket face angle is deferred. Use wrist trajectory for this release.
D04 | Default to a deliberate two-foot hop cue for a jump, plus a low-impact alternative. Validate both with users.
Append changed decision, reason, affected modules and regression test.
D05 | Run pose and equipment inference in separate workers. Skip frames while busy and discard stale messages to bound latency. Verify with same-origin browser fixtures.
D06 | Keep geometric rackets aligned to the shared physics socket in the blockout. Treat licensed rig/clip impact alignment as a production acceptance check.
D07 | The demo keeps pose inference and all exports on device. An explicit user action is required for camera access, recording and calibration persistence.

D08 | The Outdoors brief supersedes the indoor default. Keep one court and simulation. Use an independent decorative seed, bounded water impulses and a cache of two HDRs. Regression in e2e/outdoors.spec.ts.
D09 | Ground assist predicts a contact from a copied Flight, schedules an early command and adjusts the shared socket within 12 cm. A jump clears queued assistance and narrows the active interval. See src/sim/assist.test.ts.
D10 | Bake the authored limb rig as three portable GLBs. Use the matching runtime procedural pose for first person, left-handed play and clip alignment failures. A production animation review remains open.

D11 | Project five authored landscape images by camera direction. Keep close vegetation, deck, water, equipment and athletes in 3D. HDR textures supply light. The distant scenery has no translational parallax.
D12 | F requests a drive, a jump smash in the air or a serve in serve mode. A ground command may adapt to a reachable drive, lift or clear. Both the animation baker and swept contact solver use the same six racket paths. A lunge moves the wrist separately from the capped 12 cm adjustment.
D13 | Place water rings at shoe transforms. Use accumulated travel only as a fallback for low frame rates. Limit ripples to 16 and spray to 128 instances. Crossfade local ambient recordings after audio unlock.

D14 | The old cue represents player position. Add a cyan receive cue and a separate amber terminal computed by cloning Flight through first ground or net contact. Use the identical 120 Hz integrator for the 3D and court projections. See src/sim/forecast.test.ts.
D15 | Fit three roles using a shared CC BY demonstration pool. Vary sample weights with wrist velocity and knee flexion. The racket head still follows the gameplay contact arc. Store custom fit parameters per athlete and technique on the current origin. See docs/MOTION_VI.md.
D16 | MediaPipe in the main window attempted a telemetry POST during local extraction. Set a page connect-src policy limiting connections to same-origin, data, blob and local Vite sockets. Verify the import path against non-local requests in e2e/outdoors.spec.ts.

D17 | Supersedes D15 for default movement. Share one set of five return and three footwork curves across the fictional roster. Normalize influence per clip. Keep local overrides per character and technique. Six user links informed authored poses and phase ordering, with no copied frames. Use the CC BY archive for all fitted data. Store disjoint byte hashes and 0-based ZIP indices.
D18 | Keep the user's target separate from the assisted foot plant. Sweep the actual flight up to 660 ms on the ground and 240 ms on a jump. The HUD runs the same search without committing a command. Input remains necessary. Air assistance uses a rising or falling reach and cannot add a ground step. Keep 120 Hz physics and a separate jump time scale of 1.1.
