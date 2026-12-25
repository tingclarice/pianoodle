"""Download NSynth test data and select balanced acoustic keyboard clips."""

from __future__ import annotations

import argparse
import csv
import json
import os
import tarfile
from collections import Counter
from dataclasses import dataclass
from http.client import HTTPException
from pathlib import Path
from typing import Any
from urllib.error import URLError
from urllib.request import Request, urlopen

import numpy as np
import soundfile as sf


DATASET_URL = "http://download.magenta.tensorflow.org/datasets/nsynth/nsynth-test.jsonwav.tar.gz"
MANUAL_DOWNLOAD_PAGE = "https://magenta.tensorflow.org/datasets/nsynth"
ARCHIVE_NAME = "nsynth-test.jsonwav.tar.gz"
ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_CACHE_DIR = Path.home() / ".cache" / "pianoodle"
DEFAULT_OUTPUT_DIR = ROOT_DIR / "evaluation" / "data" / "clips"
TARGET_MIDI_NOTES = tuple(range(60, 84))
NOTE_NAMES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
MANIFEST_FIELDS = ("filename", "true_note", "true_midi", "instrument_source")
INSTRUMENT_SOURCES = ("acoustic", "electronic")


@dataclass(frozen=True)
class NsynthExample:
    note_str: str
    midi: int
    instrument_source: str
    audio_path: Path


def is_dataset_dir(path: Path) -> bool:
    """Return whether path contains the NSynth JSON metadata and audio folder."""
    return (path / "examples.json").is_file() and (path / "audio").is_dir()


def download_archive(archive_path: Path) -> None:
    """Download the NSynth archive with a byte progress bar."""
    try:
        from tqdm import tqdm
    except ImportError as exc:
        raise RuntimeError(
            "Downloading NSynth requires tqdm; install it with `pip install tqdm`."
        ) from exc

    archive_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = archive_path.with_name(f"{archive_path.name}.part")
    request = Request(DATASET_URL, headers={"User-Agent": "Pianoodle evaluation"})

    try:
        with urlopen(request, timeout=60) as response:
            content_length = response.headers.get("Content-Length", "")
            total_bytes = int(content_length) if content_length.isdigit() else None
            with temporary_path.open("wb") as archive_file:
                with tqdm(
                    total=total_bytes,
                    unit="B",
                    unit_scale=True,
                    desc="Downloading NSynth test split",
                ) as progress:
                    while chunk := response.read(1024 * 1024):
                        archive_file.write(chunk)
                        progress.update(len(chunk))
            if total_bytes is not None and temporary_path.stat().st_size != total_bytes:
                raise OSError("Downloaded byte count does not match Content-Length.")
        temporary_path.replace(archive_path)
    except (OSError, TimeoutError, HTTPException, URLError) as exc:
        temporary_path.unlink(missing_ok=True)
        raise RuntimeError(
            f"Could not download NSynth test data: {exc}\n"
            f"Download it manually from {MANUAL_DOWNLOAD_PAGE}."
        ) from exc


def safe_extract(archive_path: Path, cache_dir: Path) -> None:
    """Extract regular files and directories without allowing archive path escapes."""
    root = cache_dir.resolve()
    with tarfile.open(archive_path, mode="r:gz") as archive:
        members = archive.getmembers()
        for member in members:
            target = (cache_dir / member.name).resolve()
            if not target.is_relative_to(root):
                raise tarfile.TarError(f"Archive member escapes the cache directory: {member.name}")
            if not (member.isdir() or member.isfile()):
                raise tarfile.TarError(f"Unsupported archive member type: {member.name}")
        archive.extractall(path=cache_dir, members=members)


def ensure_dataset(nsynth_dir: Path | None, cache_dir: Path) -> Path:
    """Use a supplied dataset directory or download and extract the test split."""
    if nsynth_dir is not None and nsynth_dir.exists():
        if not nsynth_dir.is_dir():
            raise RuntimeError(f"NSynth directory is not a folder: {nsynth_dir}")
        if not is_dataset_dir(nsynth_dir):
            raise RuntimeError(
                f"NSynth directory must contain examples.json and audio/: {nsynth_dir}"
            )
        return nsynth_dir

    if nsynth_dir is not None:
        print(f"NSynth directory not found at {nsynth_dir}; using cache {cache_dir}.")

    cache_dir.mkdir(parents=True, exist_ok=True)
    archive_path = cache_dir / ARCHIVE_NAME
    dataset_dir = cache_dir / "nsynth-test"

    if is_dataset_dir(dataset_dir):
        return dataset_dir

    if archive_path.is_file():
        print(f"Using cached archive: {archive_path}")
    else:
        download_archive(archive_path)

    if not is_dataset_dir(dataset_dir):
        try:
            print(f"Extracting NSynth test split to {cache_dir}...")
            safe_extract(archive_path, cache_dir)
        except (OSError, tarfile.TarError, EOFError) as exc:
            raise RuntimeError(
                f"Could not extract NSynth archive: {exc}\n"
                f"Download the dataset manually from {MANUAL_DOWNLOAD_PAGE}."
            ) from exc

    if not is_dataset_dir(dataset_dir):
        raise RuntimeError(
            f"NSynth archive did not contain the expected nsynth-test/examples.json and "
            f"nsynth-test/audio/ files. Download it manually from {MANUAL_DOWNLOAD_PAGE}."
        )
    return dataset_dir


def load_examples(dataset_dir: Path) -> dict[int, list[NsynthExample]]:
    """Load acoustic and electronic keyboard examples in the target range."""
    metadata_path = dataset_dir / "examples.json"
    with metadata_path.open(encoding="utf-8") as metadata_file:
        metadata: Any = json.load(metadata_file)
    if not isinstance(metadata, dict):
        raise ValueError(f"NSynth metadata must be a JSON object: {metadata_path}")

    examples = {midi: [] for midi in TARGET_MIDI_NOTES}
    for key, features in metadata.items():
        if not isinstance(features, dict):
            continue
        instrument_source = features.get("instrument_source_str")
        if (
            features.get("instrument_family_str") != "keyboard"
            or instrument_source not in INSTRUMENT_SOURCES
        ):
            continue
        try:
            midi = int(features["pitch"])
        except (KeyError, TypeError, ValueError) as exc:
            raise ValueError(f"Invalid pitch metadata for NSynth example {key!r}.") from exc
        if midi not in examples:
            continue

        note_str = str(features.get("note_str") or key)
        audio_path = dataset_dir / "audio" / f"{note_str}.wav"
        if not audio_path.is_file():
            raise FileNotFoundError(f"NSynth audio is missing for example {note_str!r}: {audio_path}")
        examples[midi].append(
            NsynthExample(note_str, midi, instrument_source, audio_path)
        )

    for midi_examples in examples.values():
        midi_examples.sort(
            key=lambda example: (
                example.instrument_source != "acoustic",
                example.note_str,
            )
        )
    return examples


def note_name(midi: int) -> str:
    """Convert MIDI pitch to a canonical note name with octave."""
    return f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}"


def select_examples(
    examples: dict[int, list[NsynthExample]],
) -> list[tuple[NsynthExample, str]]:
    """Select the maximum equal count available across acoustic/electronic sources."""
    grouped_examples = {
        midi: {
            source: [
                example
                for example in examples[midi]
                if example.instrument_source == source
            ]
            for source in INSTRUMENT_SOURCES
        }
        for midi in TARGET_MIDI_NOTES
    }
    clips_per_source_note = min(
        len(grouped_examples[midi][source])
        for midi in TARGET_MIDI_NOTES
        for source in INSTRUMENT_SOURCES
    )

    if clips_per_source_note == 0:
        missing_groups = ", ".join(
            f"{note_name(midi)} {source}"
            for midi in TARGET_MIDI_NOTES
            for source in INSTRUMENT_SOURCES
            if not grouped_examples[midi][source]
        )
        raise ValueError(
            "Cannot build a source-balanced set: no keyboard examples for "
            f"{missing_groups}."
        )

    selected: list[tuple[NsynthExample, str]] = []
    for midi in TARGET_MIDI_NOTES:
        note_examples = [
            example
            for source in INSTRUMENT_SOURCES
            for example in grouped_examples[midi][source][:clips_per_source_note]
        ]
        source_counts = Counter(example.instrument_source for example in note_examples)
        print(
            f"{note_name(midi):<4} acoustic {source_counts['acoustic']:<2} "
            f"electronic {source_counts['electronic']:<2} total {len(note_examples)}"
        )
        for example in note_examples:
            selected.append((example, note_name(midi)))
    print(
        f"Selecting {clips_per_source_note} clip(s) per source and note "
        f"({len(selected)} total)."
    )
    return selected


def write_mono_wav(source_path: Path, output_path: Path) -> None:
    """Read an NSynth WAV, downmix channels if needed, and save mono PCM."""
    audio, sample_rate = sf.read(source_path, dtype="float32", always_2d=True)
    if audio.size == 0:
        raise ValueError(f"NSynth audio is empty: {source_path}")
    mono = np.mean(audio, axis=1, dtype=np.float32)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(output_path, mono, sample_rate, subtype="PCM_16")


def write_selected_clips(
    selected: list[tuple[NsynthExample, str]],
    output_dir: Path,
    manifest_path: Path,
) -> None:
    """Write balanced mono WAV files and their source-labeled manifest."""
    indices = {midi: 0 for midi in TARGET_MIDI_NOTES}
    rows: list[dict[str, str]] = []
    for example, label in selected:
        indices[example.midi] += 1
        filename = f"{label}_{indices[example.midi]:02d}.wav"
        output_path = output_dir / filename
        write_mono_wav(example.audio_path, output_path)
        rows.append(
            {
                "filename": os.path.relpath(output_path.resolve(), manifest_path.parent.resolve()),
                "true_note": label,
                "true_midi": str(example.midi),
                "instrument_source": example.instrument_source,
            }
        )

    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    with manifest_path.open("w", newline="", encoding="utf-8") as manifest_file:
        writer = csv.DictWriter(manifest_file, fieldnames=MANIFEST_FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--nsynth-dir",
        type=Path,
        help="Existing extracted NSynth test directory containing examples.json and audio/.",
    )
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=DEFAULT_CACHE_DIR,
        help=f"Download and extraction cache (default: {DEFAULT_CACHE_DIR}).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help=f"Folder for balanced mono clips (default: {DEFAULT_OUTPUT_DIR}).",
    )
    parser.add_argument(
        "--manifest",
        type=Path,
        help="Output CSV manifest (default: manifest.csv in --output-dir).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    cache_dir = args.cache_dir.expanduser()
    nsynth_dir = args.nsynth_dir.expanduser() if args.nsynth_dir is not None else None
    output_dir = args.output_dir.expanduser()
    manifest_path = (
        args.manifest.expanduser()
        if args.manifest is not None
        else output_dir / "manifest.csv"
    )
    try:
        dataset_dir = ensure_dataset(nsynth_dir, cache_dir)
        examples = load_examples(dataset_dir)
        selected = select_examples(examples)
        write_selected_clips(selected, output_dir, manifest_path)
    except (OSError, RuntimeError, tarfile.TarError, ValueError) as exc:
        raise SystemExit(f"NSynth selection failed: {exc}") from exc
    print(f"Wrote {len(selected)} mono clips to {output_dir}")
    print(f"Wrote source-labeled manifest to {manifest_path}")


if __name__ == "__main__":
    main()
