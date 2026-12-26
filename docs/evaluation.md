# Skin Guardian GPU retraining results

**Research use only.** No checkpoint reached 90% eight-class accuracy. The retrained checkpoint reduced misses at the cost of additional false alarms. We also evaluated a 50/50 combination of the original and retrained models. These results do not support using the model to rule out cancer or decide whether to seek care.

## Final independent sample

After comparing the two checkpoints on the balanced samples, we fixed a simple combination rule that gives each model equal weight within each orientation. We checked all three approaches on a separate sample without further tuning.

| Model | Correct class | Missed cancers | False alarms |
|---|---:|---:|---:|
| Original | 330/481 (68.6%) | 52/195 (26.7%) | 40/286 (14.0%) |
| Retrained | 329/481 (68.4%) | 33/195 (16.9%) | 70/286 (24.5%) |
| Equal average | 348/481 (72.3%) | 35/195 (17.9%) | 50/286 (17.5%) |

The last sample used seed 126 to draw 480 eligible images uniformly from the remaining supported ISIC 2019 test IDs. That draw had no VASC case, so we added one randomly selected VASC image. This gives 481 supported images, including 195 cancers. There were only eight SCC examples and one each for VASC and DF. We separately checked 40 additional UNK images.

The combination withheld 109 of 481 supported cases, including 42 cancers. Among the 372 cases where it displayed scores, 77 leading classes were wrong. It still displayed scores for 27 of 40 unsupported inputs.

| Class | Images | Original correct | Retrained correct | Combined correct | Combined misses |
|---|---:|---:|---:|---:|---:|
| AK | 23 | 15 | 13 | 14 | — |
| BCC | 75 | 56 | 63 | 62 | 12 |
| BKL | 52 | 26 | 23 | 26 | — |
| DF | 1 | 1 | 1 | 1 | — |
| MEL | 112 | 69 | 77 | 79 | 22 |
| NV | 209 | 159 | 148 | 162 | — |
| SCC | 8 | 3 | 3 | 3 | 1 |
| VASC | 1 | 1 | 1 | 1 | — |

## Earlier balanced samples

Both checkpoints use the same original, horizontal, vertical and combined views. We averaged all four score vectors and counted every supported image, including those the app would withhold. Each sample contains 40 examples per supported class, plus 40 unsupported images scored separately.

| Sample and checkpoint | Correct class | Missed cancers | False alarms |
|---|---:|---:|---:|
| Previous sample · original | 180/320 (56.2%) | 46/120 (38.3%) | 41/200 (20.5%) |
| Previous sample · retrained | 186/320 (58.1%) | 16/120 (13.3%) | 66/200 (33.0%) |
| Previous sample · equal average | 192/320 (60.0%) | 37/120 (30.8%) | 43/200 (21.5%) |
| Fresh sample · original | 176/320 (55.0%) | 41/120 (34.2%) | 48/200 (24.0%) |
| Fresh sample · retrained | 169/320 (52.8%) | 28/120 (23.3%) | 74/200 (37.0%) |
| Fresh sample · equal average | 186/320 (58.1%) | 31/120 (25.8%) | 52/200 (26.0%) |

A miss means a melanoma, basal cell carcinoma or squamous cell carcinoma ranked outside those three categories. Confusing one of these cancers with another counts as a classification error only. A false alarm means an image from one of the other five supported classes ranked in the three cancer categories. The samples are artificially balanced, so rates may differ greatly in practice.

### Fresh sample by diagnosis

Each row has 40 examples. Miss counts run from the original to the retrained checkpoint.

| True class | Original correct | Retrained correct | Cancer misses |
|---|---:|---:|---:|
| AK | 24 | 20 | — |
| BCC | 29 | 33 | 8 → 5 |
| BKL | 11 | 11 | — |
| DF | 19 | 21 | — |
| MEL | 22 | 27 | 18 → 11 |
| NV | 31 | 32 | — |
| SCC | 13 | 10 | 15 → 12 |
| VASC | 27 | 15 | — |

### Previously evaluated sample by diagnosis

| True class | Original correct | Retrained correct | Cancer misses |
|---|---:|---:|---:|
| AK | 23 | 21 | — |
| BCC | 25 | 34 | 15 → 4 |
| BKL | 19 | 17 | — |
| DF | 26 | 21 | — |
| MEL | 26 | 29 | 12 → 7 |
| NV | 31 | 32 | — |
| SCC | 7 | 17 | 19 → 5 |
| VASC | 23 | 15 | — |

MEL = melanoma, BCC = basal cell carcinoma, SCC = squamous cell carcinoma, NV = melanocytic nevus, AK = actinic keratosis, BKL = benign keratosis-like lesion, DF = dermatofibroma, VASC = vascular lesion.

## Uncertainty and false reassurance

The app withholds a classification when the four views disagree. The counts below describe that display rule. Withheld cases stay in the full-sample table above.

**Fresh sample** — The retrained model withheld 93 of 320 results. It misclassified 95/227 (41.9%) of the displayed results. Among the 120 cancer examples, it withheld 39 and gave 16 a displayed leading class outside the three cancer categories. It also displayed a class for 22 of 40 unsupported examples.

**Previous sample** — The retrained model withheld 88 of 320 results. It misclassified 80/232 (34.5%) of the displayed results. Among the 120 cancer examples, it withheld 30 and gave 9 a displayed leading class outside the three cancer categories. It also displayed a class for 23 of 40 unsupported examples.

## Separate sensitivity experiment

We chose a threshold for the combined MEL, BCC and SCC scores on the 1,491 cancer validation images, targeting 93% sensitivity in that group. The resulting cutoff was 0.17867. This is a research comparison of two groups, separate from eight-class accuracy. It has no effect on the app's output.

- Fresh sample — 7/120 (5.8%) missed, 114/200 (57.0%) false alarms.
- Previous sample — 9/120 (7.5%) missed, 109/200 (54.5%) false alarms.

The scores are uncalibrated. The threshold has no clinical interpretation. Reducing missed cases by flagging more images can increase false alarms substantially.

## Training record

The NVIDIA GeForce RTX 4060 Laptop GPU ran 8 passes through 20,439 training images. The model started from ImageNet EfficientNet-B4 weights, with the stem and first ten blocks frozen. The remaining layers used AdamW, mixed bfloat16 precision, a batch size of 48, randomized orientation and color augmentation, class-weighted classification loss and a secondary loss for the three cancer categories. Inputs measured 224 × 224 pixels.

Selection used the grouped validation set of 4,892 images. Each epoch used a single orientation for validation. The pre-set score weights were 40% balanced accuracy, 25% overall accuracy, 25% cancer sensitivity and 10% specificity. External test images were excluded from training and checkpoint selection.

| Epoch | Training loss | Accuracy | Balanced accuracy | Sensitivity | Specificity |
|---|---:|---:|---:|---:|---:|
| 1 | 1.620 | 67.17% | 57.50% | 71.16% | 81.51% |
| 2 | 1.137 | 71.50% | 57.99% | 69.62% | 86.42% |
| 3 (selected) | 0.891 | 71.83% | 58.92% | 80.21% | 80.80% |
| 4 | 0.702 | 73.28% | 55.98% | 74.58% | 86.18% |
| 5 | 0.567 | 73.18% | 55.68% | 74.78% | 85.74% |
| 6 | 0.465 | 73.83% | 58.42% | 74.58% | 86.95% |
| 7 | 0.415 | 74.10% | 58.48% | 75.59% | 86.39% |
| 8 | 0.383 | 74.18% | 58.08% | 74.98% | 86.97% |

Validation includes 2,552 nevi, over half of its images. Balanced accuracy gives each category equal weight. Validation and training have zero shared image IDs or recorded lesion IDs. For 2,084 images without lesion IDs, splitting relied on image IDs. Patient-level independence remains unverified.

## Reproduction and limitations

- Data came from the [ISIC 2019 challenge](https://challenge.isic-archive.com/data/#2019). Both external samples used official test labels with scoring weight 1. Python random sampling used sorted category codes, sorted IDs and 40 samples per class including UNK. The first sample used seed 42. The fresh sample excluded all first-sample IDs and used seed 2026. We checked label agreement and ID separation across all three sets.
- The fresh sample comes from the same challenge. The results do not establish performance at other sites, across skin tones or on consumer photos. The sample size per diagnosis is small. Treat changes of a few images cautiously.
- PyTorch 2.5.1+cu121, torchvision 0.20.1, Pillow 11.3.0, scikit-learn 1.5.1, efficientnet-pytorch 0.7.1 and NumPy 2.2.6. Training seed 42. GPU arithmetic can vary across runs.
- Selected weights SHA-256 `329bd152e04f3c52a745bf2442c5f99163ead73aa80c73082fd211e50eb4357c`.
- The [ISIC dataset page](https://challenge.isic-archive.com/data/#2019) lists CC BY-NC terms. Its training data credits include BCN_20000 © Department of Dermatology, Hospital Clínic de Barcelona, HAM10000 © ViDIR Group, Department of Dermatology, Medical University of Vienna, and MSK © Anonymous. [HAM10000](https://doi.org/10.1038/sdata.2018.161) · [ISIC 2017](https://arxiv.org/abs/1710.05006) · [ISIC 2018](https://arxiv.org/abs/1902.03368)
