"""Compute pitch-class metrics and confidence-threshold sweeps."""

from __future__ import annotations

import argparse
import csv
import math
import statistics
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence


MANIFEST_FIELDS = ("filename", "true_note", "true_midi", "condition")
PREDICTION_FIELDS = ("filename", "method", "pred_midi", "confidence", "latency_ms")
METHODS = ("pyin", "basic_pitch")
SUMMARY_FIELDS = (
    "scope",
    "condition",
    "method",
    "threshold",
    "n_clips",
    "pitch_class_accuracy",
    "false_negative_rate",
    "median_latency_ms",
)


@dataclass(frozen=True)
class Clip:
    filename: str
    true_midi: int
    condition: str


@dataclass(frozen=True)
class Prediction:
    filename: str
    method: str
    pred_midi: int | None
    confidence: float
    latency_ms: float


@dataclass(frozen=True)
class Metrics:
    n_clips: int
    pitch_class_accuracy: float
    false_negative_rate: float
    median_latency_ms: float


def read_manifest(path: Path) -> list[Clip]:
    """Read and validate labeled clips."""
    with path.open(newline="", encoding="utf-8") as manifest_file:
        reader = csv.DictReader(manifest_file)
        if reader.fieldnames is None:
            raise ValueError(f"Manifest is empty: {path}")
        missing_fields = set(MANIFEST_FIELDS) - set(reader.fieldnames)
        if missing_fields:
            raise ValueError(f"Manifest is missing columns: {', '.join(sorted(missing_fields))}")

        clips: list[Clip] = []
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
            condition = (row["condition"] or "").strip() or "unspecified"
            clips.append(Clip(filename, true_midi, condition))

    if not clips:
        raise ValueError(f"Manifest has no clip rows: {path}")
    return clips


def read_predictions(path: Path, clips: Sequence[Clip]) -> dict[tuple[str, str], Prediction]:
    """Read per-clip predictions and ensure both methods cover every clip."""
    with path.open(newline="", encoding="utf-8") as prediction_file:
        reader = csv.DictReader(prediction_file)
        if reader.fieldnames is None:
            raise ValueError(f"Predictions file is empty: {path}")
        missing_fields = set(PREDICTION_FIELDS) - set(reader.fieldnames)
        if missing_fields:
            raise ValueError(f"Predictions file is missing columns: {', '.join(sorted(missing_fields))}")

        known_filenames = {clip.filename for clip in clips}
        predictions: dict[tuple[str, str], Prediction] = {}
        for line_number, row in enumerate(reader, start=2):
            filename = (row["filename"] or "").strip()
            method = (row["method"] or "").strip()
            if filename not in known_filenames:
                raise ValueError(f"Unknown filename {filename!r} on predictions row {line_number}.")
            if method not in METHODS:
                raise ValueError(f"Unknown method {method!r} on predictions row {line_number}.")

            pred_midi_text = (row["pred_midi"] or "").strip()
            try:
                pred_midi = int(pred_midi_text) if pred_midi_text else None
                confidence = float(row["confidence"])
                latency_ms = float(row["latency_ms"])
            except (TypeError, ValueError) as exc:
                raise ValueError(f"Invalid prediction values on row {line_number}.") from exc
            if pred_midi is not None and not 0 <= pred_midi <= 127:
                raise ValueError(f"pred_midi must be in [0, 127] on predictions row {line_number}.")
            if not math.isfinite(confidence) or not 0 <= confidence <= 1:
                raise ValueError(f"Invalid confidence on predictions row {line_number}.")
            if not math.isfinite(latency_ms) or latency_ms < 0:
                raise ValueError(f"Invalid latency_ms on predictions row {line_number}.")

            key = (filename, method)
            if key in predictions:
                raise ValueError(f"Duplicate prediction for {filename!r} using {method}.")
            predictions[key] = Prediction(
                filename,
                method,
                pred_midi,
                confidence,
                latency_ms,
            )

    missing = [
        (clip.filename, method)
        for clip in clips
        for method in METHODS
        if (clip.filename, method) not in predictions
    ]
    if missing:
        filename, method = missing[0]
        raise ValueError(f"Missing prediction for {filename!r} using {method}.")
    return predictions


def measure_metrics(
    clips: Sequence[Clip],
    predictions: dict[tuple[str, str], Prediction],
    method: str,
    threshold: float,
) -> Metrics:
    """Compute raw pitch-class accuracy and threshold-based false negatives."""
    if not clips:
        raise ValueError("Cannot compute metrics for an empty clip group.")

    matches = 0
    false_negatives = 0
    latencies: list[float] = []
    for clip in clips:
        prediction = predictions[(clip.filename, method)]
        is_pitch_class_match = (
            prediction.pred_midi is not None
            and prediction.pred_midi % 12 == clip.true_midi % 12
        )
        matches += int(is_pitch_class_match)
        accepted_as_correct = (
            is_pitch_class_match and prediction.confidence >= threshold
        )
        false_negatives += int(not accepted_as_correct)
        latencies.append(prediction.latency_ms)

    total = len(clips)
    return Metrics(
        n_clips=total,
        pitch_class_accuracy=matches / total,
        false_negative_rate=false_negatives / total,
        median_latency_ms=statistics.median(latencies),
    )


def build_summary_rows(
    clips: Sequence[Clip],
    predictions: dict[tuple[str, str], Prediction],
    thresholds: Sequence[float],
) -> list[dict[str, str | int]]:
    """Create overall and per-condition metrics for every method and threshold."""
    scopes: list[tuple[str, str, list[Clip]]] = [("overall", "", list(clips))]
    for condition in sorted({clip.condition for clip in clips}):
        condition_clips = [clip for clip in clips if clip.condition == condition]
        scopes.append(("condition", condition, condition_clips))

    summary: list[dict[str, str | int]] = []
    for scope, condition, scope_clips in scopes:
        for method in METHODS:
            for threshold in thresholds:
                metrics = measure_metrics(scope_clips, predictions, method, threshold)
                summary.append(
                    {
                        "scope": scope,
                        "condition": condition,
                        "method": method,
                        "threshold": str(threshold),
                        "n_clips": metrics.n_clips,
                        "pitch_class_accuracy": f"{metrics.pitch_class_accuracy:.6f}",
                        "false_negative_rate": f"{metrics.false_negative_rate:.6f}",
                        "median_latency_ms": f"{metrics.median_latency_ms:.3f}",
                    }
                )
    return summary


def write_summary(path: Path, rows: Sequence[dict[str, str | int]]) -> None:
    """Write the full threshold sweep to CSV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as summary_file:
        writer = csv.DictWriter(summary_file, fieldnames=SUMMARY_FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def print_summary_table(rows: Sequence[dict[str, str | int]], threshold: float) -> None:
    """Print overall and condition metrics at the requested display threshold."""
    displayed_rows = [
        row
        for row in rows
        if row["threshold"] == str(threshold)
    ]
    headings = ("scope", "condition", "method", "threshold", "n", "pc_accuracy", "fnr", "median_ms")
    values = [
        (
            str(row["scope"]),
            str(row["condition"]) or "all",
            str(row["method"]),
            str(row["threshold"]),
            str(row["n_clips"]),
            f"{float(row['pitch_class_accuracy']):.1%}",
            f"{float(row['false_negative_rate']):.1%}",
            str(row["median_latency_ms"]),
        )
        for row in displayed_rows
    ]
    widths = [
        max(len(headings[index]), *(len(row[index]) for row in values))
        for index in range(len(headings))
    ]
    print("  ".join(heading.ljust(widths[index]) for index, heading in enumerate(headings)))
    for row in values:
        print("  ".join(value.ljust(widths[index]) for index, value in enumerate(row)))


def parse_thresholds(value: str) -> list[float]:
    """Parse a comma-separated list of confidence thresholds."""
    try:
        thresholds = [float(item.strip()) for item in value.split(",")]
    except ValueError as exc:
        raise argparse.ArgumentTypeError("Thresholds must be comma-separated numbers.") from exc
    if not thresholds or any(not math.isfinite(value) or not 0 <= value <= 1 for value in thresholds):
        raise argparse.ArgumentTypeError("Each threshold must be in [0, 1].")
    if len(set(thresholds)) != len(thresholds):
        raise argparse.ArgumentTypeError("Thresholds must not contain duplicates.")
    return sorted(thresholds)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True, help="Input manifest CSV.")
    parser.add_argument("--predictions", type=Path, required=True, help="Input predictions CSV.")
    parser.add_argument("--output", type=Path, required=True, help="Output metrics CSV.")
    parser.add_argument(
        "--thresholds",
        type=parse_thresholds,
        default=parse_thresholds(",".join(f"{step / 20:.2f}" for step in range(21))),
        help="Comma-separated confidence thresholds in [0, 1] (default: 0.00 to 1.00 by 0.05).",
    )
    parser.add_argument(
        "--report-threshold",
        type=float,
        default=0.5,
        help="Threshold shown in the console table (default: 0.5).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if not math.isfinite(args.report_threshold) or not 0 <= args.report_threshold <= 1:
        raise SystemExit("--report-threshold must be in [0, 1].")

    clips = read_manifest(args.manifest)
    predictions = read_predictions(args.predictions, clips)
    thresholds = args.thresholds
    if args.report_threshold not in thresholds:
        thresholds = sorted([*thresholds, args.report_threshold])
    summary = build_summary_rows(clips, predictions, thresholds)
    write_summary(args.output, summary)
    print_summary_table(summary, args.report_threshold)
    print(f"\nWrote {len(summary)} summary rows to {args.output}")


if __name__ == "__main__":
    main()
