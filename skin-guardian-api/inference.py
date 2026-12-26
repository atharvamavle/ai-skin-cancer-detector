"""Local dermoscopy research only. Scores are uncalibrated."""
from pathlib import Path

import torch
from efficientnet_pytorch import EfficientNet
from torchvision import transforms

CLASSES = ("AK", "BCC", "BKL", "DF", "MEL", "NV", "SCC", "VASC")
DEFAULT_MODEL = Path(__file__).with_name("skin_model.pt")
RETRAINED_MODEL = Path(__file__).with_name("skin_model_retrained.pt")
preprocess = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])


def load_model(path=DEFAULT_MODEL):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = EfficientNet.from_name("efficientnet-b4", num_classes=len(CLASSES))
    model.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
    return model.to(device).eval()


def load_research_model():
    available = [path for path in (DEFAULT_MODEL, RETRAINED_MODEL) if path.is_file()]
    if not available:
        return None
    if len(available) == 1:
        return load_model(available[0])
    return torch.nn.ModuleList([load_model(path) for path in available]).eval()


@torch.inference_mode()
def view_scores(model, images):
    batch = images.to(next(model.parameters()).device)
    views = torch.cat([batch, batch.flip(3), batch.flip(2), batch.flip((2, 3))])
    # Each network votes once per orientation. Combine scores before checking agreement.
    if isinstance(model, torch.nn.ModuleList):
        probabilities = torch.stack([net(views).softmax(dim=1) for net in model]).mean(0)
    else:
        probabilities = model(views).softmax(dim=1)
    scores = probabilities.reshape(4, len(batch), len(CLASSES))
    if not torch.isfinite(scores).all():
        raise ValueError("Invalid model output")
    return scores.cpu()


def summarize(views):
    scores = views.mean(dim=0)
    index = int(scores.argmax())
    stable = bool((views.argmax(dim=1) == index).all())
    return {
        "status": "consistent" if stable else "inconclusive",
        "scores": dict(zip(CLASSES, scores.tolist())),
        "top_class": CLASSES[index] if stable else None,
        "top_score": float(scores[index]) if stable else None,
    }
