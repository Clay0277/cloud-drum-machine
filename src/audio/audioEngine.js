let audioContext = null;
let pattern = null;
let lookahead = 25;
let scheduleAheadTime = 0.1;
let nextNoteTime = 0;
let timerID = null;
let swing = 0;
let instrumentLevels = {
  kick: 1,
  snare: 1,
  hat: 1,
};

let instrumentMute = {
  kick: false,
  snare: false,
  hat: false,
};

let instrumentSolo = {
  kick: false,
  snare: false,
  hat: false,
};

function isAnyInstrumentSoloed() {
  return Object.values(instrumentSolo).some((v) => v);
}

export function setSwing(amount) {
  swing = amount;
}

export function setInstrumentLevel(name, level) {
  instrumentLevels[name] = level;
}

export function toggleInstrumentMute(name) {
  instrumentMute[name] = !instrumentMute[name];
}

export function toggleInstrumentSolo(name) {
  instrumentSolo[name] = !instrumentSolo[name];
}

export function setPattern(p) {
  pattern = p;
}

let onStepChange = null;

export function setStepCallback(cb) {
  onStepChange = cb;
}

export function initAudio() {
  if (!audioContext) {
    audioContext = new AudioContext();
    console.log("AudioContext ready");
  }
}

function playOscillator(frequency, time, velocity = 1) {
  if (!audioContext) return;

  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  osc.type = "sine";
  osc.frequency.value = frequency;

  gain.gain.setValueAtTime(0.15 * velocity, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.start(time);
  osc.stop(time + 0.15);
}

export function playKick(time, velocity = 1) {
  const anySoloed = isAnyInstrumentSoloed();
  if (anySoloed && !instrumentSolo.kick) return;
  if (!anySoloed && instrumentMute.kick) return;
  playOscillator(80, time, velocity * instrumentLevels.kick);
}

export function playSnare(time, velocity = 1) {
  const anySoloed = isAnyInstrumentSoloed();
  if (anySoloed && !instrumentSolo.snare) return;
  if (!anySoloed && instrumentMute.snare) return;
  playOscillator(220, time, velocity * instrumentLevels.snare);
}

let currentStep = 0;
let isPlaying = false;
let tempo = 120; // BPM

export function startSequencer(steps = 16) {
  if (!audioContext) {
    console.warn("Cannot start sequencer: AudioContext not initialized");
    return;
  }
  if (!pattern) {
    console.warn("Cannot start sequencer: Pattern not set");
    return;
  }
  if (isPlaying) return;
  isPlaying = true;
  console.log("Sequencer started");

  currentStep = 0;

  nextNoteTime = audioContext.currentTime;
  scheduler(steps);

  function scheduler(steps) {
    console.log("Scheduling step", currentStep, "at time", nextNoteTime);
    while (nextNoteTime < audioContext.currentTime + scheduleAheadTime) {
      scheduleStep(currentStep, nextNoteTime);
      nextStep(steps);
    }

    timerID = setTimeout(() => scheduler(steps), lookahead);
  }

  function scheduleStep(step, time) {
    if (pattern.kick[step].active) playKick(time, pattern.kick[step].velocity);
    if (pattern.snare[step].active)
      playSnare(time, pattern.snare[step].velocity);
    if (pattern.hat[step].active) playHiHat(time, pattern.hat[step].velocity);

    if (onStepChange) onStepChange(step);
  }

  function nextStep(steps) {
    const secondsPerBeat = 60 / tempo;
    const isOddStep = currentStep % 2 === 1;
    const swingAmount = swing;
    const stepLength = secondsPerBeat / 4 + (isOddStep ? swingAmount : 0);

    nextNoteTime += stepLength;
    currentStep = (currentStep + 1) % steps;
  }
}

export function stopSequencer() {
  clearTimeout(timerID);
  isPlaying = false;
  console.log("Sequencer stopped");
}

export function playHiHat(time, velocity = 1) {
  const anySoloed = isAnyInstrumentSoloed();
  if (anySoloed && !instrumentSolo.hat) return;
  if (!anySoloed && instrumentMute.hat) return;
  if (!audioContext) return;

  const bufferSize = audioContext.sampleRate * 0.05;
  const buffer = audioContext.createBuffer(
    1,
    bufferSize,
    audioContext.sampleRate,
  );
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;

  const filter = audioContext.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 8000;

  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.3 * velocity * instrumentLevels.hat, time);
  gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(audioContext.destination);

  source.start(time);
}
