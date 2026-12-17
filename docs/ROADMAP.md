# Gate index and context router
Create docs/QA.md with one row per gate. Use PASS, FAIL, BLOCKED or UNVERIFIED plus evidence. Proceed around blocked dependencies and revisit before release.

| Gate | Read only | Deliver and verify |
| --- | --- | --- |
| G0 | release | Inspect existing stack and assets, pin packages, start dev server, establish test commands, log licenses and missing weights. |
| G1 | game + visuals | Play one seeded feed with debug inputs, real 3D court, visible trajectory, reach test and score. Replay identically. |
| G2 | vision | Live camera, guide calibration and movement. Check mirror, resize, tracking loss and permission denial. |
| G3 | gestures + vision | Six gestures, model adapter, real equipment checks, export and replay. Test negative sequences. |
| G4 | game + gestures | Complete two-handed serving, defense and free practice. Test timing, recovery and editable stats. |
| G5 | visuals | Final athletes, animations, lighting, sound, camera, impact and accessibility. Review actual frames and clips. |
| G6 | release | Clean builds, browser flows, physical tests, static preview and independent review. Fix regressions. |

Routing after release: a wrist-direction bug starts at gestures, a mirrored foot bug at vision, a jump miss at game, camera cuts at visuals, hosting at release. Follow only the affected contracts.