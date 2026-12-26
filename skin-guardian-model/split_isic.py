"""Create repeatable splits without reusing images or known lesion IDs."""
import csv
from collections import Counter
from pathlib import Path

from sklearn.model_selection import StratifiedGroupKFold

DATA_DIR = Path(__file__).resolve().parents[1] / "isic2019"
CLASS_NAMES = ["AK", "BCC", "BKL", "DF", "MEL", "NV", "SCC", "VASC"]


def read_rows(folder, suffix):
    with (folder / f"ISIC_2019_Training_{suffix}.csv").open(encoding="utf-8-sig") as stream:
        rows = list(csv.DictReader(stream))
    by_image = {row["image"]: row for row in rows}
    if len(by_image) != len(rows):
        raise ValueError("Repeated image identifier in " + suffix)
    return by_image


def split_data(folder=DATA_DIR):
    truth = read_rows(folder, "GroundTruth")
    metadata = read_rows(folder, "Metadata")
    samples, groups, seen = [], [], set()
    for idx, label in enumerate(CLASS_NAMES):
        for path in sorted((folder / label).iterdir()):
            if path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                continue
            name = path.stem
            if name in seen or float(truth[name][label]) != 1:
                raise ValueError(f"Duplicate or mislabeled file {path.name}")
            seen.add(name)
            lesion = metadata[name]["lesion_id"].strip()
            groups.append("lesion:" + lesion if lesion else "image:" + name)
            samples.append((path, idx))
    if seen != set(truth):
        raise ValueError("Training files must match the ISIC 2019 ground truth")
    labels = [label for _, label in samples]
    splitter = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=42)
    train, valid = next(splitter.split(samples, labels, groups))
    if {groups[i] for i in train} & {groups[i] for i in valid}:
        raise RuntimeError("Training and validation overlap")
    for split in (train, valid):
        if len({labels[i] for i in split}) != len(CLASS_NAMES):
            raise ValueError("Missing class in split")
    return [samples[i] for i in train], [samples[i] for i in valid]


if __name__ == "__main__":
    for name, data in zip(("train", "validation"), split_data()):
        print(name, len(data), Counter(CLASS_NAMES[y] for _, y in data))
