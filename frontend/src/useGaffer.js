import { useEffect, useRef, useState } from "react";

// The app's wiring: the calls to /api/presets and /api/relight, the photo, the
// preset, the timer and the messages. App.jsx only lays it out. To give a new
// preset its gel name and description, add an entry to SWATCHES below.

// How each preset is described in the interface. The prompts live in backend/presets.json.
export const SWATCHES = {
  golden_hour: {
    gel: "Full CTO",
    note: "Low warm sun through the windows, long pane shadows across the floor.",
    tone: "amber",
  },
  overcast: {
    gel: "Diffused daylight",
    note: "Soft, flat grey light. No direct sun, no hard shadows.",
    tone: "grey",
  },
  tungsten_blackout: {
    gel: "Blackout + tungsten",
    note: "Windows blacked out, the room lit warm from behind camera.",
    tone: "black",
  },
};

export const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

// Demo mode (npm run build:demo): no server, no ComfyUI. The presets, sample rooms and their
// pre-rendered results come from public/demo/demo.json, so the real interface can sit on a
// static website. Everything else in this file behaves exactly as in the live tool.
export const DEMO = import.meta.env.MODE === "demo";
const DEMO_BASE = `${import.meta.env.BASE_URL}demo/`;
const DEMO_WAIT_MS = 1600; // a short, honest pause so "Light it" still reads as an action

// A long camera filename, shortened in the middle so the extension stays whole.
export function shortName(name) {
  return name.length > 30 ? `${name.slice(0, 14)}…${name.slice(-12)}` : name;
}

export function lookOf(id) {
  return SWATCHES[id] || { gel: "", note: "", tone: "grey" };
}

export default function useGaffer() {
  const [presets, setPresets] = useState([]);
  const [preset, setPreset] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [result, setResult] = useState(null);
  const [working, setWorking] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const fileInput = useRef(null);

  // Ask the server which presets exist (in demo mode, read them from demo.json instead).
  useEffect(() => {
    if (DEMO) {
      fetch(`${DEMO_BASE}demo.json`)
        .then((reply) => {
          if (!reply.ok) throw new Error();
          return reply.json();
        })
        .then((data) => {
          setPresets(data.presets);
          if (data.presets.length) setPreset(data.presets[0].id);
          setRooms(data.rooms);
          if (data.rooms.length) chooseRoom(data.rooms[0]); // open on the first room, so there's a picture straight away
        })
        .catch(() => setError("The demo's sample rooms didn't load. Reload the page to try again."));
      return;
    }
    fetch("/api/presets")
      .then((reply) => {
        if (!reply.ok) throw new Error();
        return reply.json();
      })
      .then((list) => {
        setPresets(list);
        if (list.length) setPreset(list[0].id);
      })
      .catch(() =>
        setError("Can't reach the Ask the Gaffer server. Start it with the command in the README, then reload this page.")
      );
  }, []);

  // Count seconds while a job runs, so the wait feels accounted for.
  useEffect(() => {
    if (!working) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [working]);

  // Free the preview's memory when the photo changes.
  useEffect(() => () => photoUrl.startsWith("blob:") && URL.revokeObjectURL(photoUrl), [photoUrl]);

  // Demo mode: pick one of the sample rooms in place of uploading a photo.
  function chooseRoom(sample) {
    if (!sample || working) return;
    setError("");
    setResult(null);
    setRoom(sample);
    setPhoto({ name: sample.name });
    setPhotoUrl(`${DEMO_BASE}${sample.original}`);
  }

  function choosePhoto(file) {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      setError("Choose a JPEG, PNG or WebP photo.");
      return;
    }
    setError("");
    setResult(null);
    setPhoto(file);
    setPhotoUrl(URL.createObjectURL(file));
  }

  async function lightIt(newTake) {
    if (!photo || !preset || working) return;
    setWorking(true);
    setError("");

    if (DEMO) {
      await new Promise((done) => setTimeout(done, DEMO_WAIT_MS));
      const take = room?.results?.[preset];
      if (take) {
        setResult({ preset, seed: take.seed ?? "demo", image_url: `${DEMO_BASE}${take.image}` });
      } else {
        setError("This preset hasn't been rendered for this room in the demo yet. Try another preset or room.");
      }
      setWorking(false);
      return;
    }

    const form = new FormData();
    form.append("photo", photo);
    form.append("preset", preset);
    form.append("new_take", newTake ? "true" : "false");

    try {
      const reply = await fetch("/api/relight", { method: "POST", body: form });
      const data = await reply.json().catch(() => ({}));
      if (!reply.ok) throw new Error(data.detail || "The server couldn't light this photo.");
      setResult(data);
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Lost contact with the Ask the Gaffer server. Check it's still running."
          : err.message
      );
    } finally {
      setWorking(false);
    }
  }

  // The drop zone's handlers, identical to App.jsx.
  const dropHandlers = {
    onDragOver: (e) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e) => {
      e.preventDefault();
      setDragging(false);
      choosePhoto(e.dataTransfer.files[0]);
    },
  };

  const resultLabel = result && presets.find((p) => p.id === result.preset)?.label;
  const resultIsCurrent = result && result.preset === preset;
  const ready = Boolean(photo && preset && !working);

  return {
    presets, preset, setPreset, photo, photoUrl, result, working, seconds, error,
    dragging, fileInput, choosePhoto, lightIt, dropHandlers, resultLabel, resultIsCurrent, ready,
    rooms, room, chooseRoom,
  };
}
