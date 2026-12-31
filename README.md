# Solo Badminton · Open edition

[Play Solo Badminton](https://nguyen-ba-thanh.github.io/Solo-Badminton/) · [Thử camera](https://nguyen-ba-thanh.github.io/Solo-Badminton/#camera-test)

This repository contains the earlier ShuttleMotion open edition. Play directly on GitHub Pages. Cloudflare provides online rooms, reporting and racket inference. The notes and license below cover the open edition.

**Copyright © 2026 [Nguyễn Bá Thành](https://github.com/Nguyen-Ba-Thanh) and ShuttleMotion contributors.**

[GNU AGPL v3](LICENSE) · [Thông báo bản quyền / Copyright notice](COPYRIGHT.txt)

Continuous delivery and maintenance instructions are in [docs/CICD_VI.md](docs/CICD_VI.md).

P12 adds Cloudflare rooms, direct WebRTC with WebSocket fallback and optional, consent-based statistics. See docs/P12_VI.md and cloud/ for deployment and reporting. Do not reuse another operator's credentials.

P11.2 moves the link to the license and matching source from the settings header to the end of the settings list.

P11.1 shortens and speeds up drops and slices. During a keyboard rally you can change the shot until contact. The last valid key replaces the pending stroke.

P11 adds calibrated court geometry, deep lifts and clears, high or low drops and a local motion and trajectory editor. Read [docs/P11_VI.md](docs/P11_VI.md) for the controls, data handling and physical assumptions.

The coach includes opt-in on-device technique feedback, a local two-up 3D motion viewer, personal animation adjustments, six practice routines, video review and three single-player shot variants. The web build keeps existing online room rules and the five-point racket model. Read [docs/COACH_VI.md](docs/COACH_VI.md) in this archive for usage, assumptions and tests.

This notice applies to the open edition distributed with this archive.
Copyright © 2026 ShuttleMotion contributors. The program and adapted model in this edition are free software under GNU AGPL version 3. You may copy, modify and redistribute under that license. There is no warranty. See LICENSE in this archive and AGPL-3.0.txt on the site. Modified on 30 December 2026 for the motion coach, training, movement, local review, personal shot editor, shuttle physics and Địa ngục singles opponent. Third-party materials retain their respective notices.

## Run and reproduce

Use Node 26, npm, Python 3.11 and Windows PowerShell. From the extracted directory run `npm ci`, `npm test` and `npm run dev`. To reproduce this web build run `npm run package:pages`. Serve artifacts/pages-open on localhost or HTTPS. All runtime assets and the exported model are under public. The optional private hosting and Windows targets are outside this edition. Local camera access is opt-in. Video processing stays local. With separate consent, the Pages edition sends aggregate activity and survey responses to the configured Worker.

## Model and modifications

The upstream [Ultralytics 8.3.228 source](https://github.com/ultralytics/ultralytics/tree/v8.3.228) and [YOLO11n Pose](https://huggingface.co/Ultralytics/YOLO11/blob/8b8ac7d1fae7468f85dbf89670dd66f41f485aab/yolo11n-pose.pt) are supplied under AGPL-3.0 by Ultralytics. This project fine-tuned the network for one racket class with five landmarks, edited the data pipeline and exported a 160 × 160 ONNX graph. The trained editable parameters are in training/pose.npz and architecture in training/pose.json. In a Python environment with PyTorch, NumPy, opencv-python and scripts/racket/requirements.txt installed, run `python scripts/racket/source_weights.py` to reload and compare with the deployed network. Use restore() to obtain the trainable PyTorch module. No raw checkpoints or training images are required to run or modify it.

Training scripts in scripts/racket use [RacketVision](https://huggingface.co/datasets/danwan666/RacketVision/tree/94877753da9df6f18bd34e5b56f5efbde7d68edc) by Dong et al., MIT. See public/RacketVision-LICENSE.txt. For independent training, provide the original base model under .racket-work/yolo11n-pose.pt and obtain the dataset under its terms. Run vision_data.py and vision_data.py --audit, pilot.py, pilot.py --limit 20 --epochs 6 --name refine --refine HASH, five.py, duel.py, then export_five.py --duel. HASH is the SHA-256 of your first pilot checkpoint. The release scripts pin hashes of the original intermediate checkpoints. Review your own runs and set their corresponding digests before using the next stage. The exported browser model is supplied as built. No dataset, session records or video clips are included.

## Credits

The browser uses Three.js, EZ-Tree, MediaPipe Pose Landmarker Lite and ONNX Runtime Web. See public for notices. npm dependency versions are locked. The site also includes the PeerJS and adapter dependency notices. Player geometry and kits are original. See Motion-Credits.txt for CC BY 4.0 movement attribution and changes. Environments use Alps Field by Andreas Mischok and Secluded Beach by Greg Zaal from Poly Haven under CC0. Views use generated project artwork. Forest audio is a trimmed and normalized excerpt from Park ambiences by Thimras on OpenGameArt, CC0. Shore audio is On a pebble beach by earthcalling on Wikimedia Commons, public domain.
