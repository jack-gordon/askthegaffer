import { useState } from "react";

// Before/after slider: the relit image sits on top of the original and is
// revealed from the handle rightwards. A real range input does the dragging,
// so it also works with the keyboard (arrow keys) and screen readers.
export default function Compare({ before, after, afterLabel }) {
  const [position, setPosition] = useState(50);

  return (
    <figure className="frame compare" style={{ "--split": `${position}%`, "--split-num": position / 100 }}>
      <img src={before} alt="Your location photo as uploaded" />
      <img className="compare-after" src={after} alt={`The same photo relit as ${afterLabel}`} />
      <span className="compare-handle" aria-hidden="true" />
      <span className="tape tape-left">Before</span>
      <span className="tape tape-right">{afterLabel}</span>
      <input
        type="range"
        min="0"
        max="100"
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        className="compare-range"
        aria-label="Compare before and after"
      />
    </figure>
  );
}
