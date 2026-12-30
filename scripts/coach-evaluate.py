"""Local FineBadminton visibility audit. Print aggregate counts only.

Use the annotated material only if entitled to process it. This is a camera
quality test, not an assessment of athletes or proof of coaching accuracy.
"""
from pathlib import Path
import argparse
import collections
import json
import statistics
import subprocess

import cv2

parser = argparse.ArgumentParser()
parser.add_argument("root", type=Path)
parser.add_argument("--limit", type=int, default=8)
parser.add_argument("--refine",action="store_true")
args = parser.parse_args()
import mediapipe as mp

cv2.setNumThreads(1)
names = {"serve":"serve", "drive":"drive", "net lift":"lift", "clear":"clear", "drop shot":"drop"}
def events(index):
    count = collections.Counter()
    rows = json.loads((args.root / f"{index}.json").read_text(encoding="utf-8"))
    for row in rows:
        for hit in row["hitting"]:
            label = hit["Foundational Actions Level"]
            if label["hitter"] != "bottom":
                continue
            shot = names.get(label["hit type"])
            if label["hit type"] == "kill" and "smash" in str(label.get("subtype")):
                shot = "smash"
            if shot and count[shot] < args.limit:
                count[shot] += 1
                yield hit["start_frame"], shot

def analyze(index):
    cap = cv2.VideoCapture(str(args.root / f"{index}.mp4"),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,1])
    if not cap.isOpened():
        raise ValueError("Input unavailable")
    fps = cap.get(cv2.CAP_PROP_FPS)
    options = mp.tasks.vision.PoseLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path="public/models/pose.task"),
        running_mode=mp.tasks.vision.RunningMode.VIDEO,
        min_pose_detection_confidence=.42, min_tracking_confidence=.45)
    counts = []
    for number, (start, shot) in enumerate(sorted(events(index))):
        with mp.tasks.vision.PoseLandmarker.create_from_options(options) as pose:
            radius = round(fps*.4)
            cap.set(cv2.CAP_PROP_POS_FRAMES, start-radius)
            batch, raw = [], []
            for i in range(-radius,radius+1):
                ok, image = cap.read()
                if not ok:
                    break
                original = cv2.resize(image,(1280,720))
                if args.refine:
                    raw.append(original)
                image = original[324:684,320:960]
                frame = mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(image,cv2.COLOR_BGR2RGB))
                result = pose.detect_for_video(frame, int((number+1)*5000+i*1000/fps))
                # Send only the joints required by the app to a local subprocess.
                arms = []
                if result.pose_landmarks:
                    for p in result.pose_landmarks[0][11:17]:
                        arms.append(dict(x=1-p.x,y=p.y,z=-p.z,visibility=p.visibility))
                batch.append([round(i*1000/fps), arms])
            extra = []
            if args.refine:
                fixed = [(a[0], a[1]) for _,a in batch if len(a) >= 2 and min(a[0]['visibility'],a[1]['visibility'])>=.6]
                if len(fixed)>=5:
                    x = 320 + 640*(1-statistics.median((a['x']+b['x'])/2 for a,b in fixed))
                    y = 324 + 360*statistics.median((a['y']+b['y'])/2 for a,b in fixed)
                    side = max(184,min(340,round(8*640*statistics.median(abs(a['x']-b['x']) for a,b in fixed))))
                    left = max(0,min(1280-side,round(x-side/2)))
                    top = max(0,min(720-side,round(y-side/2)))
                    detail=mp.tasks.vision.PoseLandmarker.create_from_options(options)
                    for (ms,_), original in zip(batch,raw):
                        square=cv2.resize(original[top:top+side,left:left+side],(512,512))
                        frame=mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(square,cv2.COLOR_BGR2RGB))
                        result=detail.detect_for_video(frame, (number+1)*5000+2000+ms)
                        arms=[]
                        if result.pose_landmarks:
                            for p in result.pose_landmarks[0][11:17]:
                                arms.append(dict(x=1-p.x,y=p.y,z=-p.z,visibility=p.visibility))
                        extra.append([ms,arms])
                    detail.close()
            counts.append([shot,batch,extra])
    cap.release()
    js = """
import {analyse,observe} from './src/coach/analysis.ts'
import {readFileSync} from 'node:fs'
const stats={windows:0,initial:0,usable:0,skipped:{},perShot:{}}
for(const [shot,frames,extra] of JSON.parse(readFileSync(0,'utf8'))){
 const grade=(rows,width,height)=>analyse(shot,0,rows.map(([ms,arms])=>observe({
  captureMs:ms,width,height,landmarks:[...Array(11),...arms],handedness:'right'
 })))
 let result=grade(frames,640,360)
 if(result.metrics)stats.initial++
 else if(extra.length){
  const next=grade(extra,512,512)
  if(next.metrics)result=next
 }
 stats.windows++
 const row=stats.perShot[shot]??={n:0,usable:0}
 row.n++
 if(result.metrics){stats.usable++;row.usable++}
 else stats.skipped[result.issue]=(stats.skipped[result.issue]??0)+1
}
console.log(JSON.stringify(stats))
"""
    proc = subprocess.run(["node","--input-type=module","-e",js],input=json.dumps(counts),
                          capture_output=True,check=True,text=True)
    return json.loads(proc.stdout)

for index in [1,2]:
    print(json.dumps({"match":index,**analyze(index)}),flush=True)
