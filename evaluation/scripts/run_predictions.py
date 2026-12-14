"""Run pYIN and Basic Pitch on the clips listed in a manifest."""

from __future__ import annotations

import argparse
import csv
import math
import statistics
import time
from pathlib import Path
from typing import Any, Protocol


SAMPLE_RATE = 22_050
PREDICTION_FIELDS = (
    "filename",
    "method",
    "pred_midi",
    "confidence",
    "latency_ms",
)
MANIFEST_FIELDS = ("filename", "true_note", "true_midi", "condition")


class Detector(Protocol):
    """Pitch detector interface shared by the evaluation models."""

    def detect(self, audio_path: Path) -> tuple[int | None, float]:
        """Return the nearest MIDI note and confidence, or None if undetected."""


class PyinDetector:
    """pYIN detector using median voiced pitch after the first onset."""

    def __init__(self) -> None:
        try:
            import librosa
        except ImportError as exc:
            raise RuntimeError("pYIN requires librosa; install it with `pip install librosa`.") from exc

        self._librosa = librosa

    def detect(self, audio_path: Path) -> tuple[int | None, float]:
        audio, sample_rate = self._librosa.load(
            str(audio_path),
            sr=SAMPLE_RATE,
            mono=True,
        )
        if audio.size == 0:
            raise ValueError(f"Audio clip is empty: {audio_path}")

        frequencies, voiced, voiced_probabilities = self._librosa.pyin(
            audio,
            fmin=self._librosa.note_to_hz("C2"),
            fmax=self._librosa.note_to_hz("C7"),
            sr=sample_rate,
        )
        if frequencies is None or voiced is None or voiced_probabilities is None:
            return None, 0.0

        onsets = self._librosa.onset.onset_detect(
            y=audio,
            sr=sample_rate,
            units="frames",
        )
        start_frame = int(onsets[0]) if len(onsets) else 0
        start_frame = min(start_frame, len(frequencies))
        segment_frequencies = frequencies[start_frame:]
        segment_voiced = voiced[start_frame:]
        segment_confidences = voiced_probabilities[start_frame:]

        valid_frequencies = [
            float(frequency)
            for frequency, is_voiced in zip(segment_frequencies, segment_voiced)
            if is_voiced and math.isfinite(float(frequency)) and float(frequency) > 0
        ]
        confidence = (
            sum(float(value) for value in segment_confidences) / len(segment_confidences)
            if len(segment_confidences)
            else 0.0
        )
        if not valid_frequencies:
            return None, confidence

        median_frequency = statistics.median(valid_frequencies)
        midi = round(69 + 12 * math.log2(median_frequency / 440.0))
        return midi, confidence


class BasicPitchDetector:
    """Basic Pitch detector with its model loaded once at startup."""

    def __init__(self) -> None:
        try:
            from basic_pitch import ICASSP_2022_MODEL_PATH
            from basic_pitch.inference import Model, predict
        except ImportError as exc:
            raise RuntimeError(
                "Basic Pitch requires basic-pitch; install it with `pip install basic-pitch`."
            ) from exc

        self._model: Any = Model(ICASSP_2022_MODEL_PATH)
        self._predict = predict

    def detect(self, audio_path: Path) -> tuple[int | None, float]:
        _, _, note_events = self._predict(str(audio_path), self._model)
        if not note_events:
            return None, 0.0

        _, _, midi, confidence, _ = max(note_events, key=lambda event: event[3])
        return int(midi), float(confidence)


def read_manifest(manifest_path: Path) -> list[dict[str, str]]:
    """Read and validate the required manifest columns and clip paths."""
    with manifest_path.open(newline="", encoding="utf-8") as manifest_file:
        reader = csv.DictReader(manifest_file)
        if reader.fieldnames is None:
            raise ValueError(f"Manifest is empty: {manifest_path}")
        missing_fields = set(MANIFEST_FIELDS) - set(reader.fieldnames)
        if missing_fields:
            raise ValueError(f"Manifest is missing columns: {', '.join(sorted(missing_fields))}")

        rows: list[dict[str, str]] = []
        seen_filenames: set[str] = set()
        for line_number, row in enumerate(reader, start=2):
            filename = (row["filename"] or "").strip()
            if not filename:
                raise ValueError(f"Manifest row {line_number} has an empty filename.")
            if filename in seen_filenames:
                raise ValueError(f"Manifest contains duplicate filename {filename!r}.")
            seen_filenames.add(filename)

            try:
                true_midi = int(row["true_midi"])
            except (TypeError, ValueError) as exc:
                raise ValueError(f"Invalid true_midi on manifest row {line_number}.") from exc
            if not 0 <= true_midi <= 127:
                raise ValueError(f"true_midi must be in [0, 127] on manifest row {line_number}.")
            true_note = (row["true_note"] or "").strip()
            if not true_note:
                raise ValueError(f"Manifest row {line_number} has an empty true_note.")
            rows.append(
                {
                    "filename": filename,
                    "true_note": true_note,
                    "true_midi": str(true_midi),
                    "condition": (row["condition"] or "").strip() or "unspecified",
                }
            )

    if not rows:
        raise ValueError(f"Manifest has no clip rows: {manifest_path}")
    return rows


def resolve_audio_path(manifest_path: Path, filename: str) -> Path:
    """Resolve relative clip names against the manifest directory."""
    clip_path = Path(filename)
    if not clip_path.is_absolute():
        clip_path = manifest_path.parent / clip_path
    if not clip_path.is_file():
        raise FileNotFoundError(f"Audio clip listed in manifest does not exist: {clip_path}")
    return clip_path


def measure_detection(detector: Detector, audio_path: Path) -> tuple[int | None, float, float]:
    """Run one detector and return its result plus elapsed milliseconds."""
    start_time = time.perf_counter()
    midi, confidence = detector.detect(audio_path)
    latency_ms = (time.perf_counter() - start_time) * 1000
    if not math.isfinite(confidence) or not 0 <= confidence <= 1:
        raise ValueError(f"Detector returned invalid confidence {confidence!r} for {audio_path}.")
    if midi is not None and not 0 <= midi <= 127:
        raise ValueError(f"Detector returned invalid MIDI note {midi!r} for {audio_path}.")
    return midi, confidence, latency_ms


def write_predictions(output_path: Path, rows: list[dict[str, str]]) -> None:
    """Write all clip/model results to a predictions CSV."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", newline="", encoding="utf-8") as output_file:
        writer = csv.DictWriter(output_file, fieldnames=PREDICTION_FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def run(manifest_path: Path, output_path: Path) -> None:
    """Run both detectors for every clip and save their predictions."""
    manifest_rows = read_manifest(manifest_path)
    clips = [
        (row["filename"], resolve_audio_path(manifest_path, row["filename"]))
        for row in manifest_rows
    ]
    detectors: tuple[tuple[str, Detector], ...] = (
        ("pyin", PyinDetector()),
        ("basic_pitch", BasicPitchDetector()),
    )

    predictions: list[dict[str, str]] = []
    for filename, audio_path in clips:
        for method, detector in detectors:
            midi, confidence, latency_ms = measure_detection(detector, audio_path)
            predictions.append(
                {
                    "filename": filename,
                    "method": method,
                    "pred_midi": "" if midi is None else str(midi),
                    "confidence": f"{confidence:.6f}",
                    "latency_ms": f"{latency_ms:.3f}",
                }
            )

    write_predictions(output_path, predictions)
    print(f"Wrote {len(predictions)} predictions to {output_path}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True, help="Input manifest CSV.")
    parser.add_argument("--output", type=Path, required=True, help="Output predictions CSV.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    run(args.manifest, args.output)


if __name__ == "__main__":
    main()
