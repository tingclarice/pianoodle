# Pianoodle

A gamified AI web application that teaches kids piano notes with immediate pitch feedback, using only an ordinary laptop or phone microphone (no MIDI keyboard required).

- **SDG:** SDG 4 Quality Education, Target 4.a (effective learning environments)

---

## 1. Problem

Beginner child pianists practicing alone get no immediate, reliable, encouraging feedback on whether they played the right note. Existing apps often require a MIDI keyboard or give plain correct/incorrect verdicts that can discourage kids.

## 2. Scope

**In scope**
- Monophonic (one note at a time) playing
- One piano-type instrument (piano / electone)
- Laptop or phone microphone input
- Game levels with a target note
- Offline evaluation comparing two pitch detection methods

**Out of scope**
- Polyphonic (chords) detection
- MIDI keyboard input
- Required user accounts or database (core progress works in browser `localStorage`; Supabase auth and song sync are optional)
- CREPE model (listed as future work)

## 3. System Overview

Web app: browser records audio, Python backend detects pitch, browser shows game feedback.

```
Browser (mic capture)  ->  Backend API (FastAPI or Flask)  ->  Browser (game feedback)
   Web Audio API /           ffmpeg preprocessing                 stars, mascot,
   MediaRecorder             pitch model + decision logic         levels, sounds
```

### Pipeline (5 steps)

1. **Capture**: Browser captures mic audio in short buffered windows (Web Audio API / MediaRecorder) and sends it to the backend for low-latency processing.
2. **Preprocessing**: Backend converts audio to mono WAV with `ffmpeg` and normalizes volume.
3. **Pitch estimation**: Both models extract pitch and confidence.
   - **Basic Pitch** predicts note onsets and pitches directly, so each note is judged once.
   - **pYIN** outputs a frame-by-frame f0 track and voiced probabilities (not discrete notes). Isolate note segments with onset gating (`librosa.onset.onset_detect`), then per segment use the **median pitch** as the note estimate and the **mean voiced probability** as confidence.
4. **Decision**: Convert detected pitch to the nearest MIDI note. Mark **correct** if the **pitch class** (note name, ignoring octave) matches the target **and** confidence is above a threshold. If confidence is below the threshold, respond **"try again"**, never "wrong". Comparing pitch class avoids octave errors caused by harmonics.
5. **Game feedback**: 1 to 3 stars per note (always at least 1). Pip reacts with positive wording and matching expressions. Progress is kept in the browser (`localStorage`), with optional Supabase sync for song progress.

### Pitch detection methods

| Method | Type | Role |
|---|---|---|
| pYIN (via `librosa`; Mauch & Dixon, 2014) | Classical (YIN autocorrelation + HMM) | Baseline |
| Basic Pitch (Bittner et al., 2022) | Deep learning (lightweight CNN), outputs MIDI notes | Main method (expected to be deployed) |

Basic Pitch was chosen over CREPE because it is lightweight to host and provides onsets directly. Both are evaluated offline on identical clips, and the better one is deployed.

**Deployment rule:** Basic Pitch is deployed if it has higher pitch-class accuracy **and** lower FNR (especially in noisy conditions) with acceptable latency. Otherwise use pYIN.

## 4. Suggested Tech Stack

- **Backend:** Python, FastAPI (or Flask), `librosa`, `basic-pitch`, `ffmpeg`
- **Frontend:** Web app using Web Audio API / MediaRecorder (framework is the team's choice; keep it simple)
- **Evaluation:** Python scripts/notebooks producing metrics tables

## 5. Task Environment (PEAS)

| Element | Description |
|---|---|
| Performance | Note detection accuracy, false negative rate, end-to-end latency, child's enjoyment |
| Environment | Child playing piano at home, background noise, laptop/phone mic, game levels |
| Actuators | Screen (target note, feedback, stars, mascot messages) and sound effects |
| Sensors | Microphone audio, child's level selection |

Properties: partially observable, single-agent, stochastic, episodic per note / sequential across a level, dynamic, continuous, known.

## 6. Inputs and Outputs

- **Input:** Audio recording of a played piano note (plus the target note from the current level)
- **Output:** Pitch detection result (detected note, confidence) and feedback (correct / try again, stars, mascot message)

## 7. Evaluation Method

The evaluation scripts target 24 notes across C4–B5. The currently committed manifest has six clips per note (144 clean clips), selected from NSynth's acoustic and electronic keyboard sources. It is pitch-balanced but its current source mix is not balanced (102 electronic, 42 acoustic). The NSynth selector now balances both sources within each pitch when generating a new set. Generate noisy versions at 20, 10, and 5 dB SNR plus a low-quality microphone version of every clip, then run both methods on the **exact same clips**. The University of Iowa samples and the originally proposed 10 clips per note from C3–B4 are not currently in the committed evaluation set.

Metrics:
1. **Pitch-class accuracy**: % of clips where the detected note name (ignoring octave) matches ground truth.
2. **False negative rate (FNR)**: % of correctly played notes judged wrong or falling below the confidence threshold ("try again"). Treated as critical.
3. **Condition-specific robustness**: accuracy and FNR per microphone type and noise condition.
4. **Processing latency**: median inference time (ms) per clip.

Also tune the confidence threshold on this data.

### Evaluation scripts

`evaluation/scripts/build_manifest.py` builds a three-column manifest
(`filename,true_note,true_midi`) from note-named WAV clips such as `C4_01.wav`.
By default it checks the 24 notes from C4 to B5; use `--start-octave` to select
another two-octave range. It reports each note's clip count, writes the CSV,
and exits with a nonzero status if the counts are unbalanced.

`evaluation/scripts/select_nsynth.py` downloads and caches the NSynth test
split outside the repository by default (`~/.cache/pianoodle/`), then selects
the maximum equal number of acoustic and electronic keyboard clips for every
MIDI pitch 60–83 (synthetic keyboards are excluded). It writes mono WAVs and a
manifest with an `instrument_source` column, and prints source counts per note.
Use `--nsynth-dir` to provide an existing extracted dataset or `--cache-dir` to
change the download cache. The archive is available manually from
[the NSynth dataset page](https://magenta.tensorflow.org/datasets/nsynth).

`evaluation/scripts/augment.py` creates white-noise variants at 20, 10, and
5 dB SNR, plus cheap-mic variants, for every clean clip in a manifest. Pass
`--household-noise` with a WAV recording to generate the same SNR variants with
that noise as well. It stores generated audio under `evaluation/data/noisy/`
and writes a combined manifest there with a `condition` label on clean and
augmented clips. Mixed audio is saved as floating-point WAV to preserve the
requested SNR without integer clipping.

`evaluation/scripts/run_predictions.py` reads a manifest CSV with the columns
`filename,true_note,true_midi` and an optional `condition` column, runs pYIN
and Basic Pitch on each mono WAV clip, and writes one prediction row per clip
and method. Relative filenames are resolved from the manifest's directory.
The Basic Pitch model is loaded once for the run.

`evaluation/scripts/compute_metrics.py` reads the manifest and predictions CSV,
then writes an overall and per-condition confidence-threshold sweep to a
summary CSV. It also prints a table at `--report-threshold` (default `0.5`).
Pitch-class accuracy is the fraction of all clips with matching MIDI pitch
classes. FNR is the fraction not judged correct at the selected threshold:
either no note was detected, the pitch class differs, or confidence is below
threshold. CSV metric values are fractions from 0 to 1; the console table uses
percentages.

See [evaluation/RESULTS.md](evaluation/RESULTS.md) for the results template,
notes about the current dataset, and the reproduction guide. A threshold-sweep
output is stored in `evaluation/results/metrics.csv`, while the written
findings in `evaluation/RESULTS.md` are still pending. Python 3.11 is
recommended for this project; on native Windows, use 64-bit Python 3.11.
Basic Pitch requires TensorFlow `<2.15.1`; Python 3.12 did not resolve in the
Windows environment used to test this project.

Run the evaluation from the repository root:

```sh
python evaluation/scripts/select_nsynth.py
python evaluation/scripts/augment.py --manifest evaluation/data/clips/manifest.csv
python evaluation/scripts/run_predictions.py --manifest evaluation/data/noisy/manifest.csv --output evaluation/data/noisy/predictions.csv
python evaluation/scripts/compute_metrics.py --manifest evaluation/data/noisy/manifest.csv --predictions evaluation/data/noisy/predictions.csv --output evaluation/results/metrics.csv
```

On Windows PowerShell, either activate `.venv` first or use its interpreter
explicitly and enter each command on one line:

```powershell
.\.venv\Scripts\python.exe evaluation\scripts\select_nsynth.py
.\.venv\Scripts\python.exe evaluation\scripts\augment.py --manifest evaluation\data\clips\manifest.csv
.\.venv\Scripts\python.exe evaluation\scripts\run_predictions.py --manifest evaluation\data\noisy\manifest.csv --output evaluation\data\noisy\predictions.csv
.\.venv\Scripts\python.exe evaluation\scripts\compute_metrics.py --manifest evaluation\data\noisy\manifest.csv --predictions evaluation\data\noisy\predictions.csv --output evaluation\results\metrics.csv
```

### Backend prototype

The FastAPI backend prototype lives in `backend/`. It loads the Basic Pitch model once at startup, converts uploaded audio to normalized mono WAV via `ffmpeg`, compares pitch classes (`MIDI % 12`), and returns `"try_again"` whenever confidence falls below the configurable threshold.

### Set up and run locally (macOS and Windows)

These steps run both the backend and frontend on one computer. Clone the
repository and open a terminal in its root folder. Install Python 3.11 and
FFmpeg first:

**macOS (Terminal with Homebrew):**

```sh
brew install python@3.11 ffmpeg
git clone https://github.com/tingclarice/pianoodle.git
cd pianoodle
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r backend/requirements.txt
ffmpeg -version
```

**Windows (PowerShell):**

```powershell
winget install --id Python.Python.3.11 --exact
winget install --id Gyan.FFmpeg.Essentials --exact --source winget
```

After installation, restart PowerShell/VS Code so the updated PATH is loaded.
Then clone the repository and create the environment:

```powershell
git clone https://github.com/tingclarice/pianoodle.git
cd pianoodle
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
ffmpeg -version
```

If `ffmpeg -version` is not recognized, reopen the terminal first. The backend
cannot process recordings until FFmpeg is installed and available on PATH.

Start the backend from the repository root. Keep this terminal open:

**macOS** (with `.venv` activated):

```sh
python -m uvicorn backend.app.main:app --reload
```

**Windows (PowerShell):**

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload
```

The confidence threshold defaults to `0.5`. To override it, set
`CONFIDENCE_THRESHOLD` before starting Uvicorn (`export
CONFIDENCE_THRESHOLD=0.5` in macOS Terminal, or
`$env:CONFIDENCE_THRESHOLD = "0.5"` in PowerShell).

Open [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) and confirm
the response contains `"model_loaded": true`.

Endpoints:
- `GET /health` — server status, model load state, and active `confidence_threshold`
- `POST /api/evaluate-note` — `multipart/form-data` with `audio` (file), `target_note` (e.g. `C`, `F#`, `C4`), and optional `confidence_threshold` override. Returns:
  ```json
  { "detected_note": "C", "midi": 60, "confidence": 0.91, "result": "correct" }
  ```

### Frontend prototype

The static frontend in `frontend/` records a short microphone clip, sends it to
the local backend, displays encouraging feedback from Pip (with expression
sprites under `frontend/assets/pip/`), awards one to three stars for each
completed note, and saves level progress in browser local storage. It also
includes a **Songs** mode (with a live melody strip), a clickable two-octave
piano keyboard and **Hear it** button using synthesized Web Audio tones (usable
even when the backend is offline), and a **Space** shortcut to start listening.
Only use audible sound near the computer's microphone: the app cannot read
digital audio from another app or from headphones. The default setup expects
the frontend and backend to run on the same computer. In a second terminal,
from the repository root, start the frontend (no virtual environment required,
though `.venv` works too):

**macOS** (with `.venv` activated):

```sh
python -m http.server 5500 --directory frontend
```

```powershell
.\.venv\Scripts\python.exe -m http.server 5500 --directory frontend
```

Open [http://localhost:5500](http://localhost:5500) and allow microphone access
when the browser asks. If needed, allow microphone access for the browser in
macOS Privacy & Security settings or Windows Privacy & security settings. Play
one clear, sustained note near the computer's microphone; the page listens for
about two seconds after you click **Start playing**. The first prediction may
take longer while the model warms up. Keep the backend terminal running.

For **evaluation only**, install the additional packages into the same active
`.venv`:

```sh
python -m pip install -r evaluation/requirements.txt
```

The same command works in PowerShell after activating `.venv`; without
activating it, use
`.\.venv\Scripts\python.exe -m pip install -r evaluation\requirements.txt`.
Run the evaluation commands above from the repository root.

### Supabase accounts and song progress

The optional account and public-domain song feature uses Supabase email/password
authentication.

1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/migrations/202612240001_initial.sql`.
3. In Authentication > Providers, enable Email.
4. Copy the project URL and anonymous/public key.
5. Copy `frontend/supabase-config.example.js` to
   `frontend/supabase-config.js` and replace the placeholder values.
6. Restart the static frontend server.

The public-domain songs are currently pitch-only: Twinkle, Twinkle, Little Star;
Mary Had a Little Lamb; and Ode to Joy. The database stores per-user completed
note counts and stars. The anon key is intentionally public; row-level security
in the migration prevents users from reading or changing another user's
progress.

## 8. Repository Layout

```
pianoodle/
  backend/
    app/            # API routes, preprocessing, decision logic
    models/         # Basic Pitch wrapper
    tests/          # Backend unit and API tests
  frontend/
    assets/pip/     # Pip mascot avatar and expression sprites
    vendor/         # Bundled Supabase browser client
    index.html      # App markup
    styles.css      # Design system and responsive styles
    app.js          # Mic capture, Web Audio piano, levels, songs, Pip UI
    supabase-config.example.js
  evaluation/
    data/           # Clean clips + manifest (noisy/ is gitignored)
    results/        # Threshold-sweep metrics CSV
    scripts/        # Dataset, augmentation, prediction, and metrics scripts
    tests/          # Evaluation script tests
    RESULTS.md      # Findings template and reproduction guide
  supabase/
    migrations/     # Database schema and row-level security policies
  README.md
```

## 9. Work Plan and Ownership

| Week | Task | PIC |
|---|---|---|
| 1 | Select dataset, prepare balanced clips (two octaves), generate noisy/low-quality versions, set up pYIN and Basic Pitch scripts | Clarice |
| 1 | Backend project structure and audio preprocessing (ffmpeg) | Eileen |
| 1 | Frontend project structure and mic capture | Febby |
| 1 | Game flow, interface, and mascot design | Siane |
| 2 | Run both methods on all clips; compute accuracy, FNR, latency; tune threshold; write pitch-class decision logic | Clarice |
| 2 | Build backend API and integrate decision logic | Eileen |
| 2 | Build level and star system, connect to backend API | Febby |
| 2 | Mascot reactions and feedback screens | Siane |
| 3 | Integrate selected pitch model into API | Eileen |
| 3 | End-to-end testing and bug fixing | Eileen, Febby |
| 3 | Small-scale user testing with children, collect feedback | Siane |
| 3 | Improve UI from feedback | Siane, Febby |
| 3 | Write evaluation results section | Clarice |
| 3 | Finalize report and presentation | All |

## 10. Development Guidelines

- **Never show a harsh "wrong" when uncertain.** Low confidence maps to "try again".
- **Compare pitch classes, not octaves.**
- Every level result gives **at least 1 star**; mascot wording is always positive and encouraging.
- Keep it simple: core practice works offline from any account/database (Supabase sync is optional), and playing is monophonic only.
- Keep the backend stateless; one clip in, one JSON result out. Suggested response shape:
  ```json
  { "detected_note": "C", "midi": 60, "confidence": 0.91, "result": "correct | try_again | incorrect" }
  ```
  (Use `"incorrect"` only when confidence is high and the pitch class clearly differs.)
- Keep latency low (short audio windows, avoid heavy per-request model loading: load models once at startup).
- Both pitch methods must be runnable on identical inputs through a common interface so the evaluation stays fair.
- Kid-friendly UI: large buttons, bright visuals, minimal text.

## 11. Glossary (quick reference)

- **Pitch class:** note name regardless of octave (all Cs share one).
- **FNR:** correctly played notes wrongly rejected or flagged "try again".
- **Onset:** the moment a note begins.
- **Octave error:** correct note name, wrong octave (often from harmonics).
- **Monophonic:** one note at a time.
- **MIDI note:** numeric note representation; detected pitch is rounded to the nearest one.

## 12. References

- Bittner et al. (2022). A lightweight instrument-agnostic model for polyphonic note transcription and multipitch estimation. ICASSP. https://arxiv.org/abs/2203.09893
- Deterding et al. (2011). From game design elements to gamefulness. MindTrek. https://doi.org/10.1145/2181037.2181040
- Engel et al. (2017). Neural audio synthesis of musical notes with WaveNet autoencoders. ICML (PMLR 70). https://arxiv.org/abs/1704.01279
- Kim et al. (2018). CREPE: A convolutional representation for pitch estimation. ICASSP. https://doi.org/10.1109/ICASSP.2018.8461329
- Mauch & Dixon (2014). pYIN. ICASSP. https://doi.org/10.1109/ICASSP.2014.6853678
- McFee et al. (2015). librosa. SciPy. https://doi.org/10.25080/Majora-7b98e3ed-003
- Russell & Norvig (2021). Artificial Intelligence: A Modern Approach (4th ed.).
- United Nations (2015). Transforming our world: The 2030 Agenda. https://sdgs.un.org/2030agenda
- University of Iowa Electronic Music Studios (n.d.). Musical instrument samples. https://theremin.music.uiowa.edu/MIS.html
