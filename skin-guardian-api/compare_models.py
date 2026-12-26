"""Evaluate old and retrained checkpoints on the same external images.

The secondary score cutoff is fitted on validation images only. It is for
research comparisons and is never interpreted as a medical risk percentage.
"""
import argparse
import csv
import json
import math
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps

from inference import CLASSES, DEFAULT_MODEL, load_model, preprocess, view_scores

CANCER_CODES = ("BCC", "MEL", "SCC")
CANCER = [CLASSES.index(code) for code in CANCER_CODES]
LABELS = (*CLASSES, "UNK")


def read_samples(folder):
    samples = []
    for label, code in enumerate(LABELS):
        paths = sorted((folder / code).glob("*.jpg"))
        if not paths:
            raise ValueError(f"No images for {code} in {folder}")
        samples.extend((path, label) for path in paths)
    return samples


def verify_manifest(folders, truth, manifest):
    used = set(manifest["ids"])
    with truth.open(encoding="utf-8-sig") as stream:
        rows = {row["image"]: row for row in csv.DictReader(stream)}
    for group in folders:
        for path, label in group:
            row = rows[path.stem]
            if path.stem in used or float(row[LABELS[label]]) != 1 or float(row["score_weight"]) != 1:
                raise ValueError("Duplicate, excluded or mislabeled example")
            used.add(path.stem)


@torch.inference_mode()
def predict(model, samples):
    outputs = []
    for offset in range(0, len(samples), 12):
        tensors = []
        for path, _ in samples[offset:offset+12]:
            with Image.open(path) as im:
                tensors.append(preprocess(ImageOps.exif_transpose(im).convert("RGB")))
        outputs.append(view_scores(model, torch.stack(tensors)).transpose(0, 1).numpy())
    return np.concatenate(outputs)


def score_summary(truth, scores, cutoff=None):
    known = truth < len(CLASSES)
    target = np.isin(truth, CANCER)
    mean = scores.mean(axis=1)
    predicted = mean.argmax(1)
    stable = (scores.argmax(2) == predicted[:, None]).all(axis=1)
    positive = np.isin(predicted, CANCER)
    result = {"n": int(known.sum()), "correct": int(((predicted == truth) & known).sum()),
              "cancers": int(target.sum()), "misses": int((target & ~positive).sum()),
              "false_alarms": int((known & ~target & positive).sum()),
              "withheld": int((known & ~stable).sum()),
              "displayed_errors": int((known & stable & (predicted != truth)).sum()),
              "cancers_withheld": int((target & ~stable).sum()),
              "displayed_misses": int((target & stable & ~positive).sum()),
              "unsupported": int((~known).sum()),
              "unsupported_displayed": int((~known & stable).sum())}
    if cutoff is not None:
        flagged = mean[:, CANCER].sum(1) >= cutoff
        result["cutoff_misses"] = int((target & ~flagged).sum())
        result["cutoff_false_alarms"] = int((known & ~target & flagged).sum())
    result["classes"] = {}
    for label, code in enumerate(CLASSES):
        mask = truth == label
        result["classes"][code] = {
            "n": int(mask.sum()), "correct": int((mask & (predicted == truth)).sum()),
            "misses": int((mask & target & ~positive).sum()),
            "false_alarms": int((mask & ~target & positive).sum()),
            "withheld": int((mask & ~stable).sum()),
            "displayed_errors": int((mask & stable & (predicted != truth)).sum()),
            "confusion": np.bincount(predicted[mask], minlength=len(CLASSES)).tolist(),
        }
    return result


def validation_cutoff(model, manifest, root):
    # Use the unmodified input pipeline for all labeled cancer validation examples.
    boundary = manifest["train"]
    cases = [(root / CLASSES[label] / (name + ".jpg"), label)
             for name, label in zip(manifest["ids"][boundary:], manifest["targets"][boundary:])
             if label in CANCER]
    scores = predict(model, cases).mean(axis=1)[:, CANCER].sum(1)
    return float(np.sort(scores)[math.floor(len(cases) * 0.07)])


def main(args):
    torch.set_num_threads(3)
    samples = [read_samples(folder) for folder in args.folders]
    manifest = json.loads(args.manifest.read_text())
    if manifest["classes"] != list(CLASSES):
        raise ValueError("Class order mismatch")
    verify_manifest(samples, args.truth, manifest)
    result = {"ensemble": {}}
    original_scores = {}
    for name, path in [("original", args.original), ("retrained", args.retrained)]:
        model = load_model(path)
        cutoff = validation_cutoff(model, manifest, args.data) if name == "retrained" else None
        if cutoff is not None:
            print("Validation-only cutoff", cutoff, flush=True)
        result[name] = {"cutoff": cutoff}
        for folder, group in zip(args.folders, samples):
            truth = np.array([label for _, label in group])
            scores = predict(model, group)
            if name == "original":
                original_scores[folder] = scores
            else:
                combined = (original_scores.pop(folder) + scores) / 2
                result["ensemble"][folder.name] = score_summary(truth, combined)
            stats = score_summary(truth, scores, cutoff)
            result[name][folder.name] = stats
            print(name, folder.name, {k:v for k,v in stats.items() if k != "classes"}, flush=True)
        del model
    args.report.write_text(json.dumps(result, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", type=Path, nargs="+")
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--truth", type=Path, required=True)
    parser.add_argument("--original", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--retrained", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    main(parser.parse_args())
