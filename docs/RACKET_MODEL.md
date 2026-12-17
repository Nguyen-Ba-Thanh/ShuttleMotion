# Custom racket detector

The app imports two local files via **Mô hình vợt**. The manifest requires schema 1, className badminton_racket, layout 1x5xN, size 320/416/640, confidence, iou and the ONNX SHA-256. Nothing leaves the browser. Use a single-class YOLO detection export with NMS disabled, rather than a human pose model.

The worker uses RGB float32 NCHW divided by 255, centered gray 114 letterbox, output channels cx/cy/w/h/score in input pixels, inverse letterbox, confidence filter and NMS. Wrist association retains genuine boxes only. Box data cannot establish racket face orientation.

## Offline reproduction

1. Collect consented and appropriately licensed data, including empty hands, fast swings, occlusion, left and right grips, different rooms and lighting. Store this data outside the browser release. Confirm license obligations for tooling, base weights, training data and derivative weights before redistribution.
2. Provide an index JSON array with image paths relative to the index, anonymous athlete and globally unique session IDs, explicit train/val/test split and boxes as normalized [center_x, center_y, width, height]. Negatives use an empty boxes array. Include all frames from each athlete/session in one split.
3. In a Python 3.11 virtual environment, install scripts/racket/requirements.txt and run the commands below. Supply a locally licensed compatible Ultralytics detection checkpoint. An ONNX model with manifest and held-out evaluation may also be supplied directly.

```powershell
python scripts/racket/workflow.py prepare data/index.json data/yolo
python scripts/racket/workflow.py train data/yolo/data.yaml local/base.pt output/racket
python scripts/racket/workflow.py smoke output/racket/racket.onnx output/racket/racket.json data/held-out.jpg data/expected.json
```

For the smoke test, expected.json contains a normalized [left, top, right, bottom] ground-truth box or null for a negative. Record held-out precision/recall, failures, confidence settings and the data/weights provenance. Then run the manual browser protocol in docs/modules/release.md. No data, licensed checkpoint or verified badminton weights were in the project kit. Training and genuine smoke verification remain pending.
