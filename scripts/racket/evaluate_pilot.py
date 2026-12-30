"""Export the local pilot and score the frozen ONNX file on unseen proxy crops."""
import argparse
from collections import Counter
import hashlib
import json
import math
import shutil
import time
from pilot import ROOT

import cv2
import numpy as np

SIZE = 160
OUT = ROOT/"export"


def export(run):
    import torch
    torch.set_num_threads(3)
    from ultralytics import YOLO
    model = YOLO(str(ROOT/"runs"/run/"weights"/"best.pt"))
    path = model.export(format="onnx", imgsz=SIZE, opset=17, dynamic=False, nms=False,
                        simplify=False, device="cpu", batch=1)
    OUT.mkdir(exist_ok=True)
    shutil.copyfile(path, OUT/"racket.onnx")


def compare(pred, row):
    x, y, w, h = row["boxes"][0]
    p, q, u, v = pred[:4]/SIZE
    area = max(0, min(x+w/2, p+u/2)-max(x-w/2, p-u/2))*max(
        0, min(y+h/2, q+v/2)-max(y-h/2, q-v/2))
    iou = area/max(1e-9, w*h+u*v-area)
    truth = np.array(row["keypoints"][0])[:, :2]
    xyz = pred[5:].reshape(-1,3)
    points = xyz[:, :2]/SIZE
    delta = points[2]-points[0]
    offset = points[1]-points[0]
    length = np.linalg.norm(delta)
    along = np.dot(delta,offset)/max(length**2,1e-9)
    valid = bool((xyz[:, 2] >= .55).all() and length > .045 and .25 < along < .9
                 and abs(offset[0]*delta[1]-offset[1]*delta[0]) < .14*length**2
                 and (points >= np.maximum(0, [p-u/2-.03,q-v/2-.03])).all()
                 and (points <= np.minimum(1, [p+u/2+.03,q+v/2+.03])).all())
    axis = truth[2]-truth[0]
    angle = math.degrees(math.acos(np.clip(np.dot(delta,axis) /
                         max(1e-9, length*np.linalg.norm(axis)), -1, 1)))
    worst = np.linalg.norm(points-truth, axis=1).max()/math.hypot(w,h)
    face = None
    if len(points) == 5:
        span = points[4]-points[3]
        ref = truth[4]-truth[3]
        face = math.degrees(math.acos(np.clip(abs(np.dot(span,ref)) /
                   max(1e-9,np.linalg.norm(span)*np.linalg.norm(ref)), 0, 1)))
        side = (points[3:]-points[0])
        cross = side[:,1]*delta[0]-side[:,0]*delta[1]
        pos = side@delta / max(1e-9,length**2)
        valid = bool(valid and cross[0]<0<cross[1] and np.min(pos) > .41 and np.max(pos) < 1.12
                     and .025 < np.linalg.norm(span)/max(1e-9,length) < .64)
    return dict(face=face, score=float(pred[4]), iou=float(iou), angle=angle, valid=valid,
                worst=float(worst), frame=row["image"], match=row["match"])


def report(rows, threshold):
    accepted = [x for x in rows if x["score"] >= threshold]
    correct = [x for x in accepted if x["iou"] >= .5]
    angles = [x["angle"] for x in correct if x["valid"]]
    return dict(images=len(rows), accepted=len(accepted), matched=len(correct), shafts=len(angles),
                precision=round(len(correct)/max(1,len(accepted)),4), recall=round(len(correct)/len(rows),4),
                axis_coverage=round(len(angles)/len(rows),4),
                angle_median_deg=round(float(np.median(angles)),2) if angles else None,
                angle_p90_deg=round(float(np.percentile(angles,90)),2) if angles else None,
                all_three_within_10pct=sum(x["valid"] and x["worst"] <= .1 for x in correct))


def evaluate(limit):
    import onnxruntime as ort
    weights = OUT/"racket.onnx"
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    sess = ort.InferenceSession(str(weights), opts, providers=["CPUExecutionProvider"])
    name = sess.get_inputs()[0].name
    assert sess.get_outputs()[0].shape[:2] == [1,14]
    data = json.loads((ROOT/f"labels-{limit}.json").read_text())
    summary = {"samples":dict(Counter(row["split"] for row in data)),
               "protocol":"Highest scoring candidate per positive wrist-proxy crop. IoU >= 0.50. Matches held out. No person-ID guarantee."}
    elapsed = []
    for split in ["val", "test"]:
        results = []
        for row in data:
            if row["split"] != split:
                continue
            image = cv2.resize(cv2.imread(str(ROOT/row["image"])), (SIZE,SIZE))
            blob = cv2.dnn.blobFromImage(image, 1/255, swapRB=True)
            t = time.perf_counter()
            out = sess.run(None,{name:blob})[0][0]
            elapsed.append((time.perf_counter()-t)*1000)
            results.append(compare(out[:,out[4].argmax()],row))
        if split == "val":
            # Pick the highest F1 on validation only, favoring precision on ties.
            def objective(t):
                r = report(results,t)
                return (2*r["matched"]/(r["images"]+r["accepted"]), r["precision"], t)
            threshold = max([.15,.2,.25,.3,.35,.4,.45,.5,.55,.6],key=objective)
        summary[split] = report(results,threshold)
        (ROOT/f"{split}-predictions.json").write_text(json.dumps(results,indent=2))
    summary["threshold"] = threshold
    summary["test_by_match"] = {match:report([x for x in results if x["match"]==match],threshold)
                                for match in sorted({x["match"] for x in results})}
    summary["cpu_forward_ms_p50_p95"] = np.percentile(elapsed[1:],[50,95]).round(2).tolist()
    metadata = dict(schema=2, className="badminton_racket", layout="1x14xN", size=SIZE,
                    view="wrist", keypoints=["butt","throat","tip"], confidence=threshold, iou=.45,
                    sha256=hashlib.sha256(weights.read_bytes()).hexdigest())
    (OUT/"racket.json").write_text(json.dumps(metadata,indent=2))
    summary["manifest"] = metadata
    (ROOT/"evaluation.json").write_text(json.dumps(summary,indent=2))
    print(summary["val"], summary["test"], threshold)
    # Transport smoke case, selected explicitly from hits. Aggregate metrics above use all samples.
    ok = next((x for x in results if x["valid"] and x["score"] >= threshold
               and x["iou"] >= .55 and x["worst"] <= .085), None)
    if ok:
        row = next(row for row in data if row["image"] == ok["frame"])
        x,y,w,h = row["boxes"][0]
        target = dict(box=[x-w/2,y-h/2,x+w/2,y+h/2],points=[k[:2] for k in row["keypoints"][0]])
        (ROOT/"expected.json").write_text(json.dumps(target))
        shutil.copyfile(ROOT/row["image"],ROOT/"smoke.jpg")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--run", default="pilot")
    args.add_argument("--limit", type=int, default=14)
    args.add_argument("--evaluate-only", action="store_true")
    parsed = args.parse_args()
    if not parsed.evaluate_only:
        export(parsed.run)
    evaluate(parsed.limit)
