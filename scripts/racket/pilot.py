"""Reproducible local transfer run. No downloads or automatic release packaging."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import random
from workflow import prepare

ROOT = Path(".racket-work").resolve()
os.environ.update(YOLO_CONFIG_DIR=str(ROOT/"config"), YOLO_AUTOINSTALL="False",
                  YOLO_OFFLINE="True", OMP_NUM_THREADS="4", MKL_NUM_THREADS="4")
BASE = "869e83fcdffdc7371fa4e34cd8e51c838cc729571d1635e5141e3075e9319dc0"


def backgrounds():
    import cv2
    for item in json.loads((ROOT/"clips.json").read_text()):
        if item["split"] != "train":
            continue
        cap = cv2.VideoCapture(str(ROOT/item["video"]), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS,1])
        ok, frame = cap.read()
        cap.release()
        if not ok:
            raise ValueError(item["video"])
        for x, y in [(160,400),(1470,450),(380,740),(1250,160)]:
            filename = f'frames/{item["video"][:-4]}-background-{x}.jpg'
            if not cv2.imwrite(str(ROOT/filename), cv2.resize(frame[y:y+260,x:x+260], (224,224))):
                raise IOError(filename)
            yield dict(image=filename, split="train", match=item["video"][:-4], boxes=[], keypoints=[])


def dataset(limit, refine=False):
    from collections import defaultdict, Counter
    groups = defaultdict(list)
    for row in json.loads((ROOT/"index.json").read_text()):
        groups[row["match"]].append(row)
    rng = random.Random(42)
    rows = []
    for group in groups.values():
        if group[0]["split"] == "train" and len(group) > limit:
            group = rng.sample(group, limit)
        rows.extend(group)
    if refine:
        rows.extend(backgrounds())
    print(Counter(row["split"] for row in rows))
    directory = ROOT / f"pilot-{limit}"
    index = ROOT / f"labels-{limit}.json"
    if not (directory/"data.yaml").exists():
        index.write_text(json.dumps(rows))
        prepare(index, directory, by_match=True)
    elif json.loads(index.read_text()) != rows:
        raise ValueError("Existing label cache differs")
    return directory/"data.yaml"


def run(args):
    weights = ROOT/"yolo11n-pose.pt"
    if hashlib.sha256(weights.read_bytes()).hexdigest() != BASE:
        raise ValueError("Expected Ultralytics YOLO11n-pose 8b8ac7d1")
    if args.refine:
        weights = ROOT/"runs/pilot/weights/best.pt"
        if hashlib.sha256(weights.read_bytes()).hexdigest() != args.refine.lower():
            raise ValueError("Supply SHA-256 of your own trusted pilot checkpoint")
    yaml = dataset(args.limit, bool(args.refine))
    import torch
    torch.set_num_threads(4)
    from ultralytics import YOLO, settings
    settings.update({"sync": False, "wandb": False, "comet": False, "mlflow": False,
                     "tensorboard": False, "clearml": False, "hub": False})
    learner = YOLO(str(weights))
    learner.train(data=str(yaml), imgsz=160, epochs=args.epochs, seed=42, deterministic=True,
                  batch=8, nbs=16, device=args.device, workers=0, freeze=10, optimizer="AdamW",
                  lr0=.00045 if args.refine else .001, warmup_epochs=1, lrf=.18, weight_decay=.0005,
                  mosaic=0, close_mosaic=0, degrees=28, translate=.09, scale=.23, fliplr=.5,
                  project=str(ROOT/"runs"), name=args.name, plots=False, verbose=False,
                  save_period=5, amp=False, cache=False)
    print("BEST", learner.trainer.best)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=14)
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--device", default="cpu")
    parser.add_argument("--name", default="pilot")
    parser.add_argument("--refine", help="SHA-256 of locally trained pilot best.pt")
    run(parser.parse_args())
