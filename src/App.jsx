import { useState, useEffect } from "react";
import {
  initAudio,
  startSequencer,
  stopSequencer,
  setPattern,
  setStepCallback,
  setSwing,
  setInstrumentLevel,
  toggleInstrumentMute,
  toggleInstrumentSolo,
} from "./audio/audioEngine";

const STEPS = 16;

export default function App() {
  const [currentStep, setCurrentStep] = useState(0);
  const [swing, setSwingUI] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState(null);
  const [dragStartIndex, setDragStartIndex] = useState(null);
  const [didDrag, setDidDrag] = useState(false);

  const [pattern, setPatternState] = useState({
    kick: Array.from({ length: STEPS }, () => ({ active: false, velocity: 1 })),
    snare: Array.from({ length: STEPS }, () => ({
      active: false,
      velocity: 1,
    })),
    hat: Array.from({ length: STEPS }, () => ({
      active: false,
      velocity: 1,
    })),
  });

  const [instrumentMute, setInstrumentMute] = useState({
    kick: false,
    snare: false,
    hat: false,
  });
  const [instrumentSolo, setInstrumentSoloState] = useState({
    kick: false,
    snare: false,
    hat: false,
  });

  useEffect(() => {
    setStepCallback(setCurrentStep);
  }, []);
  useEffect(() => {
    setPattern(pattern);
  }, [pattern]);
  useEffect(() => {
    setSwing(swing);
  }, [swing]);

  useEffect(() => {
    const stopDrag = () => {
      setIsDragging(false);
      setDragMode(null);
    };

    window.addEventListener("mouseup", stopDrag);
    return () => window.removeEventListener("mouseup", stopDrag);
  }, []);

  function handleToggleMute(instrument) {
    toggleInstrumentMute(instrument);
    setInstrumentMute((prev) => ({
      ...prev,
      [instrument]: !prev[instrument],
    }));
  }

  function applyStepChange(instrument, index, mode, event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const y = event.clientY - rect.top;
    const velocity = Math.min(1, Math.max(0.1, 1 - y / rect.height));

    const newPattern = {
      ...pattern,
      [instrument]: pattern[instrument].map((step, i) => {
        if (i !== index) return step;

        if (mode === "remove") {
          return { ...step, active: false, velocity: 0 };
        }

        return {
          ...step,
          active: true,
          velocity,
        };
      }),
    };

    setPatternState(newPattern);
    setPattern(newPattern);
  }

  function cycleVelocity(instrument, index) {
    const step = pattern[instrument][index];

    let next;

    // 0% (fully off) → 50%
    if (!step.active && step.velocity === 0) {
      next = { active: true, velocity: 0.5 };
    }

    // 50% → ghost
    else if (step.active && step.velocity === 0.5) {
      next = { active: false, velocity: 0 };
    }
    // ghost → 0% (fully off)
    else {
      next = { active: false, velocity: 0 };
    }

    const newPattern = {
      ...pattern,
      [instrument]: pattern[instrument].map((s, i) =>
        i === index
          ? { ...s, active: next.active, velocity: next.velocity }
          : s,
      ),
    };

    setPatternState(newPattern);
    setPattern(newPattern);
  }

  return (
    <div
      style={{
        padding: 20,
        backgroundColor: "white",
        minHeight: "100vh", // full viewport height
        width: "100vw", // full viewport width
        boxSizing: "border-box", // include padding in width
        display: "flex",
        flexDirection: "column",
        gap: 20,
      }}
    >
      <button onClick={initAudio}>Init Audio</button>
      <button onClick={() => startSequencer(16)}>Start</button>
      <button onClick={stopSequencer}>Stop</button>
      <div style={{ margin: "10px 0", color: "black", fontWeight: "bold" }}>
        <label>Swing: {Math.round(swing * 100)}%</label>
        <input
          type="range"
          min="0"
          max="0.15"
          step="0.01"
          value={swing}
          onChange={(e) => setSwingUI(parseFloat(e.target.value))}
          style={{ verticalAlign: "middle" }}
        />
      </div>

      {Object.keys(pattern).map((instrument) => (
        <div key={instrument}>
          <h4>{instrument}</h4>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              onClick={() => handleToggleMute(instrument)}
              style={{
                backgroundColor: instrumentMute[instrument]
                  ? "red"
                  : "lightgray",
                color: instrumentMute[instrument] ? "white" : "black",
                padding: "4px 8px",
                borderRadius: 4,
                border: "none",
                cursor: "pointer",
              }}
            >
              Mute
            </button>
            <button
              onClick={() => {
                toggleInstrumentSolo(instrument);
                setInstrumentSoloState((prev) => ({
                  ...prev,
                  [instrument]: !prev[instrument],
                }));
              }}
              style={{
                backgroundColor: instrumentSolo[instrument]
                  ? "green"
                  : "lightgray",
                color: instrumentSolo[instrument] ? "white" : "black",
                padding: "4px 8px",
                borderRadius: 4,
                border: "none",
                cursor: "pointer",
              }}
            >
              Solo
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              defaultValue={1}
              onChange={(e) =>
                setInstrumentLevel(instrument, parseFloat(e.target.value))
              }
            />
          </div>
          {pattern[instrument].map((step, i) => (
            <div
              key={i}
              style={{
                display: "inline-flex",
                flexDirection: "column",
                alignItems: "center",
                margin: 2,
              }}
            >
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                  setDragStartIndex(i);
                  setDidDrag(false);

                  const mode = step.active ? "remove" : "add";
                  setDragMode(mode);
                }}
                onMouseEnter={(e) => {
                  if (!isDragging || !dragMode) return;

                  setDidDrag(true);

                  applyStepChange(instrument, i, dragMode, e);
                }}
                onMouseUp={() => {
                  if (!didDrag && dragStartIndex === i) {
                    cycleVelocity(instrument, i);
                  }

                  setIsDragging(false);
                  setDragMode(null);
                  setDragStartIndex(null);
                  setDidDrag(false);
                }}
                style={{
                  width: 30,
                  height: 30,
                  border: "1px solid #000000",
                  borderRadius: 4,
                  background:
                    i === currentStep
                      ? step.active
                        ? "red"
                        : "yellow"
                      : step.velocity === 0
                        ? "orange" // ghost note
                        : step.active
                          ? "gray" // active step with velocity
                          : "transparent", // completely inactive
                  opacity:
                    step.velocity > 0
                      ? step.velocity
                      : step.velocity === 0
                        ? 0.8
                        : 0.3,
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
