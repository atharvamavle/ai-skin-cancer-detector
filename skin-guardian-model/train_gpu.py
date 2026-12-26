"""Retrain EfficientNet-B4 with grouped validation and a cancer-aware loss."""
import argparse
import json
import math
import random
import time
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
from efficientnet_pytorch import EfficientNet

CLASSES = ["AK", "BCC", "BKL", "DF", "MEL", "NV", "SCC", "VASC"]
CANCERS = [1, 4, 6]
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


def save_atomic(data, path):
    temporary = path.with_suffix(".tmp")
    torch.save(data, temporary)
    temporary.replace(path)


def initialize(weights):
    model = EfficientNet.from_name("efficientnet-b4", num_classes=8, dropout_rate=0.3)
    state = torch.load(weights, map_location="cpu", weights_only=True)
    del state["_fc.weight"], state["_fc.bias"]
    missing, unexpected = model.load_state_dict(state, strict=False)
    assert set(missing) == {"_fc.weight", "_fc.bias"} and not unexpected
    model._swish = nn.SiLU()
    for block in model._blocks:
        block._swish = nn.SiLU()
    return model.to(DEVICE, memory_format=torch.channels_last)


def augment(x):
    # Random right-angle rotations, reflections and mild exposure/color changes.
    if random.random() < 0.5:
        x = x.transpose(1, 2)
    shape = (len(x), 1, 1, 1)
    for axis in [1, 2]:
        x = torch.where(torch.rand(shape, device=DEVICE) < 0.5, x.flip(axis), x)
    gain = 0.9 + torch.rand(shape, device=DEVICE) * 0.2
    offset = torch.rand((len(x), 1, 1, 3), device=DEVICE) * 0.08 - 0.04
    return (x * gain + offset).clamp_(0, 1)


class Images:
    def __init__(self, cache):
        meta = json.loads((cache / "manifest.json").read_text())
        assert meta["classes"] == CLASSES and len(set(meta["ids"])) == len(meta["targets"])
        self.boundary = meta["train"]
        self.y = torch.tensor(meta["targets"], device=DEVICE)
        self.x = np.memmap(cache / "images.bin", mode="c", dtype="uint8",
                           shape=(len(self.y), 224, 224, 3))
        self.mean = torch.tensor([0.485, 0.456, 0.406], device=DEVICE)
        self.std = torch.tensor([0.229, 0.224, 0.225], device=DEVICE)

    def batches(self, training, batch_size):
        lo, hi = (0, self.boundary) if training else (self.boundary, len(self.y))
        # Read bounded sequential chunks so the dataset need not fit into RAM.
        chunks = list(range(lo, hi, batch_size * 12))
        if training:
            random.shuffle(chunks)
        for start in chunks:
            end = min(start + batch_size * 12, hi)
            pixels = torch.from_numpy(self.x[start:end]).to(DEVICE)
            labels = self.y[start:end]
            if training:
                order = torch.randperm(len(pixels), device=DEVICE)
                pixels, labels = pixels[order], labels[order]
            for x, y in zip(pixels.split(batch_size), labels.split(batch_size)):
                x = x.float().div_(255)
                if training:
                    x = augment(x)
                yield ((x - self.mean) / self.std).permute(0, 3, 1, 2), y


def validation_metrics(labels, scores):
    pred = scores.argmax(1)
    matrix = torch.bincount(labels * 8 + pred, minlength=64).view(8, 8)
    recalls = matrix.diag() / matrix.sum(1)
    cancer = torch.isin(labels, torch.tensor(CANCERS))
    positive = torch.isin(pred, torch.tensor(CANCERS))
    sensitivity = positive[cancer].float().mean().item()
    specificity = (~positive[~cancer]).float().mean().item()
    accuracy = (labels == pred).float().mean().item()
    balanced = recalls.mean().item()
    return dict(accuracy=accuracy, balanced=balanced, sensitivity=sensitivity,
                specificity=specificity, recall=recalls.tolist(), confusion=matrix.tolist(),
                selection=0.40*balanced + 0.25*accuracy + 0.25*sensitivity + 0.10*specificity)


@torch.no_grad()
def validate(model, data, batch_size):
    model.eval()
    outputs = []
    for x, _ in data.batches(False, batch_size):
        with torch.autocast("cuda", dtype=torch.bfloat16, enabled=DEVICE.type == "cuda"):
            logits = model(x)
        outputs.append(logits.float().softmax(1).cpu())
    return validation_metrics(data.y[data.boundary:].cpu(), torch.cat(outputs))


def train(args):
    torch.set_num_threads(3)
    torch.manual_seed(42)
    random.seed(42)
    np.random.seed(42)
    torch.backends.cudnn.benchmark = False
    print("Device", torch.cuda.get_device_name() if DEVICE.type == "cuda" else "CPU")
    data = Images(args.cache)
    model = initialize(args.weights)
    # Freeze only the early feature extractor. The rest of the backbone is fine-tuned.
    frozen = [model._conv_stem, model._bn0, *model._blocks[:10]]
    for layer in frozen:
        layer.requires_grad_(False)
    backbone = [p for name, p in model.named_parameters() if p.requires_grad and not name.startswith("_fc.")]
    optimizer = torch.optim.AdamW([{"params": backbone}, {"params": model._fc.parameters()}],
                                  weight_decay=0.01, fused=DEVICE.type == "cuda")
    counts = data.y[:data.boundary].bincount().float()
    weights = (counts.max() / counts).pow(0.68)
    weights[CANCERS] *= 1.3
    cancer_mask = torch.zeros(8, dtype=torch.bool, device=DEVICE)
    cancer_mask[CANCERS] = True
    args.output.mkdir(exist_ok=True, parents=True)
    best = -1
    start = 0
    resume = args.output / "last.pt"
    if resume.exists():
        saved = torch.load(resume, weights_only=True, map_location="cpu")
        assert (args.epochs, args.batch_size) == (saved["epochs"], saved["batch_size"])
        model.load_state_dict(saved["model"])
        optimizer.load_state_dict(saved["optimizer"])
        best, start = saved["best"], saved["epoch"]
        del saved
    for epoch in range(start, args.epochs):
        random.seed(42 + epoch)
        torch.manual_seed(42 + epoch)
        model.train()
        for layer in frozen:
            layer.eval()
        started = time.monotonic()
        total = 0
        losses = torch.zeros((), device=DEVICE)
        for step, (x, y) in enumerate(data.batches(True, args.batch_size)):
            progress = epoch + total / data.boundary
            warmup = min(1.0, 0.1 + progress * 3)
            decay = 0.08 + 0.92 * math.cos(math.pi * progress / (2 * args.epochs)) ** 2
            for group, peak in zip(optimizer.param_groups, [0.0003, 0.001]):
                group["lr"] = peak * warmup * decay
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast("cuda", dtype=torch.bfloat16, enabled=DEVICE.type == "cuda"):
                logits = model(x)
            logits = logits.float()
            ce = F.cross_entropy(logits, y, weight=weights, label_smoothing=0.015)
            odds = logits[:, cancer_mask].logsumexp(1) - logits[:, ~cancer_mask].logsumexp(1)
            binary = F.binary_cross_entropy_with_logits(odds, cancer_mask[y].float(),
                                                         pos_weight=logits.new_tensor(1.8))
            loss = ce + 0.35 * binary
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 5.0)
            optimizer.step()
            total += len(y)
            losses += loss.detach() * len(y)
            if step % 100 == 0:
                print(f"Epoch {epoch+1}  {total}/{data.boundary}  loss {losses.item()/total:.4f}  "
                      f"{time.monotonic()-started:.1f}s  peak {torch.cuda.max_memory_allocated()/2**30:.2f} GiB")
                if not torch.isfinite(losses):
                    raise ValueError("Non-finite training loss")
        stats = validate(model, data, args.batch_size)
        stats.update(epoch=epoch+1, loss=losses.item()/total, seconds=time.monotonic()-started)
        print(json.dumps(stats))
        if stats["selection"] > best:
            best = stats["selection"]
            save_atomic(model.state_dict(), args.output / "best.pt")
        save_atomic(dict(model=model.state_dict(), optimizer=optimizer.state_dict(),
                         best=best, epoch=epoch+1, epochs=args.epochs, batch_size=args.batch_size), resume)
        (args.output / f"epoch-{epoch+1}.json").write_text(json.dumps(stats, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--weights", type=Path, default=Path(torch.hub.get_dir()) / "checkpoints" / "efficientnet-b4-6ed6700e.pth")
    parser.add_argument("--batch-size", type=int, default=48)
    parser.add_argument("--epochs", type=int, default=8)
    train(parser.parse_args())
