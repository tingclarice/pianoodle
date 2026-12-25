# Pianoodle

A gamified AI web application that teaches kids piano notes with immediate pitch feedback, using only an ordinary laptop or phone microphone (no MIDI keyboard required).

- **Live app:** [https://pianoodle-frontend.vercel.app](https://pianoodle-frontend.vercel.app)
- **Backend API:** [https://pianoodle-backend.vercel.app](https://pianoodle-backend.vercel.app)
- **SDG:** SDG 4 Quality Education, Target 4.a (effective learning environments)

---

## 1. Problem

Beginner child pianists practicing alone get no immediate, reliable, encouraging feedback on whether they played the right note. Existing apps often require a MIDI keyboard or give plain correct/incorrect verdicts that can discourage kids.

## 2. Scope

**In scope**
- Monophonic (one note at a time) playing
- One piano-type instrument (piano / electone)
- Laptop or phone microphone input
- Practice levels and public-domain songs with a target note
- Offline evaluation comparing two pitch detection methods

**Out of scope**
- Polyphonic (chords) detection
- MIDI keyboard input
- Required user accounts or database (core progress works in browser `localStorage`; Supabase auth and song sync are optional)
- CREPE model (listed as future work)

## 3. System Overview

Web app: browser records audio, Python backend detects pitch, browser shows game feedback.

```
Browser (mic capture)   ->  Backend API (FastAPI)            ->  Browser (game feedback)
  Web Audio API               WAV normalize (ffmpeg fallback)      stars, Pip mascot,
  (22.05 kHz mono WAV)        Basic Pitch ONNX + decision logic    levels, songs, sounds
```

### Pipeline (5 steps)

1. **Capture**: Browser captures ~2.2 s of microphone audio as 22,050 Hz, 16-bit mono PCM WAV using the Web Audio API and sends it to the backend.
2. **Preprocessing**: Ready-to-use 16-bit mono WAV clips are peak-normalized directly. Other formats or sample rates fall back to `ffmpeg` conversion to mono WAV.
3. **Pitch estimation**: Both evaluated models extract pitch and confidence.
   - **Basic Pitch** predicts note activations and onsets directly across the 88 piano keys. The deployed API runs the bundled `nmp.onnx` model via ONNX Runtime (`backend/models/basic_pitch_onnx.py`), falling back to `basic-pitch` if installed.
   - **pYIN** outputs a frame-by-frame f0 track and voiced probabilities (not discrete notes). Onset gating (`librosa.onset.onset_detect`) isolates note segments, using the **median pitch** as the note estimate and the **mean voiced probability** as confidence.
4. **Decision**: Convert detected pitch to the nearest MIDI note. Mark **correct** if the **pitch class** (note name, ignoring octave) matches the target **and** confidence is above a threshold. If confidence is below the threshold, respond **"try again"**, never "wrong". Comparing pitch class avoids octave errors caused by harmonics.
5. **Game feedback**: 1 to 3 stars per note (always at least 1). Pip reacts with positive wording and matching expression sprites. Progress is kept in the browser (`localStorage`), with optional Supabase sync for song progress.

### Pitch detection methods

| Method | Type | Role |
|---|---|---|
| pYIN (via `librosa`; Mauch & Dixon, 2014) | Classical (YIN autocorrelation + HMM) | Baseline |
| Basic Pitch (Bittner et al., 2022) | Deep learning (lightweight CNN), outputs MIDI notes | Deployed method (via ONNX Runtime) |

Basic Pitch was chosen over CREPE because it is lightweight to host and provides onsets directly. Both methods are evaluated offline on identical clips.

**Deployment rule:** Basic Pitch is deployed if it has higher pitch-class accuracy **and** lower FNR (especially in noisy conditions) with acceptable latency. Otherwise use pYIN.

## 4. Tech Stack

- **Backend:** Python, FastAPI, Uvicorn, NumPy, ONNX Runtime (bundled Basic Pitch `nmp.onnx`), `ffmpeg` (optional fallback for non-WAV uploads)
- **Frontend:** HTML, CSS, vanilla JavaScript, Web Audio API (WAV mic capture and clickable piano tones), Pip mascot sprites
- **Accounts / Database (optional):** Supabase (email/password authentication and Postgres with row-level security for song progress)
- **Hosting:** Vercel (separate projects for `frontend/` and `backend/`)
- **Evaluation:** Python scripts using `librosa`, `basic-pitch`, NumPy, and CSV reporting

## 5. Task Environment (PEAS)

| Element | Description |
|---|---|
| Performance | Note detection accuracy, false negative rate, end-to-end latency, child's enjoyment |
| Environment | Child playing piano at home, background noise, laptop/phone mic, game levels |
| Actuators | Screen (target note, feedback, stars, mascot messages) and sound effects |
| Sensors | Microphone audio, child's mode/level/song selection |

Properties: partially observable, single-agent, stochastic, episodic per note / sequential across a level or song, dynamic, continuous, known.

## 6. Inputs and Outputs

- **Input:** Audio recording of a played piano note (plus the target note from the current level or song)
- **Output:** Pitch detection result (detected note, MIDI number, confidence) and feedback (`correct` / `try_again` / `incorrect`, stars, Pip reaction)

## 7. Evaluation Method

The evaluation scripts target 24 notes across C4–B5. The committed manifest has six clips per note (144 clean clips), selected from NSynth's acoustic and electronic keyboard sources. It is pitch-balanced, though its current source mix is not balanced (102 electronic, 42 acoustic). The NSynth selector now balances both sources within each pitch when generating a new set. Generate noisy versions at 20, 10, and 5 dB SNR plus a low-quality microphone version of every clip, then run both methods on the **exact same clips**.

Metrics:
1. **Pitch-class accuracy**: % of clips where the detected note name (ignoring octave) matches ground truth.
2. **False negative rate (FNR)**: % of correctly played notes judged wrong or falling below the confidence threshold ("try again"). Treated as critical.
3. **Condition-specific robustness**: accuracy and FNR per microphone type and noise condition.
4. **Processing latency**: median inference time (ms) per clip.

Also tune the confidence threshold on this data.

### Evaluation scripts

`evaluation/scripts/build_manifest.py` builds a three-column manifest (`filename,true_note,true_midi`) from note-named WAV clips such as `C4_01.wav`. By default it checks the 24 notes from C4 to B5; use `--start-octave` to select another two-octave range. It reports each note's clip count, writes the CSV, and exits with a nonzero status if the counts are unbalanced.

`evaluation/scripts/select_nsynth.py` downloads and caches the NSynth test split outside the repository by default (`~/.cache/pianoodle/`), then selects the maximum equal number of acoustic and electronic keyboard clips for every MIDI pitch 60–83 (synthetic keyboards are excluded). It writes mono WAVs and a manifest with an `instrument_source` column, and prints source counts per note. Use `--nsynth-dir` to provide an existing extracted dataset or `--cache-dir` to change the download cache. The archive is available manually from [the NSynth dataset page](https://magenta.tensorflow.org/datasets/nsynth).

`evaluation/scripts/augment.py` creates white-noise variants at 20, 10, and 5 dB SNR, plus cheap-mic variants, for every clean clip in a manifest. Pass `--household-noise` with a WAV recording to generate the same SNR variants with that noise as well. It stores generated audio under `evaluation/data/noisy/` and writes a combined manifest there with a `condition` label on clean and augmented clips. Mixed audio is saved as floating-point WAV to preserve the requested SNR without integer clipping.

`evaluation/scripts/run_predictions.py` reads a manifest CSV with the columns `filename,true_note,true_midi` and an optional `condition` column, runs pYIN and Basic Pitch on each mono WAV clip, and writes one prediction row per clip and method. Relative filenames are resolved from the manifest's directory. The Basic Pitch model is loaded once for the run.

`evaluation/scripts/compute_metrics.py` reads the manifest and predictions CSV, then writes an overall and per-condition confidence-threshold sweep to a summary CSV. It also prints a table at `--report-threshold` (default `0.5`). Pitch-class accuracy is the fraction of all clips with matching MIDI pitch classes. FNR is the fraction not judged correct at the selected threshold: either no note was detected, the pitch class differs, or confidence is below threshold. CSV metric values are fractions from 0 to 1; the console table uses percentages.

See [evaluation/RESULTS.md](evaluation/RESULTS.md) for the results template, dataset notes, and reproduction guide. Threshold-sweep output is stored in `evaluation/results/metrics.csv`, while the written findings in `evaluation/RESULTS.md` are still pending. Python 3.11 is needed for the evaluation environment (on Windows, 64-bit Python 3.11) because `basic-pitch` with TensorFlow `<2.15.1` does not resolve on Python 3.12.

Run the evaluation from the repository root:

```sh
python evaluation/scripts/select_nsynth.py
python evaluation/scripts/augment.py --manifest evaluation/data/clips/manifest.csv
python evaluation/scripts/run_predictions.py --manifest evaluation/data/noisy/manifest.csv --output evaluation/data/noisy/predictions.csv
python evaluation/scripts/compute_metrics.py --manifest evaluation/data/noisy/manifest.csv --predictions evaluation/data/noisy/predictions.csv --output evaluation/results/metrics.csv
```

On Windows PowerShell, either activate `.venv` first or use its interpreter explicitly and enter each command on one line:

```powershell
.\.venv\Scripts\python.exe evaluation\scripts\select_nsynth.py
.\.venv\Scripts\python.exe evaluation\scripts\augment.py --manifest evaluation\data\clips\manifest.csv
.\.venv\Scripts\python.exe evaluation\scripts\run_predictions.py --manifest evaluation\data\noisy\manifest.csv --output evaluation\data\noisy\predictions.csv
.\.venv\Scripts\python.exe evaluation\scripts\compute_metrics.py --manifest evaluation\data\noisy\manifest.csv --predictions evaluation\data\noisy\predictions.csv --output evaluation\results\metrics.csv
```

## 8. Running Locally

### Backend API

The FastAPI backend lives in `backend/`. It loads the Basic Pitch ONNX model (`backend/models/nmp.onnx`) once per process using ONNX Runtime (falling back to `basic-pitch` if installed), normalizes uploaded mono WAV clips directly (using `ffmpeg` only for non-WAV/stereo inputs), compares pitch classes (`MIDI % 12`), and returns `"try_again"` whenever confidence falls below the configurable threshold.

**macOS (Terminal):**

```sh
git clone https://github.com/tingclarice/pianoodle.git
cd pianoodle
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r backend/requirements.txt
```

**Windows (PowerShell):**

```powershell
git clone https://github.com/tingclarice/pianoodle.git
cd pianoodle
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

*(Install FFmpeg only if you plan to upload WebM/OGG/stereo audio or run the non-WAV test case in `backend/tests/test_api.py`.)*

Start the backend from the repository root:

```sh
# macOS (with .venv activated)
python -m uvicorn backend.app.main:app --reload

# Windows PowerShell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload
```

Environment variables (all optional):
- `CONFIDENCE_THRESHOLD` — defaults to `0.5`
- `CORS_ORIGINS` — comma-separated allowed origins (defaults to `*`)
- `SAMPLE_RATE` — defaults to `22050`
- `FFMPEG_BIN` — defaults to `ffmpeg`

Open [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) and confirm `"model_loaded": true`.

Endpoints:
- `GET /` — basic service status
- `GET /health` — server status, model load state, and active `confidence_threshold`
- `POST /api/evaluate-note` — `multipart/form-data` with `audio` (file), `target_note` (e.g. `C`, `F#`, `C4`), and optional `confidence_threshold` override. Returns:
  ```json
  { "detected_note": "C", "midi": 60, "confidence": 0.91, "result": "correct" }
  ```

Run backend tests from the repository root:

```sh
python -m pytest backend/tests
```

### Frontend

The static frontend in `frontend/` records 22,050 Hz mono PCM WAV audio from the microphone via the Web Audio API, sends it to the backend configured in `frontend/config.js`, displays encouraging feedback from Pip (`frontend/assets/pip/`), awards 1 to 3 stars per note, and saves level progress in `localStorage`. It includes:
- **Notes mode** with 10-note practice levels and step-dot progress
- **Songs mode** with a live melody strip (Twinkle, Twinkle, Little Star; Mary Had a Little Lamb; Ode to Joy)
- **Clickable two-octave piano keyboard** and **Hear it** button using synthesized Web Audio tones (works even when the backend is offline)
- **Space** shortcut to start listening

By default, `frontend/config.js` points to the live Vercel backend (`https://pianoodle-backend.vercel.app`). To test against a local backend, change `window.PIANOODLE_API_BASE_URL` in `frontend/config.js` to `"http://127.0.0.1:8000"`.

Start the static server in a second terminal (no virtual environment required):

```sh
python -m http.server 5500 --directory frontend
```

Open [http://localhost:5500](http://localhost:5500) and allow microphone access when the browser asks. Play one clear, sustained note near the microphone; the app listens for about two seconds after you click **Start playing** (or press **Space**).

For **evaluation only**, install the extra evaluation dependencies into a Python 3.11 `.venv`:

```sh
python -m pip install -r evaluation/requirements.txt
```

### Supabase accounts and song progress (optional)

The optional account and song-sync feature uses Supabase email/password authentication.

1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase/migrations/202612240001_initial.sql`.
3. In Authentication > Providers, enable Email.
4. Copy the project URL and anonymous/publishable key.
5. Copy `frontend/supabase-config.example.js` to `frontend/supabase-config.js` and replace the placeholder values.
6. Restart the static frontend server.

The public-domain songs are pitch-only: Twinkle, Twinkle, Little Star; Mary Had a Little Lamb; and Ode to Joy. The database stores per-user completed note counts and stars. The anon/publishable key is intentionally public; row-level security in the migration prevents users from reading or changing another user's progress.

## 9. Deployment (Vercel)

Both the frontend and FastAPI backend are deployed on Vercel as separate projects from the same repository:

1. **Backend project (`pianoodle-backend`)**
   - **Root Directory:** `backend`
   - **Environment Variables:** `CORS_ORIGINS=https://pianoodle-frontend.vercel.app`
   - Uses `backend/requirements.txt`, `backend/app/main.py`, and the bundled `backend/models/nmp.onnx` model via ONNX Runtime (no `ffmpeg` or TensorFlow needed in serverless).
2. **Frontend project (`pianoodle-frontend`)**
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Other`
   - **Environment Variables:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`
   - **Build Command:**
     ```sh
     printf 'window.PIANOODLE_SUPABASE_CONFIG={url:"%s",anonKey:"%s"};\n' "$SUPABASE_URL" "$SUPABASE_ANON_KEY" > supabase-config.js
     ```
   - **Output Directory:** `.`
   - Points to the live backend URL via `frontend/config.js`.
3. **Supabase URL Configuration**
   - **Site URL:** `https://pianoodle-frontend.vercel.app`
   - **Redirect URLs:** `https://pianoodle-frontend.vercel.app/**`

A `Dockerfile` and `.dockerignore` are also included in the repository root for containerized hosting.

## 10. Repository Layout

```
pianoodle/
  backend/
    app/            # FastAPI routes, config, preprocessing, decision logic
    models/         # Basic Pitch ONNX runtime wrapper, bundled nmp.onnx, TF wrapper
    tests/          # Backend unit and API tests
    requirements.txt
  frontend/
    assets/pip/     # Pip mascot avatar and expression sprites
    vendor/         # Bundled Supabase browser client
    index.html      # App markup
    styles.css      # Design system and responsive styles
    app.js          # Web Audio WAV capture, piano tones, levels, songs, Pip UI
    config.js       # Backend API base URL
    supabase-config.example.js
  evaluation/
    data/           # Clean clips + manifest (noisy/ is gitignored)
    results/        # Threshold-sweep metrics CSV
    scripts/        # Dataset, augmentation, prediction, and metrics scripts
    tests/          # Evaluation script tests
    RESULTS.md      # Findings template and reproduction guide
  supabase/
    migrations/     # Database schema and row-level security policies
  Dockerfile        # Optional container build for the backend
  .dockerignore
  README.md
```

## 11. Work Plan and Ownership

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

## 12. Development Guidelines

- **Never show a harsh "wrong" when uncertain.** Low confidence maps to "try again".
- **Compare pitch classes, not octaves.**
- Every completed note gives **at least 1 star**; Pip's wording is always positive and encouraging.
- Core practice works without an account or database (Supabase sync is optional), and playing is monophonic only.
- Keep the backend stateless; one clip in, one JSON result out. Response shape:
  ```json
  { "detected_note": "C", "midi": 60, "confidence": 0.91, "result": "correct | try_again | incorrect" }
  ```
  (`"incorrect"` is returned only when confidence is high and the pitch class clearly differs.)
- Keep latency low (short audio windows; load the model once per process).
- Both pitch methods are runnable on identical inputs through a common interface so the evaluation stays fair.
- Kid-friendly UI: large buttons, clear visuals, minimal text.

## 13. Glossary

- **Pitch class:** note name regardless of octave (all Cs share one).
- **FNR:** correctly played notes wrongly rejected or flagged "try again".
- **Onset:** the moment a note begins.
- **Octave error:** correct note name, wrong octave (often from harmonics).
- **Monophonic:** one note at a time.
- **MIDI note:** numeric note representation; detected pitch is rounded to the nearest one.

## 14. References

- Bittner et al. (2022). A lightweight instrument-agnostic model for polyphonic note transcription and multipitch estimation. ICASSP. https://arxiv.org/abs/2203.09893
- Deterding et al. (2011). From game design elements to gamefulness. MindTrek. https://doi.org/10.1145/2181037.2181040
- Engel et al. (2017). Neural audio synthesis of musical notes with WaveNet autoencoders. ICML (PMLR 70). https://arxiv.org/abs/1704.01279
- Kim et al. (2018). CREPE: A convolutional representation for pitch estimation. ICASSP. https://doi.org/10.1109/ICASSP.2018.8461329
- Mauch & Dixon (2014). pYIN. ICASSP. https://doi.org/10.1109/ICASSP.2014.6853678
- McFee et al. (2015). librosa. SciPy. https://doi.org/10.25080/Majora-7b98e3ed-003
- Russell & Norvig (2021). Artificial Intelligence: A Modern Approach (4th ed.).
- United Nations (2015). Transforming our world: The 2030 Agenda. https://sdgs.un.org/2030agenda
- University of Iowa Electronic Music Studios (n.d.). Musical instrument samples. https://theremin.music.uiowa.edu/MIS.html
