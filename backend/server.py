"""Ask the Gaffer: the web server between the React interface and ComfyUI.

The interface sends a photo and a preset name here. This server saves the photo,
picks the seed, and hands both to relight() in gaffer_api.py, which does the
ComfyUI work. The finished image is then served back to the interface.
"""

import json
import random
import threading
import uuid
from pathlib import Path
from typing import List

import requests
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from PIL import UnidentifiedImageError

from gaffer_api import BASE_DIR, COMFY_URL, RESULTS_DIR, relight

UPLOADS_DIR = BASE_DIR / "uploads"
UPLOADS_DIR.mkdir(exist_ok=True)
RESULTS_DIR.mkdir(exist_ok=True)

ALLOWED_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

# ComfyUI renders one job at a time, and relight() uses one shared temp file,
# so jobs queue here and run one after another.
comfy_lock = threading.Lock()

app = FastAPI(title="Ask the Gaffer")


def load_presets():
    with open(BASE_DIR / "presets.json", "r", encoding="utf-8") as file:
        return json.load(file)


@app.get("/api/presets")
def list_presets() -> List[dict]:
    """The preset buttons the interface should show, in order."""
    presets = load_presets()["presets"]
    return [{"id": preset_id, "label": preset["label"]} for preset_id, preset in presets.items()]


@app.post("/api/relight")
def relight_photo(
    photo: UploadFile = File(...),
    preset: str = Form(...),
    new_take: bool = Form(False),
):
    """Relight one photo. new_take=True uses a random seed for a different version."""
    presets = load_presets()["presets"]
    if preset not in presets:
        raise HTTPException(status_code=400, detail=f"There's no preset called '{preset}'.")

    extension = ALLOWED_TYPES.get(photo.content_type)
    if extension is None:
        raise HTTPException(status_code=400, detail="Upload a JPEG, PNG or WebP photo.")

    photo_path = UPLOADS_DIR / f"{uuid.uuid4().hex}{extension}"
    with open(photo_path, "wb") as f:
        f.write(photo.file.read())

    # First take uses the preset's tested seed; "Try another take" asks for a random one.
    seed = random.randint(1, 2**50) if new_take else presets[preset]["seed"]

    try:
        with comfy_lock:
            result_path = relight(str(photo_path), preset, seed)
    except UnidentifiedImageError:
        raise HTTPException(status_code=400, detail="That file couldn't be opened as an image.")
    except requests.ConnectionError:
        raise HTTPException(
            status_code=503,
            detail=f"Can't reach ComfyUI at {COMFY_URL}. Open ComfyUI and try again.",
        )
    except RuntimeError as error:
        raise HTTPException(status_code=502, detail=str(error))

    return {
        "image_url": f"/api/results/{Path(result_path).name}",
        "preset": preset,
        "seed": seed,
    }


@app.get("/api/results/{filename}")
def get_result(filename: str):
    """Serve a finished image from the results folder."""
    path = RESULTS_DIR / filename
    # Only plain filenames inside the results folder, never paths elsewhere on the machine.
    if Path(filename).name != filename or not path.is_file():
        raise HTTPException(status_code=404, detail="That result doesn't exist.")
    return FileResponse(path, media_type="image/png")
