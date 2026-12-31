"use strict";

const API_BASE_URL = (window.PIANOODLE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const STORAGE_KEY = "pianoodle.practice.v1";
const NOTATION_STORAGE_KEY = "pianoodle.notation.v1";
const PIANO_LABELS_STORAGE_KEY = "pianoodle.pianoLabels.v1";
const BLIND_KEY_STORAGE_KEY = "pianoodle.blindKey.v1";
const OCTAVE_RANGE_STORAGE_KEY = "pianoodle.octaveRange.v1";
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
const NOTE_TO_NUMBER = {
  C: "1",
  "C#": "#1",
  D: "2",
  "D#": "#2",
  E: "3",
  F: "4",
  "F#": "#4",
  G: "5",
  "G#": "#5",
  A: "6",
  "A#": "#6",
  B: "7",
};
const QUESTION_COUNT = 10;
const LEVELS = [
  { level: 1, title: "Level 1", subtitle: "C4 to G4 white keys", notes: ["C4", "D4", "E4", "F4", "G4"] },
  { level: 2, title: "Level 2", subtitle: "Octave 4 white keys", notes: ["C4", "D4", "E4", "F4", "G4", "A4", "B4"] },
  { level: 3, title: "Level 3", subtitle: "All white keys", notes: [...WHITE_NOTES.map((n) => `${n}4`), ...WHITE_NOTES.map((n) => `${n}5`)] },
  { level: 4, title: "Level 4", subtitle: "Octave 4 with sharps", notes: NOTES.map((n) => `${n}4`) },
  { level: 5, title: "Level 5", subtitle: "Full keyboard", notes: [...NOTES.map((n) => `${n}4`), ...NOTES.map((n) => `${n}5`)] },
];
const SONG_ORDER = ["twinkle-twinkle", "mary-lamb", "ode-to-joy"];
const SONGS = {
  "twinkle-twinkle": {
    label: "Twinkle, Twinkle, Little Star",
    parts: [
      { label: "Part 1", lyric: "Twinkle, twinkle, little star", start: 0, end: 6 },
      { label: "Part 2", lyric: "How I wonder what you are", start: 7, end: 13 },
      { label: "Part 3", lyric: "Up above the world so high", start: 14, end: 20 },
      { label: "Part 4", lyric: "Like a diamond in the sky", start: 21, end: 27 },
      { label: "Part 5", lyric: "Twinkle, twinkle, little star", start: 28, end: 34 },
      { label: "Part 6", lyric: "How I wonder what you are", start: 35, end: 41 },
    ],
    notes: [
      { note: "C4", lyric: "Twin-" },
      { note: "C4", lyric: "kle" },
      { note: "G4", lyric: "twin-" },
      { note: "G4", lyric: "kle" },
      { note: "A4", lyric: "lit-" },
      { note: "A4", lyric: "tle" },
      { note: "G4", lyric: "star" },
      { note: "F4", lyric: "How" },
      { note: "F4", lyric: "I" },
      { note: "E4", lyric: "won-" },
      { note: "E4", lyric: "der" },
      { note: "D4", lyric: "what" },
      { note: "D4", lyric: "you" },
      { note: "C4", lyric: "are" },
      { note: "G4", lyric: "Up" },
      { note: "G4", lyric: "a-" },
      { note: "F4", lyric: "bove" },
      { note: "F4", lyric: "the" },
      { note: "E4", lyric: "world" },
      { note: "E4", lyric: "so" },
      { note: "D4", lyric: "high" },
      { note: "G4", lyric: "Like" },
      { note: "G4", lyric: "a" },
      { note: "F4", lyric: "dia-" },
      { note: "F4", lyric: "mond" },
      { note: "E4", lyric: "in" },
      { note: "E4", lyric: "the" },
      { note: "D4", lyric: "sky" },
      { note: "C4", lyric: "Twin-" },
      { note: "C4", lyric: "kle" },
      { note: "G4", lyric: "twin-" },
      { note: "G4", lyric: "kle" },
      { note: "A4", lyric: "lit-" },
      { note: "A4", lyric: "tle" },
      { note: "G4", lyric: "star" },
      { note: "F4", lyric: "How" },
      { note: "F4", lyric: "I" },
      { note: "E4", lyric: "won-" },
      { note: "E4", lyric: "der" },
      { note: "D4", lyric: "what" },
      { note: "D4", lyric: "you" },
      { note: "C4", lyric: "are" },
    ],
  },
  "mary-lamb": {
    label: "Mary Had a Little Lamb",
    parts: [
      { label: "Part 1", lyric: "Mary had a little lamb", start: 0, end: 6 },
      { label: "Part 2", lyric: "Little lamb, little lamb", start: 7, end: 12 },
      { label: "Part 3", lyric: "Mary had a little lamb", start: 13, end: 19 },
      { label: "Part 4", lyric: "Its fleece was white as snow", start: 20, end: 25 },
    ],
    notes: [
      { note: "E4", lyric: "Ma-" },
      { note: "D4", lyric: "ry" },
      { note: "C4", lyric: "had" },
      { note: "D4", lyric: "a" },
      { note: "E4", lyric: "lit-" },
      { note: "E4", lyric: "tle" },
      { note: "E4", lyric: "lamb" },
      { note: "D4", lyric: "Lit-" },
      { note: "D4", lyric: "tle" },
      { note: "D4", lyric: "lamb," },
      { note: "E4", lyric: "lit-" },
      { note: "G4", lyric: "tle" },
      { note: "G4", lyric: "lamb" },
      { note: "E4", lyric: "Ma-" },
      { note: "D4", lyric: "ry" },
      { note: "C4", lyric: "had" },
      { note: "D4", lyric: "a" },
      { note: "E4", lyric: "lit-" },
      { note: "E4", lyric: "tle" },
      { note: "E4", lyric: "lamb" },
      { note: "E4", lyric: "Its" },
      { note: "D4", lyric: "fleece" },
      { note: "D4", lyric: "was" },
      { note: "E4", lyric: "white" },
      { note: "D4", lyric: "as" },
      { note: "C4", lyric: "snow" },
    ],
  },
  "ode-to-joy": {
    label: "Ode to Joy",
    parts: [
      { label: "Part 1", lyric: "Joyful, joyful, we adore Thee", start: 0, end: 7 },
      { label: "Part 2", lyric: "God of glory, Lord of love", start: 8, end: 14 },
      { label: "Part 3", lyric: "Hearts unfold like flow'rs before Thee", start: 15, end: 22 },
      { label: "Part 4", lyric: "Op'ning to the sun above", start: 23, end: 29 },
    ],
    notes: [
      { note: "E4", lyric: "Joy-" },
      { note: "E4", lyric: "ful," },
      { note: "F4", lyric: "joy-" },
      { note: "G4", lyric: "ful," },
      { note: "G4", lyric: "we" },
      { note: "F4", lyric: "a-" },
      { note: "E4", lyric: "dore" },
      { note: "D4", lyric: "Thee" },
      { note: "C4", lyric: "God" },
      { note: "C4", lyric: "of" },
      { note: "D4", lyric: "glo-" },
      { note: "E4", lyric: "ry," },
      { note: "E4", lyric: "Lord" },
      { note: "D4", lyric: "of" },
      { note: "D4", lyric: "love" },
      { note: "E4", lyric: "Hearts" },
      { note: "E4", lyric: "un-" },
      { note: "F4", lyric: "fold" },
      { note: "G4", lyric: "like" },
      { note: "G4", lyric: "flow'rs" },
      { note: "F4", lyric: "be-" },
      { note: "E4", lyric: "fore" },
      { note: "D4", lyric: "Thee" },
      { note: "C4", lyric: "O-" },
      { note: "C4", lyric: "p'ning" },
      { note: "D4", lyric: "to" },
      { note: "E4", lyric: "the" },
      { note: "D4", lyric: "sun" },
      { note: "C4", lyric: "a-" },
      { note: "C4", lyric: "bove" },
    ],
  },
};

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (_error) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, String(value));
    return true;
  } catch (_error) {
    return false;
  }
}

function loadAllowedSetting(key, allowed, fallback) {
  const saved = readStorage(key);
  return allowed.includes(saved) ? saved : fallback;
}

function loadBooleanSetting(key, fallback) {
  const saved = readStorage(key);
  if (saved === "true") {
    return true;
  }
  if (saved === "false") {
    return false;
  }
  return fallback;
}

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
};

let practiceMode = "notes";
let notationMode = loadAllowedSetting(NOTATION_STORAGE_KEY, ["letter", "number", "both"], "both");
let showPianoLabels = loadBooleanSetting(PIANO_LABELS_STORAGE_KEY, true);
let hideTargetKey = loadBooleanSetting(BLIND_KEY_STORAGE_KEY, false);
let octaveRange = loadAllowedSetting(OCTAVE_RANGE_STORAGE_KEY, ["4", "4-5"], "4-5");
let selectedSongId = "twinkle-twinkle";
let songNoteIndex = 0;
let songLoopEnabled = false;
let songStars = 0;
let currentStreak = 0;
const recentAttempts = [];
let sessionTotalAttempts = 0;
let sessionCorrectCount = 0;
let phrasePreviewTimer = null;
let phrasePreviewIndex = null;
let supabaseClient = null;
let currentUser = null;
let songCompleted = false;
let notesGraduated = false;
let authMode = "login";
let audioCtx = null;
let wrongKeyTimeout = null;
let celebrationTimer = null;
let currentPipMood = "";

const elements = {
  connection: document.querySelector("#connection-status"),
  connectionLabel: document.querySelector("#connection-label"),
  optionsMenu: document.querySelector("#options-menu"),
  optionsButton: document.querySelector("#options-button"),
  optionsPopover: document.querySelector("#options-popover"),
  optionsClose: document.querySelector("#options-close"),
  stageTitle: document.querySelector("#stage-title"),
  level: document.querySelector("#level-number"),
  levelChooserButton: document.querySelector("#level-chooser-button"),
  levelPopover: document.querySelector("#level-popover"),
  questionCount: document.querySelector("#question-count"),
  notationButtons: document.querySelectorAll(".notation-tab"),
  stepDots: document.querySelector("#step-dots"),
  songControls: document.querySelector("#song-controls"),
  prevPartButton: document.querySelector("#prev-part-button"),
  nextPartButton: document.querySelector("#next-part-button"),
  partMenu: document.querySelector("#part-menu"),
  partChooserButton: document.querySelector("#part-chooser-button"),
  partIndexBadge: document.querySelector("#part-index-badge"),
  partLyricLabel: document.querySelector("#part-lyric-label"),
  partProgressBar: document.querySelector("#part-progress-bar"),
  partPopover: document.querySelector("#part-popover"),
  playPhraseButton: document.querySelector("#play-phrase-button"),
  playPhraseIcon: document.querySelector("#play-phrase-icon"),
  playPhraseLabel: document.querySelector("#play-phrase-label"),
  songLoopButton: document.querySelector("#song-loop-button"),
  songLoopLabel: document.querySelector("#song-loop-label"),
  progressTrack: document.querySelector(".progress-track"),
  notePrompt: document.querySelector("#note-prompt"),
  noteHeroRow: document.querySelector(".note-hero-row"),
  staffBaseLayer: document.querySelector("#staff-base-layer"),
  staffNoteLayer: document.querySelector("#staff-note-layer"),
  phraseStaffWrap: document.querySelector("#phrase-staff-wrap"),
  phraseStaffSvg: document.querySelector("#phrase-staff-svg"),
  targetNote: document.querySelector("#target-note"),
  hearButton: document.querySelector("#hear-button"),
  togglePianoLabels: document.querySelector("#toggle-piano-labels"),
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
  attemptLog: document.querySelector("#attempt-log"),
  statAccuracy: document.querySelector("#stat-accuracy"),
  statStreak: document.querySelector("#stat-streak"),
  statHits: document.querySelector("#stat-hits"),
  toggleBlindKey: document.querySelector("#toggle-blind-key"),
  toggleOctaveRange: document.querySelector("#toggle-octave-range"),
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
  authFootnoteText: document.querySelector("#auth-footnote-text"),
  authFootnoteButton: document.querySelector("#auth-footnote-button"),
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
  songHeading: document.querySelector("#song-heading"),
  songbookMenu: document.querySelector("#songbook-menu"),
  songChooserButton: document.querySelector("#song-chooser-button"),
  songbookPopover: document.querySelector("#songbook-popover"),
  startSongButton: document.querySelector("#start-song-button"),
  songReward: document.querySelector("#song-reward"),
  rewardTitle: document.querySelector("#reward-title"),
  rewardMessage: document.querySelector("#reward-message"),
  playSongAgainButton: document.querySelector("#play-song-again-button"),
  chooseSongButton: document.querySelector("#choose-song-button"),
};

const POPOVERS = {
  options: { menu: elements.optionsMenu, trigger: elements.optionsButton, panel: elements.optionsPopover },
  level: { menu: elements.stageTitle, trigger: elements.levelChooserButton, panel: elements.levelPopover },
  songbook: { menu: elements.songbookMenu, trigger: elements.songChooserButton, panel: elements.songbookPopover },
  part: { menu: elements.partMenu, trigger: elements.partChooserButton, panel: elements.partPopover },
};

const state = loadProgress();
let isBusy = false;
let isServerReady = false;
let serverCheckInProgress = false;
let autoListenTimer = null;

function clearAutoListen() {
  if (autoListenTimer !== null) {
    window.clearTimeout(autoListenTimer);
    autoListenTimer = null;
  }
}

function scheduleAutoListen(expectedMode) {
  clearAutoListen();
  autoListenTimer = window.setTimeout(() => {
    autoListenTimer = null;
    const modalsClosed = elements.authModal.hidden && elements.settingsModal.hidden;
    if (
      practiceMode === expectedMode &&
      isServerReady &&
      !isBusy &&
      !songCompleted &&
      !notesGraduated &&
      modalsClosed &&
      !hasOpenPopover()
    ) {
      startPractice();
    }
  }, 850);
}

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

function triggerCelebration() {
  if (celebrationTimer !== null) {
    window.clearTimeout(celebrationTimer);
    celebrationTimer = null;
  }
  [elements.pipStage, elements.noteStars].forEach((el) => {
    if (!el) {
      return;
    }
    el.classList.remove("is-celebrating");
    void el.offsetWidth;
    el.classList.add("is-celebrating");
  });
  celebrationTimer = window.setTimeout(() => {
    [elements.pipStage, elements.noteStars].forEach((el) => {
      if (el) {
        el.classList.remove("is-celebrating");
      }
    });
    celebrationTimer = null;
  }, 560);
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
  const parts = parseNoteParts(noteName);
  if (!parts) {
    return null;
  }
  const semitone = NOTES.indexOf(parts.pitch);
  if (semitone < 0) {
    return null;
  }
  const midi = (parts.octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseNoteParts(noteName) {
  const match = /^([A-G])(#?)(\d)$/.exec(noteName);
  if (!match) {
    return null;
  }
  const [, letter, accidental, octaveStr] = match;
  const pitch = `${letter}${accidental}`;
  const octave = Number(octaveStr);
  const numberPlain = NOTE_TO_NUMBER[pitch] || "";
  const numDigit = numberPlain.replace("#", "");
  return {
    full: noteName,
    pitch,
    letter,
    isSharp: accidental === "#",
    octave,
    numDigit,
    numberPlain,
  };
}

function createNumberBadge(noteName) {
  const parts = parseNoteParts(noteName);
  const wrapper = document.createElement("span");
  wrapper.className = "num-notation";
  if (!parts) {
    wrapper.textContent = noteName;
    return wrapper;
  }
  if (parts.isSharp) {
    const sharp = document.createElement("span");
    sharp.className = "num-sharp";
    sharp.textContent = "#";
    wrapper.append(sharp);
  }
  const digit = document.createElement("span");
  digit.className = `num-digit${parts.octave >= 5 ? " is-high" : ""}`;
  digit.textContent = parts.numDigit;
  wrapper.append(digit);
  return wrapper;
}

function formatNotePlain(noteName) {
  const parts = parseNoteParts(noteName);
  if (!parts) {
    return noteName;
  }
  const highSuffix = parts.octave >= 5 ? " (high)" : "";
  if (notationMode === "letter") {
    return noteName;
  }
  if (notationMode === "number") {
    return `${parts.numberPlain}${highSuffix}`;
  }
  return `${noteName} (${parts.numberPlain}${highSuffix})`;
}

function syncNotationButtons() {
  elements.notationButtons.forEach((button) => {
    const active = button.dataset.notation === notationMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function renderSessionPanel() {
  if (elements.statAccuracy) {
    elements.statAccuracy.textContent = sessionTotalAttempts > 0
      ? `${Math.round((sessionCorrectCount / sessionTotalAttempts) * 100)}%`
      : "-";
  }
  if (elements.statStreak) {
    elements.statStreak.textContent = String(currentStreak);
  }
  if (elements.statHits) {
    elements.statHits.textContent = String(sessionCorrectCount);
  }
  if (!elements.attemptLog) {
    return;
  }
  elements.attemptLog.replaceChildren();
  if (recentAttempts.length === 0) {
    const empty = document.createElement("p");
    empty.className = "attempt-empty";
    empty.textContent = "Play a note to see your stars!";
    elements.attemptLog.append(empty);
    return;
  }
  recentAttempts.forEach((item) => {
    const row = document.createElement("div");
    row.className = `attempt-row is-${item.status}`;
    const left = document.createElement("span");
    left.className = "attempt-note";
    left.textContent = formatNotePlain(item.target);
    const right = document.createElement("span");
    right.className = "attempt-outcome";
    if (item.status === "correct") {
      right.textContent = `${"★".repeat(item.stars)}${"☆".repeat(3 - item.stars)}`;
    } else if (item.status === "incorrect") {
      right.textContent = item.heard ? `Heard ${formatNotePlain(item.heard)}` : "Try again";
    } else {
      right.textContent = "···";
    }
    row.append(left, right);
    elements.attemptLog.append(row);
  });
}

function recordAttempt({ target, heard, status, stars = 0 }) {
  if (status === "correct" || status === "incorrect") {
    sessionTotalAttempts += 1;
  }
  if (status === "correct") {
    sessionCorrectCount += 1;
  }
  recentAttempts.unshift({ target, heard, status, stars });
  if (recentAttempts.length > 4) {
    recentAttempts.length = 4;
  }
  renderSessionPanel();
}

function syncPianoToggles() {
  if (elements.keyboard) {
    elements.keyboard.classList.toggle("hide-key-labels", !showPianoLabels);
    elements.keyboard.classList.toggle("is-blind-keys", hideTargetKey);
  }
  if (elements.togglePianoLabels) {
    elements.togglePianoLabels.classList.toggle("is-active", showPianoLabels);
    elements.togglePianoLabels.setAttribute("aria-pressed", String(showPianoLabels));
    elements.togglePianoLabels.textContent = showPianoLabels ? "Key labels: On" : "Key labels: Off";
  }
  if (elements.toggleBlindKey) {
    elements.toggleBlindKey.classList.toggle("is-active", hideTargetKey);
    elements.toggleBlindKey.setAttribute("aria-pressed", String(hideTargetKey));
    elements.toggleBlindKey.textContent = hideTargetKey ? "Target hidden" : "Hide target key";
  }
  if (elements.toggleOctaveRange) {
    const isOct4 = octaveRange === "4";
    elements.toggleOctaveRange.classList.toggle("is-active", isOct4);
    elements.toggleOctaveRange.setAttribute("aria-pressed", String(isOct4));
    elements.toggleOctaveRange.textContent = isOct4 ? "Octave 4 only" : "Octaves 4 to 5";
    elements.toggleOctaveRange.disabled = practiceMode === "songs";
  }
}

function togglePianoLabels() {
  showPianoLabels = !showPianoLabels;
  writeStorage(PIANO_LABELS_STORAGE_KEY, showPianoLabels);
  syncPianoToggles();
}

function toggleBlindKey() {
  hideTargetKey = !hideTargetKey;
  writeStorage(BLIND_KEY_STORAGE_KEY, hideTargetKey);
  syncPianoToggles();
}

function toggleOctaveRange() {
  if (practiceMode === "songs") {
    return;
  }
  octaveRange = octaveRange === "4-5" ? "4" : "4-5";
  writeStorage(OCTAVE_RANGE_STORAGE_KEY, octaveRange);
  state.questions = makeQuestionSet(state.level);
  state.questionIndex = 0;
  state.attempts = 0;
  clearAutoListen();
  saveProgress();
  syncPianoToggles();
  render();
  showFeedback(
    octaveRange === "4" ? "Practicing Octave 4" : "Practicing Octaves 4 to 5",
    octaveRange === "4"
      ? "Notes now focus on C4 through B4."
      : "Notes now span the full two-octave keyboard.",
    "happy",
  );
}

function setNotationMode(mode) {
  if (mode !== "letter" && mode !== "number" && mode !== "both") {
    return;
  }
  notationMode = mode;
  writeStorage(NOTATION_STORAGE_KEY, mode);
  syncNotationButtons();
  const target = currentTargetNote();
  if (target) {
    updateTargetDisplay(target);
  }
  if (practiceMode === "songs") {
    renderPhraseStaff(selectedSongId, songNoteIndex);
  }
  renderSessionPanel();
}

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }
  if (!audioCtx) {
    try {
      audioCtx = new AudioCtx({ latencyHint: "interactive" });
    } catch (_error) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function triggerPianoTone(ctx, freq) {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(0.26, now + 0.003);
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

function playPianoTone(noteName) {
  const freq = noteToFrequency(noteName);
  const ctx = getAudioContext();
  if (!freq || !ctx) {
    return;
  }
  if (ctx.state === "running") {
    triggerPianoTone(ctx, freq);
  } else {
    ctx.resume().then(() => triggerPianoTone(ctx, freq)).catch(() => {});
  }
}

function animateKeyPress(noteName) {
  const keyEl = elements.keyboard.querySelector(`[data-note="${CSS.escape(noteName)}"]`);
  if (!keyEl) {
    return;
  }
  if (keyEl._pressTimer) {
    window.clearTimeout(keyEl._pressTimer);
  }
  keyEl.classList.add("is-pressed");
  keyEl._pressTimer = window.setTimeout(() => {
    keyEl.classList.remove("is-pressed");
    keyEl._pressTimer = null;
  }, 160);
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

function getLevelConfig(levelNum) {
  const numeric = Number.isInteger(levelNum) ? levelNum : 1;
  const clamped = Math.max(1, Math.min(numeric, LEVELS.length));
  return LEVELS[clamped - 1];
}

function shuffleArray(items) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function makeQuestionSet(levelNum = 1) {
  const config = getLevelConfig(levelNum);
  let pool = config.notes.slice();
  if (octaveRange === "4") {
    const oct4Pool = pool.filter((note) => note.endsWith("4"));
    if (oct4Pool.length > 0) {
      pool = oct4Pool;
    }
  }
  const result = [];
  while (result.length < QUESTION_COUNT) {
    const round = shuffleArray(pool);
    if (result.length > 0 && round.length > 1 && round[0] === result[result.length - 1]) {
      [round[0], round[1]] = [round[1], round[0]];
    }
    for (const note of round) {
      if (result.length >= QUESTION_COUNT) {
        break;
      }
      result.push(note);
    }
  }
  return result;
}

function initialProgress() {
  return {
    level: 1,
    questionIndex: 0,
    attempts: 0,
    totalStars: 0,
    questions: makeQuestionSet(1),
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
  const stored = readStorage(STORAGE_KEY);
  if (!stored) {
    return initialProgress();
  }
  try {
    const progress = JSON.parse(stored);
    if (!isValidProgress(progress)) {
      return initialProgress();
    }
    progress.level = getLevelConfig(progress.level).level;
    return progress;
  } catch (_error) {
    return initialProgress();
  }
}

function renderLevelMenu() {
  if (!elements.levelPopover) {
    return;
  }
  elements.levelPopover.replaceChildren();
  LEVELS.forEach((item) => {
    const isSelected = item.level === state.level;
    const option = document.createElement("button");
    option.type = "button";
    option.role = "option";
    option.className = `dropdown-option${isSelected ? " is-selected" : ""}`;
    option.setAttribute("aria-selected", String(isSelected));

    const textWrap = document.createElement("span");
    const titleSpan = document.createElement("span");
    titleSpan.textContent = item.title;
    const subSpan = document.createElement("span");
    subSpan.className = "dropdown-option-sub";
    subSpan.textContent = item.subtitle;
    textWrap.append(titleSpan, subSpan);
    option.append(textWrap);

    if (isSelected) {
      const mark = document.createElement("span");
      mark.className = "dropdown-option-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "✓";
      option.append(mark);
    }

    option.addEventListener("click", () => {
      setPopoverOpen("level", false);
      selectLevel(item.level);
    });
    elements.levelPopover.append(option);
  });
}

function selectLevel(levelNum) {
  const cfg = getLevelConfig(levelNum);
  clearAutoListen();
  notesGraduated = false;
  state.level = cfg.level;
  state.questionIndex = 0;
  state.attempts = 0;
  state.questions = makeQuestionSet(cfg.level);
  elements.songReward.hidden = true;
  elements.notePrompt.hidden = false;
  elements.keyboardFrame.hidden = false;
  elements.noteStars.textContent = "☆☆☆";
  elements.noteStars.dataset.earned = "false";
  saveProgress();
  render();
  syncRecordButton();
  showFeedback(
    cfg.title,
    `Practicing ${cfg.subtitle}. Ready to play!`,
    "lets-go",
  );
}

function saveProgress() {
  if (writeStorage(STORAGE_KEY, JSON.stringify(state))) {
    return true;
  }
  return false;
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
      dot.textContent = "★";
    } else if (i === currentIndex) {
      dot.classList.add("is-current");
    }
    elements.stepDots.append(dot);
  }
}

function getPartIndexForNote(songId, index) {
  const song = SONGS[songId];
  const clamped = Math.max(0, Math.min(index, song.notes.length - 1));
  const idx = song.parts.findIndex((part) => clamped >= part.start && clamped <= part.end);
  return idx >= 0 ? idx : 0;
}

function getPartForNoteIndex(songId, index) {
  const song = SONGS[songId];
  return song.parts[getPartIndexForNote(songId, index)] || song.parts[0];
}

function getActiveSongRange(songId = selectedSongId) {
  const song = SONGS[songId];
  const partIndex = getPartIndexForNote(songId, songNoteIndex);
  const part = song.parts[partIndex];
  if (songLoopEnabled) {
    return {
      start: part.start,
      end: part.end,
      length: part.end - part.start + 1,
      label: part.label,
      lyric: part.lyric,
      partIndex,
    };
  }
  return {
    start: 0,
    end: song.notes.length - 1,
    length: song.notes.length,
    label: song.label,
    lyric: part.lyric,
    partIndex,
  };
}

function setPopoverOpen(name, open) {
  const popover = POPOVERS[name];
  if (!popover || !popover.panel || !popover.trigger) {
    return;
  }
  popover.panel.hidden = !open;
  popover.trigger.setAttribute("aria-expanded", String(open));
}

function closePopovers(except = null) {
  Object.keys(POPOVERS).forEach((name) => {
    if (name !== except) {
      setPopoverOpen(name, false);
    }
  });
}

function hasOpenPopover() {
  return Object.values(POPOVERS).some(({ panel }) => panel && !panel.hidden);
}

function renderSongbook() {
  const activeSong = SONGS[selectedSongId];
  if (elements.songHeading && activeSong) {
    elements.songHeading.textContent = activeSong.label;
  }
  if (!elements.songbookPopover) {
    return;
  }
  elements.songbookPopover.replaceChildren();
  SONG_ORDER.forEach((songId) => {
    const song = SONGS[songId];
    const isSelected = songId === selectedSongId;
    const option = document.createElement("button");
    option.type = "button";
    option.role = "option";
    option.className = `dropdown-option${isSelected ? " is-selected" : ""}`;
    option.setAttribute("aria-selected", String(isSelected));

    const label = document.createElement("span");
    label.textContent = song.label;
    option.append(label);

    if (isSelected) {
      const mark = document.createElement("span");
      mark.className = "dropdown-option-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = "✓";
      option.append(mark);
    }

    option.addEventListener("click", () => {
      setPopoverOpen("songbook", false);
      startSong(songId);
    });
    elements.songbookPopover.append(option);
  });
}

function renderSongNavigation(songId, currentIndex) {
  const song = SONGS[songId];
  const activePartIdx = getPartIndexForNote(songId, currentIndex);
  const activePart = song.parts[activePartIdx];
  const partLen = activePart.end - activePart.start + 1;
  const doneInPart = Math.max(0, Math.min(currentIndex - activePart.start, partLen));
  const fillPct = currentIndex > activePart.end ? 100 : Math.round((doneInPart / partLen) * 100);

  if (elements.partIndexBadge) {
    elements.partIndexBadge.textContent = `${activePartIdx + 1}/${song.parts.length}`;
  }
  if (elements.partLyricLabel) {
    elements.partLyricLabel.textContent = activePart.lyric;
  }
  if (elements.partProgressBar) {
    elements.partProgressBar.style.width = `${fillPct}%`;
  }
  if (elements.partChooserButton) {
    elements.partChooserButton.classList.toggle("is-looped", songLoopEnabled);
    elements.partChooserButton.title = `${activePart.label}: ${activePart.lyric}`;
  }
  if (elements.prevPartButton) {
    elements.prevPartButton.disabled = activePartIdx <= 0;
  }
  if (elements.nextPartButton) {
    elements.nextPartButton.disabled = activePartIdx >= song.parts.length - 1;
  }
  if (!elements.partPopover) {
    return;
  }

  elements.partPopover.replaceChildren();
  song.parts.forEach((part, idx) => {
    const isCurrent = idx === activePartIdx;
    const isDone = !songLoopEnabled && currentIndex > part.end;

    const option = document.createElement("button");
    option.type = "button";
    option.role = "option";
    option.className = `dropdown-option${isCurrent ? " is-selected" : ""}${isDone ? " is-done" : ""}`;
    option.setAttribute("aria-selected", String(isCurrent));

    const label = document.createElement("span");
    label.textContent = `${idx + 1}. ${part.lyric}`;
    option.append(label);

    if (isDone || isCurrent) {
      const mark = document.createElement("span");
      mark.className = "dropdown-option-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = isDone ? "★" : "✓";
      option.append(mark);
    }

    option.addEventListener("click", () => {
      setPopoverOpen("part", false);
      jumpToSongPart(idx);
    });
    elements.partPopover.append(option);
  });
}

const PLAY_ICON_PATH = "M5.5 3.8a1 1 0 0 1 1.52-.85l9.4 5.7a1 1 0 0 1 0 1.7l-9.4 5.7A1 1 0 0 1 5.5 15.2V3.8Z";
const STOP_ICON_PATH = "M5 5h10v10H5V5Z";

function syncPhrasePlayButton() {
  if (!elements.playPhraseButton) {
    return;
  }
  const playing = phrasePreviewTimer !== null;
  elements.playPhraseButton.classList.toggle("is-active", playing);
  elements.playPhraseButton.setAttribute("aria-pressed", String(playing));
  elements.playPhraseIcon.setAttribute("d", playing ? STOP_ICON_PATH : PLAY_ICON_PATH);
  elements.playPhraseLabel.textContent = playing ? "Stop" : "Listen";
}

function stopPhrasePreview() {
  if (phrasePreviewTimer !== null) {
    window.clearTimeout(phrasePreviewTimer);
    phrasePreviewTimer = null;
  }
  if (phrasePreviewIndex !== null) {
    phrasePreviewIndex = null;
    if (practiceMode === "songs") {
      renderPhraseStaff(selectedSongId, songNoteIndex);
    }
  }
  syncPhrasePlayButton();
}

function startPhrasePreview() {
  if (phrasePreviewTimer !== null) {
    stopPhrasePreview();
    return;
  }
  const song = SONGS[selectedSongId];
  const part = getPartForNoteIndex(selectedSongId, songNoteIndex);
  let cursor = part.start;

  const stepPreview = () => {
    if (practiceMode !== "songs" || cursor > part.end) {
      stopPhrasePreview();
      return;
    }
    const entry = song.notes[cursor];
    phrasePreviewIndex = cursor;
    syncPhrasePlayButton();
    playPianoTone(entry.note);
    animateKeyPress(entry.note);
    renderPhraseStaff(selectedSongId, cursor);
    cursor += 1;
    phrasePreviewTimer = window.setTimeout(stepPreview, 420);
  };

  stepPreview();
}

function formatStaffNoteText(noteName) {
  const parts = parseNoteParts(noteName);
  if (!parts) {
    return noteName;
  }
  if (notationMode === "letter") {
    return noteName;
  }
  if (notationMode === "number") {
    return parts.numberPlain;
  }
  return `${noteName} · ${parts.numberPlain}`;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const DIATONIC_INDEX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const TREBLE_CLEF_PATH = "M 27 57 C 24 57 22 54 23 51 C 24 47 29 46 32 50 C 35 54 33 62 26 64 C 19 66 15 59 17 51 C 19 41 29 33 30 22 C 31 16 28 13 26 14 C 24 15 23 20 24 27 L 28 73 C 28.5 78 25 81 21 80";
const STAFF_GLYPH_PRESETS = {
  staff: {
    prefix: "staff",
    rx: 6.5,
    ry: 4.8,
    stemOffset: 5.6,
    stemLen: 30,
    ledgerHalfW: 13,
    sharp: { vx1: -21, vx2: -16, hx1: -24, hx2: -13, vy: [-9, 9, -10, 8], hy: [-3, -5, 4, 2], vw: 1.3, hw: 2.1 },
  },
  phrase: {
    prefix: "phrase",
    rx: 6.2,
    ry: 4.5,
    stemOffset: 5.4,
    stemLen: 28,
    ledgerHalfW: 12,
    sharp: { vx1: -19, vx2: -14.5, hx1: -21.5, hx2: -12, vy: [-8, 8, -9, 7], hy: [-2.5, -4.5, 3.5, 1.5], vw: 1.2, hw: 1.9 },
  },
};

function createSvgElement(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

function drawStaffBase(parent, { x1, x2, topY, clefOffsetX = 0, clefStroke = 2.4, clefDotR = 2.5 }) {
  const bottomY = topY + 40;
  const linesGroup = createSvgElement("g", { class: "staff-lines" });
  for (let offset = 0; offset <= 40; offset += 10) {
    linesGroup.append(createSvgElement("line", { x1, y1: topY + offset, x2, y2: topY + offset }));
  }

  const clefAttrs = {
    class: "staff-clef",
    d: TREBLE_CLEF_PATH,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": clefStroke,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  };
  const dotAttrs = {
    class: "staff-clef-dot",
    cx: 20.5,
    cy: 79.5,
    r: clefDotR,
    fill: "currentColor",
  };
  const dy = topY - 26;
  if (clefOffsetX !== 0 || dy !== 0) {
    const transform = `translate(${clefOffsetX} ${dy})`;
    clefAttrs.transform = transform;
    dotAttrs.transform = transform;
  }

  parent.append(
    linesGroup,
    createSvgElement("line", { class: "staff-barline", x1, y1: topY, x2: x1, y2: bottomY }),
    createSvgElement("line", { class: "staff-barline-thin", x1: x2 - 3.5, y1: topY, x2: x2 - 3.5, y2: bottomY }),
    createSvgElement("line", { class: "staff-barline-bold", x1: x2, y1: topY, x2, y2: bottomY }),
    createSvgElement("path", clefAttrs),
    createSvgElement("circle", dotAttrs),
  );
}

function drawStaffNoteGlyph(parent, { x, step, isSharp, bottomY, variant = "staff" }) {
  const cfg = STAFF_GLYPH_PRESETS[variant];
  const ny = bottomY - (step - 2) * 5;

  if (step <= 0) {
    parent.append(
      createSvgElement("line", {
        class: "staff-ledger",
        x1: x - cfg.ledgerHalfW,
        x2: x + cfg.ledgerHalfW,
        y1: bottomY + 10,
        y2: bottomY + 10,
      }),
    );
  }
  if (step >= 12) {
    parent.append(
      createSvgElement("line", {
        class: "staff-ledger",
        x1: x - cfg.ledgerHalfW,
        x2: x + cfg.ledgerHalfW,
        y1: bottomY - 50,
        y2: bottomY - 50,
      }),
    );
  }

  if (isSharp) {
    const s = cfg.sharp;
    const accClass = `${cfg.prefix}-accidental`;
    parent.append(
      createSvgElement("line", { class: accClass, x1: x + s.vx1, y1: ny + s.vy[0], x2: x + s.vx1, y2: ny + s.vy[1], "stroke-width": s.vw }),
      createSvgElement("line", { class: accClass, x1: x + s.vx2, y1: ny + s.vy[2], x2: x + s.vx2, y2: ny + s.vy[3], "stroke-width": s.vw }),
      createSvgElement("line", { class: accClass, x1: x + s.hx1, y1: ny + s.hy[0], x2: x + s.hx2, y2: ny + s.hy[1], "stroke-width": s.hw }),
      createSvgElement("line", { class: accClass, x1: x + s.hx1, y1: ny + s.hy[2], x2: x + s.hx2, y2: ny + s.hy[3], "stroke-width": s.hw }),
    );
  }

  parent.append(
    createSvgElement("ellipse", {
      class: `${cfg.prefix}-notehead`,
      cx: x,
      cy: ny,
      rx: cfg.rx,
      ry: cfg.ry,
      transform: `rotate(-18 ${x} ${ny})`,
    }),
  );

  const stemUp = step < 6;
  const stemX = stemUp ? x + cfg.stemOffset : x - cfg.stemOffset;
  parent.append(
    createSvgElement("line", {
      class: `${cfg.prefix}-stem`,
      x1: stemX,
      y1: stemUp ? ny - 1 : ny + 1,
      x2: stemX,
      y2: stemUp ? ny - cfg.stemLen : ny + cfg.stemLen,
    }),
  );
}

function renderPhraseStaff(songId, activeIndex) {
  if (!elements.phraseStaffSvg) {
    return;
  }
  const song = SONGS[songId];
  const part = getPartForNoteIndex(songId, activeIndex);
  const svg = elements.phraseStaffSvg;
  svg.replaceChildren();

  const bandsLayer = createSvgElement("g", { class: "phrase-bands-layer" });
  const staffLayer = createSvgElement("g", { class: "phrase-staff-layer" });
  const notesLayer = createSvgElement("g", { class: "phrase-notes-layer" });

  drawStaffBase(staffLayer, { x1: 10, x2: 630, topY: 38, clefOffsetX: 2, clefStroke: 2, clefDotR: 2.2 });
  svg.append(bandsLayer, staffLayer, notesLayer);

  const count = part.end - part.start + 1;
  const xStart = 96;
  const xEnd = 582;
  const stepX = count > 1 ? (xEnd - xStart) / (count - 1) : 0;

  for (let i = 0; i < count; i += 1) {
    const idx = part.start + i;
    const entry = song.notes[idx];
    const parts = parseNoteParts(entry.note);
    if (!parts) {
      continue;
    }
    const nx = Math.round(xStart + i * stepX);
    const step = (parts.octave - 4) * 7 + DIATONIC_INDEX[parts.letter];
    const isPreviewing = phrasePreviewIndex === idx;
    const isCurrent = phrasePreviewIndex === null && idx === songNoteIndex;
    const isDone = idx >= part.start && idx < songNoteIndex;

    const col = createSvgElement("g", {
      class: `phrase-note-col${isCurrent ? " is-current" : ""}${isPreviewing ? " is-previewing" : ""}${isDone && !isCurrent && !isPreviewing ? " is-done" : ""}`,
      role: "button",
      tabindex: 0,
      "aria-label": `Jump to ${entry.note}, ${entry.lyric}`,
    });

    if (isCurrent || isPreviewing) {
      bandsLayer.append(
        createSvgElement("rect", {
          class: `phrase-active-band${isPreviewing ? " is-previewing" : ""}`,
          x: nx - 28,
          y: 4,
          width: 56,
          height: 130,
        }),
      );
    }
    col.append(
      createSvgElement("rect", {
        class: "phrase-hit-area",
        x: nx - 28,
        y: 4,
        width: 56,
        height: 130,
      }),
    );

    const noteLabel = createSvgElement("text", {
      class: "phrase-note-label",
      x: nx,
      y: 19,
      "text-anchor": "middle",
    });
    noteLabel.textContent = formatStaffNoteText(entry.note);
    col.append(noteLabel);

    if (parts.octave >= 5 && notationMode !== "letter") {
      col.append(
        createSvgElement("circle", {
          class: "phrase-high-dot",
          cx: notationMode === "number" ? nx : nx + 14,
          cy: 7,
          r: 1.4,
        }),
      );
    }

    drawStaffNoteGlyph(col, { x: nx, step, isSharp: parts.isSharp, bottomY: 78, variant: "phrase" });

    const lyricEl = createSvgElement("text", {
      class: "phrase-lyric",
      x: nx,
      y: 120,
      "text-anchor": "middle",
    });
    lyricEl.textContent = entry.lyric;
    col.append(lyricEl);

    col.addEventListener("click", () => jumpToSongNote(idx));
    col.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        jumpToSongNote(idx);
      }
    });
    notesLayer.append(col);
  }
}

function bindKeyInteraction(key, fullNote, { stopProp = false } = {}) {
  key.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    if (stopProp) {
      event.stopPropagation();
    }
    playPianoTone(fullNote);
    animateKeyPress(fullNote);
  });
  key.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      playPianoTone(fullNote);
      animateKeyPress(fullNote);
    }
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
      key.setAttribute("aria-label", `${formatNotePlain(fullNote)}${isTarget ? " (target note)" : ""}`);

      const label = document.createElement("span");
      label.className = "key-label";
      if (notationMode === "letter") {
        label.textContent = note === "C" ? fullNote : note;
      } else if (notationMode === "number") {
        label.append(createNumberBadge(fullNote));
      } else {
        const primary = document.createElement("span");
        primary.className = "key-label-primary";
        primary.textContent = note === "C" ? fullNote : note;
        const secondary = document.createElement("span");
        secondary.className = "key-label-secondary";
        secondary.append(createNumberBadge(fullNote));
        label.append(primary, secondary);
      }

      key.append(label);
      bindKeyInteraction(key, fullNote);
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
      key.setAttribute("aria-label", `${formatNotePlain(fullNote)}${isTarget ? " (target note)" : ""}`);

      const blackLabel = document.createElement("span");
      blackLabel.className = "key-black-label";
      if (notationMode === "letter") {
        blackLabel.textContent = blackNote.note;
      } else if (notationMode === "number") {
        blackLabel.append(createNumberBadge(fullNote));
      } else {
        const top = document.createElement("span");
        top.textContent = blackNote.note;
        const bottom = document.createElement("span");
        bottom.className = "key-black-label-sub";
        bottom.append(createNumberBadge(fullNote));
        blackLabel.append(top, bottom);
      }
      key.append(blackLabel);

      bindKeyInteraction(key, fullNote, { stopProp: true });
      elements.keyboard.append(key);
    }
  }
}

function renderStaffNote(noteName) {
  if (!elements.staffNoteLayer) {
    return;
  }
  elements.staffNoteLayer.replaceChildren();
  const parts = parseNoteParts(noteName);
  if (!parts) {
    return;
  }
  const step = (parts.octave - 4) * 7 + DIATONIC_INDEX[parts.letter];
  drawStaffNoteGlyph(elements.staffNoteLayer, { x: 90, step, isSharp: parts.isSharp, bottomY: 66, variant: "staff" });
}

function updateTargetDisplay(noteName) {
  elements.targetNote.replaceChildren();
  if (notationMode === "letter") {
    elements.targetNote.textContent = noteName;
  } else if (notationMode === "number") {
    elements.targetNote.append(createNumberBadge(noteName));
  } else {
    const letterSpan = document.createElement("span");
    letterSpan.className = "target-letter";
    letterSpan.textContent = noteName;
    const divider = document.createElement("span");
    divider.className = "target-divider";
    divider.setAttribute("aria-hidden", "true");
    divider.textContent = "/";
    elements.targetNote.append(letterSpan, divider, createNumberBadge(noteName));
  }
  elements.targetNote.classList.remove("is-popping");
  void elements.targetNote.offsetWidth;
  elements.targetNote.classList.add("is-popping");
  renderStaffNote(noteName);
  renderKeyboard(noteName);
}

function render() {
  stopPhrasePreview();
  const currentQuestion = state.questions[state.questionIndex];
  const completedQuestions = state.questionIndex;
  elements.stageTitle.hidden = false;
  elements.level.textContent = String(state.level);
  renderLevelMenu();
  elements.questionCount.textContent = `${state.questionIndex + 1} of ${QUESTION_COUNT}`;
  elements.progressTrack.setAttribute("aria-valuemax", String(QUESTION_COUNT));
  elements.progressTrack.setAttribute("aria-valuenow", String(completedQuestions));
  elements.totalStars.textContent = String(state.totalStars);
  elements.songControls.hidden = true;
  elements.phraseStaffWrap.hidden = true;
  elements.noteHeroRow.classList.remove("is-song-mode");
  elements.stepDots.hidden = false;
  renderStepDots(QUESTION_COUNT, state.questionIndex);
  if (elements.noteStars.dataset.earned !== "true") {
    elements.noteStars.textContent = "☆☆☆";
  }
  syncPianoToggles();
  updateTargetDisplay(currentQuestion);
}

function setListenProgress(active) {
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
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;
    source.connect(analyser);
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const chunks = [];
    let totalSamples = 0;
    let finished = false;
    let waveRafId = null;

    if (elements.pipStage) {
      elements.pipStage.classList.add("is-listening");
    }

    const updateMicLevel = () => {
      if (finished) {
        return;
      }
      analyser.getByteFrequencyData(freqData);
      let peak = 0;
      for (let i = 2; i < 12; i += 1) {
        const level = Math.min(1, ((freqData[i] || 0) / 255) * 1.45);
        if (level > peak) {
          peak = level;
        }
      }
      if (elements.pipStage) {
        elements.pipStage.style.setProperty("--mic-level", peak.toFixed(3));
      }
      waveRafId = window.requestAnimationFrame(updateMicLevel);
    };
    waveRafId = window.requestAnimationFrame(updateMicLevel);

    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const silence = ctx.createGain();
    silence.gain.value = 0;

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
      if (waveRafId !== null) {
        window.cancelAnimationFrame(waveRafId);
        waveRafId = null;
      }
      if (elements.pipStage) {
        elements.pipStage.classList.remove("is-listening");
        elements.pipStage.style.setProperty("--mic-level", "0");
      }
      analyser.disconnect();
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
  formData.append("audio", blob, "pianoodle-note.wav");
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

function showEarnedStars(stars) {
  elements.noteStars.textContent = `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;
  elements.noteStars.dataset.earned = "true";
  triggerCelebration();
}

function recordCorrectAttempt(target, heardNote) {
  const stars = Math.max(1, 3 - state.attempts);
  state.attempts = 0;
  state.totalStars += stars;
  currentStreak += 1;
  updateStreakDisplay();
  recordAttempt({ target, heard: heardNote, status: "correct", stars });
  return stars;
}

function recordFailedAttempt(target, heardNote, status) {
  state.attempts += 1;
  currentStreak = 0;
  updateStreakDisplay();
  recordAttempt({ target, heard: heardNote, status });
  if (status !== "try_again") {
    flashWrongKey(heardNote);
  }
}

function showAllLevelsReward() {
  notesGraduated = true;
  elements.notePrompt.hidden = true;
  elements.keyboardFrame.hidden = true;
  elements.songReward.hidden = false;
  elements.totalStars.textContent = String(state.totalStars);
  elements.questionCount.textContent = `${QUESTION_COUNT} of ${QUESTION_COUNT}`;
  renderStepDots(QUESTION_COUNT, QUESTION_COUNT);
  if (elements.rewardTitle) {
    elements.rewardTitle.textContent = "You beat every level!";
  }
  elements.rewardMessage.textContent =
    "Hooray! You know all the notes on the piano. Ready to play real songs with Pip?";
  elements.playSongAgainButton.textContent = "Play Songs!";
  elements.chooseSongButton.textContent = "Practice Level 5 again";
  syncRecordButton();
}

function completeCurrentNote(heardNote) {
  const completedTarget = state.questions[state.questionIndex];
  const starsEarned = recordCorrectAttempt(completedTarget, heardNote);
  const heardSuffix = heardNote ? ` Heard ${formatNotePlain(heardNote)}.` : "";
  const starWord = starsEarned === 1 ? "star" : "stars";
  const completedLevel = state.questionIndex === QUESTION_COUNT - 1;

  if (completedLevel) {
    const finishedLevel = state.level;
    clearAutoListen();
    if (finishedLevel >= LEVELS.length) {
      state.level = LEVELS.length;
      state.questionIndex = 0;
      state.questions = makeQuestionSet(LEVELS.length);
      saveProgress();
      renderLevelMenu();
      showAllLevelsReward();
      showFeedback(
        "Piano superstar!",
        'You finished all 5 levels! Tap "Play Songs!" to play your first song with Pip.',
        "congrats",
      );
      showEarnedStars(starsEarned);
      playRewardSound();
      return;
    }
    state.level = finishedLevel + 1;
    state.questionIndex = 0;
    state.questions = makeQuestionSet(state.level);
    showFeedback(
      `Level ${finishedLevel} complete!`,
      `You earned ${starsEarned} ${starWord}.${heardSuffix} Ready for ${getLevelConfig(state.level).title}?`,
      "congrats",
    );
  } else {
    state.questionIndex += 1;
    const mood = currentStreak >= 3 ? "cool" : "excellent";
    const headline = currentStreak >= 3 ? `${currentStreak} in a row!` : "Spot on!";
    showFeedback(
      headline,
      `+${starsEarned} ${starWord}!${heardSuffix} Next up is ${formatNotePlain(state.questions[state.questionIndex])}. Getting ready to listen...`,
      mood,
    );
  }

  saveProgress();
  render();
  showEarnedStars(starsEarned);
  playSoftChime();
  if (!completedLevel) {
    scheduleAutoListen("notes");
  }
}

function playToneSequence(frequencies, { type, step, peakGain, attack, decay, stop }) {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  const now = ctx.currentTime;
  frequencies.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + i * step;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peakGain, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + stop);
  });
}

function playSoftChime() {
  playToneSequence([659.25, 987.77], {
    type: "sine",
    step: 0.08,
    peakGain: 0.11,
    attack: 0.015,
    decay: 0.22,
    stop: 0.24,
  });
}

function handleResult(result) {
  if (practiceMode === "songs") {
    handleSongResult(result);
    return;
  }

  const target = state.questions[state.questionIndex];
  const heardNote = noteNameFromMidi(result.midi);
  if (result.result === "correct") {
    completeCurrentNote(heardNote);
    return;
  }

  recordFailedAttempt(target, heardNote, result.result);
  saveProgress();

  if (result.result === "try_again") {
    showFeedback(
      "Almost! Try once more",
      "I couldn't hear a steady note. Play a little louder near the mic and hold it.",
      "come-on",
    );
  } else {
    const heard = heardNote ? `I heard ${formatNotePlain(heardNote)}. ` : "";
    showFeedback(
      "So close!",
      `${heard}Try finding ${formatNotePlain(target)}. Tap “Hear it” anytime.`,
      "oops",
    );
  }
}

function syncRecordButton() {
  if (isBusy) {
    return;
  }
  elements.recordButton.dataset.recording = "false";
  if (songCompleted) {
    elements.recordButton.disabled = true;
    elements.recordLabel.textContent = "Song complete";
    elements.recordHint.textContent = "Play again or try the next song!";
  } else if (notesGraduated) {
    elements.recordButton.disabled = true;
    elements.recordLabel.textContent = "All levels done!";
    elements.recordHint.textContent = "Tap Play Songs! to try a real song.";
  } else if (isServerReady) {
    elements.recordButton.disabled = false;
    elements.recordLabel.textContent = "Start playing";
    elements.recordButton.title = "Press Space or tap. Pip listens for 2 seconds.";
    elements.recordHint.textContent = "";
  } else {
    elements.recordButton.disabled = true;
    elements.recordLabel.textContent = "Server offline";
    elements.recordHint.textContent = "Start the backend to listen · you can still tap keys to hear them!";
  }
}

async function startPractice() {
  if (isBusy) {
    return;
  }
  clearAutoListen();
  stopPhrasePreview();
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
    syncRecordButton();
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
    syncRecordButton();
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
    syncRecordButton();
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
  if (practiceMode === "songs") {
    const song = SONGS[selectedSongId];
    const entry = song.notes[Math.min(songNoteIndex, song.notes.length - 1)];
    return entry.note;
  }
  return state.questions[state.questionIndex];
}

function syncLoopButton() {
  elements.songLoopButton.classList.toggle("is-active", songLoopEnabled);
  elements.songLoopButton.setAttribute("aria-pressed", String(songLoopEnabled));
  elements.songLoopLabel.textContent = songLoopEnabled ? "Repeating" : "Repeat";
}

function updateSongProgressUI() {
  const range = getActiveSongRange(selectedSongId);
  const offset = Math.max(0, Math.min(songNoteIndex - range.start, range.length - 1));
  const target = currentTargetNote();
  elements.questionCount.textContent = `${offset + 1} of ${range.length}`;
  elements.progressTrack.setAttribute("aria-valuemax", String(range.length));
  elements.progressTrack.setAttribute("aria-valuenow", String(offset));
  elements.phraseStaffWrap.hidden = false;
  elements.noteHeroRow.classList.add("is-song-mode");
  renderSongNavigation(selectedSongId, songNoteIndex);
  renderPhraseStaff(selectedSongId, songNoteIndex);
  syncPhrasePlayButton();
  syncPianoToggles();
  updateTargetDisplay(target);
}

function setPracticeMode(mode) {
  clearAutoListen();
  stopPhrasePreview();
  closePopovers();
  notesGraduated = false;
  practiceMode = mode;
  state.attempts = 0;
  currentStreak = 0;
  updateStreakDisplay();
  renderSessionPanel();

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
    syncRecordButton();
    if (isServerReady) {
      showFeedback("Let's practice notes!", "Find the highlighted key and play one clear note.", "lets-go");
    }
  } else {
    startSong(selectedSongId);
  }
}

function startSong(songId, { keepPart = false } = {}) {
  clearAutoListen();
  stopPhrasePreview();
  closePopovers();
  selectedSongId = songId;
  renderSongbook();
  if (keepPart && songLoopEnabled) {
    const part = getPartForNoteIndex(songId, songNoteIndex);
    songNoteIndex = part.start;
  } else {
    songNoteIndex = 0;
  }
  songStars = 0;
  songCompleted = false;
  state.attempts = 0;

  elements.songReward.hidden = true;
  elements.notePrompt.hidden = false;
  elements.keyboardFrame.hidden = false;
  elements.stageTitle.hidden = true;
  elements.stepDots.hidden = true;
  elements.songControls.hidden = false;

  syncLoopButton();
  updateSongProgressUI();

  elements.noteStars.textContent = "☆☆☆";
  elements.noteStars.dataset.earned = "false";
  syncRecordButton();

  const firstEntry = SONGS[songId].notes[songNoteIndex];
  const part = getPartForNoteIndex(songId, songNoteIndex);
  const heading = keepPart && songLoopEnabled
    ? `${part.label}: “${part.lyric}”`
    : `Let's play ${SONGS[songId].label}!`;
  showFeedback(
    heading,
    `Start with ${formatNotePlain(firstEntry.note)} (“${firstEntry.lyric}”). Use the lyric bar or tap any staff note to jump ahead.`,
    "lets-go",
  );
}

function jumpToSongPart(partIndex) {
  const song = SONGS[selectedSongId];
  if (partIndex < 0 || partIndex >= song.parts.length) {
    return;
  }
  jumpToSongNote(song.parts[partIndex].start);
}

function jumpToSongNote(index) {
  clearAutoListen();
  stopPhrasePreview();
  setPopoverOpen("part", false);
  const song = SONGS[selectedSongId];
  if (index < 0 || index >= song.notes.length) {
    return;
  }
  songNoteIndex = index;
  songCompleted = false;
  state.attempts = 0;

  elements.songReward.hidden = true;
  elements.notePrompt.hidden = false;
  elements.keyboardFrame.hidden = false;
  syncRecordButton();
  updateSongProgressUI();

  const entry = song.notes[songNoteIndex];
  playPianoTone(entry.note);
  animateKeyPress(entry.note);
  const part = getPartForNoteIndex(selectedSongId, songNoteIndex);
  showFeedback(
    `${part.label} · “${part.lyric}”`,
    `Ready on ${formatNotePlain(entry.note)} (“${entry.lyric}”). Press Start playing or Listen to hear this part.`,
    "focus",
  );
}

function toggleSongLoop() {
  songLoopEnabled = !songLoopEnabled;
  syncLoopButton();
  updateSongProgressUI();
  const part = getPartForNoteIndex(selectedSongId, songNoteIndex);
  showFeedback(
    songLoopEnabled ? `Looping ${part.label}` : "Loop turned off",
    songLoopEnabled
      ? `Repeating “${part.lyric}” until you switch parts or turn loop off.`
      : `Practice will continue naturally through the full song.`,
    songLoopEnabled ? "cool" : "happy",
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

function scheduleSongAutoListen() {
  scheduleAutoListen("songs");
}

function handleSongResult(result) {
  const target = currentTargetNote();
  const heardNote = noteNameFromMidi(result.midi);

  if (result.result === "correct") {
    songStars = recordCorrectAttempt(target, heardNote);
    songNoteIndex += 1;
    const range = getActiveSongRange(selectedSongId);

    saveProgress();
    saveSongProgress();
    elements.totalStars.textContent = String(state.totalStars);

    const finishedRange = songNoteIndex > range.end;
    if (finishedRange && !songLoopEnabled) {
      elements.progressTrack.setAttribute("aria-valuenow", String(range.length));
      renderSongNavigation(selectedSongId, range.end + 1);
      showSongReward();
      showFeedback(
        "You finished the song!",
        "Every single note sounded wonderful!",
        "congrats",
      );
      showEarnedStars(3);
      playRewardSound();
      return;
    }

    if (finishedRange) {
      songNoteIndex = range.start;
    }
    updateSongProgressUI();
    const nextEntry = SONGS[selectedSongId].notes[songNoteIndex];
    showEarnedStars(songStars);
    showFeedback(
      finishedRange ? "Loop complete!" : "Nice! Keep going!",
      finishedRange
        ? `Starting ${range.label} again on ${formatNotePlain(nextEntry.note)} (“${nextEntry.lyric}”).`
        : `Next is ${formatNotePlain(nextEntry.note)} (“${nextEntry.lyric}”). Getting ready to listen…`,
      finishedRange || currentStreak >= 3 ? "cool" : "excellent",
    );
    playSoftChime();
    scheduleSongAutoListen();
    return;
  }

  recordFailedAttempt(target, heardNote, result.result);
  if (result.result === "try_again") {
    showFeedback("Try once more!", `Hold ${formatNotePlain(target)} steady near your microphone.`, "come-on");
  } else {
    showFeedback(
      "Almost there!",
      `Try playing ${formatNotePlain(target)} next. Tap “Hear it” if you need a clue.`,
      "oops",
    );
  }
}

function showSongReward() {
  const song = SONGS[selectedSongId];
  songCompleted = true;
  notesGraduated = false;
  elements.notePrompt.hidden = true;
  elements.keyboardFrame.hidden = true;
  elements.songReward.hidden = false;
  if (elements.rewardTitle) {
    elements.rewardTitle.textContent = "You played every note!";
  }
  elements.rewardMessage.textContent =
    `You played all ${song.notes.length} notes of ${song.label}!`;
  elements.playSongAgainButton.textContent = "Play again";
  elements.chooseSongButton.textContent = "Next song";
  syncRecordButton();
}

function playRewardSound() {
  playToneSequence([523.25, 659.25, 783.99, 1046.5], {
    type: "triangle",
    step: 0.11,
    peakGain: 0.18,
    attack: 0.02,
    decay: 0.3,
    stop: 0.32,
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
  if (!SONGS[progress.song_id]) {
    return;
  }
  selectedSongId = progress.song_id;
  renderSongbook();
  const totalNotes = SONGS[selectedSongId].notes.length;
  songNoteIndex = Math.min(progress.completed_notes, totalNotes);
  if (practiceMode === "songs") {
    if (songNoteIndex >= totalNotes) {
      startSong(selectedSongId);
    } else {
      updateSongProgressUI();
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
  elements.authFootnoteText.textContent = isSignup ? "Already have an account?" : "New here?";
  elements.authFootnoteButton.textContent = isSignup ? "Log in" : "Create an account";
  elements.authError.textContent = "";
}

function openSettings() {
  if (!currentUser) {
    return;
  }
  clearAutoListen();
  elements.settingsName.value =
    currentUser.user_metadata?.display_name || currentUser.email?.split("@")[0] || "";
  elements.settingsEmail.value = currentUser.email || "";
  elements.settingsPassword.value = "";
  elements.settingsStatus.textContent = "";
  elements.settingsModal.hidden = false;
  elements.settingsName.focus();
}

function closeModals() {
  clearAutoListen();
  elements.authModal.hidden = true;
  elements.settingsModal.hidden = true;
  closePopovers();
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
  closePopovers();
  if (currentUser) {
    openSettings();
  } else {
    setAuthMode("login");
    elements.authModal.hidden = false;
    elements.authEmail.focus();
  }
});

Object.entries(POPOVERS).forEach(([name, { trigger, panel }]) => {
  if (!trigger || !panel) {
    return;
  }
  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    closePopovers(name);
    setPopoverOpen(name, panel.hidden);
  });
});

if (elements.optionsClose) {
  elements.optionsClose.addEventListener("click", () => setPopoverOpen("options", false));
}

if (elements.prevPartButton) {
  elements.prevPartButton.addEventListener("click", () => {
    setPopoverOpen("part", false);
    const idx = getPartIndexForNote(selectedSongId, songNoteIndex);
    jumpToSongPart(idx - 1);
  });
}

if (elements.nextPartButton) {
  elements.nextPartButton.addEventListener("click", () => {
    setPopoverOpen("part", false);
    const idx = getPartIndexForNote(selectedSongId, songNoteIndex);
    jumpToSongPart(idx + 1);
  });
}

document.addEventListener("click", (event) => {
  Object.entries(POPOVERS).forEach(([name, { menu, panel }]) => {
    if (panel && !panel.hidden && menu && !menu.contains(event.target)) {
      setPopoverOpen(name, false);
    }
  });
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
    if (
      !elements.recordButton.disabled &&
      elements.authModal.hidden &&
      elements.settingsModal.hidden &&
      !hasOpenPopover()
    ) {
      event.preventDefault();
      startPractice();
    }
  }
});

elements.loginTab.addEventListener("click", () => setAuthMode("login"));
elements.signupTab.addEventListener("click", () => setAuthMode("signup"));
elements.authFootnoteButton.addEventListener("click", () => {
  setAuthMode(authMode === "signup" ? "login" : "signup");
});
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

elements.notationButtons.forEach((button) => {
  button.addEventListener("click", () => setNotationMode(button.dataset.notation));
});

elements.togglePianoLabels.addEventListener("click", togglePianoLabels);
elements.toggleBlindKey.addEventListener("click", toggleBlindKey);
elements.toggleOctaveRange.addEventListener("click", toggleOctaveRange);

elements.noteModeButton.addEventListener("click", () => setPracticeMode("notes"));
elements.songModeButton.addEventListener("click", () => setPracticeMode("songs"));
elements.startSongButton.addEventListener("click", () => startSong(selectedSongId, { keepPart: true }));
elements.playPhraseButton.addEventListener("click", startPhrasePreview);
elements.songLoopButton.addEventListener("click", toggleSongLoop);
elements.playSongAgainButton.addEventListener("click", () => {
  if (notesGraduated) {
    setPracticeMode("songs");
  } else {
    startSong(selectedSongId);
  }
});
elements.chooseSongButton.addEventListener("click", () => {
  if (notesGraduated) {
    selectLevel(LEVELS.length);
    return;
  }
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

const warmAudio = () => {
  getAudioContext();
};
document.addEventListener("pointerdown", warmAudio, { once: true, passive: true });
document.addEventListener("keydown", warmAudio, { once: true, passive: true });

if (elements.staffBaseLayer) {
  drawStaffBase(elements.staffBaseLayer, { x1: 8, x2: 136, topY: 26, clefOffsetX: 0, clefStroke: 2.4, clefDotR: 2.5 });
}
preloadPipMoods();
syncNotationButtons();
syncPianoToggles();
renderSongbook();
renderSessionPanel();
setPipMood("happy");
function applyLaunchParams() {
  const params = new URLSearchParams(window.location.search);
  const songParam = params.get("song");
  const modeParam = params.get("mode");
  const levelParam = Number.parseInt(params.get("level") || "", 10);

  if (songParam && SONGS[songParam]) {
    selectedSongId = songParam;
    setPracticeMode("songs");
    return;
  }
  if (modeParam === "songs") {
    setPracticeMode("songs");
    return;
  }
  if (Number.isInteger(levelParam) && levelParam >= 1 && levelParam <= LEVELS.length) {
    selectLevel(levelParam);
  }
}

initSupabase();
render();
applyLaunchParams();
checkServer();
window.setInterval(checkServer, 5000);
