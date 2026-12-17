# Recognition and recording
Own src/gestures and src/dataset. Implement a replaceable GestureRecognizer with reset and update(frame) returning zero or more immutable events. Event fields include id, captureMs, kind, direction, phase, quality, source and handedness. Separate pose, equipment, step, jump and shot channels. Keep a common schema for future LSTM, TCN or ST-GCN inference. No neural action training required now.

Use normalized shoulder width, torso center, elbow angle, wrist path and time-based velocity. Handle left and right players anatomically. Calibrate neutral posture and sample each gesture in a guided tutorial. Use an explicit idle → preparation → swing → contact cue → recovery state machine with hysteresis, minimum visibility, timeout, refractory period and one event per swing. Reject walking, waving, setup and tracking discontinuities. Record evidence for ambiguity. A heuristic quality score is not a probability.

| Command | Initial cue to tune in playtests |
| --- | --- |
| Smash | High preparation then a decisive downward acceleration |
| Clear | Overhead extension with a high forward finish |
| Drop | Overhead preparation with a short controlled follow-through |
| Drive | Fast, predominantly horizontal sweep around chest level |
| Lift | Start below hip and sweep upward |
| Serve | Only while serving, detect free hand presenting an imaginary shuttle, release cue and coordinated low dominant-hand swing |

Infer intent early, timestamp a contact cue and allow late classification only within bounded history. Never wait for a full clip before rendering preparation. For similar overhead strokes offer an explicit assisted preset with distinct taught cues and report confusion between classes. No real shuttle is required. Require both hands for serve, reject a single sweep, handle left-handed grip and reset on timeout.

Direction uses signed lateral wrist displacement relative to torso near impact, normalized by shoulder width. Calibrate handedness and camera view once. Use center dead zone, three stable lanes, aim preview and a capped offset inside each lane. Avoid the sweeping follow-through flipping the target. Future RacketAngleProvider defaults to unavailable with zero weight. Only after validation allow a confidence-weighted adjustment capped initially at 10% of lane width. Never let noisy angle alone send a shot out.

Detect an optional hop from coherent hip rise and bilateral foot lift relative to calibrated baseline, debounce landing. A low-impact knee dip and rise can trigger the same virtual jump. Arm elevation alone must not trigger it.

Provide explicit start, stop, label, preview, delete and download for keypoint clips in JSON and tidy CSV. Include schema version, anonymous session and clip IDs, relative timestamps, normalized points, visibility, missing flags, optional racket observations, manual action/direction labels, handedness, calibration metadata and separate predictions. Do not treat predictions as ground truth. No raw video storage or uploads. Clear transient samples on reset. Include anonymized synthetic fixtures and verify JSON/CSV round-trip, missing data and deterministic replay.