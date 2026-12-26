# Training and evaluating EfficientNet-B4

Run commands from the repository root with the [Python environment](../README.md#research-api) active. This guide describes the eight-epoch training run behind the [evaluation report](../docs/evaluation.md). The older `train_isic.py` script uses a different optimizer schedule and augmentation pipeline.

```mermaid
flowchart TD
    A["ISIC 2019 class folders and CSVs"] --> B["Check labels, reject duplicate image IDs"]
    B --> C["Group by known lesion ID"]
    C --> D["20,439 training images"]
    C --> E["4,892 validation images"]
    D --> F["Fine-tune EfficientNet-B4 from ImageNet"]
    F --> G["Score each epoch"]
    E --> G
    G --> H["Select best.pt"]
    H --> I["Compare with original checkpoint"]
    J["Separate ISIC test images and labels"] --> I
    I --> K["Accuracy, cancer misses, false alarms and withheld results"]
```

## 1. Prepare the environment

```sh
python -m pip install -r skin-guardian-model/requirements.txt
python -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.cuda.is_bf16_supported() if torch.cuda.is_available() else False)"
```

The reference run used Python 3.12, PyTorch 2.5.1 with CUDA 12.1 and a GeForce RTX 4060 Laptop GPU. For that configuration, install the CUDA wheels before the requirements if needed.

```sh
python -m pip install torch==2.5.1 torchvision==0.20.1 --index-url https://download.pytorch.org/whl/cu121
```

The trainer uses bfloat16 on CUDA. Check support before running. With a CPU-only install, it uses full precision. Training can take substantially longer on CPU.

## 2. Arrange the data

Obtain the training images, ground truth and metadata from [ISIC 2019](https://challenge.isic-archive.com/data/#2019). Review the source dataset's CC BY-NC terms and [required credits](../docs/evaluation.md#reproduction-and-limitations). Place each image in the folder matching its positive ground-truth column. Keep ISIC IDs as filenames and the CSVs at the top level.

```text
isic2019/
├── ISIC_2019_Training_GroundTruth.csv
├── ISIC_2019_Training_Metadata.csv
├── AK/
├── BCC/
├── BKL/
├── DF/
├── MEL/
├── NV/
├── SCC/
└── VASC/
```

```sh
python skin-guardian-model/split_isic.py
python skin-guardian-model/cache_images.py gpu-cache
```

The splitter uses the first fold of stratified five-fold grouping with seed 42. Every image appears once. Known lesion IDs stay in a single partition. For 2,084 images with missing lesion IDs, the image ID supplies the group. This cannot establish patient-level independence.

The cache command requires a new directory. It writes approximately 3.8 GB of RGB pixels and a manifest of IDs, labels and the training boundary. Reuse the same completed cache for resuming a run. Keep the manifest for evaluation.

## 3. Train and resume

Download the [ImageNet B4 initialization](https://github.com/lukemelas/EfficientNet-PyTorch/releases/download/1.0/efficientnet-b4-6ed6700e.pth) into the repository root or pass its location to `--weights`. The reference file SHA-256 is `6ed6700e361e3878dc53f285f3df4abf9f39f6da23545cac065b7dc9467a8959`.

```sh
python -u skin-guardian-model/train_gpu.py gpu-cache gpu-run --weights efficientnet-b4-6ed6700e.pth --epochs 8 --batch-size 48
```

The trainer freezes the stem and first ten blocks, augments orientation and color, then optimizes a class-weighted classification loss plus a binary loss for BCC, MEL and SCC. The selection score weights balanced accuracy at 40%, overall accuracy at 25%, cancer sensitivity at 25% and specificity at 10%.

| File | Purpose |
|---|---|
| `gpu-run/epoch-N.json` | Loss, validation metrics, per-class recall, confusion matrix and elapsed time |
| `gpu-run/best.pt` | State dictionary for inference, chosen on validation data |
| `gpu-run/last.pt` | Optimizer and training state for resuming at an epoch boundary |

Repeat the same command with the same data, epoch count and batch size to resume. For a new experiment use a fresh output folder. If memory runs out, try a smaller batch in a new run.

Copy `gpu-run/best.pt` to `skin-guardian-api/skin_model_retrained.pt` and restart the local API. A compatible original `skin_model.pt` alongside it enables equal averaging. See [model readiness](../README.md#model-files).

## 4. Test on separate images

Prepare a separate `test-set/` directory with the eight folders above plus `UNK/` for unsupported cases. Use lowercase `.jpg` extensions and official test identifiers. Include at least one image per category. Keep the official test label CSV separate from the training CSV.

For a single checkpoint, compare the original orientation against four orientations.

```sh
python skin-guardian-api/evaluate.py test-set --checkpoint gpu-run/best.pt
```

To compare two checkpoints and their equal average, use the original training directory with JPEG filenames, the cache manifest and the official test ground truth.

```sh
python skin-guardian-api/compare_models.py test-set --data isic2019 --manifest gpu-cache/manifest.json --truth ISIC_2019_Test_GroundTruth.csv --original skin-guardian-api/skin_model.pt --retrained gpu-run/best.pt --report gpu-run/comparison.json
```

The comparison checks labels, scoring eligibility and ID overlap. It reports all supported examples before abstention, displayed errors, unsupported inputs, and a separate validation-derived sensitivity experiment. The API uses the four-view agreement rule. See the [sample definitions and measured results](../docs/evaluation.md) before comparing scores across cohorts.
