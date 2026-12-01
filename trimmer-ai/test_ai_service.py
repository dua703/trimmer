import unittest
from io import BytesIO
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image

from app import MODELS, app, classify_face_shape, decode_image


class ImageValidationTests(unittest.TestCase):
    def test_decodes_supported_images_as_rgb(self):
        buffer = BytesIO()
        Image.new("RGBA", (12, 8), (120, 40, 20, 128)).save(buffer, format="PNG")

        decoded = decode_image(buffer.getvalue())

        self.assertEqual(decoded.mode, "RGB")
        self.assertEqual(decoded.size, (12, 8))

    def test_rejects_empty_and_malformed_images(self):
        for content in (b"", b"not an image"):
            with self.subTest(content=content), self.assertRaises(HTTPException):
                decode_image(content)

    def test_model_revisions_are_pinned(self):
        self.assertEqual(set(MODELS), {"skin", "hair", "beard"})
        for model in MODELS.values():
            self.assertRegex(model["revision"], r"^[0-9a-f]{40}$")


class FaceShapeTests(unittest.TestCase):
    def test_classifies_all_six_face_shapes_from_landmark_ratios(self):
        examples = (
            ((1.3, 1.10, 0.75), "Heart"),
            ((1.3, 0.85, 0.80), "Diamond"),
            ((1.6, 0.95, 0.95), "Oblong"),
            ((1.0, 1.0, 0.95), "Square"),
            ((1.1, 1.0, 0.90), "Round"),
            ((1.3, 1.0, 0.90), "Oval"),
        )
        for ratios, expected in examples:
            with self.subTest(expected=expected):
                self.assertEqual(classify_face_shape(*ratios), expected)


class ApiTests(unittest.TestCase):
    @staticmethod
    def png_image():
        buffer = BytesIO()
        Image.new("RGB", (12, 8), (120, 40, 20)).save(buffer, format="PNG")
        return buffer.getvalue()

    def test_health_and_invalid_category(self):
        client = TestClient(app)
        health = client.get("/health")
        response = client.post(
            "/predict",
            data={"category": "unknown"},
            files={"image": ("photo.png", b"not an image", "image/png")},
        )

        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json(), {"status": "ok"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("skin, hair, or beard", response.json()["detail"])

    def test_predict_rejects_images_without_a_detected_person(self):
        client = TestClient(app)
        with (
            patch("app._contains_person", return_value=False),
            patch("app._load_model") as load_model,
        ):
            response = client.post(
                "/predict",
                data={"category": "skin"},
                files={"image": ("animal.png", self.png_image(), "image/png")},
            )

        self.assertEqual(response.status_code, 400)
        self.assertIn("animal and non-human images are not supported", response.json()["detail"])
        load_model.assert_not_called()

    def test_predict_allows_images_with_a_detected_person(self):
        client = TestClient(app)
        with (
            patch("app._contains_person", return_value=True),
            patch("app.predict_image", return_value={"category": "skin"}),
        ):
            response = client.post(
                "/predict",
                data={"category": "skin"},
                files={"image": ("person.png", self.png_image(), "image/png")},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"category": "skin"})

    def test_face_shape_requires_consent_and_returns_landmark_analysis(self):
        client = TestClient(app)
        with patch(
            "app.analyze_face_shape",
            return_value={
                "shape": "Oval",
                "measurements": {
                    "faceLengthToCheekboneWidth": 1.3,
                    "foreheadToCheekboneWidth": 1.0,
                    "jawToCheekboneWidth": 0.9,
                    "eyeSpanToCheekboneWidth": 0.5,
                },
                "landmarksDetected": 468,
            },
        ) as analyze:
            no_consent = client.post(
                "/face-shape",
                files={"image": ("face.png", self.png_image(), "image/png")},
            )
            response = client.post(
                "/face-shape",
                data={"consent": "true"},
                files={"image": ("face.png", self.png_image(), "image/png")},
            )

        self.assertEqual(no_consent.status_code, 422)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["shape"], "Oval")
        self.assertEqual(response.json()["landmarksDetected"], 468)
        analyze.assert_called_once()


if __name__ == "__main__":
    unittest.main()
