import io
from threading import Lock

import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, ImageStat

from inference import load_research_model, preprocess, summarize, view_scores

app = FastAPI(title="DermaGuard AI", description="Local dermoscopy research. Scores cannot diagnose or rule out cancer.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        f"http://{host}:{port}"
        for host in ("localhost", "127.0.0.1")
        for port in (8080, 5173, 3000)
    ],
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)

MAX_BYTES = 10 * 1024 * 1024
model = load_research_model()
model_lock = Lock()


@app.get("/health")
def health():
    """Report the loaded configuration without revealing file paths."""
    count = len(model) if isinstance(model, torch.nn.ModuleList) else int(model is not None)
    return {"ready": count > 0, "checkpoints": count}


def decode_image(data):
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Choose a file up to 10 MB.")
    try:
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height > 20_000_000 or min(image.size) < 224:
                raise HTTPException(422, "Use at least 224 pixels per side and at most 20 megapixels.")
            if getattr(image, "is_animated", False) or "A" in image.getbands() or "transparency" in image.info:
                raise HTTPException(422, "Use a single opaque image.")
            image = ImageOps.exif_transpose(image).convert("RGB")
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(422, "Choose a readable JPEG, PNG or WebP.") from exc
    # Reject nearly uniform frames. This cannot verify modality or whether skin is present.
    if ImageStat.Stat(image.convert("L")).stddev[0] < 2:
        raise HTTPException(422, "Image has too little detail.")
    return image


@app.post("/predict")
def predict(image: UploadFile = File(...), image_kind: str = Form(...)):
    if image_kind != "dermoscopy":
        raise HTTPException(422, "Research requires a dermoscopic image.")
    photo = decode_image(image.file.read(MAX_BYTES + 1))
    if model is None:
        raise HTTPException(503, "Install a compatible checkpoint and restart the API.")
    with model_lock:
        try:
            views = view_scores(model, preprocess(photo).unsqueeze(0))[:, 0]
            result = summarize(views)
        except (ValueError, RuntimeError) as exc:
            raise HTTPException(503, "Model output unavailable.") from exc
    return result
