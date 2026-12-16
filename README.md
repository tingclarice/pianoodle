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
- User accounts and databases (progress is stored in the browser)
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
5. **Game feedback**: 1 to 3 stars per level (always at least 1). The mascot reacts with positive wording. Progress is kept in the browser (e.g. localStorage); no accounts or database.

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

Use a balanced dataset of single acoustic piano notes with ground-truth labels drawn from public datasets — the keyboard (acoustic) subset of NSynth (Engel et al., 2017) and the University of Iowa Musical Instrument Samples — selecting 10 clips per note across two octaves (C3 to B4, 24 notes, 240 clean clips) with varying key velocity. Generate noisy versions at 20, 10, and 5 dB SNR plus a low-quality microphone version (band-pass filtering, mild clipping, reduced sample rate) of every clip. Run both methods on the **exact same clips**.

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
an equal, maximum-available number of acoustic and electronic keyboard clips
for MIDI 60–83 (synthetic keyboards are excluded). It writes mono WAVs and a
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

Create and activate a project environment before installing dependencies. This
avoids accidentally installing into or running from a different environment
(for example, Conda's `base`):

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install librosa basic-pitch numpy scipy soundfile tqdm
```

Run the evaluation from the repository root:

```sh
python evaluation/scripts/select_nsynth.py

python evaluation/scripts/augment.py \
  --manifest evaluation/data/clips/manifest.csv

python evaluation/scripts/run_predictions.py \
  --manifest evaluation/data/noisy/manifest.csv \
  --output evaluation/data/noisy/predictions.csv

python evaluation/scripts/compute_metrics.py \
  --manifest evaluation/data/noisy/manifest.csv \
  --predictions evaluation/data/noisy/predictions.csv \
  --output evaluation/results/metrics.csv
```

### Backend prototype

The FastAPI backend prototype lives in `backend/`. It loads the Basic Pitch model once at startup, converts uploaded audio to normalized mono WAV via `ffmpeg`, compares pitch classes (`MIDI % 12`), and returns `"try_again"` whenever confidence falls below the configurable threshold.

Install dependencies and start the server from the repository root:

```sh
python -m pip install -r backend/requirements.txt
CONFIDENCE_THRESHOLD=0.5 uvicorn backend.app.main:app --reload
```

Endpoints:
- `GET /health` — server status, model load state, and active `confidence_threshold`
- `POST /api/evaluate-note` — `multipart/form-data` with `audio` (file), `target_note` (e.g. `C`, `F#`, `C4`), and optional `confidence_threshold` override. Returns:
  ```json
  { "detected_note": "C", "midi": 60, "confidence": 0.91, "result": "correct" }
  ```

## 8. Suggested Repository Layout

```
pianoodle/
  backend/
    app/            # API routes, preprocessing, decision logic
    models/         # pYIN and Basic Pitch wrappers
  frontend/         # mic capture, levels, stars, mascot UI
  evaluation/
    data/           # clips + noisy/low-quality variants
    scripts/        # run both methods, compute metrics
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
- Keep it simple: no auth, no database, no polyphony.
- Keep the backend stateless; one clip in, one JSON result out. Suggested response shape:
  ```json
  { "detected_note": "C", "midi": 60, "confidence": 0.91, "result": "correct | try_again" }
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
