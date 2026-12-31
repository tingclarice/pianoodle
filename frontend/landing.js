"use strict";

(() => {
  const NOTE_FREQUENCIES = {
    C4: 261.63,
    "C#4": 277.18,
    D4: 293.66,
    "D#4": 311.13,
    E4: 329.63,
    F4: 349.23,
    "F#4": 369.99,
    G4: 392.0,
    "G#4": 415.3,
    A4: 440.0,
    "A#4": 466.16,
    B4: 493.88,
    C5: 523.25,
  };

  /* Vertical treble staff positions: E4 line = 64, 5px per diatonic step */
  const STAFF_POSITIONS = {
    C4: { y: 74, ledger: true, sharp: false },
    "C#4": { y: 74, ledger: true, sharp: true },
    D4: { y: 69, ledger: false, sharp: false },
    "D#4": { y: 69, ledger: false, sharp: true },
    E4: { y: 64, ledger: false, sharp: false },
    F4: { y: 59, ledger: false, sharp: false },
    "F#4": { y: 59, ledger: false, sharp: true },
    G4: { y: 54, ledger: false, sharp: false },
    "G#4": { y: 54, ledger: false, sharp: true },
    A4: { y: 49, ledger: false, sharp: false },
    "A#4": { y: 49, ledger: false, sharp: true },
    B4: { y: 44, ledger: false, sharp: false },
    C5: { y: 39, ledger: false, sharp: false },
  };

  const NOTE_REACTIONS = {
    C4: { mood: "happy", line: "Middle C! That's the cozy home base of the piano." },
    "C#4": { mood: "cool", line: "Ooh, C sharp! Black keys sound super jazzy." },
    D4: { mood: "happy", line: "Nice D4! Right between the two black keys." },
    "D#4": { mood: "cool", line: "D sharp! Fancy fingers!" },
    E4: { mood: "excellent", line: "Bright E4! That sits right on the bottom staff line." },
    F4: { mood: "happy", line: "Clear F4! You found the key right before the three black keys." },
    "F#4": { mood: "cool", line: "F sharp! Looking like a real concert pianist." },
    G4: { mood: "excellent", line: "Sparkly G4! That's the treble clef's favorite line." },
    "G#4": { mood: "cool", line: "G sharp! Smooth and mysterious." },
    A4: { mood: "happy", line: "Golden A4! Orchestras tune to this very note." },
    "A#4": { mood: "cool", line: "A sharp! You're exploring the whole keyboard." },
    B4: { mood: "lets-go", line: "High B4! Almost all the way up to C5!" },
    C5: { mood: "excellent", line: "High C5! You climbed the whole octave!" },
  };

  const SONG_PREVIEWS = {
    "twinkle-twinkle": ["C4", "C4", "G4", "G4", "A4", "A4", "G4"],
    "mary-lamb": ["E4", "D4", "C4", "D4", "E4", "E4", "E4"],
    "ode-to-joy": ["E4", "E4", "F4", "G4", "G4", "F4", "E4", "D4"],
  };

  const PIP_MOODS = {
    happy: {
      src: "assets/pip/pip-happy.png",
      alt: "Pip smiling warmly with pink hearts",
      line: "Yay! You found the note on the very first try!",
      chime: ["C4", "E4", "G4"],
    },
    focus: {
      src: "assets/pip/pip-focus.png",
      alt: "Pip focusing carefully on a piano keyboard",
      line: "Shhh... I'm listening closely to your piano!",
      chime: ["G4", "A4"],
    },
    excellent: {
      src: "assets/pip/pip-excellent.png",
      alt: "Pip cheering while holding a gold star",
      line: "Three shiny gold stars for you!",
      chime: ["C4", "E4", "G4", "C5"],
    },
    congrats: {
      src: "assets/pip/pip-congrats.png",
      alt: "Pip celebrating with a party popper and musical notes",
      line: "You finished the whole song! Encore, encore!",
      chime: ["G4", "A4", "B4", "C5"],
    },
    cool: {
      src: "assets/pip/pip-cool.png",
      alt: "Pip wearing sunglasses and purple headphones",
      line: "Look at you playing sharps like a total pro.",
      chime: ["D#4", "G4", "A#4"],
    },
    sleepy: {
      src: "assets/pip/pip-sleepy.png",
      alt: "Pip yawning sleepily",
      line: "Yaaawn... tap a piano key whenever you're ready to wake me up.",
      chime: ["G4", "E4", "C4"],
    },
  };

  const KEYBOARD_MAP = {
    a: "C4",
    w: "C#4",
    s: "D4",
    e: "D#4",
    d: "E4",
    f: "F4",
    t: "F#4",
    g: "G4",
    y: "G#4",
    h: "A4",
    u: "A#4",
    j: "B4",
    k: "C5",
  };

  const PIP_SPRITE_URLS = [
    "assets/pip/pip-come-on.png",
    "assets/pip/pip-happy.png",
    "assets/pip/pip-focus.png",
    "assets/pip/pip-excellent.png",
    "assets/pip/pip-congrats.png",
    "assets/pip/pip-cool.png",
    "assets/pip/pip-lets-go.png",
    "assets/pip/pip-sleepy.png",
  ];

  let audioCtx = null;
  let notationMode = "letters";
  let recentNotes = [];
  let activePreview = null;

  const heroKeyboard = document.getElementById("hero-keyboard");
  const heroPipSprite = document.getElementById("hero-pip-sprite");
  const heroPipSpeech = document.getElementById("hero-pip-speech");
  const heroPipHint = document.getElementById("hero-pip-hint");
  const heroBurst = document.getElementById("hero-burst");
  const heroStaffNote = document.getElementById("hero-staff-note");
  const heroStaffLabel = document.getElementById("hero-staff-label");
  const notationLettersBtn = document.getElementById("notation-letters");
  const notationNumbersBtn = document.getElementById("notation-numbers");
  const focusPianoLink = document.getElementById("focus-piano-link");
  const moodPipSprite = document.getElementById("mood-pip-sprite");
  const moodPipLine = document.getElementById("mood-pip-line");
  const moodButtons = Array.from(document.querySelectorAll(".mood-btn"));
  const previewButtons = Array.from(document.querySelectorAll("[data-preview-song]"));

  function preloadSprites() {
    PIP_SPRITE_URLS.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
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

  function triggerPianoTone(ctx, freq, gainScale = 1, duration = 1.05) {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.24 * gainScale, now + 0.004);
    master.gain.exponentialRampToValueAtTime(0.075 * gainScale, now + 0.32);
    master.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    master.connect(ctx.destination);

    const fundamental = ctx.createOscillator();
    fundamental.type = "triangle";
    fundamental.frequency.setValueAtTime(freq, now);
    fundamental.connect(master);

    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, now);
    overtoneGain.gain.setValueAtTime(0.2, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    overtone.connect(overtoneGain);
    overtoneGain.connect(master);

    fundamental.start(now);
    overtone.start(now);
    fundamental.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  function playNoteSound(noteName, gainScale = 1, duration = 1.05) {
    const freq = NOTE_FREQUENCIES[noteName];
    const ctx = getAudioContext();
    if (!freq || !ctx) {
      return;
    }
    if (ctx.state === "running") {
      triggerPianoTone(ctx, freq, gainScale, duration);
    } else {
      ctx.resume().then(() => triggerPianoTone(ctx, freq, gainScale, duration)).catch(() => {});
    }
  }

  function playChime(notes, stepMs = 115) {
    notes.forEach((noteName, index) => {
      window.setTimeout(() => {
        playNoteSound(noteName, 0.72, 0.75);
      }, index * stepMs);
    });
  }

  function bounceSprite(imgEl, className) {
    if (!imgEl) {
      return;
    }
    imgEl.classList.remove(className);
    void imgEl.offsetWidth;
    imgEl.classList.add(className);
  }

  function spawnBurst(symbols, colors) {
    if (!heroBurst) {
      return;
    }
    const count = symbols.length;
    symbols.forEach((glyph, idx) => {
      const span = document.createElement("span");
      span.className = "burst-glyph";
      span.textContent = glyph;
      const angle = (-135 + (idx / Math.max(1, count - 1)) * 120) * (Math.PI / 180);
      const dist = 48 + (idx % 2) * 18;
      span.style.setProperty("--dx", `${Math.round(Math.cos(angle) * dist)}px`);
      span.style.setProperty("--dy", `${Math.round(Math.sin(angle) * dist)}px`);
      span.style.setProperty("--rot", `${(idx % 2 === 0 ? -1 : 1) * 14}deg`);
      span.style.color = colors[idx % colors.length];
      heroBurst.appendChild(span);
      window.setTimeout(() => span.remove(), 800);
    });
  }

  function drawStaffNote(noteName) {
    if (!heroStaffNote) {
      return;
    }
    const pos = STAFF_POSITIONS[noteName];
    if (!pos) {
      return;
    }

    const x = 86;
    const stemDown = pos.y <= 44;
    const svgParts = [];

    if (pos.ledger) {
      svgParts.push(
        `<line x1="${x - 13}" y1="${pos.y}" x2="${x + 13}" y2="${pos.y}" stroke="#231738" stroke-width="1.6"/>`
      );
    }

    if (pos.sharp) {
      svgParts.push(
        `<text x="${x - 19}" y="${pos.y + 5}" font-family="Fredoka, sans-serif" font-size="16" font-weight="700" fill="#5C3B9B">#</text>`
      );
    }

    if (stemDown) {
      svgParts.push(
        `<line x1="${x - 5.5}" y1="${pos.y}" x2="${x - 5.5}" y2="${pos.y + 26}" stroke="#5C3B9B" stroke-width="2.1" stroke-linecap="round"/>`
      );
    } else {
      svgParts.push(
        `<line x1="${x + 5.5}" y1="${pos.y}" x2="${x + 5.5}" y2="${pos.y - 26}" stroke="#5C3B9B" stroke-width="2.1" stroke-linecap="round"/>`
      );
    }

    svgParts.push(
      `<ellipse cx="${x}" cy="${pos.y}" rx="6.8" ry="5.1" transform="rotate(-18 ${x} ${pos.y})" fill="#5C3B9B" stroke="#231738" stroke-width="1.4"/>`
    );

    heroStaffNote.innerHTML = svgParts.join("");

    if (heroStaffLabel) {
      const keyBtn = heroKeyboard ? heroKeyboard.querySelector(`[data-note="${CSS.escape(noteName)}"]`) : null;
      const displayVal = keyBtn
        ? notationMode === "numbers"
          ? `${keyBtn.dataset.number} (${noteName})`
          : noteName
        : noteName;
      heroStaffLabel.textContent = `You played ${displayVal}`;
      heroStaffLabel.classList.add("is-active");
    }
  }

  function endsWithSequence(history, target) {
    if (history.length < target.length) {
      return false;
    }
    const start = history.length - target.length;
    for (let i = 0; i < target.length; i += 1) {
      if (history[start + i] !== target[i]) {
        return false;
      }
    }
    return true;
  }

  function pressHeroKey(noteName) {
    const keyBtn = heroKeyboard ? heroKeyboard.querySelector(`[data-note="${CSS.escape(noteName)}"]`) : null;
    if (keyBtn) {
      if (keyBtn._pressTimer) {
        window.clearTimeout(keyBtn._pressTimer);
      }
      keyBtn.classList.add("is-pressed");
      keyBtn._pressTimer = window.setTimeout(() => {
        keyBtn.classList.remove("is-pressed");
        keyBtn._pressTimer = null;
      }, 170);
    }

    playNoteSound(noteName);
    drawStaffNote(noteName);

    recentNotes.push(noteName);
    if (recentNotes.length > 8) {
      recentNotes = recentNotes.slice(-8);
    }

    const isTwinkle = endsWithSequence(recentNotes, ["C4", "C4", "G4", "G4"]);
    const isMary = endsWithSequence(recentNotes, ["E4", "D4", "C4", "D4", "E4"]);

    if (isTwinkle) {
      heroPipSprite.src = "assets/pip/pip-congrats.png";
      heroPipSpeech.textContent = "Whoa, that's Twinkle, Twinkle, Little Star!";
      heroPipHint.textContent = "Keep going with A, A, G, or play the full song inside!";
      bounceSprite(heroPipSprite, "is-bouncing");
      spawnBurst(["★", "♪", "★", "♫", "★"], ["#D89614", "#5C3B9B", "#D64F3F", "#3D6FA8", "#3E7C59"]);
      recentNotes = [];
      return;
    }

    if (isMary) {
      heroPipSprite.src = "assets/pip/pip-congrats.png";
      heroPipSpeech.textContent = "Hey! That's Mary Had a Little Lamb!";
      heroPipHint.textContent = "You're already ready for the full practice room!";
      bounceSprite(heroPipSprite, "is-bouncing");
      spawnBurst(["★", "♫", "★", "♪"], ["#3E7C59", "#D89614", "#E46F9E", "#5C3B9B"]);
      recentNotes = [];
      return;
    }

    const reaction = NOTE_REACTIONS[noteName];
    if (reaction) {
      heroPipSprite.src = `assets/pip/pip-${reaction.mood}.png`;
      heroPipSpeech.textContent = reaction.line;
      heroPipHint.textContent = "Try C, C, G, G for a surprise ♪";
      bounceSprite(heroPipSprite, "is-bouncing");
      spawnBurst(["♪", "★"], ["#5C3B9B", "#D89614"]);
    }
  }

  function setNotationMode(mode) {
    notationMode = mode;
    const isLetters = mode === "letters";
    notationLettersBtn.classList.toggle("is-active", isLetters);
    notationNumbersBtn.classList.toggle("is-active", !isLetters);
    notationLettersBtn.setAttribute("aria-pressed", String(isLetters));
    notationNumbersBtn.setAttribute("aria-pressed", String(!isLetters));

    if (!heroKeyboard) {
      return;
    }
    heroKeyboard.querySelectorAll(".key-white").forEach((btn) => {
      const labelEl = btn.querySelector(".key-name");
      if (labelEl) {
        labelEl.textContent = isLetters ? btn.dataset.letter : btn.dataset.number;
      }
    });
    heroKeyboard.querySelectorAll(".key-black").forEach((btn) => {
      const labelEl = btn.querySelector(".key-black-name");
      if (labelEl) {
        labelEl.textContent = isLetters ? btn.dataset.letter : btn.dataset.number;
      }
    });
  }

  function stopSongPreview() {
    if (!activePreview) {
      return;
    }
    activePreview.timers.forEach((id) => window.clearTimeout(id));
    activePreview.button.textContent = "Listen ♪";
    activePreview.button.classList.remove("is-playing");
    activePreview.button.setAttribute("aria-pressed", "false");
    activePreview.pips.forEach((pip) => pip.classList.remove("is-lit"));
    activePreview = null;
  }

  function startSongPreview(songId, button) {
    const sequence = SONG_PREVIEWS[songId];
    if (!sequence) {
      return;
    }

    const wasSame = activePreview && activePreview.songId === songId;
    stopSongPreview();
    if (wasSame) {
      return;
    }

    const ticket = button.closest(".concert-ticket");
    const pips = ticket ? Array.from(ticket.querySelectorAll(".melody-pip")) : [];
    const timers = [];

    button.textContent = "Stop ■";
    button.classList.add("is-playing");
    button.setAttribute("aria-pressed", "true");

    const stepMs = 340;
    sequence.forEach((noteName, index) => {
      const id = window.setTimeout(() => {
        pips.forEach((pip, pipIdx) => pip.classList.toggle("is-lit", pipIdx === index));
        playNoteSound(noteName, 0.85, 0.8);
      }, index * stepMs);
      timers.push(id);
    });

    const endId = window.setTimeout(() => {
      stopSongPreview();
    }, sequence.length * stepMs + 280);
    timers.push(endId);

    activePreview = { songId, button, pips, timers };
  }

  function selectPipMood(moodKey) {
    const mood = PIP_MOODS[moodKey];
    if (!mood) {
      return;
    }
    moodButtons.forEach((btn) => {
      const isSelected = btn.dataset.mood === moodKey;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
    if (moodPipSprite) {
      moodPipSprite.src = mood.src;
      moodPipSprite.alt = mood.alt;
      bounceSprite(moodPipSprite, "is-pop");
    }
    if (moodPipLine) {
      moodPipLine.textContent = mood.line;
    }
    playChime(mood.chime, 110);
  }

  /* Wire hero mini piano clicks & touch */
  if (heroKeyboard) {
    heroKeyboard.querySelectorAll("button[data-note]").forEach((keyBtn) => {
      keyBtn.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        pressHeroKey(keyBtn.dataset.note);
      });
      keyBtn.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          pressHeroKey(keyBtn.dataset.note);
        }
      });
    });
  }

  /* Computer keyboard shortcuts A to K (and W E T Y U for sharps) */
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const tag = event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") {
      return;
    }
    const noteName = KEYBOARD_MAP[event.key.toLowerCase()];
    if (noteName) {
      pressHeroKey(noteName);
    }
  });

  if (notationLettersBtn && notationNumbersBtn) {
    notationLettersBtn.addEventListener("click", () => setNotationMode("letters"));
    notationNumbersBtn.addEventListener("click", () => setNotationMode("numbers"));
  }

  if (focusPianoLink && heroKeyboard) {
    focusPianoLink.addEventListener("click", () => {
      const firstKey = heroKeyboard.querySelector('[data-note="C4"]');
      if (firstKey) {
        window.setTimeout(() => firstKey.focus({ preventScroll: true }), 260);
      }
    });
  }

  previewButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      startSongPreview(btn.dataset.previewSong, btn);
    });
  });

  moodButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectPipMood(btn.dataset.mood);
    });
  });

  preloadSprites();
})();
