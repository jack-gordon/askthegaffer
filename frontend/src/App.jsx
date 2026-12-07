import { useEffect, useState } from "react";
import Compare from "./Compare.jsx";
import useGaffer, { ACCEPTED, DEMO, lookOf, shortName } from "./useGaffer.js";

// The Ask the Gaffer interface, built to the mockup "Final, Colour A + Geist". A top bar with the file,
// the picture on a wide stage, and one control strip underneath: lighting,
// seed, time, actions. The accent follows the selected preset.

function clock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function App() {
  const g = useGaffer();
  const look = lookOf(g.preset);
  const showStats = !DEMO && (g.result || g.working); // seed and timer only mean something in the live tool

  // The photo's own shape, so the picture sits centred on the stage at its true proportions.
  const [shape, setShape] = useState(1.5);
  useEffect(() => {
    if (!g.photoUrl) return;
    const probe = new Image();
    probe.onload = () => probe.naturalHeight && setShape(probe.naturalWidth / probe.naturalHeight);
    probe.src = g.photoUrl;
  }, [g.photoUrl]);

  return (
    <div className="fn" data-light={g.preset || undefined}>
      <header className="fn-bar">
        <h1>Ask the Gaffer</h1>
        {DEMO && g.rooms.length > 0 && (
          <div className="fn-rooms" role="group" aria-label="Sample rooms">
            <span className="fn-rooms__label">Demo rooms</span>
            {g.rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`fn-room${g.room?.id === r.id ? " is-selected" : ""}`}
                aria-pressed={g.room?.id === r.id}
                onClick={() => g.chooseRoom(r)}
                disabled={g.working}
              >
                <img src={`${import.meta.env.BASE_URL}demo/${r.original}`} alt="" />
                <span>{r.name}</span>
              </button>
            ))}
          </div>
        )}
        {!DEMO && g.photo && (
          <div className="fn-file">
            <span className="fn-file__name" title={g.photo.name}>{shortName(g.photo.name)}</span>
            <label htmlFor="photo-input" className="fn-link">
              Replace
            </label>
          </div>
        )}
      </header>

      <main className="fn-main">
        <section
          className={`fn-stage${g.dragging ? " is-dragging" : ""}${g.photo ? " has-photo" : ""}`}
          aria-label="Before and after"
          aria-busy={g.working}
          style={{ "--shape": shape }}
          {...(DEMO ? {} : g.dropHandlers)}
        >
          <input
            ref={g.fileInput}
            type="file"
            accept={ACCEPTED.join(",")}
            className="visually-hidden"
            id="photo-input"
            onChange={(e) => g.choosePhoto(e.target.files[0])}
          />

          {DEMO && !g.photo && (
            <div className="fn-drop">
              <p className="fn-drop__line">Relight a location photo before the recce. Made for interiors with windows.</p>
              <p className="fn-drop__title">Pick a demo room above</p>
              <p className="fn-drop__hint">Demo mode: results are pre-rendered. The live tool runs on ComfyUI.</p>
            </div>
          )}

          {!DEMO && !g.photo && (
            <div className="fn-drop">
              <p className="fn-drop__line">Relight a location photo before the recce. Made for interiors with windows.</p>
              <p className="fn-drop__title">Drop a location photo here</p>
              <label htmlFor="photo-input" className="fn-link">
                or choose a file
              </label>
              <p className="fn-drop__hint">JPEG, PNG or WebP</p>
            </div>
          )}

          {g.photo && !g.result && (
            <figure className="frame">
              <img src={g.photoUrl} alt="Your location photo as uploaded" />
              <span className="tape tape-left">Before</span>
            </figure>
          )}

          {g.photo && g.result && (
            <Compare before={g.photoUrl} after={g.result.image_url} afterLabel={g.resultLabel} />
          )}

          {g.working && (
            <div className="fn-working" role="status">
              <p>Lighting the room. This usually takes under a minute.</p>
            </div>
          )}
        </section>

        <section className="fn-controls" aria-label="Set up the shot">
          <div className="fn-lighting">
            <fieldset className="fn-seg">
              <legend>Lighting</legend>
              <div className="fn-seg__track">
                {g.presets.map((p) => (
                  <label key={p.id} className={`fn-seg__item${g.preset === p.id ? " is-selected" : ""}`} title={lookOf(p.id).gel}>
                    <input
                      type="radio"
                      name="preset"
                      value={p.id}
                      checked={g.preset === p.id}
                      onChange={() => g.setPreset(p.id)}
                      className="visually-hidden"
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {g.preset && <p className="fn-note">{look.note}</p>}
          </div>

          {showStats && (
            <dl className="fn-stats">
              <div>
                <dt>Seed</dt>
                <dd>{g.result && !g.working ? g.result.seed : "…"}</dd>
              </div>
              <div>
                <dt>Lit in</dt>
                <dd>{clock(g.seconds)}</dd>
              </div>
            </dl>
          )}

          <div className="fn-actions">
            {g.result && g.resultIsCurrent && !g.working && (
              <>
                {!DEMO && (
                  <button type="button" className="fn-btn" onClick={() => g.lightIt(true)}>
                    Try another take
                  </button>
                )}
                <a
                  className="fn-btn"
                  href={g.result.image_url}
                  download={`ask-the-gaffer_${g.result.preset}_${g.result.seed}.png`}
                >
                  Download
                </a>
              </>
            )}
            <button
              type="button"
              className="fn-btn fn-btn--primary"
              onClick={() => g.lightIt(false)}
              disabled={!g.ready}
              aria-busy={g.working}
            >
              {g.working ? "Lighting…" : "Light it"}
            </button>
          </div>

          {g.error && (
            <p className="fn-error" role="alert">
              {g.error}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
