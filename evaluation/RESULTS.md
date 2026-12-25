# Pitch evaluation results

## Status

The evaluation scripts and clean clips are in this repository, but the
prediction and metrics outputs from the completed run are not present in this
checkout. Numeric results are intentionally left blank until the run artifacts
are added; do not infer them from the code or sample clips.

The committed clean manifest currently contains **144 clips**: six clips for
each of 24 notes from **C4 through B5**. Its labels currently include 102
electronic and 42 acoustic keyboard clips, so the existing set is balanced by
pitch, but not by instrument source. The NSynth selection script has been
corrected to balance acoustic and electronic clips within each pitch for
future dataset generation. Rebuild the dataset before making claims that
compare instrument sources.

## Run artifacts to collect

Keep the following files from the same run together:

- The exact manifest used (`manifest.csv`)
- The predictions CSV written by `run_predictions.py`
- The metrics CSV written by `compute_metrics.py`
- The command/configuration details below

Generated audio and per-clip predictions can remain local; commit the compact
metrics CSV and fill in the findings here. Avoid committing downloaded NSynth
archives or generated WAV variants.

## Run configuration

| Field | Value |
|---|---|
| Dataset / split | |
| Clean clips and notes | |
| Augmentation conditions | |
| Household noise recording (if used) | |
| Noise-generation seed | |
| Python version and OS | |
| Confidence threshold selected | |
| Prediction manifest path | |
| Predictions CSV path | |
| Metrics CSV path | |

## Results at the selected threshold

Copy the `overall` and `condition` rows for the selected threshold from the
metrics CSV. Accuracy and FNR are fractions in the CSV; report them as
percentages. Latency is median model inference time per clip.

| Condition | Method | Clips | Pitch-class accuracy | FNR | Median latency (ms) |
|---|---|---:|---:|---:|---:|
| Overall | pYIN | | | | |
| Overall | Basic Pitch | | | | |
| Clean | pYIN | | | | |
| Clean | Basic Pitch | | | | |
| White noise, 20 dB SNR | pYIN | | | | |
| White noise, 20 dB SNR | Basic Pitch | | | | |
| White noise, 10 dB SNR | pYIN | | | | |
| White noise, 10 dB SNR | Basic Pitch | | | | |
| White noise, 5 dB SNR | pYIN | | | | |
| White noise, 5 dB SNR | Basic Pitch | | | | |
| Cheap microphone | pYIN | | | | |
| Cheap microphone | Basic Pitch | | | | |

## Interpretation and model choice

Summarize which method has the better pitch-class accuracy, FNR, and latency;
call out changes by condition. State whether the threshold was selected on a
separate validation set or the same evaluation data. Do not select a model
from overall accuracy alone: the project decision rule also requires lower
FNR and acceptable latency.

**Selected method and rationale:** _Pending run artifacts._

## Reproducing the run

Basic Pitch requires TensorFlow `<2.15.1`. The published Basic Pitch 0.4.0
metadata supports Windows Python 3.11, and a matching TensorFlow Intel 2.14.1
wheel is available. Python 3.12 failed dependency resolution in this
environment; Python 3.11 installation has not yet been validated here. From
the repository root in Windows PowerShell, create an isolated environment:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r evaluation\requirements.txt
```

For Linux, macOS, or WSL, use the platform's Python 3.11 executable and
activation command, then install:

```sh
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r evaluation/requirements.txt
```

A friend who already has the outputs can instead provide the manifest,
predictions, and metrics CSVs so the findings can be recorded without rerunning.

Generate conditions, predictions, and the threshold sweep:

```sh
python evaluation/scripts/augment.py --manifest evaluation/data/clips/manifest.csv
python evaluation/scripts/run_predictions.py --manifest evaluation/data/noisy/manifest.csv --output evaluation/data/noisy/predictions.csv
python evaluation/scripts/compute_metrics.py --manifest evaluation/data/noisy/manifest.csv --predictions evaluation/data/noisy/predictions.csv --output evaluation/results/metrics.csv --report-threshold 0.5
```

Use `--household-noise path\to\noise.wav` on the augmentation command to add a
real household-noise recording, and use the same setting for the run being
reported. The default deterministic seed is `0`. The generated manifest
includes clean clips, white-noise variants at 20/10/5 dB SNR, and cheap-mic
variants; with household noise it includes that source's 20/10/5 dB variants
as well. The metrics CSV includes a confidence-threshold sweep from 0.00 to
1.00 in 0.05 increments.

The full NSynth selector can be rerun with
`python evaluation/scripts/select_nsynth.py`; its source-balanced selection
requires access to the full NSynth test split and replaces output clips under
`evaluation/data/clips/`. Preserve any existing data you need before
regenerating it.
