import io
import unittest
from unittest.mock import patch

import torch
from fastapi.testclient import TestClient
from PIL import Image

from inference import CLASSES, summarize, view_scores
from main import app, MAX_BYTES, model

client = TestClient(app)


def submit(data, kind="dermoscopy"):
    return client.post("/predict", data={"image_kind": kind},
                       files={"image": ("private-name.jpg", data, "image/jpeg")})


def encode(image):
    data = io.BytesIO()
    image.save(data, "PNG")
    return data.getvalue()


class ResearchTests(unittest.TestCase):
    @unittest.skipUnless(isinstance(model, torch.nn.ModuleList), "Requires both checkpoints")
    def test_ensemble_matches_equal_view_average(self):
        self.assertEqual(len(model), 2)
        batch = torch.rand(1, 3, 224, 224)
        first = view_scores(model[0], batch)
        second = view_scores(model[1], batch)
        torch.testing.assert_close(view_scores(model, batch), (first + second) / 2)

    def test_invalid_uploads(self):
        for data in [b"bad", encode(Image.new("RGB", (300, 300))),
                     encode(Image.new("RGB", (200, 300))), b"x" * (MAX_BYTES + 1)]:
            response = submit(data)
            self.assertIn(response.status_code, (413, 422))
            self.assertNotIn("private-name", response.text)

    def test_ordinary_photo(self):
        self.assertEqual(submit(b"photo", "camera").status_code, 422)

    def test_flip_disagreement(self):
        views = torch.eye(8)[[4, 4, 4, 6]]
        result = summarize(views)
        self.assertEqual(result["status"], "inconclusive")
        self.assertIsNone(result["top_class"])
        self.assertIsNone(result["top_score"])

    def test_scc_never_gets_a_risk_level(self):
        result = summarize(torch.eye(8)[[6] * 4])
        self.assertEqual(result["top_class"], "SCC")
        self.assertNotIn("risk_level", result)

    @patch("main.model", None)
    def test_missing_checkpoint(self):
        self.assertEqual(client.get("/health").json(), {"ready": False, "checkpoints": 0})
        response = submit(encode(Image.effect_noise((300, 300), 50)))
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("scores", response.json())

    @unittest.skipIf(model is None, "Requires at least one checkpoint")
    def test_inference_contract(self):
        response = submit(encode(Image.effect_noise((300, 300), 50)))
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(set(body["scores"]), set(CLASSES))
        self.assertAlmostEqual(sum(body["scores"].values()), 1, places=5)
        self.assertEqual(set(body), {"scores", "status", "top_class", "top_score"})
        self.assertNotIn("private-name", response.text)
