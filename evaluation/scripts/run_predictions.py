"""Run pYIN and Basic Pitch on the clips listed in a manifest."""

from __future__ import annotations

import argparse
import math
import statistics
import sys
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.models.basic_pitch import BasicPitchDetector, PitchDetector
from evaluation.scripts.common import read_manifest, write_csv


SAMPLE_RATE = 22_050
PREDICTION_FIELDS = (
    "filename",
    "method",
    "pred_midi",
    "confidence",
    "latency_ms",
)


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


def measure_detection(detector: PitchDetector, audio_path: Path) -> tuple[int | None, float, float]:
    """Run one detector and return its result plus elapsed milliseconds."""
    start_time = time.perf_counter()
    midi, confidence = detector.detect(audio_path)
    latency_ms = (time.perf_counter() - start_time) * 1000
    if not math.isfinite(confidence) or not 0 <= confidence <= 1:
        raise ValueError(f"Detector returned invalid confidence {confidence!r} for {audio_path}.")
    if midi is not None and not 0 <= midi <= 127:
        raise ValueError(f"Detector returned invalid MIDI note {midi!r} for {audio_path}.")
    return midi, confidence, latency_ms


def run(manifest_path: Path, output_path: Path) -> None:
    """Run both detectors for every clip and save their predictions."""
    manifest_rows = read_manifest(manifest_path, verify_files=True)
    detectors: tuple[tuple[str, PitchDetector], ...] = (
        ("pyin", PyinDetector()),
        ("basic_pitch", BasicPitchDetector()),
    )

    predictions: list[dict[str, str]] = []
    for row in manifest_rows:
        for method, detector in detectors:
            midi, confidence, latency_ms = measure_detection(detector, row.audio_path)
            predictions.append(
                {
                    "filename": row.filename,
                    "method": method,
                    "pred_midi": "" if midi is None else str(midi),
                    "confidence": f"{confidence:.6f}",
                    "latency_ms": f"{latency_ms:.3f}",
                }
            )

    write_csv(output_path, PREDICTION_FIELDS, predictions)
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
