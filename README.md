# Ask the Gaffer

Relight a location photo before the recce. Upload an interior with windows, pick a lighting preset, and compare before and after.

## Run it

You need three things running: ComfyUI, the Python server and the interface.

**1. ComfyUI.** Open it as usual. The server expects it at `http://127.0.0.1:8188` (set in `backend/gaffer_api.py` as `COMFY_URL`).

**2. The Python server.** In a terminal:

```
cd ask-the-gaffer/backend
python3 -m pip install -r requirements.txt
python3 -m uvicorn server:app --port 8001 --reload
```

Leave it running. `--reload` restarts it whenever you save a backend file. You only need the `pip install` line the first time.

**3. The interface.** In a second terminal:

```
cd ask-the-gaffer/frontend
npm install
npm run dev
```

Then open http://localhost:5173. You only need `npm install` the first time.

**Before the first run:** put the seed you liked for each preset into `backend/presets.json` (they're all `0` for now).

## How it fits together

```
React interface  ──photo + preset──▶  FastAPI server  ──relight()──▶  ComfyUI
 (frontend/)       ◀──result URL────   (server.py)     ◀──image─────   (port 8188)
```

One click of "Light it", step by step:

1. **Interface** (`frontend/src/App.jsx`) sends the photo, the preset name and whether this is a new take to `/api/relight`. During development, Vite passes anything under `/api` on to the server at port 8001 (`vite.config.js`).
2. **Server** (`backend/server.py`) checks the preset exists and the file is an image, saves it to `uploads/`, and picks the seed: the preset's tested seed for the first take, a random one for "Try another take".
3. **`relight()`** (`backend/gaffer_api.py`, Jack's core) resizes the photo for Klein, loads the preset and workflow, finds the `INPUT_` nodes by title, uploads the photo to ComfyUI, fills in the prompt (lighting + preserve clause) and seed, sends the job, waits for it, and downloads the result into `results/`.
4. **Server** replies with the result's address. Jobs run one at a time (a lock in `server.py`), because ComfyUI renders one at a time anyway.
5. **Interface** shows the original and the result in the before/after slider (`Compare.jsx`), with Try another take and Download.

## Files

| File | What it does |
|---|---|
| `backend/resize_image.py` | Fits any photo to ~1 MP with sides in multiples of 16, fixes phone rotation and colour mode |
| `backend/gaffer_api.py` | `relight(photo, preset, seed)`: the full ComfyUI round trip |
| `backend/presets.json` | The three presets: label, tested seed, lighting prompt, plus the shared preserve clause |
| `backend/AskTheGaffer_V3.json` | The ComfyUI workflow in API format |
| `backend/server.py` | FastAPI server: `/api/presets`, `/api/relight`, `/api/results/<file>` |
| `frontend/src/App.jsx` | The page: upload, gel-swatch preset picker, actions, viewer |
| `frontend/src/Compare.jsx` | Before/after slider (keyboard accessible) |
| `frontend/src/App.css` | The look: 18% grey card background, gel swatches, camera-tape labels |

## Adding or changing a preset

Edit `backend/presets.json`: no code changes needed. To give a new preset its swatch colour and description, add an entry to `SWATCHES` at the top of `frontend/src/App.jsx`.

## Changes Claude made to gaffer_api.py

Each is marked with a `# Claude:` comment in the file.

- **Bug fix:** the upload always sent `Test2_resized.jpg`, whatever photo was passed in. It now uploads the freshly resized photo.
- Files are found next to the script, so it works when the server starts it from elsewhere.
- The job's ticket is now `job_id`, since `prompt_id` already meant the prompt node.
- Clear errors when ComfyUI rejects a job, reports a failure or takes over 5 minutes.
- Results go in `results/` and include the photo's name, so different photos don't overwrite each other.
- Checks for the finished job every 1 second instead of 5.
