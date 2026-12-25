"use strict";

const API_BASE_URL = (window.PIANOODLE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const STORAGE_KEY = "pianoodle.practice.v1";
const RECORDING_DURATION_MS = 2200;
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const WHITE_NOTES = ["C", "D", "E", "F", "G", "A", "B"];
const BLACK_NOTES = [
  { note: "C#", after: "C" },
  { note: "D#", after: "D" },
  { note: "F#", after: "F" },
  { note: "G#", after: "G" },
  { note: "A#", after: "A" },
];
const QUESTION_COUNT = 10;
const SONG_ORDER = ["twinkle-twinkle", "mary-lamb", "ode-to-joy"];
const SONG_LABELS = {
  "twinkle-twinkle": "Twinkle, Twinkle, Little Star",
  "mary-lamb": "Mary Had a Little Lamb",
  "ode-to-joy": "Ode to Joy",
};
const SONG_NOTES = {
  "twinkle-twinkle": ["C4", "C4", "G4", "G4", "A4", "A4", "G4"],
  "mary-lamb": ["E4", "D4", "C4", "D4", "E4", "E4", "E4"],
  "ode-to-joy": ["E4", "E4", "F4", "G4", "G4", "F4", "E4"],
};

const PIP_MOODS = {
  happy: "assets/pip/pip-happy.png",
  excellent: "assets/pip/pip-excellent.png",
  cool: "assets/pip/pip-cool.png",
  focus: "assets/pip/pip-focus.png",
  thinking: "assets/pip/pip-thinking.png",
  "come-on": "assets/pip/pip-come-on.png",
  oops: "assets/pip/pip-oops.png",
  sleepy: "assets/pip/pip-sleepy.png",
  "lets-go": "assets/pip/pip-lets-go.png",
  congrats: "assets/pip/pip-congrats.png",
  surprised: "assets/pip/pip-surprised.png",
  wave: "assets/pip/pip-wave.png",
};

let practiceMode = "notes";
let selectedSongId = "twinkle-twinkle";
let songNoteIndex = 0;
let songStars = 0;
let currentStreak = 0;
let supabaseClient = null;
let currentUser = null;
let songCompleted = false;
let authMode = "login";
let audioCtx = null;
let listenFillTimer = null;
let wrongKeyTimeout = null;
let currentPipMood = "";

const elements = {
  connection: document.querySelector("#connection-status"),
  connectionLabel: document.querySelector("#connection-label"),
  stageTitle: document.querySelector("#stage-title"),
  level: document.querySelector("#level-number"),
  questionCount: document.querySelector("#question-count"),
  stepDots: document.querySelector("#step-dots"),
  songStrip: document.querySelector("#song-strip"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.querySelector("#progress-fill"),
  notePrompt: document.querySelector("#note-prompt"),
  noteKicker: document.querySelector("#note-kicker"),
  targetNote: document.querySelector("#target-note"),
  targetHint: document.querySelector("#target-hint"),
  hearButton: document.querySelector("#hear-button"),
  keyboardFrame: document.querySelector("#keyboard-frame"),
  keyboard: document.querySelector("#keyboard"),
  recordButton: document.querySelector("#record-button"),
  recordLabel: document.querySelector("#record-label"),
  recordHint: document.querySelector("#record-hint"),
  listenFill: document.querySelector("#listen-fill"),
  retryServerButton: document.querySelector("#retry-server-button"),
  pipStage: document.querySelector("#pip-stage"),
  pipSprite: document.querySelector("#pip-sprite"),
  streakPill: document.querySelector("#streak-pill"),
  streakCount: document.querySelector("#streak-count"),
  progressNote: document.querySelector("#progress-note"),
  feedbackTitle: document.querySelector("#feedback-title"),
  feedbackMessage: document.querySelector("#feedback-message"),
  noteStars: document.querySelector("#note-stars"),
  totalStars: document.querySelector("#total-stars"),
  accountButton: document.querySelector("#account-button"),
  authModal: document.querySelector("#auth-modal"),
  authClose: document.querySelector("#auth-close"),
  authForm: document.querySelector("#auth-form"),
  authEmail: document.querySelector("#auth-email"),
  authPassword: document.querySelector("#auth-password"),
  authError: document.querySelector("#auth-error"),
  authTitle: document.querySelector("#auth-title"),
  loginTab: document.querySelector("#login-tab"),
  signupTab: document.querySelector("#signup-tab"),
  authNameField: document.querySelector("#auth-name-field"),
  authName: document.querySelector("#auth-name"),
  authConfirmField: document.querySelector("#auth-confirm-field"),
  authConfirmPassword: document.querySelector("#auth-confirm-password"),
  authSubmit: document.querySelector("#auth-submit"),
  authSubtitle: document.querySelector("#auth-subtitle"),
  authFootnote: document.querySelector("#auth-footnote"),
  settingsModal: document.querySelector("#settings-modal"),
  settingsClose: document.querySelector("#settings-close"),
  settingsForm: document.querySelector("#settings-form"),
  settingsName: document.querySelector("#settings-name"),
  settingsEmail: document.querySelector("#settings-email"),
  settingsPassword: document.querySelector("#settings-password"),
  settingsStatus: document.querySelector("#settings-status"),
  signoutButton: document.querySelector("#signout-button"),
  noteModeButton: document.querySelector("#note-mode-button"),
  songModeButton: document.querySelector("#song-mode-button"),
  songPicker: document.querySelector("#song-picker"),
  songSelect: document.querySelector("#song-select"),
  startSongButton: document.querySelector("#start-song-button"),
  songReward: document.querySelector("#song-reward"),
  rewardMessage: document.querySelector("#reward-message"),
  playSongAgainButton: document.querySelector("#play-song-again-button"),
  chooseSongButton: document.querySelector("#choose-song-button"),
};

const state = loadProgress();
let isBusy = false;
let isServerReady = false;
let serverCheckInProgress = false;

function preloadPipMoods() {
  Object.values(PIP_MOODS).forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

function setPipMood(mood) {
  const safeMood = PIP_MOODS[mood] ? mood : "happy";
  elements.pipStage.dataset.mood = safeMood;
  if (currentPipMood === safeMood) {
    return;
  }
  currentPipMood = safeMood;
  elements.pipSprite.src = PIP_MOODS[safeMood];
  elements.pipSprite.classList.remove("is-switching");
  void elements.pipSprite.offsetWidth;
  elements.pipSprite.classList.add("is-switching");
}

function updateStreakDisplay() {
  if (currentStreak >= 2) {
    elements.streakCount.textContent = String(currentStreak);
    elements.streakPill.hidden = false;
  } else {
    elements.streakPill.hidden = true;
  }
}

function noteToFrequency(noteName) {
  const pitch = noteName.slice(0, -1);
  const octave = Number(noteName.slice(-1));
  const semitone = NOTES.indexOf(pitch);
  if (semitone < 0 || Number.isNaN(octave)) {
    return null;
  }
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function friendlyNoteHint(noteName) {
  if (noteName === "C4") {
    return "Middle C · find it in the left half";
  }
  if (noteName === "C5") {
    return "High C · one octave above Middle C";
  }
  const pitch = noteName.slice(0, -1);
  const octave = noteName.slice(-1);
  const isSharp = pitch.includes("#");
  if (isSharp) {
    return `Black key · ${pitch} in octave ${octave}`;
  }
  return `White key · ${pitch} in octave ${octave}`;
}

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playPianoTone(noteName) {
  const freq = noteToFrequency(noteName);
  const ctx = getAudioContext();
  if (!freq || !ctx) {
    return;
  }

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.24, now + 0.015);
  master.gain.exponentialRampToValueAtTime(0.08, now + 0.35);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
  master.connect(ctx.destination);

  const fundamental = ctx.createOscillator();
  fundamental.type = "triangle";
  fundamental.frequency.setValueAtTime(freq, now);
  fundamental.connect(master);

  const overtone = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(freq * 2, now);
  overtoneGain.gain.setValueAtTime(0.22, now);
  overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  overtone.connect(overtoneGain);
  overtoneGain.connect(master);

  fundamental.start(now);
  overtone.start(now);
  fundamental.stop(now + 1.1);
  overtone.stop(now + 1.1);
}

function animateKeyPress(noteName) {
  const keyEl = elements.keyboard.querySelector(`[data-note="${CSS.escape(noteName)}"]`);
  if (!keyEl) {
    return;
  }
  keyEl.classList.add("is-pressed");
  window.setTimeout(() => keyEl.classList.remove("is-pressed"), 180);
}

function flashWrongKey(noteName) {
  if (wrongKeyTimeout) {
    window.clearTimeout(wrongKeyTimeout);
  }
  elements.keyboard.querySelectorAll(".is-heard-wrong").forEach((el) => {
    el.classList.remove("is-heard-wrong");
  });
  if (!noteName) {
    return;
  }
  const keyEl = elements.keyboard.querySelector(`[data-note="${CSS.escape(noteName)}"]`);
  if (!keyEl) {
    return;
  }
  keyEl.classList.add("is-heard-wrong");
  wrongKeyTimeout = window.setTimeout(() => {
    keyEl.classList.remove("is-heard-wrong");
  }, 1600);
}

function makeQuestionSet() {
  const notes = [];
  for (const octave of [4, 5]) {
    for (const note of NOTES) {
      notes.push(`${note}${octave}`);
    }
  }
  for (let index = notes.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [notes[index], notes[swapIndex]] = [notes[swapIndex], notes[index]];
  }
  return notes.slice(0, QUESTION_COUNT);
}

function initialProgress() {
  return {
    level: 1,
    questionIndex: 0,
    attempts: 0,
    totalStars: 0,
    questions: makeQuestionSet(),
  };
}

function isValidProgress(value) {
  return value
    && Number.isInteger(value.level) && value.level >= 1
    && Number.isInteger(value.questionIndex) && value.questionIndex >= 0 && value.questionIndex < QUESTION_COUNT
    && Number.isInteger(value.attempts) && value.attempts >= 0
    && Number.isInteger(value.totalStars) && value.totalStars >= 0
    && Array.isArray(value.questions) && value.questions.length === QUESTION_COUNT
    && value.questions.every((note) => typeof note === "string" && /^(?:C|C#|D|D#|E|F|F#|G|G#|A|A#|B)[45]$/.test(note));
}

function loadProgress() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return initialProgress();
    }
    const progress = JSON.parse(stored);
    if (isValidProgress(progress)) {
      return progress;
    }
    return initialProgress();
  } catch (_error) {
    return initialProgress();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (_error) {
    elements.progressNote.textContent = "Couldn't save progress in this browser";
    return false;
  }
}

function showFeedback(title, message, mood) {
  elements.feedbackTitle.textContent = title;
  elements.feedbackMessage.textContent = message;
  if (mood) {
    setPipMood(mood);
  }
}

function setServerStatus(status, label) {
  elements.connection.dataset.state = status;
  elements.connectionLabel.textContent = label;
  elements.retryServerButton.hidden = status !== "error";
}

function renderStepDots(total, currentIndex) {
  elements.stepDots.replaceChildren();
  for (let i = 0; i < total; i += 1) {
    const dot = document.createElement("span");
    dot.className = "step-dot";
    if (i < currentIndex) {
      dot.classList.add("is-done");
    } else if (i === currentIndex) {
      dot.classList.add("is-current");
    }
    elements.stepDots.append(dot);
  }
}

function renderSongStrip(songId, currentIndex) {
  const notes = SONG_NOTES[songId];
  elements.songStrip.replaceChildren();
  notes.forEach((note, index) => {
    const chip = document.createElement("span");
    chip.className = "song-chip";
    if (index < currentIndex) {
      chip.classList.add("is-done");
      chip.textContent = `✓ ${note}`;
    } else {
      chip.textContent = note;
      if (index === currentIndex) {
        chip.classList.add("is-current");
      }
    }
    elements.songStrip.append(chip);
  });
}

function renderKeyboard(targetNote) {
  elements.keyboard.replaceChildren();

  for (let octave = 4; octave <= 5; octave += 1) {
    for (const note of WHITE_NOTES) {
      const fullNote = `${note}${octave}`;
      const isTarget = fullNote === targetNote;
      const key = document.createElement("button");
      key.type = "button";
      key.dataset.note = fullNote;
      key.className = `key-white${note === "C" ? " is-c" : ""}${isTarget ? " is-target" : ""}`;
      key.setAttribute("aria-label", `${fullNote}${isTarget ? " (target note)" : ""}`);
      const label = document.createElement("span");
      label.className = "key-label";
      label.textContent = note === "C" ? fullNote : note;
      key.append(label);
      key.addEventListener("click", () => {
        playPianoTone(fullNote);
        animateKeyPress(fullNote);
      });
      elements.keyboard.append(key);
    }
  }

  const whiteKeyCount = WHITE_NOTES.length * 2;
  for (let octave = 0; octave < 2; octave += 1) {
    for (const blackNote of BLACK_NOTES) {
      const fullNote = `${blackNote.note}${octave + 4}`;
      const isTarget = fullNote === targetNote;
      const afterIndex = WHITE_NOTES.indexOf(blackNote.after);
      const absoluteIndex = octave * WHITE_NOTES.length + afterIndex;
      const left = ((absoluteIndex + 1) / whiteKeyCount) * 100;
      const key = document.createElement("button");
      key.type = "button";
      key.dataset.note = fullNote;
      key.className = `key-black${isTarget ? " is-target" : ""}`;
      key.style.left = `${left}%`;
      key.setAttribute("aria-label", `${fullNote}${isTarget ? " (target note)" : ""}`);
      key.addEventListener("click", (event) => {
        event.stopPropagation();
        playPianoTone(fullNote);
        animateKeyPress(fullNote);
      });
      elements.keyboard.append(key);
    }
  }
}

function updateTargetDisplay(noteName) {
  elements.targetNote.textContent = noteName;
  elements.targetHint.textContent = friendlyNoteHint(noteName);
  elements.targetNote.classList.remove("is-popping", "is-correct");
  void elements.targetNote.offsetWidth;
  elements.targetNote.classList.add("is-popping");
  renderKeyboard(noteName);
}

function render() {
  const currentQuestion = state.questions[state.questionIndex];
  const completedQuestions = state.questionIndex;
  elements.stageTitle.hidden = false;
  elements.level.textContent = String(state.level);
  elements.questionCount.textContent = `${state.questionIndex + 1} of ${QUESTION_COUNT}`;
  elements.progressTrack.setAttribute("aria-valuemax", String(QUESTION_COUNT));
  elements.progressTrack.setAttribute("aria-valuenow", String(completedQuestions));
  elements.progressFill.style.width = `${(completedQuestions / QUESTION_COUNT) * 100}%`;
  elements.totalStars.textContent = String(state.totalStars);
  elements.noteKicker.textContent = "Play this note";
  elements.songStrip.hidden = true;
  elements.stepDots.hidden = false;
  renderStepDots(QUESTION_COUNT, state.questionIndex);
  if (elements.noteStars.dataset.earned !== "true") {
    elements.noteStars.textContent = "☆☆☆";
  }
  updateTargetDisplay(currentQuestion);
}

function setListenProgress(active) {
  if (listenFillTimer) {
    window.clearTimeout(listenFillTimer);
    listenFillTimer = null;
  }
  if (!active) {
    elements.listenFill.style.transition = "none";
    elements.listenFill.style.width = "0%";
    return;
  }
  elements.listenFill.style.transition = "none";
  elements.listenFill.style.width = "0%";
  void elements.listenFill.offsetWidth;
  elements.listenFill.style.transition = `width ${RECORDING_DURATION_MS}ms linear`;
  elements.listenFill.style.width = "100%";
}

const TARGET_SAMPLE_RATE = 22050;

function resampleToTarget(samples, sourceRate, targetRate) {
  if (sourceRate === targetRate || samples.length === 0) {
    return samples;
  }
  const newLength = Math.max(1, Math.round((samples.length * targetRate) / sourceRate));
  const result = new Float32Array(newLength);
  const ratio = (samples.length - 1) / Math.max(1, newLength - 1);
  for (let i = 0; i < newLength; i += 1) {
    const pos = i * ratio;
    const left = Math.floor(pos);
    const right = Math.min(samples.length - 1, left + 1);
    const frac = pos - left;
    result[i] = samples[left] * (1 - frac) + samples[right] * frac;
  }
  return result;
}

function encodeMonoWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function recordClip(stream) {
  return new Promise((resolve, reject) => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      reject(new Error("This browser can't record microphone audio. Try Chrome, Edge, Safari, or Firefox."));
      return;
    }

    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const silence = ctx.createGain();
    silence.gain.value = 0;
    const chunks = [];
    let totalSamples = 0;
    let finished = false;

    processor.addEventListener("audioprocess", (event) => {
      if (finished) {
        return;
      }
      const input = event.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(input));
      totalSamples += input.length;
    });

    const stopRecording = () => {
      if (finished) {
        return;
      }
      finished = true;
      processor.disconnect();
      source.disconnect();
      silence.disconnect();
      const sourceRate = ctx.sampleRate;
      ctx.close().catch(() => {});

      if (totalSamples === 0) {
        reject(new Error("No sound was heard. Check your microphone and try again."));
        return;
      }

      const merged = new Float32Array(totalSamples);
      let cursor = 0;
      for (const chunk of chunks) {
        merged.set(chunk, cursor);
        cursor += chunk.length;
      }
      const resampled = resampleToTarget(merged, sourceRate, TARGET_SAMPLE_RATE);
      resolve(encodeMonoWav(resampled, TARGET_SAMPLE_RATE));
    };

    source.connect(processor);
    processor.connect(silence);
    silence.connect(ctx.destination);
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    elements.recordButton.dataset.recording = "true";
    elements.recordLabel.textContent = "Listening...";
    elements.recordHint.textContent = "Play and hold one clear note now.";
    setPipMood("focus");
    setListenProgress(true);
    window.setTimeout(stopRecording, RECORDING_DURATION_MS);
  });
}

async function evaluateRecording(blob) {
  const formData = new FormData();
  const extension = blob.type.includes("wav") ? "wav" : blob.type.includes("ogg") ? "ogg" : "webm";
  formData.append("audio", blob, `pianoodle-note.${extension}`);
  formData.append("target_note", currentTargetNote());

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${API_BASE_URL}/api/evaluate-note`, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = payload && typeof payload.detail === "string"
        ? payload.detail
        : `Server returned ${response.status}.`;
      throw new Error(detail);
    }
    if (!payload || !["correct", "try_again", "incorrect"].includes(payload.result)) {
      throw new Error("Unexpected answer from the practice server.");
    }
    return payload;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function noteNameFromMidi(midi) {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) {
    return null;
  }
  return `${NOTES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

function completeCurrentNote(heardNote) {
  const starsEarned = Math.max(1, 3 - state.attempts);
  state.totalStars += starsEarned;
  state.attempts = 0;
  currentStreak += 1;
  updateStreakDisplay();

  const heardSuffix = heardNote ? ` Heard ${heardNote}.` : "";
  const starWord = starsEarned === 1 ? "star" : "stars";
  const completedLevel = state.questionIndex === QUESTION_COUNT - 1;

  if (completedLevel) {
    state.level += 1;
    state.questionIndex = 0;
    state.questions = makeQuestionSet();
    showFeedback(
      `Level ${state.level - 1} complete!`,
      `You earned ${starsEarned} ${starWord}.${heardSuffix} Ready for the next round?`,
      "congrats",
    );
  } else {
    state.questionIndex += 1;
    const mood = currentStreak >= 3 ? "cool" : "excellent";
    const headline = currentStreak >= 3 ? `${currentStreak} in a row!` : "Spot on!";
    showFeedback(
      headline,
      `+${starsEarned} ${starWord}!${heardSuffix} Next up is ${state.questions[state.questionIndex]}.`,
      mood,
    );
  }

  saveProgress();
  render();
  elements.noteStars.textContent = `${"★".repeat(starsEarned)}${"☆".repeat(3 - starsEarned)}`;
  elements.noteStars.dataset.earned = "true";
  playSoftChime();
}

function playSoftChime() {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const now = ctx.currentTime;
  [659.25, 987.77].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t = now + i * 0.08;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  });
}

function handleResult(result) {
  if (practiceMode === "songs") {
    handleSongResult(result);
    return;
  }

  const heardNote = noteNameFromMidi(result.midi);
  if (result.result === "correct") {
    completeCurrentNote(heardNote);
    return;
  }

  state.attempts += 1;
  currentStreak = 0;
  updateStreakDisplay();
  saveProgress();

  if (result.result === "try_again") {
    showFeedback(
      "Almost! Try once more",
      "I couldn't hear a steady note. Play a little louder near the mic and hold it.",
      "come-on",
    );
  } else {
    flashWrongKey(heardNote);
    const heard = heardNote ? `I heard ${heardNote}. ` : "";
    showFeedback(
      "So close!",
      `${heard}Try finding ${state.questions[state.questionIndex]} — tap “Hear it” anytime.`,
      "oops",
    );
  }
}

async function startPractice() {
  if (isBusy) {
    return;
  }
  if (!isServerReady) {
    showFeedback(
      "Pip is taking a quick nap",
      "Start the Python practice server to listen to your piano notes.",
      "sleepy",
    );
    return;
  }
  isBusy = true;
  elements.recordButton.disabled = true;
  let stream;

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Microphone access needs localhost or HTTPS.");
    }
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    const recording = await recordClip(stream);
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
    setListenProgress(false);
    elements.recordButton.dataset.recording = "false";
    elements.recordLabel.textContent = "Checking...";
    elements.recordHint.textContent = "Listening closely to your note.";
    setPipMood("thinking");
    const result = await evaluateRecording(recording);
    handleResult(result);
  } catch (error) {
    setListenProgress(false);
    elements.recordButton.dataset.recording = "false";
    showFeedback(
      "Let's check the mic",
      error.name === "AbortError"
        ? "The practice server took too long. Give it another try."
        : error.message,
      "surprised",
    );
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setListenProgress(false);
    isBusy = false;
    if (songCompleted) {
      elements.recordButton.dataset.recording = "false";
      elements.recordButton.disabled = true;
      return;
    }
    elements.recordButton.disabled = !isServerReady;
    elements.recordButton.dataset.recording = "false";
    elements.recordLabel.textContent = isServerReady ? "Start playing" : "Server offline";
    elements.recordHint.textContent = isServerReady
      ? "Listens for 2 seconds · or press Space"
      : "Start the local practice backend to listen to notes.";
  }
}

async function checkServer() {
  if (serverCheckInProgress) {
    return;
  }
  serverCheckInProgress = true;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(`${API_BASE_URL}/health`, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}.`);
    }
    const payload = await response.json();
    if (payload.model_loaded !== true) {
      throw new Error("Model loading");
    }
    const justConnected = !isServerReady;
    isServerReady = true;
    setServerStatus("ready", "Ready");
    if (songCompleted) {
      elements.recordButton.disabled = true;
      elements.recordLabel.textContent = "Song complete";
      elements.recordHint.textContent = "Pick another song or play it again!";
    } else if (!isBusy) {
      elements.recordButton.disabled = false;
      elements.recordLabel.textContent = "Start playing";
      elements.recordHint.textContent = "Listens for 2 seconds · or press Space";
    }
    if (justConnected) {
      showFeedback(
        "Ready to make music!",
        "Tap “Start playing” and play the green key on your piano.",
        "happy",
      );
    }
  } catch (_error) {
    const justDisconnected = isServerReady;
    isServerReady = false;
    setServerStatus("error", "Offline");
    if (!isBusy) {
      elements.recordButton.disabled = true;
      elements.recordLabel.textContent = "Server offline";
      elements.recordHint.textContent = "Start the backend to listen · you can still tap keys to hear them!";
    }
    if (justDisconnected || elements.feedbackTitle.textContent === "Your piano is waiting!") {
      showFeedback(
        "Pip is waiting for the mic server",
        "Start the practice backend to check notes. Meanwhile, tap any piano key to hear it!",
        "sleepy",
      );
    }
  } finally {
    window.clearTimeout(timeoutId);
    serverCheckInProgress = false;
  }
}

function currentTargetNote() {
  return practiceMode === "songs"
    ? SONG_NOTES[selectedSongId][songNoteIndex]
    : state.questions[state.questionIndex];
}

function setPracticeMode(mode) {
  practiceMode = mode;
  state.attempts = 0;
  currentStreak = 0;
  updateStreakDisplay();

  const isNotes = mode === "notes";
  elements.noteModeButton.classList.toggle("is-active", isNotes);
  elements.songModeButton.classList.toggle("is-active", !isNotes);
  elements.noteModeButton.setAttribute("aria-pressed", String(isNotes));
  elements.songModeButton.setAttribute("aria-pressed", String(!isNotes));
  elements.songPicker.hidden = isNotes;

  if (isNotes) {
    songCompleted = false;
    elements.songReward.hidden = true;
    elements.notePrompt.hidden = false;
    elements.keyboardFrame.hidden = false;
    render();
    if (isServerReady) {
      elements.recordButton.disabled = false;
      elements.recordLabel.textContent = "Start playing";
      elements.recordHint.textContent = "Listens for 2 seconds · or press Space";
      showFeedback("Let's practice notes!", "Find the highlighted key and play one clear note.", "lets-go");
    }
  } else {
    startSong(selectedSongId);
  }
}

function startSong(songId) {
  selectedSongId = songId;
  elements.songSelect.value = songId;
  songNoteIndex = 0;
  songStars = 0;
  songCompleted = false;
  state.attempts = 0;

  elements.songReward.hidden = true;
  elements.notePrompt.hidden = false;
  elements.keyboardFrame.hidden = false;
  elements.stageTitle.hidden = true;
  elements.stepDots.hidden = true;
  elements.songStrip.hidden = false;
  elements.noteKicker.textContent = "Play next in song";

  const songNotes = SONG_NOTES[songId];
  const target = songNotes[0];
  elements.questionCount.textContent = `1 of ${songNotes.length}`;
  elements.progressTrack.setAttribute("aria-valuemax", String(songNotes.length));
  elements.progressTrack.setAttribute("aria-valuenow", "0");
  elements.progressFill.style.width = "0%";
  renderSongStrip(songId, 0);
  updateTargetDisplay(target);

  elements.noteStars.textContent = "☆☆☆";
  elements.noteStars.dataset.earned = "false";

  if (isServerReady) {
    elements.recordButton.disabled = false;
    elements.recordLabel.textContent = "Start playing";
    elements.recordHint.textContent = "Listens for 2 seconds · or press Space";
  }
  showFeedback(
    `Let's play ${SONG_LABELS[songId]}!`,
    `Start with ${target}. Each right note moves you through the song.`,
    "lets-go",
  );
}

async function saveSongProgress() {
  if (!supabaseClient || !currentUser) {
    return;
  }
  await supabaseClient.from("user_progress").upsert({
    user_id: currentUser.id,
    song_id: selectedSongId,
    completed_notes: songNoteIndex,
    stars: songStars,
    last_played_at: new Date().toISOString(),
  }, { onConflict: "user_id,song_id" });
}

function handleSongResult(result) {
  const target = currentTargetNote();
  const heardNote = noteNameFromMidi(result.midi);

  if (result.result === "correct") {
    songStars = Math.max(1, 3 - state.attempts);
    state.attempts = 0;
    songNoteIndex += 1;
    currentStreak += 1;
    updateStreakDisplay();
    const songLength = SONG_NOTES[selectedSongId].length;

    state.totalStars += songStars;
    saveProgress();
    saveSongProgress();
    elements.totalStars.textContent = String(state.totalStars);

    if (songNoteIndex >= songLength) {
      elements.progressTrack.setAttribute("aria-valuenow", String(songLength));
      elements.progressFill.style.width = "100%";
      renderSongStrip(selectedSongId, songLength);
      showSongReward();
      showFeedback("You finished the song!", "Every single note sounded wonderful!", "congrats");
      elements.noteStars.textContent = "★★★";
      elements.noteStars.dataset.earned = "true";
      playRewardSound();
      return;
    }

    const nextTarget = currentTargetNote();
    elements.questionCount.textContent = `${songNoteIndex + 1} of ${songLength}`;
    elements.noteKicker.textContent = `Note ${songNoteIndex + 1} of ${songLength}`;
    elements.progressTrack.setAttribute("aria-valuenow", String(songNoteIndex));
    elements.progressFill.style.width = `${(songNoteIndex / songLength) * 100}%`;
    renderSongStrip(selectedSongId, songNoteIndex);
    updateTargetDisplay(nextTarget);
    elements.noteStars.textContent = `${"★".repeat(songStars)}${"☆".repeat(3 - songStars)}`;
    elements.noteStars.dataset.earned = "true";
    showFeedback(
      "Nice! Keep going!",
      `Next note is ${nextTarget}. Getting ready to listen…`,
      currentStreak >= 3 ? "cool" : "excellent",
    );
    playSoftChime();
    window.setTimeout(() => {
      if (practiceMode === "songs" && isServerReady && !isBusy && !songCompleted) {
        startPractice();
      }
    }, 850);
    return;
  }

  state.attempts += 1;
  currentStreak = 0;
  updateStreakDisplay();
  if (result.result === "try_again") {
    showFeedback("Try once more!", `Hold ${target} steady near your microphone.`, "come-on");
  } else {
    flashWrongKey(heardNote);
    showFeedback(
      "Almost there!",
      `Try playing ${target} next — tap “Hear it” if you need a clue.`,
      "oops",
    );
  }
}

function showSongReward() {
  songCompleted = true;
  elements.notePrompt.hidden = true;
  elements.keyboardFrame.hidden = true;
  elements.songReward.hidden = false;
  elements.rewardMessage.textContent =
    `You played all ${SONG_NOTES[selectedSongId].length} notes of ${SONG_LABELS[selectedSongId]}!`;
  elements.recordButton.disabled = true;
  elements.recordLabel.textContent = "Song complete";
  elements.recordHint.textContent = "Play again or try the next song!";
}

function playRewardSound() {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((frequency, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + index * 0.11;
    osc.type = "triangle";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  });
}

function initSupabase() {
  const config = window.PIANOODLE_SUPABASE_CONFIG;
  if (!config || !window.supabase || config.url.includes("YOUR-PROJECT")) {
    elements.accountButton.textContent = "Sign in";
    return;
  }
  supabaseClient = window.supabase.createClient(config.url, config.anonKey);
  supabaseClient.auth.getSession().then(({ data }) => setCurrentUser(data.session?.user || null));
  supabaseClient.auth.onAuthStateChange((_event, session) => setCurrentUser(session?.user || null));
}

function setCurrentUser(user) {
  currentUser = user;
  elements.accountButton.textContent = user
    ? user.user_metadata?.display_name || user.email?.split("@")[0] || "Account"
    : "Sign in";
  elements.progressNote.textContent = user ? "Synced to your account" : "Saved on this device";
  if (user) {
    elements.authModal.hidden = true;
    loadSongProgress();
  }
}

async function loadSongProgress() {
  if (!supabaseClient || !currentUser) {
    return;
  }
  const { data, error } = await supabaseClient
    .from("user_progress")
    .select("song_id, completed_notes, stars")
    .eq("user_id", currentUser.id)
    .order("last_played_at", { ascending: false })
    .limit(1);
  if (error || !data || data.length === 0) {
    return;
  }
  const progress = data[0];
  if (!SONG_NOTES[progress.song_id]) {
    return;
  }
  selectedSongId = progress.song_id;
  elements.songSelect.value = selectedSongId;
  songNoteIndex = Math.min(progress.completed_notes, SONG_NOTES[selectedSongId].length);
  if (practiceMode === "songs") {
    if (songNoteIndex >= SONG_NOTES[selectedSongId].length) {
      startSong(selectedSongId);
    } else {
      const target = currentTargetNote();
      elements.questionCount.textContent = `${songNoteIndex + 1} of ${SONG_NOTES[selectedSongId].length}`;
      elements.progressTrack.setAttribute("aria-valuenow", String(songNoteIndex));
      elements.progressFill.style.width = `${(songNoteIndex / SONG_NOTES[selectedSongId].length) * 100}%`;
      renderSongStrip(selectedSongId, songNoteIndex);
      updateTargetDisplay(target);
    }
  }
}

async function signIn(email, password) {
  if (!supabaseClient) {
    throw new Error("Supabase is not configured. Add frontend/supabase-config.js.");
  }
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) {
    throw error;
  }
}

async function signUp(email, password) {
  if (!supabaseClient) {
    throw new Error("Supabase is not configured. Add frontend/supabase-config.js.");
  }
  const { error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: elements.authName.value.trim() },
    },
  });
  if (error) {
    throw error;
  }
  elements.authError.textContent = "Account created! You can now save your progress.";
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  elements.loginTab.classList.toggle("is-active", !isSignup);
  elements.signupTab.classList.toggle("is-active", isSignup);
  elements.loginTab.setAttribute("aria-selected", String(!isSignup));
  elements.signupTab.setAttribute("aria-selected", String(isSignup));
  elements.authNameField.hidden = !isSignup;
  elements.authConfirmField.hidden = !isSignup;
  elements.authName.required = isSignup;
  elements.authConfirmPassword.required = isSignup;
  elements.authPassword.autocomplete = isSignup ? "new-password" : "current-password";
  elements.authTitle.textContent = isSignup ? "Create your account" : "Welcome back";
  elements.authSubtitle.textContent = isSignup
    ? "Save your stars and song progress across devices."
    : "Sign in to keep your stars and songs synced.";
  elements.authSubmit.textContent = isSignup ? "Create account" : "Log in";
  elements.authFootnote.innerHTML = isSignup
    ? 'Already have an account? <button type="button">Log in</button>'
    : 'New here? <button type="button">Create an account</button>';
  elements.authFootnote.querySelector("button").addEventListener("click", () => {
    setAuthMode(isSignup ? "login" : "signup");
  });
  elements.authError.textContent = "";
}

function openSettings() {
  if (!currentUser) {
    return;
  }
  elements.settingsName.value =
    currentUser.user_metadata?.display_name || currentUser.email?.split("@")[0] || "";
  elements.settingsEmail.value = currentUser.email || "";
  elements.settingsPassword.value = "";
  elements.settingsStatus.textContent = "";
  elements.settingsModal.hidden = false;
  elements.settingsName.focus();
}

function closeModals() {
  elements.authModal.hidden = true;
  elements.settingsModal.hidden = true;
  elements.authError.textContent = "";
}

/* ---------- Event Wiring ---------- */

elements.hearButton.addEventListener("click", () => {
  const target = currentTargetNote();
  playPianoTone(target);
  animateKeyPress(target);
  elements.hearButton.classList.add("is-playing");
  window.setTimeout(() => elements.hearButton.classList.remove("is-playing"), 260);
});

elements.retryServerButton.addEventListener("click", () => {
  setServerStatus("checking", "Checking");
  checkServer();
});

elements.accountButton.addEventListener("click", () => {
  if (currentUser) {
    openSettings();
  } else {
    setAuthMode("login");
    elements.authModal.hidden = false;
    elements.authEmail.focus();
  }
});

elements.authClose.addEventListener("click", closeModals);
elements.settingsClose.addEventListener("click", closeModals);

[elements.authModal, elements.settingsModal].forEach((backdrop) => {
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      closeModals();
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModals();
    return;
  }
  const tag = event.target.tagName;
  if (event.code === "Space" && tag !== "INPUT" && tag !== "SELECT" && tag !== "TEXTAREA" && tag !== "BUTTON") {
    if (!elements.recordButton.disabled && elements.authModal.hidden && elements.settingsModal.hidden) {
      event.preventDefault();
      startPractice();
    }
  }
});

elements.loginTab.addEventListener("click", () => setAuthMode("login"));
elements.signupTab.addEventListener("click", () => setAuthMode("signup"));
elements.authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  elements.authError.textContent = "";
  elements.authSubmit.disabled = true;
  try {
    if (authMode === "signup") {
      if (!elements.authName.value.trim()) {
        throw new Error("Please enter a display name.");
      }
      if (elements.authPassword.value !== elements.authConfirmPassword.value) {
        throw new Error("Passwords do not match.");
      }
      await signUp(elements.authEmail.value, elements.authPassword.value);
    } else {
      await signIn(elements.authEmail.value, elements.authPassword.value);
    }
  } catch (error) {
    elements.authError.textContent = error.message || "Could not sign in.";
  } finally {
    elements.authSubmit.disabled = false;
  }
});

elements.noteModeButton.addEventListener("click", () => setPracticeMode("notes"));
elements.songModeButton.addEventListener("click", () => setPracticeMode("songs"));
elements.songSelect.addEventListener("change", () => startSong(elements.songSelect.value));
elements.startSongButton.addEventListener("click", () => startSong(elements.songSelect.value));
elements.playSongAgainButton.addEventListener("click", () => startSong(selectedSongId));
elements.chooseSongButton.addEventListener("click", () => {
  const nextIndex = (SONG_ORDER.indexOf(selectedSongId) + 1) % SONG_ORDER.length;
  startSong(SONG_ORDER[nextIndex]);
});

elements.signoutButton.addEventListener("click", async () => {
  if (!supabaseClient) {
    return;
  }
  await supabaseClient.auth.signOut();
  elements.settingsModal.hidden = true;
  setCurrentUser(null);
});

elements.settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient || !currentUser) {
    return;
  }
  elements.settingsStatus.textContent = "Saving...";
  const updates = {
    data: {
      display_name: elements.settingsName.value.trim(),
    },
  };
  if (elements.settingsEmail.value.trim() !== currentUser.email) {
    updates.email = elements.settingsEmail.value.trim();
  }
  if (elements.settingsPassword.value) {
    updates.password = elements.settingsPassword.value;
  }
  const { data, error } = await supabaseClient.auth.updateUser(updates);
  if (error) {
    elements.settingsStatus.textContent = error.message || "Could not save changes.";
    return;
  }
  if (data?.user) {
    setCurrentUser(data.user);
  }
  elements.settingsPassword.value = "";
  elements.settingsStatus.textContent = updates.email
    ? "Saved! Check your email if confirmation is needed."
    : "Your profile was saved.";
});

elements.recordButton.addEventListener("click", startPractice);

preloadPipMoods();
setPipMood("happy");
initSupabase();
render();
checkServer();
window.setInterval(checkServer, 5000);
