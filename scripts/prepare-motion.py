"""Prepare the selected CC BY clips from a local Mendeley Data v1 archive."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

SHA = "089a9528164f36c16bb92ac9581158efdfd096afb0c4cef7797adbc80aa2d119"
ROOT = Path(__file__).resolve().parents[1]


def prepare(archive, output, ffmpeg):
    with archive.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    if digest != SHA:
        raise ValueError("Expected the original Dataset.zip from 10.17632/3sp4xntp34.1")
    output.mkdir(exist_ok=True, parents=True)
    selected = json.loads((ROOT / "docs/evidence/outdoors/motion-fit.json").read_text())
    selected += json.loads((ROOT / "docs/evidence/outdoors/footwork-fit.json").read_text())
    with ZipFile(archive) as z:
        for item in selected:
            idx = item["id"]
            info = z.infolist()[idx]
            if info.file_size > 30_000_000:
                raise ValueError("Unexpected clip size")
            media = output / f"{idx}.mp4"
            source_bytes = z.read(info)
            if hashlib.sha256(source_bytes).hexdigest() != item["sha256"]:
                raise ValueError(f"Unexpected source bytes for #{idx}")
            media.write_bytes(source_bytes)
            subprocess.run([
                ffmpeg, "-nostdin", "-n", "-loglevel", "error", "-threads", "4",
                "-i", str(media), "-an", "-vf",
                r"fps=24,scale=600:-2,crop=600:min(ih\,630):0:max(0\,ih-oh-68),format=yuv420p",
                "-c:v", "libvpx", "-b:v", "2M", "-deadline", "realtime", "-cpu-used", "6",
                str(output / f"{idx}.webm"),
            ], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    prepare(**vars(parser.parse_args()))

