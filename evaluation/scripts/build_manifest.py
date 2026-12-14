"""Build a labeled CSV manifest from note-named WAV clips."""

from __future__ import annotations

import argparse
import csv
import os
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path


MANIFEST_FIELDS = ("filename", "true_note", "true_midi")
NOTE_NAMES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
NATURAL_PITCH_CLASSES = {
    "C": 0,
    "D": 2,
    "E": 4,
    "F": 5,
    "G": 7,
    "A": 9,
    "B": 11,
}
FILENAME_PATTERN = re.compile(r"^([A-Ga-g])([#b]?)(-?\d+)_([^/]+)\.wav$", re.IGNORECASE)


@dataclass(frozen=True)
class ClipLabel:
    path: Path
    midi: int
    note: str


def parse_clip_name(path: Path) -> ClipLabel | None:
    """Extract canonical note and MIDI label from a note-prefixed WAV filename."""
    match = FILENAME_PATTERN.fullmatch(path.name)
    if match is None:
        return None

    accidental = match.group(2).lower()
    note_token = match.group(1).upper() + accidental
    octave = int(match.group(3))
    natural_pitch_class = NATURAL_PITCH_CLASSES.get(note_token[0])
    if natural_pitch_class is None:
        return None

    accidental_offset = {"": 0, "#": 1, "b": -1}[accidental]
    midi = (octave + 1) * 12 + natural_pitch_class + accidental_offset
    if not 0 <= midi <= 127:
        return None

    canonical_note = f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}"
    return ClipLabel(path=path, midi=midi, note=canonical_note)


def target_midi_notes(start_octave: int) -> list[int]:
    """Return the MIDI notes spanning two octaves from C of start_octave."""
    first_midi = (start_octave + 1) * 12
    last_midi = first_midi + 23
    if first_midi < 0 or last_midi > 127:
        raise ValueError("The selected two-octave range must fit within MIDI notes 0–127.")
    return list(range(first_midi, last_midi + 1))


def collect_clips(input_dir: Path, target_notes: set[int]) -> tuple[list[ClipLabel], list[str]]:
    """Collect matching target-note WAVs and report unrecognized WAV names."""
    clips: list[ClipLabel] = []
    unrecognized: list[str] = []
    for path in sorted(input_dir.iterdir()):
        if not path.is_file() or path.suffix.lower() != ".wav":
            continue
        label = parse_clip_name(path)
        if label is None:
            unrecognized.append(path.name)
        elif label.midi in target_notes:
            clips.append(label)
    return clips, unrecognized


def write_manifest(output_path: Path, clips: list[ClipLabel]) -> None:
    """Write clip paths relative to the manifest location with their labels."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", newline="", encoding="utf-8") as manifest_file:
        writer = csv.DictWriter(manifest_file, fieldnames=MANIFEST_FIELDS)
        writer.writeheader()
        for clip in clips:
            writer.writerow(
                {
                    "filename": os.path.relpath(clip.path, output_path.parent),
                    "true_note": clip.note,
                    "true_midi": clip.midi,
                }
            )


def report_balance(target_notes: list[int], clips: list[ClipLabel], start_octave: int) -> bool:
    """Print counts for every target note and return whether counts are balanced."""
    counts = Counter(clip.midi for clip in clips)
    note_labels = {
        midi: f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}"
        for midi in target_notes
    }
    note_counts = [counts[midi] for midi in target_notes]

    print(f"Clip counts for C{start_octave}–B{start_octave + 1}:")
    for midi in target_notes:
        print(f"  {note_labels[midi]:<4} {counts[midi]}")

    balanced = bool(clips) and len(set(note_counts)) == 1
    if balanced:
        print(f"Balanced: {note_counts[0]} clip(s) per note.")
    else:
        print("Imbalance detected:")
        for midi in target_notes:
            print(f"  {note_labels[midi]}: {counts[midi]} clip(s)")
    return balanced


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", type=Path, required=True, help="Folder containing WAV clips.")
    parser.add_argument("--output", type=Path, required=True, help="Output manifest CSV.")
    parser.add_argument(
        "--start-octave",
        type=int,
        default=4,
        help="Starting C octave for the 24-note range (default: 4, for C4–B5).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if not args.input_dir.is_dir():
        raise SystemExit(f"Input directory does not exist: {args.input_dir}")

    try:
        target_notes = target_midi_notes(args.start_octave)
    except ValueError as exc:
        raise SystemExit(str(exc)) from exc

    clips, unrecognized = collect_clips(args.input_dir, set(target_notes))
    balanced = report_balance(target_notes, clips, args.start_octave)
    write_manifest(args.output, clips)
    print(f"Wrote {len(clips)} clips to {args.output}")
    if unrecognized:
        print(f"Skipped {len(unrecognized)} WAV file(s) with unrecognized names:")
        for filename in unrecognized:
            print(f"  {filename}")
    if not balanced:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
