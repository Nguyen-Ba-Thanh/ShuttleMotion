"""Local follow-up training. No uploads. Evaluate before promoting the checkpoint."""
import hashlib
import sys
from pilot import ROOT
import torch
from ultralytics import YOLO, settings
torch.set_num_threads(4)
court = '--court' in sys.argv
weights = ROOT/('runs/duel/weights/best.pt' if court else 'runs/five/weights/best.pt')
expected = '0cbdfff016993df8587d7f19977aba36a7ff9e10d7f6c641d6db2b09b1c9d3d8' if court else 'd8879fb1b445c9d2d513fa200396268d8503f60e7b0fae57dc2d6495b906fb65'
if hashlib.sha256(weights.read_bytes()).hexdigest() != expected:
    raise ValueError('Expected verified five-point checkpoint')
settings.update({k: False for k in ('sync','wandb','comet','mlflow','tensorboard','clearml','hub')})
if __name__ == '__main__':
    YOLO(str(weights)).train(data=str(ROOT/'five/data.yaml'), imgsz=160, epochs=6, batch=8, nbs=16,
        workers=0, device='cpu', freeze=10, seed=42, deterministic=True, optimizer='AdamW',
        lr0=.00021 if court else .00038, warmup_epochs=1, lrf=.15, mosaic=0, close_mosaic=0, degrees=50 if court else 40,
        translate=.065, scale=.17, fliplr=.5, pose=21 if court else 17, project=str(ROOT/'runs'), name='court' if court else 'duel',
        plots=False, verbose=False, amp=False, cache=False)

