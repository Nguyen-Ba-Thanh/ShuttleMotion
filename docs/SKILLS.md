# Skill inventory

| Procedure | Origin and revision | Inspection and scope | Evidence |
| --- | --- | --- | --- |
| release-check | ShuttleMotion Kit, bundled revision | Read local .agents/skills/release-check/SKILL.md; no installer | Clean npm ci, root/subpath preview, camera denial and local worker checks in QA.md |
| contact-check | ShuttleMotion Kit, bundled revision | Read local .agents/skills/contact-check/SKILL.md; no installer | Fixed-step replay at 60/20 Hz, moving contact, center miss and stats fixtures |
| calibration-check | ShuttleMotion Kit, bundled revision | Read local .agents/skills/calibration-check/SKILL.md; no installer | Cover/contain and mirror inverse fixture, invalid quad checks and synthetic camera loss |
| imagegen | OpenAI system skill, bundled revision | Generated original scenic images and a fictional portrait sheet | Local JPEGs and checksums in ASSETS.md |

 The release runtime and test packages are tracked separately in package-lock.json.

Superpowers 7.1.0 | https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195 | MIT | 15 project-local skills for planning, testing, debugging and review via skill-installer. No plugin hooks. Fallback to existing project skills.

Shared movement revision | Used the local contact-check and release-check instructions plus the existing Superpowers planning, test and verification skills. MediaPipe inference and FFmpeg processing are project tools. No new skills, hooks, global packages or model checkpoints. ESLint excludes the installed third-party .agents/skills directory to keep the project lint target scoped to first-party code.
