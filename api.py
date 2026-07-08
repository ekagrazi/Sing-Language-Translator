"""
FastAPI WebSocket backend for real-time sign language translation.

Exposes the ML pipeline (MediaPipe + Keras LSTM) over a WebSocket so that
a React frontend can send webcam frames and receive predictions back.
"""

import asyncio
import base64
import json
import logging
import os
import string
from contextlib import asynccontextmanager

import cv2
import mediapipe as mp
import numpy as np
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from tensorflow.keras.models import load_model

from my_functions import image_process, keypoint_extraction

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logger = logging.getLogger("api")
logging.basicConfig(level=logging.INFO)

# ---------------------------------------------------------------------------
# Global heavy resources (loaded once)
# ---------------------------------------------------------------------------
model = None
actions = None
tool = None
tool_available = False
holistic = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load expensive resources at startup, clean up on shutdown."""
    global model, actions, tool, tool_available, holistic

    # -- Action labels (sorted for deterministic ordering) --
    data_path = os.path.join(os.path.dirname(__file__), "data")
    actions = np.array(os.listdir(data_path))
    if len(actions) == 0:
        actions = np.array(['A', 'E', 'K', 'hello', 'is', 'my', 'name'])
    logger.info("Loaded %d action labels: %s", len(actions), list(actions))

    # -- Keras LSTM model --
    model_path = os.path.join(os.path.dirname(__file__), "my_model")
    model = load_model(model_path)
    logger.info("Keras model loaded from %s", model_path)

    # -- MediaPipe Holistic --
    holistic = mp.solutions.holistic.Holistic(
        min_detection_confidence=0.75,
        min_tracking_confidence=0.75,
    )
    logger.info("MediaPipe Holistic initialised")

    # -- LanguageTool (optional – tolerate failures) --
    try:
        import language_tool_python

        tool = language_tool_python.LanguageToolPublicAPI("en-GB")
        tool_available = True
        logger.info("LanguageTool grammar checker ready")
    except Exception as exc:
        logger.warning("Grammar correction unavailable: %s", exc)
        tool = None
        tool_available = False

    yield  # ---------- app is running ----------

    # Shutdown cleanup
    if holistic:
        holistic.close()
    if tool_available and tool is not None:
        try:
            tool.close()
        except Exception:
            pass
    logger.info("Resources released – shutting down")


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Sign Language Translator API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8080",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _decode_base64_image(data: str) -> np.ndarray:
    """Decode a Base64-encoded image string into an OpenCV BGR ndarray."""
    # Strip optional data-URI prefix (e.g. "data:image/jpeg;base64,…")
    if "," in data:
        data = data.split(",", 1)[1]
    img_bytes = base64.b64decode(data)
    np_arr = np.frombuffer(img_bytes, dtype=np.uint8)
    image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Failed to decode image from Base64 payload")
    return image


def _merge_alphabet_letters(sentence: list[str], actions: np.ndarray) -> list[str]:
    """
    Merge consecutive single-letter predictions into a single word,
    matching the logic from main.py.
    """
    if len(sentence) < 2:
        return sentence

    last = sentence[-1]
    second_last = sentence[-2]

    is_last_letter = last in string.ascii_lowercase or last in string.ascii_uppercase
    is_second_letter = (
        second_last in string.ascii_lowercase
        or second_last in string.ascii_uppercase
    )
    is_second_composite = (
        second_last not in actions
        and second_last not in [a.capitalize() for a in actions]
    )

    if is_last_letter and (is_second_letter or is_second_composite):
        sentence[-1] = second_last + last
        sentence.pop(-2)
        sentence[-1] = sentence[-1].capitalize()

    return sentence


def _extract_landmark_coords(results) -> dict:
    """Return hand landmark coordinates for the frontend to draw."""
    landmarks: dict = {"left_hand": None, "right_hand": None}
    if results.left_hand_landmarks:
        landmarks["left_hand"] = [
            [lm.x, lm.y, lm.z] for lm in results.left_hand_landmarks.landmark
        ]
    if results.right_hand_landmarks:
        landmarks["right_hand"] = [
            [lm.x, lm.y, lm.z] for lm in results.right_hand_landmarks.landmark
        ]
    return landmarks


# ---------------------------------------------------------------------------
# WebSocket endpoint
# ---------------------------------------------------------------------------

@app.websocket("/ws/translate")
async def websocket_translate(ws: WebSocket):
    """
    Main translation loop.

    Incoming messages
    -----------------
    • **frame** – a plain Base64 string (or data-URI) of a webcam JPEG frame.
    • **command** – a JSON object: ``{"command": "reset"}`` to clear all
      buffers, or ``{"command": "correct"}`` to trigger grammar correction.

    Outgoing messages
    -----------------
    A JSON object on every meaningful cycle:
    ```json
    {
        "predicted_word": "hello",
        "sentence": "Hello my name",
        "corrected_sentence": "Hello, my name",
        "landmarks": {
            "left_hand": [[x, y, z], ...],
            "right_hand": [[x, y, z], ...]
        }
    }
    ```
    """
    await ws.accept()
    logger.info("WebSocket client connected")

    # -- Per-connection mutable state --
    keypoints: list[np.ndarray] = []
    sentence: list[str] = []
    last_prediction: str = ""
    corrected_sentence: str = ""

    try:
        while True:
            raw = await ws.receive_text()

            # ----- Handle JSON commands --------------------------------
            if raw.startswith("{"):
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    await ws.send_json({"error": "Invalid JSON"})
                    continue

                command = msg.get("command", "")

                if command == "reset":
                    keypoints.clear()
                    sentence.clear()
                    last_prediction = ""
                    corrected_sentence = ""
                    await ws.send_json({
                        "predicted_word": "",
                        "sentence": "",
                        "corrected_sentence": "",
                        "landmarks": {"left_hand": None, "right_hand": None},
                    })
                    continue

                if command == "correct":
                    if sentence and tool_available and tool is not None:
                        text = " ".join(sentence)
                        corrected_sentence = await asyncio.to_thread(tool.correct, text)
                    await ws.send_json({
                        "predicted_word": "",
                        "sentence": " ".join(sentence),
                        "corrected_sentence": corrected_sentence,
                        "landmarks": {"left_hand": None, "right_hand": None},
                    })
                    continue

                await ws.send_json({"error": f"Unknown command: {command}"})
                continue

            # ----- Handle Base64 frame ---------------------------------
            try:
                image = _decode_base64_image(raw)
            except Exception as exc:
                logger.warning("Frame decode error: %s", exc)
                await ws.send_json({"error": f"Frame decode failed: {exc}"})
                continue

            # MediaPipe processing
            results = await asyncio.to_thread(image_process, image, holistic)
            landmarks = _extract_landmark_coords(results)
            keypoints.append(keypoint_extraction(results))

            predicted_word = ""

            # Predict once we have 10 frames
            if len(keypoints) == 10:
                kp_array = np.array(keypoints)
                prediction = await asyncio.to_thread(model.predict, kp_array[np.newaxis, :, :], verbose=0)
                keypoints.clear()

                if np.amax(prediction) > 0.9:
                    predicted_action = actions[np.argmax(prediction)]
                    if predicted_action != last_prediction:
                        sentence.append(predicted_action)
                        last_prediction = predicted_action
                        predicted_word = predicted_action

                        # Capitalize first word
                        if sentence:
                            sentence[0] = sentence[0].capitalize()

                        # Merge consecutive alphabet letters
                        sentence = _merge_alphabet_letters(sentence, actions)

                # Keep sentence length manageable
                if len(sentence) > 7:
                    sentence = sentence[-7:]

            await ws.send_json({
                "predicted_word": predicted_word,
                "sentence": " ".join(sentence),
                "corrected_sentence": corrected_sentence,
                "landmarks": landmarks,
            })

    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")
    except Exception as exc:
        logger.exception("Unexpected error in WebSocket handler: %s", exc)
    finally:
        # Clean up per-connection buffers
        keypoints.clear()
        sentence.clear()
        logger.info("Connection buffers cleared")
