"""Prepare editable numeric YOLO weights without checkpoint metadata or pickle."""
import hashlib
import json
import os
import sys
from pathlib import Path

Path('.racket-work/config').mkdir(parents=True,exist_ok=True)
os.environ.update(YOLO_CONFIG_DIR=str(Path('.racket-work/config').resolve()), YOLO_OFFLINE="True", YOLO_AUTOINSTALL="False")
import numpy as np
import torch
from ultralytics.nn.tasks import PoseModel

torch.set_num_threads(3)
output = Path("training") if Path('training/pose.npz').is_file() else Path('.racket-work/p8-source')
def restore():
    cfg = json.loads((output/'pose.json').read_text(encoding='utf8'))
    net = PoseModel(cfg, verbose=False)
    with np.load(output/'pose.npz', allow_pickle=False) as z:
        net.load_state_dict({k:torch.from_numpy(z[k]) for k in z.files}, strict=True)
    net.names = {0:"badminton_racket"}
    return net.float().eval()

if __name__ == '__main__':
    if '--export' in sys.argv:
        from ultralytics import YOLO
        checkpoint = Path('.racket-work/runs/duel/weights/best.pt')
        if hashlib.sha256(checkpoint.read_bytes()).hexdigest() != '0cbdfff016993df8587d7f19977aba36a7ff9e10d7f6c641d6db2b09b1c9d3d8':
            raise ValueError('Expected the six-epoch duel checkpoint')
        net = YOLO(str(checkpoint)).model.float().eval()
        cfg = {k:v for k,v in net.yaml.items() if k in ('nc','ch','channels','scales','scale','kpt_shape','backbone','head')}
        output.mkdir(parents=True,exist_ok=True)
        (output/'pose.json').write_text(json.dumps(cfg,indent=2),encoding='utf8')
        np.savez_compressed(output/'pose.npz',**{k:v.detach().cpu().numpy() for k,v in net.state_dict().items()})
    model = restore()
    with torch.inference_mode():
        x = torch.linspace(0,1,3*160*160).reshape(1,3,160,160)
        result = model(x)[0]
        assert result.shape[:2]==(1,20)
        if '--export' in sys.argv:
            torch.testing.assert_close(net(x)[0],result)
        import onnxruntime as ort
        sess = ort.InferenceSession('public/models/racket/racket.onnx', providers=['CPUExecutionProvider'])
        y = sess.run(None,{sess.get_inputs()[0].name:x.numpy()})[0]
        np.testing.assert_allclose(y,result.numpy(),atol=.002,rtol=.0001)
        print('Five-point source weights agree with browser ONNX', y.shape)
