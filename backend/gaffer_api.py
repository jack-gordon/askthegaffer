from resize_image import resize_for_klein
from pathlib import Path
import json
import requests
import random
import time

COMFY_URL = "http://127.0.0.1:8188"

# Claude: find files next to this script, wherever it's run from (the server starts from a different folder)
BASE_DIR = Path(__file__).parent
RESULTS_DIR = BASE_DIR / "results"

# Claude: give up on a job after 5 minutes instead of waiting forever
TIMEOUT_SECONDS = 300


def relight(photo_path, preset_name, seed=None):

    ready_path = BASE_DIR / "upload_ready.jpg"
    resize_for_klein(photo_path, ready_path)

    with open(BASE_DIR / "presets.json", "r", encoding="utf-8") as file:
        presets = json.load(file)
        preset = presets["presets"][preset_name]

    with open(BASE_DIR / "AskTheGaffer_V3.json", "r", encoding="utf-8") as file:
        workflow = json.load(file)

    for node_id, node in workflow.items():
        title = node["_meta"]["title"]
        if title == "INPUT_image":
            image_id = node_id

        if title == "INPUT_prompt":
            prompt_id = node_id

        if title == "INPUT_seed":
            seed_id = node_id

        if node["class_type"] == "SaveImage":
            output_id = node_id

    # Claude: fixed: this uploaded "Test2_resized.jpg" every time, whatever photo was passed in
    with open(ready_path, "rb") as f:
        upload_reply = requests.post(f"{COMFY_URL}/upload/image", files={"image": f})
    upload_reply.raise_for_status()

    workflow[image_id]["inputs"]["image"] = upload_reply.json()["name"]
    workflow[prompt_id]["inputs"]["text"] = preset["lighting"] + " " + presets["preserve"]

    if seed is None:
        seed = preset["seed"]

    workflow[seed_id]["inputs"]["noise_seed"] = seed

    reply = requests.post(f"{COMFY_URL}/prompt", json={"prompt": workflow})
    # Claude: if ComfyUI rejects the workflow, stop here with its reason instead of a confusing KeyError later
    if reply.status_code != 200:
        raise RuntimeError(f"ComfyUI rejected the job: {reply.text}")

    # Claude: renamed from prompt_id, which already meant the prompt node's ID above
    job_id = reply.json()["prompt_id"]

    started = time.time()
    while True:
        history = requests.get(f"{COMFY_URL}/history/{job_id}").json()
        if job_id in history:
            break
        if time.time() - started > TIMEOUT_SECONDS:
            raise RuntimeError("ComfyUI took too long to finish the job.")
        print("waiting...")
        time.sleep(1)

    # Claude: a failed job still appears in history, but with no images in it
    status = history[job_id].get("status", {})
    if status.get("status_str") == "error":
        raise RuntimeError("ComfyUI reported an error while running the workflow.")

    image_info = history[job_id]["outputs"][output_id]["images"][0]

    image_reply = requests.get(f"{COMFY_URL}/view", params=image_info)

    # Claude: results go in their own folder, and the photo's name is included so different photos don't overwrite each other
    RESULTS_DIR.mkdir(exist_ok=True)
    output_path = RESULTS_DIR / f"result_{Path(photo_path).stem}_{preset_name}_{seed}.png"

    with open(output_path, "wb") as f:
        f.write(image_reply.content)

    return output_path


if __name__ == "__main__":
    print(relight("Test2.jpg", "golden_hour"))
    print(relight("Test2.jpg", "overcast", random.randint(1, 1000000)))
