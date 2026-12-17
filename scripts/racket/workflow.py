"""Prepare athlete/session-disjoint labels, train/export and verify a held-out box."""
import argparse
import hashlib
import json
from pathlib import Path


def prepare(index, output):
    import shutil
    rows = json.loads(index.read_text(encoding="utf-8"))
    athletes = {}
    sessions = {}
    splits = {"train": 0, "val": 0, "test": 0}
    for number, row in enumerate(rows):
        split = row["split"]
        if split not in splits:
            raise ValueError(f"Unknown split: {split}")
        for groups, key in [(athletes, row["athlete"]), (sessions, row["session"])]:
            if groups.setdefault(key, split) != split:
                raise ValueError(f"Group crosses dataset partitions: {key}")
        if not row["athlete"] or not row["session"]:
            raise ValueError("Anonymous athlete and session IDs are required")
        image = index.parent / row["image"]
        for directory in ["images", "labels"]:
            (output / directory / split).mkdir(parents=True, exist_ok=True)
        shutil.copyfile(image, output / "images" / split / f"{number}{image.suffix.lower()}")
        labels = []
        for center_x, center_y, width, height in row["boxes"]:
            if not (0 < width <= 1 and 0 < height <= 1 and
                    width / 2 <= center_x <= 1 - width / 2 and
                    height / 2 <= center_y <= 1 - height / 2):
                raise ValueError(f"Invalid normalized box in row {number}")
            labels.append(f"0 {center_x} {center_y} {width} {height}")
        (output / "labels" / split / f"{number}.txt").write_text("\n".join(labels), encoding="utf-8")
        splits[split] += 1
    if not all(splits.values()):
        raise ValueError("All three splits must contain data")
    (output / "data.yaml").write_text(
        f'path: {json.dumps(output.resolve().as_posix())}\ntrain: images/train\nval: images/val\n'
        'test: images/test\nnames: {0: badminton_racket}\n', encoding="utf-8")


def train(data, weights, output, size):
    import shutil
    from ultralytics import YOLO
    output.mkdir(parents=True, exist_ok=True)
    model = YOLO(str(weights))
    model.train(data=str(data.resolve()), imgsz=size, epochs=80, seed=42, deterministic=True)
    best = YOLO(str(model.trainer.best))
    best.val(data=str(data.resolve()), split="test", imgsz=size)
    exported = Path(best.export(format="onnx", imgsz=size, opset=17, dynamic=False, nms=False))
    target = output / "racket.onnx"
    shutil.copyfile(exported, target)
    manifest = dict(schema=1, className="badminton_racket", size=size,
                    confidence=.40, iou=.45, layout="1x5xN",
                    sha256=hashlib.sha256(target.read_bytes()).hexdigest())
    (output / "racket.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def smoke(weights, metadata, image, expected):
    import numpy as np
    import onnxruntime as ort
    from PIL import Image
    manifest = json.loads(metadata.read_text(encoding="utf-8"))
    if hashlib.sha256(weights.read_bytes()).hexdigest() != manifest["sha256"]:
        raise ValueError("Model checksum mismatch")
    size = manifest["size"]
    rgb = Image.open(image).convert("RGB")
    scale = min(size / rgb.width, size / rgb.height)
    width, height = round(rgb.width * scale), round(rgb.height * scale)
    x, y = (size - width) // 2, (size - height) // 2
    canvas = Image.new("RGB", (size, size), (114, 114, 114))
    canvas.paste(rgb.resize((width, height), Image.Resampling.BILINEAR), (x, y))
    tensor = np.asarray(canvas, dtype=np.float32).transpose(2, 0, 1)[None] / 255
    session = ort.InferenceSession(str(weights), providers=["CPUExecutionProvider"])
    output, = session.run(None, {session.get_inputs()[0].name: tensor})
    if output.ndim != 3 or output.shape[:2] != (1, 5):
        raise ValueError(f"Unexpected output {output.shape}")
    wanted = json.loads(expected.read_text(encoding="utf-8"))
    if wanted is None:
        if np.any(output[0, 4] >= manifest["confidence"]):
            raise ValueError("False detection in negative image")
        print("PASS: no above-threshold detection")
        return
    best = 0
    for cx, cy, bw, bh, score in output[0].T:
        if score < manifest["confidence"]:
            continue
        a, b, c, d = np.clip([(cx-bw/2-x)/width, (cy-bh/2-y)/height,
                              (cx+bw/2-x)/width, (cy+bh/2-y)/height], 0, 1)
        e, f, g, h = wanted
        area = max(0, min(c, g)-max(a, e))*max(0, min(d, h)-max(b, f))
        union = (c-a)*(d-b)+(g-e)*(h-f)-area
        if union > 0:
            best = max(best, area/union)
    if best < .5:
        raise ValueError(f"Held-out image failed IoU threshold: {best:.3f}")
    print(f"PASS: held-out IoU {best:.3f}")


parser = argparse.ArgumentParser()
commands = parser.add_subparsers(dest="command", required=True)
p = commands.add_parser("prepare")
for name in ("index", "output"):
    p.add_argument(name, type=Path)
p = commands.add_parser("train")
for name in ("data", "weights", "output"):
    p.add_argument(name, type=Path)
p.add_argument("--size", type=int, default=640, choices=(320, 416, 640))
p = commands.add_parser("smoke")
for name in ("weights", "metadata", "image", "expected"):
    p.add_argument(name, type=Path)
args = parser.parse_args()
arguments = vars(args)
command = arguments.pop("command")
{"prepare": prepare, "train": train, "smoke": smoke}[command](**arguments)
