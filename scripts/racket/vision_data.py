"""Local RacketVision pilot. Match-disjoint, annotated wrist proxy crops only."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import random
import time
import urllib.request

import cv2
import numpy as np

ROOT = Path(".racket-work")
REV = "94877753da9df6f18bd34e5b56f5efbde7d68edc"
REPO = "danwan666/RacketVision"
SOURCE = f"https://huggingface.co/datasets/{REPO}/resolve/{REV}/badminton/"
HASH = {"train": "39255309e56b0baddb8e510f9a6ee8ae7263b035721f50b9d9c6cc8736832da5",
        "val": "11b49d0ebda508c36d2f9ded9e865709a9d79393ee16cb85f0b19eff912b7003",
        "test": "69d090dded9904fc9d9b642143705da2db1ee70ed39a0ed93d386b3adbda3d0c"}


def fetch(url, name, sha=None):
    dest = ROOT / name
    for attempt in range(4):
        if dest.exists() and (not sha or hashlib.sha256(dest.read_bytes()).hexdigest() == sha):
            return dest
        try:
            with urllib.request.urlopen(url, timeout=90) as stream:
                data = stream.read()
            if sha and hashlib.sha256(data).hexdigest() != sha:
                raise ValueError(f"Bad digest for {name}")
            dest.write_bytes(data)
            return dest
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2**attempt)
    raise ValueError(name)


def select(extra=False, five=False):
    index = fetch(f"https://huggingface.co/api/datasets/{REPO}/revision/{REV}?blobs=true", "ds.json")
    meta = json.loads(index.read_bytes())
    if meta["sha"] != REV or meta["cardData"]["license"] != "mit":
        raise ValueError("Unexpected source revision or license")
    videos = {Path(x["rfilename"]).name: x for x in meta["siblings"] if x["rfilename"].startswith("badminton/videos/")}
    selected, seen = [], set()
    for split, amount in ([("test", 6)] if extra else [("train", 32), ("val", 6), ("test", 8)]):
        file = split + "_coco.json"
        data = json.loads(fetch(SOURCE + "info/" + file, file, HASH[split]).read_bytes())
        images = {x["id"]: x for x in data["images"]}
        labels = defaultdict(list)
        for ann in data["annotations"]:
            if ann["category_id"] != 2:
                continue
            img = images[ann["image_id"]]
            match, _, clip, frame = img["file_name"].split("/")
            pts = np.array(ann["keypoints"]).reshape(5, 3)[[2, 1, 0, 3, 4] if five else [2, 1, 0]]
            if not (pts[:, 2] > 0).all():
                continue
            pts = pts[:, :2]
            if five:
                axis = pts[2] - pts[0]
                sides = pts[3:] - pts[0]
                cross = axis[0]*sides[:, 1] - axis[1]*sides[:, 0]
                if cross.max() <= 0 or cross.min() >= 0:
                    continue
                pts[3:] = pts[3:][np.argsort(cross)]
            length = np.linalg.norm(pts[2] - pts[0])
            if not 45 <= length <= 250:
                continue
            labels[f"{match}_{clip}.mp4"].append((int(Path(frame).stem), pts, ann["bbox"]))
        # Select on annotation count per byte, never on the model's predictions.
        ranked = sorted(labels, key=lambda f: -min(len(labels[f]), 24) / videos[f]["size"])
        offset = 8 if extra else 0
        chosen = [n for n in ranked if len(labels[n]) >= 8][offset:offset+amount]
        if five:
            original = json.loads((ROOT/("audit-clips.json" if extra else "clips.json")).read_text())
            chosen = [r["video"] for r in original if r["split"] == split]
            if split == "train":
                chosen += [n for n in ranked if n not in chosen and len(labels[n]) >= 20][:14]
        for name in chosen:
            group = name.split("_")[0]
            if group in seen:
                raise ValueError("Match overlap")
            seen.add(group)
            selected.append((split, name, videos[name]["lfs"]["sha256"], labels[name]))
    return selected


def crop(split, name, path, labels, folder="frames"):
    rng = random.Random(42 + int(name.split("_")[0][5:]))
    cap = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 2])
    by_frame = defaultdict(list)
    for idx, pts, box in labels:
        by_frame[idx].append((pts, box))
    result = []
    for idx in range(max(by_frame) + 1):
        if not cap.grab():
            break
        if idx not in by_frame:
            continue
        ok, image = cap.retrieve()
        if not ok or image.shape[:2] != (1080, 1920):
            raise ValueError(name)
        for obj, (pts, box) in enumerate(by_frame[idx]):
            length = np.linalg.norm(pts[2] - pts[0])
            # Simulate a wrist-centred view. No keypoint is painted into the pixels.
            side = int(length * rng.uniform(2.55, 4.25))
            center = pts[0] + [rng.uniform(-.105, .105)*side for _ in range(2)]
            origin = np.round(center - side / 2).astype(int)
            x, y = origin
            if min(x,y) < 0 or x+side > 1920 or y+side > 1080:
                continue
            q = (pts - origin) / side
            if q.min() < .005 or q.max() > .995:
                continue
            a, b, w, h = box
            lo = np.clip(np.minimum(([a,b]-origin)/side, q.min(0)-.01), .001, .999)
            hi = np.clip(np.maximum(([a+w,b+h]-origin)/side, q.max(0)+.01), .001, .999)
            roi = image[y:y+side,x:x+side]
            file = f"{folder}/{name[:-4]}-{idx}-{obj}.jpg"
            if not cv2.imwrite(str(ROOT/file), cv2.resize(roi, (224,224))):
                raise IOError(file)
            result.append(dict(image=file, match=name[:-4], split=split, frame=idx,
                               roi=[int(x),int(y),side], boxes=[[*((lo+hi)/2),*(hi-lo)]],
                               keypoints=[[[float(u),float(v),2] for u,v in q]]))
    cap.release()
    return result


def main(extra=False):
    (ROOT/"frames").mkdir(exist_ok=True, parents=True)
    plan = select(extra)
    if extra:
        used = {x["video"].split("_")[0] for x in json.loads((ROOT/"clips.json").read_text())}
        if any(name.split("_")[0] in used for _, name, _, _ in plan):
            raise ValueError("Audit clips overlap")
    print(len(plan), "clips", flush=True)
    def video(item):
        _, name, digest, _ = item
        return fetch(SOURCE+"videos/"+name, name, digest)
    rows, clips = [], []
    cv2.setNumThreads(1)
    with ThreadPoolExecutor(5) as pool:
        for item, path in zip(plan, pool.map(video, plan)):
            split, name, digest, labels = item
            sub = crop(split, name, path, labels)
            clips.append(dict(split=split, video=name, sha256=digest, crops=len(sub)))
            print(name, split, len(sub), flush=True)
            rows.extend(sub)
    prefix = "audit-" if extra else ""
    (ROOT/(prefix+"clips.json")).write_text(json.dumps(clips, indent=2))
    (ROOT/(prefix+"index.json")).write_text(json.dumps(rows))
    print(len(rows), "samples")


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--audit", action="store_true")
    main(parser.parse_args().audit)
