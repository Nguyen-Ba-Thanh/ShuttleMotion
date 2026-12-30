"""Train from genuine rim labels. Retain the original validation, test and audit matches."""
import hashlib
import json
from collections import Counter
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from pilot import ROOT, prepare
from vision_data import SOURCE, crop, fetch, select

BASE = 'a9c908b994f2b303061ff2aa82b5819b01dcea5c6c0d8c11de8adf5c283911d1'


def data():
    import cv2
    cv2.setNumThreads(1)
    (ROOT/'rim').mkdir(exist_ok=True)
    plan = select(five=True)
    audit = select(extra=True, five=True)
    assert len({n.split('_')[0] for _, n, _, _ in plan+audit}) == len(plan+audit)
    def obtain(item):
        _, name, sha, _ = item
        try:
            return fetch(SOURCE+'videos/'+name, name, sha)
        except OSError as e:
            if item[0] != 'train':
                raise
            print(name, e)
    clips, rows = [], []
    with ThreadPoolExecutor(3) as pool:
        for item, path in zip(plan+audit, pool.map(obtain, plan+audit)):
            split, name, sha, labels = item
            if path is None:
                continue
            group = crop(split, name, path, labels, 'rim')
            if not group:
                raise ValueError(name)
            if len(clips) and name in {n for _,n,_,_ in audit}:
                for row in group:
                    row['audit'] = True
            print(name, split, len(group), flush=True)
            rows.extend(group)
            clips.append(dict(video=name, sha256=sha, split=split, count=len(group)))
    (ROOT/'rim-clips.json').write_text(json.dumps(clips,indent=2))
    (ROOT/'rim-audit.json').write_text(json.dumps([r for r in rows if r.get('audit')]))
    rows = [r for r in rows if not r.get('audit')]
    rows += [r for r in json.loads((ROOT/'labels-20.json').read_text()) if not r['boxes']]
    index = ROOT/'rim.json'
    print(Counter(r['split'] for r in rows), flush=True)
    index.write_text(json.dumps(rows))
    prepare(index, ROOT/'five', by_match=True)


def train():
    import torch
    from ultralytics import YOLO, settings
    torch.set_num_threads(4)
    weights = ROOT/'runs/refine/weights/best.pt'
    if hashlib.sha256(weights.read_bytes()).hexdigest() != BASE:
        raise ValueError('Use the verified local pilot')
    settings.update({k:False for k in ('sync','wandb','comet','mlflow','tensorboard','clearml','hub')})
    model = YOLO(str(weights))
    model.train(data=str(ROOT/'five/data.yaml'), imgsz=160, epochs=12, batch=8, nbs=16,
                workers=0, device='cpu', freeze=10, seed=42, deterministic=True, optimizer='AdamW',
                lr0=.001, warmup_epochs=1, lrf=.14, mosaic=0, close_mosaic=0, degrees=30,
                translate=.08, scale=.21, fliplr=.5, project=str(ROOT/'runs'), name='five',
                plots=False, verbose=False, save_period=3, amp=False, cache=False)


if __name__ == '__main__':
    if not (ROOT/'five/data.yaml').exists():
        data()
    train()

