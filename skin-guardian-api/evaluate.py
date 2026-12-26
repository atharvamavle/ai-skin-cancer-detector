"""Compare one view with four orientations on labeled folders, including UNK."""
import argparse
import json
from pathlib import Path

import torch
from PIL import Image, ImageOps

from inference import CLASSES, DEFAULT_MODEL, load_model, preprocess, summarize, view_scores


def evaluate(folder, checkpoint):
    model = load_model(checkpoint)
    counts = {}
    for label in (*CLASSES, "UNK"):
        files = sorted((folder / label).glob("*.jpg"))
        if not files:
            raise ValueError(f"Missing test images for {label}")
        row = dict(n=len(files), baseline_errors=0, mean_errors=0, withheld=0,
                   consistent_errors=0, baseline_cancer_misses=0, mean_cancer_misses=0,
                   consistent_cancer_misses=0, corrected=0, regressed=0)
        cancers = {"MEL", "BCC", "SCC"}
        for start in range(0, len(files), 6):
            batch = []
            for path in files[start:start + 6]:
                with Image.open(path) as image:
                    batch.append(preprocess(ImageOps.exif_transpose(image).convert("RGB")))
            for views in view_scores(model, torch.stack(batch)).unbind(1):
                baseline = CLASSES[int(views[0].argmax())]
                mean = CLASSES[int(views.mean(0).argmax())]
                stable = summarize(views)["status"] == "consistent"
                row["corrected"] += baseline != label and mean == label
                row["regressed"] += baseline == label and mean != label
                row["baseline_errors"] += baseline != label
                row["mean_errors"] += mean != label
                row["withheld"] += not stable
                row["consistent_errors"] += stable and mean != label
                if label in cancers:
                    row["baseline_cancer_misses"] += baseline not in cancers
                    row["mean_cancer_misses"] += mean not in cancers
                    row["consistent_cancer_misses"] += stable and mean not in cancers
        counts[label] = row
    return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("test_folder", type=Path)
    parser.add_argument("--checkpoint", type=Path, default=DEFAULT_MODEL)
    args = parser.parse_args()
    print(json.dumps(evaluate(args.test_folder, args.checkpoint), indent=2))
