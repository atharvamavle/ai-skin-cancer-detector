"""Resize the training set once, leaving the original images untouched."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import time

import numpy as np
from PIL import Image, ImageOps

from split_isic import CLASS_NAMES, DATA_DIR, split_data


def resize(path):
    with Image.open(path) as image:
        image.draft("RGB", (448, 448))
        rgb = ImageOps.exif_transpose(image).convert("RGB")
        return np.asarray(rgb.resize((224, 224), Image.Resampling.BILINEAR))


def prepare(data_dir, destination):
    train, validation = split_data(data_dir)
    samples = train + validation
    print("Unique images", len(train), len(validation), flush=True)
    destination.mkdir(parents=True, exist_ok=False)
    rng = np.random.default_rng(42)
    order = np.concatenate([rng.permutation(len(train)), np.arange(len(train), len(samples))])
    samples = [samples[i] for i in order]
    started = time.monotonic()
    with (destination / "images.tmp").open("wb") as stream, ThreadPoolExecutor(5) as pool:
        for start in range(0, len(samples), 128):
            paths = [path for path, _ in samples[start:start + 128]]
            for pixels in pool.map(resize, paths):
                stream.write(pixels.tobytes())
            if start % 2048 == 0:
                print(start + len(paths), round(time.monotonic()-started, 1), "seconds", flush=True)
    os.replace(destination / "images.tmp", destination / "images.bin")
    manifest = {"train": len(train), "classes": CLASS_NAMES,
                "ids": [p.stem for p, _ in samples], "targets": [y for _, y in samples]}
    (destination / "manifest.json").write_text(json.dumps(manifest))
    print("Ready", len(samples), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--data", type=Path, default=DATA_DIR)
    args = parser.parse_args()
    prepare(args.data, args.cache)
