# Asset provenance

The court, athletes, racket and shuttle originate in src/render. The Outdoors inventory below lists local GLB exports, artwork, HDR lighting, tree assets and environmental recordings.

Three.js and ONNX Runtime Web are MIT. MediaPipe Tasks Vision is Apache-2.0. Exact runtime versions are in package-lock.json and upstream notices are retained in npm packages.

G0 inventory found no licensed production athlete rigs or custom badminton racket weights. MediaPipe Pose Landmarker Lite v1 is fetched separately from the Google MediaPipe model registry by the setup script. See the script for the immutable URL and SHA-256.

## References inspected

- [Three.js skinning and blending example](https://threejs.org/examples/#webgl_animation_skinning_blending)
- [nitomatch](https://github.com/nitocode/nitomatch)
- [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)
- [Ultralytics pose versus box detection](https://docs.ultralytics.com/tasks/pose)
- [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html)

ShuttleMotion uses browser-local landmark tracking and a separately imported custom box detector. No third-party project code or art was copied.

## Installed local binaries

Model source is Google MediaPipe Pose Landmarker Lite float16 v1. The npm runtime and model source are Apache-2.0 according to the package license and the MediaPipe maintainer's general model licensing statement. The exact model is available via setup for local use. Review artifact-specific notices and any bundled dependency obligations before external redistribution. [MediaPipe maintainer statement](https://github.com/google-ai-edge/mediapipe/issues/6355)

| File under public/ | Origin | SHA-256 |
| --- | --- | --- |
| models/pose.task | Google MediaPipe model registry, float16/1 | 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a |
| vision/vision_wasm_internal.js | @mediapipe/tasks-vision 1.4.0 | 6923fb81cd329cc178bf6431810b075a5318ed82d4727ed0c14b99b4657159bb |
| vision/vision_wasm_internal.wasm | @mediapipe/tasks-vision 1.4.0 | f576c8eb51efd419e700b13c5802cfb9df1d150e1ada442a73eb1194bb2683e3 |
| vision/vision_wasm_module_internal.js | @mediapipe/tasks-vision 1.4.0 | 046d9379701c7dfe637daa64abfa9a7202b5600ce1ea59a8fed86a57bb7a35e7 |
| vision/vision_wasm_module_internal.wasm | @mediapipe/tasks-vision 1.4.0 | 14066d89e6339d0a5957754adb33f95e2e8b68a1276183d77dc7125e360cf48f |
| vision/ort/ort-wasm-simd-threaded.mjs | onnxruntime-web 1.31.1 | 30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3 |
| vision/ort/ort-wasm-simd-threaded.wasm | onnxruntime-web 1.31.1 | 4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d |

Add licensed, self-contained GLBs under public/ and declare each optional rig in src/sim/profiles.ts. Set the head and racket-socket node names and map authored AnimationMixer clips. Use meter scale and positive Y-up. Candidate GLBs must be reviewed against the shared physics contact curve, both grips and first-person clipping. No such assets were supplied.

## Outdoors asset inventory (supersedes initial blockout inventory)

- [Alps Field](https://polyhaven.com/a/alps_field) by Andreas Mischok and [Secluded Beach](https://polyhaven.com/a/secluded_beach) by Greg Zaal, with backplates credited to Rico Cilliers. [Poly Haven CC0 terms](https://polyhaven.com/license). Local HDR sources are the 2k Radiance files downloaded from https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/ using the asset key with suffix _2k.hdr.
- [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck, npm @dgreenheck/ez-tree 1.1.0 MIT, bundled generator and textures. License copied to public/EZ-Tree-LICENSE.txt. Exact archive integrity in package-lock.json.
- Player geometry and kit are project-original. Run node scripts/athlete-export.mjs with Vite running on 127.0.0.1:5173 and Chrome installed. The exported GLBs each contain 16 baked motion clips, a limb skin and articulated torso. The avatars are fictional. Court effects use procedural synthesis and stereo panning. The original procedural movement now incorporates fitted kinematics from a CC BY 4.0 dataset as documented below. No match footage or athlete likeness is packaged.
- The five horizon images in views/0.jpg to 4.jpg and the fictional portraits in views/roster.jpg were generated for this project with OpenAI ImageGen and encoded as JPEG locally. These are project artwork, with no third-party CC license asserted. Older forest.jpg and sea.jpg are local renderer captures.
- views/forest.mp3 is a normalized 42-second excerpt with fades from [Park ambiences](https://opengameart.org/content/park-ambiences) by Thimras, [park_ambience_birds.wav](https://opengameart.org/sites/default/files/park_ambience_birds.wav). CC0 permits local redistribution and modification.
- views/coast.ogg is [On a pebble beach](https://commons.wikimedia.org/wiki/File:On_a_pebble_beach.ogg) by earthcalling. Public domain dedication by the contributor permits redistribution. Audio files are served locally after user interaction.

| Local file under public | SHA-256 |
| --- | --- |
| alps_field.hdr | 90ef5a4e0c46d0177a06406b59142a6bb426176a85c195fa23d2e443383a9e12 |
| secluded_beach.hdr | 84a298df6e53ecb871cb9eeea08608074be62434e371ef8590ae7ff8d700b148 |
| forest.jpg | d651ba6592574182142c41a0d95858a34c0090aeaa15b6408ac4344678536d67 |
| sea.jpg | a14209833444a6d83487dc754e3d2d8e2de5b8763e94b4d375a2d803b6197e65 |
| players/0.glb | f889e18805b742b49835c4d69b60abe0055e8e751b7e223114f84bf1f55114f2 |
| players/1.glb | 8795cb7a273ab39fcfc06d4d521a787f30d0bac513df01f182575d8aa839f082 |
| players/2.glb | 38c1c629b2f5eb8eb24902263fa0be29d704c5f348b9a1a6838f6bd080e0e3a8 |
| views/0.jpg | 06e8685531fb7cf1cf4f437f811de0047d6d65e983f0fc01f37f900e6d96277c |
| views/1.jpg | 8d39840c53b3f59dd4d4ffdfc3576db285d5ec32c8b7ed5d59e5ef7ea164f4f1 |
| views/2.jpg | 00ca5bde889a2058b67e977db9bf1428a63f8916717f286c30cdd84f5a101444 |
| views/3.jpg | 249f8c1f24a920c82f5a77f65f92490449aeccd881f38571c8a256c3f435b9d0 |
| views/4.jpg | f748008b668c5dcb94214714794cf9d6e8c1742fe79d057ff7dc6bf92628d2b6 |
| views/coast.ogg | 4e506141b9a285d03debdb8e0fbc9c1e30aaa29f82f8b2f368f70d5491a636b6 |
| views/forest.mp3 | 560de33010df5669f0d61530794e2daadfc0aa5180e605662a77678e6a26ca7f |
| views/roster.jpg | 7d100e33a9da79bfd7e84f279ff83506499728f5e4e38aeda76eaa708987e9a0 |



## Motion revision

[Suraiya Khandakar, Nashid Nawaz Jisan, Md. Kazi Musfiqur Rahman and Sadaf M Anis, A Video-Based Frame-Level Dataset of Badminton Player Movements for Motion Analysis, Mendeley Data V1](https://doi.org/10.17632/3sp4xntp34.1). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The archive SHA-256 reported by the repository is 089a9528164f36c16bb92ac9581158efdfd096afb0c4cef7797adbc80aa2d119. Only selected entries were fetched with ZIP CRC checks. The full archive digest was not locally verified.

The [35 movement clips](docs/evidence/outdoors/footwork-fit.json) and [22 stroke clips](docs/evidence/outdoors/motion-fit.json) have disjoint IDs and source digests. See the [processing notes](docs/MOTION_VI.md). The six social video examples are visual references only. Cropped, resampled CC BY demonstrations contributed normalized motion parameters pooled by action. Each of the original models uses the same eight fitted tracks alongside authored movements. Include public/Motion-Credits.txt with distributions. No raw video or audio is bundled.

| Fitted parameters | SHA-256 |
| --- | --- |
| src/motion/strokes.json | 2f811c18592975e7e495b1d08038fa67485b0a6b6dcc3f454e45fde35fbc1594 |
| src/motion/footwork.json | f52101e6cd4977bd09ea96037ccd5bb909a182f45338a7df9e198557e6ad3688 |
