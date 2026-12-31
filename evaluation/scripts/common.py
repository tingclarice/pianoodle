"""Shared manifest, CSV, and note-naming helpers for evaluation scripts."""

from __future__ import annotations

import csv
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

NOTE_NAMES: tuple[str, ...] = (
    "C",
    "C#",
    "D",
    "D#",
    "E",
    "F",
    "F#",
    "G",
    "G#",
    "A",
    "A#",
    "B",
)
REQUIRED_MANIFEST_FIELDS = ("filename", "true_note", "true_midi")


@dataclass(frozen=True)
class ManifestRow:
    filename: str
    true_note: str
    true_midi: int
    instrument_source: str
    condition: str
    audio_path: Path


def midi_to_note(midi: int) -> str:
    """Convert a MIDI pitch number to its canonical note name with octave."""
    return f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}"


def read_manifest(path: Path, *, verify_files: bool = False) -> list[ManifestRow]:
    """Read and validate labeled clip rows from a manifest CSV."""
    with path.open(newline="", encoding="utf-8") as manifest_file:
        reader = csv.DictReader(manifest_file)
        if reader.fieldnames is None:
            raise ValueError(f"Manifest is empty: {path}")
        missing_fields = set(REQUIRED_MANIFEST_FIELDS) - set(reader.fieldnames)
        if missing_fields:
            raise ValueError(f"Manifest is missing columns: {', '.join(sorted(missing_fields))}")

        rows: list[ManifestRow] = []
        seen_filenames: set[str] = set()
        for line_number, row in enumerate(reader, start=2):
            filename = (row["filename"] or "").strip()
            true_note = (row["true_note"] or "").strip()
            if not filename or not true_note:
                raise ValueError(f"Manifest row {line_number} has an empty filename or true_note.")
            if filename in seen_filenames:
                raise ValueError(f"Manifest contains duplicate filename {filename!r}.")
            seen_filenames.add(filename)

            try:
                true_midi = int(row["true_midi"])
            except (TypeError, ValueError) as exc:
                raise ValueError(f"Invalid true_midi on manifest row {line_number}.") from exc
            if not 0 <= true_midi <= 127:
                raise ValueError(f"true_midi must be in [0, 127] on manifest row {line_number}.")

            audio_path = Path(filename)
            if not audio_path.is_absolute():
                audio_path = path.parent / audio_path
            if verify_files and not audio_path.is_file():
                raise FileNotFoundError(f"Audio clip listed in manifest does not exist: {audio_path}")

            rows.append(
                ManifestRow(
                    filename=filename,
                    true_note=true_note,
                    true_midi=true_midi,
                    instrument_source=(row.get("instrument_source") or "").strip(),
                    condition=(row.get("condition") or "").strip() or "unspecified",
                    audio_path=audio_path,
                )
            )

    if not rows:
        raise ValueError(f"Manifest has no clip rows: {path}")
    return rows


def write_csv(path: Path, fieldnames: Sequence[str], rows: Iterable[dict[str, Any]]) -> None:
    """Write rows with a header to a UTF-8 CSV file, creating parent folders."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
