"""Evaluate the local five-point wrist model. Install only the validated ONNX pair."""
import hashlib
import json
import shutil
from pathlib import Path
from collections import Counter
import numpy as np
import cv2
import onnxruntime as ort
import evaluate_pilot as pilot
from pilot import ROOT
from workflow import smoke

import sys
run = next((name for name in ('blend','court','duel','wrist-head') if '--'+name in sys.argv),'five')
duel = run != 'five'
out = ROOT/(run+'-export')
pilot.OUT = out
if run=='wrist-head':
    out.mkdir(exist_ok=True)
    shutil.copyfile(ROOT/run/'racket.onnx',out/'racket.onnx')
else:
    pilot.export(run)
weights = out/'racket.onnx'
opts = ort.SessionOptions()
opts.intra_op_num_threads = 2
sess = ort.InferenceSession(str(weights), opts, providers=['CPUExecutionProvider'])
assert sess.get_outputs()[0].shape[:2] == [1,20]
name = sess.get_inputs()[0].name

def predict(image):
    x = cv2.dnn.blobFromImage(image, 1/255, (160,160), swapRB=True)
    result = sess.run(None,{name:x})[0][0]
    return result[:,result[4].argmax()]

def summary(results,t):
    accepted = [r for r in results if r['score'] >= t]
    matched = [r for r in accepted if r['iou'] >= .5]
    faces = [r for r in matched if r['valid']]
    def median(key):
        return round(float(np.median([r[key] for r in faces])),2) if faces else None
    return dict(total=len(results),accepted=len(accepted),matched=len(matched),faces=len(faces),
                within_10pct=sum(r['worst']<=.1 for r in faces),
                shaft_median_deg=median('angle'),rim_median_deg=median('face'))

data = json.loads((ROOT/'rim.json').read_text())
audit = json.loads((ROOT/'rim-audit.json').read_text())
assert not {r['match'] for r in data}.intersection(r['match'] for r in audit)
report = dict(samples=dict(Counter(r['split'] for r in data)),train_backgrounds=sum(not r['boxes'] for r in data),
              matches=len({r['match'] for r in data+audit}),seed=42)
for split in ['val','test','audit']:
    samples = audit if split=='audit' else [r for r in data if r['split']==split]
    results = []
    examples = []
    for i,r in enumerate(samples):
        img = cv2.imread(str(ROOT/r['image']))
        pred = predict(img)
        row = pilot.compare(pred,r)
        results.append(row)
        if i%max(1,len(samples)//12)==0 and len(examples)<12:
            for pts,color in [(np.array(r['keypoints'][0])[:,:2],(45,235,60)),(pred[5:].reshape(5,3)[:,:2]/160,(55,170,255))]:
                xy = (pts*224).astype(np.int32)
                cv2.polylines(img,[xy[[0,1,3,2,4,1]]],False,color,1,cv2.LINE_AA)
                for p in xy:
                    cv2.circle(img,p,2,color,-1)
            examples.append(img)
        if split=='test' and row['score']>=threshold and row['iou']>=.6 and row['valid'] and row['worst']<=.073:
            x,y,w,h = r['boxes'][0]
            gold = dict(box=[x-w/2,y-h/2,x+w/2,y+h/2],points=[k[:2] for k in r['keypoints'][0]])
            (out/'expected.json').write_text(json.dumps(gold))
            shutil.copyfile(ROOT/r['image'],out/'smoke.jpg')
    if split=='val':
        def metric(t):
            s = summary(results,t)
            return 2*s['faces']/(s['total']+s['accepted']), t
        threshold = max([.15,.20,.25,.30,.35,.40,.45,.50,.55,.6],key=metric)
    report[split]=summary(results,threshold)
    print(split, report[split], flush=True)
    cv2.imwrite(str(out/(split+'.jpg')),np.vstack([np.hstack(examples[i:i+4]) for i in (0,4,8)]))
metadata = dict(schema=3, className='badminton_racket', layout='1x20xN', size=160, view='wrist',
                keypoints=['butt','throat','tip','rimA','rimB'],confidence=threshold,iou=.45,
                sha256=hashlib.sha256(weights.read_bytes()).hexdigest())
(out/'racket.json').write_text(json.dumps(metadata,indent=2))
smoke(weights,out/'racket.json',out/'smoke.jpg',out/'expected.json')
scores = []
for item in json.loads((ROOT/'clips.json').read_text()):
    if item['split']!='test':
        continue
    cap = cv2.VideoCapture(str(ROOT/item['video']),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,1])
    ok,image = cap.read()
    cap.release()
    assert ok
    for x,y in [(160,400),(1470,450),(380,740),(1250,160)]:
        scores.append(float(predict(image[y:y+260,x:x+260])[4]))
report.update(manifest=metadata,backgrounds=len(scores),false_alarms=sum(s>=threshold for s in scores))
print(report)
(out/'report.json').write_text(json.dumps(report,indent=2))
if duel:
    # Stage for validation, never replace the current bundle just because a run finished.
    sys.exit(0)
dest = Path('public/models/racket')
dest.mkdir(exist_ok=True,parents=True)
for filename in ['racket.onnx','racket.json']:
    shutil.copyfile(out/filename,dest/filename)

