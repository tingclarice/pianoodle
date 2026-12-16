"use strict";

const API_BASE_URL = "http://127.0.0.1:8000";
const STORAGE_KEY = "pianoodle.practice.v1";
const RECORDING_DURATION_MS = 2200;
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const QUESTION_COUNT = 10;

const elements = {
  connection: document.querySelector("#connection-status"),
  connectionLabel: document.querySelector("#connection-label"),
  level: document.querySelector("#level-number"),
  questionCount: document.querySelector("#question-count"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.querySelector("#progress-fill"),
  targetNote: document.querySelector("#target-note"),
  keyboard: document.querySelector("#keyboard"),
  recordButton: document.querySelector("#record-button"),
  recordLabel: document.querySelector("#record-label"),
  recordHint: document.querySelector("#record-hint"),
  progressNote: document.querySelector(".progress-note"),
  feedbackTitle: document.querySelector("#feedback-title"),
  feedbackMessage: document.querySelector("#feedback-message"),
  noteStars: document.querySelector("#note-stars"),
  totalStars: document.querySelector("#total-stars"),
};

const state = loadProgress();
let isBusy = false;
let isServerReady = false;
let serverCheckInProgress = false;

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

    showFeedback("Fresh page, fresh music!", "Your saved practice didn't look right, so we started a new round.");
    return initialProgress();
  } catch (error) {
    showFeedback("Welcome, musician!", "Progress could not be loaded from this browser. You can still play this round.");
    return initialProgress();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    elements.progressNote.textContent = "Practice works, but this browser couldn't save your progress.";
    return false;
  }
}

function showFeedback(title, message) {
  elements.feedbackTitle.textContent = title;
  elements.feedbackMessage.textContent = message;
}

function setServerStatus(status, message) {
  elements.connection.dataset.state = status;
  elements.connectionLabel.textContent = message;
}

function renderKeyboard(targetNote) {
  const target = targetNote.slice(0, -1);
  const whiteNotes = ["C", "D", "E", "F", "G", "A", "B"];
  const blackNotes = [
    { note: "C#", after: "C" },
    { note: "D#", after: "D" },
    { note: "F#", after: "F" },
    { note: "G#", after: "G" },
    { note: "A#", after: "A" },
  ];

  elements.keyboard.replaceChildren();
  for (let octave = 4; octave <= 5; octave += 1) {
    for (const note of whiteNotes) {
      const key = document.createElement("span");
      key.className = `key-white${target === note && Number(targetNote.slice(-1)) === octave ? " is-target" : ""}`;
      key.setAttribute("aria-hidden", "true");
      key.innerHTML = `<span>${note}</span>`;
      elements.keyboard.append(key);
    }
  }

  const whiteKeyCount = whiteNotes.length * 2;
  for (let octave = 0; octave < 2; octave += 1) {
    for (const blackNote of blackNotes) {
      const key = document.createElement("span");
      const afterIndex = whiteNotes.indexOf(blackNote.after);
      const absoluteIndex = octave * whiteNotes.length + afterIndex;
      const left = ((absoluteIndex + 0.72) / whiteKeyCount) * 100;
      const isTarget = target === blackNote.note && Number(targetNote.slice(-1)) === octave + 4;
      key.className = `key-black${isTarget ? " is-target" : ""}`;
      key.style.left = `${left}%`;
      key.setAttribute("aria-hidden", "true");
      elements.keyboard.append(key);
    }
  }
}

function render() {
  const currentQuestion = state.questions[state.questionIndex];
  const completedQuestions = state.questionIndex;
  elements.level.textContent = String(state.level);
  elements.questionCount.textContent = `Note ${state.questionIndex + 1} of ${QUESTION_COUNT}`;
  elements.progressTrack.setAttribute("aria-valuenow", String(completedQuestions));
  elements.progressFill.style.width = `${(completedQuestions / QUESTION_COUNT) * 100}%`;
  elements.targetNote.textContent = currentQuestion;
  elements.totalStars.textContent = String(state.totalStars);
  if (!elements.noteStars.dataset.earned) {
    elements.noteStars.textContent = "☆☆☆";
  }
  renderKeyboard(currentQuestion);
}

function getRecorderOptions() {
  const supportedTypes = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ];
  const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported(type));
  return mimeType ? { mimeType } : undefined;
}

function recordClip(stream) {
  return new Promise((resolve, reject) => {
    let recorder;
    const chunks = [];

    try {
      recorder = new MediaRecorder(stream, getRecorderOptions());
    } catch (error) {
      reject(new Error("This browser can't record microphone audio. Try a current version of Chrome, Edge, or Firefox."));
      return;
    }

    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    });
    recorder.addEventListener("error", () => reject(new Error("The microphone recording stopped unexpectedly.")), { once: true });
    recorder.addEventListener("stop", () => {
      if (chunks.length === 0) {
        reject(new Error("No sound was recorded. Check your microphone and try again."));
        return;
      }
      resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    }, { once: true });

    recorder.start();
    elements.recordButton.dataset.recording = "true";
    elements.recordLabel.textContent = "Listening...";
    elements.recordHint.textContent = "Play one note now...";
    window.setTimeout(() => {
      if (recorder.state === "recording") {
        recorder.stop();
      }
    }, RECORDING_DURATION_MS);
  });
}

async function evaluateRecording(blob) {
  const formData = new FormData();
  const extension = blob.type.includes("ogg") ? "ogg" : "webm";
  formData.append("audio", blob, `pianoodle-note.${extension}`);
  formData.append("target_note", state.questions[state.questionIndex]);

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
      const detail = payload && typeof payload.detail === "string" ? payload.detail : `Server returned ${response.status}.`;
      throw new Error(detail);
    }
    if (!payload || !["correct", "try_again", "incorrect"].includes(payload.result)) {
      throw new Error("The practice server returned an unexpected response.");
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

function completeCurrentNote() {
  const starsEarned = Math.max(1, 3 - state.attempts);
  state.totalStars += starsEarned;
  state.attempts = 0;

  const completedLevel = state.questionIndex === QUESTION_COUNT - 1;
  if (completedLevel) {
    state.level += 1;
    state.questionIndex = 0;
    state.questions = makeQuestionSet();
    showFeedback("A whole level complete!", `You earned ${starsEarned} ${starsEarned === 1 ? "star" : "stars"}. Your next music adventure is ready!`);
  } else {
    state.questionIndex += 1;
    showFeedback("Beautiful playing!", `You earned ${starsEarned} ${starsEarned === 1 ? "star" : "stars"}. Let's try the next note!`);
  }

  saveProgress();
  render();
  elements.noteStars.textContent = `${"★".repeat(starsEarned)}${"☆".repeat(3 - starsEarned)}`;
  elements.noteStars.dataset.earned = "true";
}

function handleResult(result) {
  const heardNote = noteNameFromMidi(result.midi);
  if (result.result === "correct") {
    completeCurrentNote();
    if (heardNote) {
      elements.feedbackMessage.textContent += ` I heard ${heardNote}.`;
    }
    return;
  }

  state.attempts += 1;
  saveProgress();
  if (result.result === "try_again") {
    showFeedback("Let's try that once more!", "I couldn't hear a clear note yet. Try playing it a little louder and holding it steady.");
  } else {
    const heard = heardNote ? ` I heard ${heardNote}.` : "";
    showFeedback("Good practice!", `That sounded different from ${state.questions[state.questionIndex]}. Give it another try when you're ready.${heard}`);
  }
}

async function startPractice() {
  if (isBusy) {
    return;
  }
  if (!isServerReady) {
    showFeedback(
      "Let's connect first!",
      "Start the Python practice backend at 127.0.0.1:8000. This page needs it to listen to your note.",
    );
    return;
  }
  isBusy = true;
  elements.recordButton.disabled = true;
  let stream;

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Microphone access needs a secure page. Open this app at localhost, not as a file.");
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
    elements.recordButton.dataset.recording = "false";
    elements.recordLabel.textContent = "Checking your note...";
    elements.recordHint.textContent = "Sending your note to the local practice server...";
    const result = await evaluateRecording(recording);
    handleResult(result);
  } catch (error) {
    elements.recordButton.dataset.recording = "false";
    showFeedback("Let's get set up!", error.name === "AbortError"
      ? "The practice server took too long to answer. Check that the backend is running, then try again."
      : error.message);
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    isBusy = false;
    elements.recordButton.disabled = !isServerReady;
    elements.recordButton.dataset.recording = "false";
    elements.recordLabel.textContent = isServerReady ? "Start playing" : "Waiting for server...";
    elements.recordHint.textContent = isServerReady
      ? "We'll listen for a couple of seconds."
      : "Start the backend at 127.0.0.1:8000.";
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
      throw new Error("The pitch model has not loaded yet.");
    }
    const justConnected = !isServerReady;
    isServerReady = true;
    setServerStatus("ready", "Practice server ready");
    elements.recordButton.disabled = isBusy;
    elements.recordLabel.textContent = isBusy ? elements.recordLabel.textContent : "Start playing";
    elements.recordHint.textContent = isBusy
      ? elements.recordHint.textContent
      : "We'll listen for a couple of seconds.";
    if (justConnected) {
      showFeedback("Ready to play!", "The practice server is connected. Play your note near this device's microphone.");
    }
  } catch (error) {
    const justDisconnected = isServerReady;
    isServerReady = false;
    setServerStatus("error", "Backend offline");
    elements.recordButton.disabled = true;
    elements.recordLabel.textContent = "Waiting for server...";
    elements.recordHint.textContent = "Start the backend at 127.0.0.1:8000.";
    if (justDisconnected || elements.feedbackTitle.textContent !== "Connect the practice server") {
      showFeedback(
        "Connect the practice server",
        "The game needs the Python backend running at 127.0.0.1:8000 before it can check notes.",
      );
    }
  } finally {
    window.clearTimeout(timeoutId);
    serverCheckInProgress = false;
  }
}

elements.recordButton.addEventListener("click", startPractice);
render();
checkServer();
window.setInterval(checkServer, 5000);
