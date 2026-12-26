# DermaGuard AI

Prepare for a dermatology visit by recording changes to a skin spot, comparing two dated photos and printing a one-page brief. Developers can also run a local research lab that compares eight classes of dermoscopic images using PyTorch and FastAPI.

[Quick start](#quick-start) · [Example PDF](docs/example-summary.pdf) · [Architecture](#architecture) · [API](#research-api) · [Training](skin-guardian-model/README.md) · [Evaluation](docs/evaluation.md)

> [!IMPORTANT]
> The classifier is experimental. It missed 35 of 195 cancer examples in the final test sample. A score cannot diagnose or rule out cancer. Seek professional care for concerns regardless of the output. [American Academy of Dermatology guidance](https://www.aad.org/public/diseases/skin-cancer/abcdes-melanoma)

![DermaGuard visit form with fictional notes, two photo slots and a print button](docs/visit-notes.png)

## Quick start

**You can use the complete visit workflow with just Node.js and npm.** The development build was tested with Node.js 22 and npm 11.

```sh
git clone https://github.com/atharvamavle/ai-skin-cancer-detector.git
cd ai-skin-cancer-detector/skin-guardian-ai
npm ci
npm run dev -- --strictPort
```

Open [Visit notes](http://127.0.0.1:8080/scan). On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

1. Enter the location of one spot, when you noticed it and what changed.
2. Optionally add an earlier and a current photo. The camera button captures the current photo. Enter the dates to catch reversed or future dates.
3. Select **Print or save PDF**. Photos appear only when you check **Include photos in summary**. Review the [sample brief](docs/example-summary.pdf) generated with fictional data.
4. Save before leaving the page. **Clear all** resets the form. Browser refresh and navigation also discard the in-memory visit.

The [skin explorer](http://127.0.0.1:8080/explorer) illustrates skin layers. [Nearby care](http://127.0.0.1:8080/nearby) opens a Google Maps search using the location you enter. It requires no Maps API key.

## Architecture

```mermaid
flowchart LR
    subgraph Browser["React · TypeScript · Vite"]
        Notes["Visit notes and photos"] --> State["In-memory form"]
        State --> Print["Browser print / PDF"]
        Lab["Research lab"]
        Search["Nearby care"]
    end
    Lab -->|"Opt-in dermoscopic file"| API["FastAPI on localhost"]
    API --> Model["EfficientNet-B4 on CPU or CUDA"]
    Model -->|"Scores and status"| Lab
    Search -->|"City or postal code"| Maps["Google Maps"]
```

**Data handling.** The form keeps notes and comparison photos in the browser. Only the separate research file picker submits an image to the local service. That file can include embedded metadata. Use de-identified research images you have permission to process. FastAPI can spool uploads to temporary storage. The application has no account system or database. Downloads, original files and print jobs are under the user's control.

| Where to work | Entry point |
|---|---|
| Routes, navigation and visit lifecycle | [App.tsx](skin-guardian-ai/src/App.tsx) · [ScanPage.tsx](skin-guardian-ai/src/pages/ScanPage.tsx) |
| Camera, file preview and photo dates | [VisitPhoto.tsx](skin-guardian-ai/src/components/VisitPhoto.tsx) |
| Consent, cancellation and response validation | [ResearchPanel.tsx](skin-guardian-ai/src/components/ResearchPanel.tsx) · [research.ts](skin-guardian-ai/src/services/research.ts) |
| Upload validation, CORS and model readiness | [main.py](skin-guardian-api/main.py) |
| Checkpoint loading and score aggregation | [inference.py](skin-guardian-api/inference.py) |
| Data preparation, training and evaluation | [Training guide](skin-guardian-model/README.md) · [Comparison script](skin-guardian-api/compare_models.py) |

## Research API

Run these commands in a **second terminal at the repository root**. Python 3.12 was used for development. Use a virtual environment to isolate the Python dependencies.

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r skin-guardian-api/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir skin-guardian-api --host 127.0.0.1 --port 8000 --no-access-log
```

**Linux or macOS**

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r skin-guardian-api/requirements.txt
.venv/bin/python -m uvicorn main:app --app-dir skin-guardian-api --host 127.0.0.1 --port 8000 --no-access-log
```

Open [API docs](http://127.0.0.1:8000/docs) or [GET /health](http://127.0.0.1:8000/health). The frontend calls the loopback interface on the machine running the browser. Keep this unauthenticated service local.

### Model files

The public checkout excludes model weights and datasets. Install trusted EfficientNet-B4 state dictionaries in `skin-guardian-api/`, then restart the API. You can [train your own checkpoint](skin-guardian-model/README.md) and run it alone.

| Files in the API folder | Health response | Behavior |
|---|---|---|
| Neither checkpoint | `{"ready":false,"checkpoints":0}` | Visit tools work. Valid prediction requests return 503. |
| Either `skin_model.pt` or `skin_model_retrained.pt` | `{"ready":true,"checkpoints":1}` | Single network |
| Both files | `{"ready":true,"checkpoints":2}` | Equal average of both networks |

Checkpoints must use the following output order. Loading a state dictionary verifies tensor shapes but cannot verify label order.

| Index | Code | Category |
|---:|---|---|
| 0 | AK | Actinic keratosis |
| 1 | BCC | Basal cell carcinoma |
| 2 | BKL | Benign keratosis-like lesion |
| 3 | DF | Dermatofibroma |
| 4 | MEL | Melanoma |
| 5 | NV | Melanocytic nevus |
| 6 | SCC | Squamous cell carcinoma |
| 7 | VASC | Vascular lesion |

### POST /predict

Use a single opaque JPEG, PNG or WebP taken with a dermatoscope. The API checks file size (10 MiB maximum), dimensions (at least 224 pixels per side, up to 20 megapixels), image decoding and basic contrast. It cannot verify whether an image depicts skin or came from a dermatoscope. Ordinary camera photos belong in the visit form.

```sh
curl -F "image_kind=dermoscopy" -F "image=@example.jpg" http://127.0.0.1:8000/predict
```

Replace `example.jpg` with a permitted local image. On Windows use `curl.exe`. A synthetic response illustrating the JSON contract follows.

```json
{
  "status": "consistent",
  "top_class": "NV",
  "top_score": 0.53,
  "scores": {
    "AK": 0.04, "BCC": 0.09, "BKL": 0.12, "DF": 0.03,
    "MEL": 0.11, "NV": 0.53, "SCC": 0.05, "VASC": 0.03
  }
}
```

```mermaid
flowchart TD
    A["Validate and orient the image"] --> B["Resize to 224 × 224 and normalize RGB"]
    B --> C["Original, horizontal flip, vertical flip, both flips"]
    C --> D["Compute softmax for each model and view"]
    D --> E["Average models within each view"]
    E --> F{"Same leading class in all four views?"}
    F -->|Yes| G["Consistent · show averaged scores"]
    F -->|No| H["Inconclusive · hide scores in UI"]
```

For `inconclusive`, the API returns the score map with `top_class` and `top_score` set to `null`. The UI suppresses the ranking. Scores are uncalibrated model outputs. Agreement across flips cannot establish correctness.

| HTTP status | What to check |
|---|---|
| 413 | The file exceeds 10 MiB. |
| 422 | Check both multipart fields, image format, opacity, contrast and resolution. |
| 503 | Check `/health`, installed weights and model runtime. Restart after installing weights. |

**Migrating older clients.** Send `image_kind=dermoscopy` alongside `image`. Read `status` before using the nullable leading class. The API has retired `risk_level`, `urgency` and `triage_recommendation`.

## Measured performance

On a final sample of 481 supported images from the [ISIC 2019 test set](https://challenge.isic-archive.com/data/#2019), combining the two checkpoints improved eight-class accuracy and reduced cancer misses. It also produced ten additional false alarms.

| Configuration | Correct class | Missed cancers | False alarms |
|---|---:|---:|---:|
| Original | 330/481 (68.6%) | 52/195 (26.7%) | 40/286 (14.0%) |
| Retrained | 329/481 (68.4%) | 33/195 (16.9%) | 70/286 (24.5%) |
| Combined | **348/481 (72.3%)** | **35/195 (17.9%)** | 50/286 (17.5%) |

A miss means the leading class fell outside MEL, BCC and SCC for an image labeled as one of those three cancers. A false alarm is the reverse. The table counts all supported images before the display rule. The combined system withheld 109 results, including 42 cancer cases. Of 372 displayed rankings, 77 were wrong.

The final sample included only eight SCC cases and one each for DF and VASC. In a separate check, the model still displayed scores for 27 of 40 unsupported images. Generalization across clinics, skin tones and camera types remains unverified. See the [full evaluation and training record](docs/evaluation.md) for class counts, sample selection, limitations and checkpoint identity.

## Development and testing

Run these commands from the repository root after installing the dependencies above. Activate the Python virtual environment or substitute its interpreter path.

```sh
npm --prefix skin-guardian-ai test
npm --prefix skin-guardian-ai exec -- tsc --noEmit -p skin-guardian-ai/tsconfig.app.json
npm --prefix skin-guardian-ai run build
python -m unittest discover -s skin-guardian-api -v
```

The browser tests cover consent, response validation, stale requests, printing and clearing notes. The Python suite checks invalid uploads, missing weights, disagreement and metric counts. The inference test requires one checkpoint and the averaging test requires both. Vite writes the production bundle to `skin-guardian-ai/dist/`.

| Symptom | Fix |
|---|---|
| Port 8080 is occupied | Stop the previous preview or run `npm run dev -- --port 5173` inside the frontend folder. |
| Browser cannot reach the lab | Check the local API address and browser origin. CORS allows HTTP on localhost or 127.0.0.1 at ports 8080, 5173 and 3000. |
| Camera permission denied | Check browser permissions or choose a local photo. |
| Model load fails | Check the architecture, eight outputs and state dictionary format. Use the best weights file from training. |

## Contributing

Describe the affected workflow, how you reproduced the issue and the tests you ran. For model changes, report class counts, false alarms, misses and withheld results on the same held-out cohort. Use synthetic examples in issues and pull requests.

The [original demo video](DermaGaurd%20AI%20demo%20VIDEO.mp4) documents an earlier interface. The screenshot and example brief above reflect the current workflow. Dataset attribution and usage terms are in the [evaluation record](docs/evaluation.md#reproduction-and-limitations).
