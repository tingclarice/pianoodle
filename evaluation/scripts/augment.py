"""Generate noisy and low-quality-microphone variants of clean WAV clips."""

from __future__ import annotations

import argparse
import csv
import hashlib
import math
import os
from dataclasses import dataclass
from pathlib import Path
from typing import TypeAlias

import numpy as np
import numpy.typing as npt
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt


FloatAudio: TypeAlias = npt.NDArray[np.float32]
MANIFEST_FIELDS = (
    "filename",
    "true_note",
    "true_midi",
    "instrument_source",
    "condition",
)
REQUIRED_MANIFEST_FIELDS = ("filename", "true_note", "true_midi")
SNR_LEVELS_DB = (20, 10, 5)
ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_OUTPUT_DIR = ROOT_DIR / "evaluation" / "data" / "noisy"
DEFAULT_OUTPUT_MANIFEST = DEFAULT_OUTPUT_DIR / "manifest.csv"


@dataclass(frozen=True)
class CleanClip:
    filename: str
    true_note: str
    true_midi: int
    instrument_source: str
    audio_path: Path


@dataclass(frozen=True)
class Audio:
    samples: FloatAudio
    sample_rate: int


def load_mono_audio(path: Path) -> Audio:
    """Load a WAV file and average its channels to mono."""
    samples, sample_rate = sf.read(path, dtype="float32", always_2d=True)
    if samples.size == 0:
        raise ValueError(f"Audio file is empty: {path}")
    mono = np.mean(samples, axis=1, dtype=np.float32)
    if not np.isfinite(mono).all():
        raise ValueError(f"Audio contains non-finite samples: {path}")
    return Audio(mono, int(sample_rate))


def read_clean_manifest(path: Path) -> list[CleanClip]:
    """Read clean clips and resolve their paths relative to the manifest."""
    with path.open(newline="", encoding="utf-8") as manifest_file:
        reader = csv.DictReader(manifest_file)
        if reader.fieldnames is None:
            raise ValueError(f"Manifest is empty: {path}")
        missing_fields = set(REQUIRED_MANIFEST_FIELDS) - set(reader.fieldnames)
        if missing_fields:
            raise ValueError(f"Manifest is missing columns: {', '.join(sorted(missing_fields))}")

        clips: list[CleanClip] = []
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
            if not audio_path.is_file():
                raise FileNotFoundError(f"Audio file from manifest does not exist: {audio_path}")
            instrument_source = (row.get("instrument_source") or "").strip()
            clips.append(
                CleanClip(
                    filename,
                    true_note,
                    true_midi,
                    instrument_source,
                    audio_path,
                )
            )

    if not clips:
        raise ValueError(f"Manifest has no clip rows: {path}")
    return clips


def resample_audio(samples: FloatAudio, source_rate: int, target_rate: int) -> FloatAudio:
    """Resample mono audio with a polyphase anti-aliasing filter."""
    if source_rate == target_rate:
        return samples
    divisor = math.gcd(source_rate, target_rate)
    resampled = resample_poly(samples, target_rate // divisor, source_rate // divisor)
    return np.asarray(resampled, dtype=np.float32)


def load_household_noise(path: Path, target_rate: int) -> FloatAudio:
    """Load an optional household recording and convert it to the clip rate."""
    noise = load_mono_audio(path)
    return resample_audio(noise.samples, noise.sample_rate, target_rate)


def fit_noise(noise: FloatAudio, length: int, rng: np.random.Generator) -> FloatAudio:
    """Crop or tile a noise recording to the clean clip length."""
    if noise.size == 0:
        raise ValueError("Noise recording is empty.")
    if noise.size >= length:
        start = int(rng.integers(0, noise.size - length + 1))
        return noise[start : start + length]
    repeats = math.ceil(length / noise.size)
    tiled = np.tile(noise, repeats)
    start = int(rng.integers(0, tiled.size - length + 1))
    return tiled[start : start + length]


def mix_at_snr(
    clean: FloatAudio,
    noise: FloatAudio,
    snr_db: int,
    rng: np.random.Generator,
) -> FloatAudio:
    """Mix noise at the requested RMS signal-to-noise ratio."""
    noise_segment = fit_noise(noise, clean.size, rng)
    clean_rms = float(np.sqrt(np.mean(clean.astype(np.float64) ** 2)))
    noise_rms = float(np.sqrt(np.mean(noise_segment.astype(np.float64) ** 2)))
    if clean_rms == 0:
        raise ValueError("Cannot set an SNR for a silent clean clip.")
    if noise_rms == 0:
        raise ValueError("Cannot set an SNR using a silent noise recording.")

    noise_scale = clean_rms / (noise_rms * 10 ** (snr_db / 20))
    return np.asarray(clean + noise_segment * noise_scale, dtype=np.float32)


def cheap_mic(audio: Audio) -> Audio:
    """Apply a speech-band filter, mild clipping, and a lower sample rate."""
    if audio.sample_rate <= 600:
        raise ValueError("Cheap-mic filtering requires a sample rate above 600 Hz.")
    high_cutoff = min(8_000.0, audio.sample_rate * 0.49)
    if high_cutoff <= 300:
        raise ValueError(f"Sample rate is too low for the cheap-mic filter: {audio.sample_rate} Hz.")

    sections = butter(
        4,
        (300.0, high_cutoff),
        btype="bandpass",
        fs=audio.sample_rate,
        output="sos",
    )
    filtered = sosfilt(sections, audio.samples)
    target_rate = min(16_000, audio.sample_rate // 2)
    downsampled = resample_audio(filtered, audio.sample_rate, target_rate)
    peak = float(np.max(np.abs(downsampled)))
    clipping_limit = peak * 0.95
    clipped = (
        np.clip(downsampled, -clipping_limit, clipping_limit).astype(np.float32)
        if peak > 0
        else downsampled
    )
    return Audio(clipped, target_rate)


def output_filename(clip: CleanClip, condition: str) -> Path:
    """Build a stable, collision-resistant filename for a generated variant."""
    digest = hashlib.sha1(clip.filename.encode("utf-8")).hexdigest()[:8]
    return Path(f"{clip.audio_path.stem}_{digest}_{condition}.wav")


def manifest_filename(audio_path: Path, manifest_path: Path) -> str:
    """Return an audio path relative to the output manifest directory."""
    return os.path.relpath(audio_path.resolve(), manifest_path.parent.resolve())


def write_audio(path: Path, audio: Audio) -> None:
    """Write float WAV audio so noise mixing does not clip at integer full scale."""
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(path, audio.samples, audio.sample_rate, subtype="FLOAT")


def augment_clip(
    clip: CleanClip,
    output_dir: Path,
    output_manifest: Path,
    rng: np.random.Generator,
    household_noise: Audio | None,
) -> list[dict[str, str]]:
    """Create all requested variants for one clean clip."""
    clean = load_mono_audio(clip.audio_path)
    rows = [
        {
            "filename": manifest_filename(clip.audio_path, output_manifest),
            "true_note": clip.true_note,
            "true_midi": str(clip.true_midi),
            "instrument_source": clip.instrument_source,
            "condition": "clean",
        }
    ]

    noise_sources: list[tuple[str, FloatAudio]] = [
        ("white_noise", rng.standard_normal(clean.samples.size).astype(np.float32))
    ]
    if household_noise is not None:
        aligned_household_noise = resample_audio(
            household_noise.samples,
            household_noise.sample_rate,
            clean.sample_rate,
        )
        noise_sources.append(("household_noise", aligned_household_noise))

    for noise_name, noise in noise_sources:
        for snr_db in SNR_LEVELS_DB:
            condition = f"{noise_name}_snr_{snr_db}db"
            relative_path = output_filename(clip, condition)
            audio_path = output_dir / relative_path
            noisy_samples = mix_at_snr(clean.samples, noise, snr_db, rng)
            write_audio(audio_path, Audio(noisy_samples, clean.sample_rate))
            rows.append(
                {
                    "filename": manifest_filename(audio_path, output_manifest),
                    "true_note": clip.true_note,
                    "true_midi": str(clip.true_midi),
                    "instrument_source": clip.instrument_source,
                    "condition": condition,
                }
            )

    condition = "cheap_mic"
    audio_path = output_dir / output_filename(clip, condition)
    write_audio(audio_path, cheap_mic(clean))
    rows.append(
        {
            "filename": manifest_filename(audio_path, output_manifest),
            "true_note": clip.true_note,
            "true_midi": str(clip.true_midi),
            "instrument_source": clip.instrument_source,
            "condition": condition,
        }
    )
    return rows


def write_manifest(path: Path, rows: list[dict[str, str]]) -> None:
    """Write clean and generated clip rows to a condition-labeled CSV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as manifest_file:
        writer = csv.DictWriter(manifest_file, fieldnames=MANIFEST_FIELDS)
        writer.writeheader()
        writer.writerows(rows)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True, help="Clean clip manifest CSV.")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help=f"Folder for generated WAVs (default: {DEFAULT_OUTPUT_DIR}).",
    )
    parser.add_argument(
        "--output-manifest",
        type=Path,
        default=DEFAULT_OUTPUT_MANIFEST,
        help=f"Combined manifest CSV (default: {DEFAULT_OUTPUT_MANIFEST}).",
    )
    parser.add_argument(
        "--household-noise",
        type=Path,
        help="Optional household-noise WAV recording to mix at each SNR.",
    )
    parser.add_argument("--seed", type=int, default=0, help="Random seed for reproducible noise.")
    return parser.parse_args()


def run(
    manifest_path: Path,
    output_dir: Path,
    output_manifest: Path,
    household_noise_path: Path | None,
    seed: int,
) -> None:
    """Generate variants and write a combined condition-labeled manifest."""
    if manifest_path.resolve() == output_manifest.resolve():
        raise ValueError("Output manifest must be different from the clean input manifest.")
    clips = read_clean_manifest(manifest_path)
    household_noise = (
        load_mono_audio(household_noise_path)
        if household_noise_path is not None
        else None
    )
    rng = np.random.default_rng(seed)
    rows: list[dict[str, str]] = []

    for clip in clips:
        rows.extend(
            augment_clip(
                clip,
                output_dir,
                output_manifest,
                rng,
                household_noise,
            )
        )

    write_manifest(output_manifest, rows)
    print(f"Generated {len(rows) - len(clips)} variants for {len(clips)} clean clips.")
    print(f"Wrote combined manifest to {output_manifest}")


def main() -> None:
    args = parse_args()
    if not args.manifest.is_file():
        raise SystemExit(f"Clean manifest does not exist: {args.manifest}")
    if args.household_noise is not None and not args.household_noise.is_file():
        raise SystemExit(f"Household-noise recording does not exist: {args.household_noise}")
    run(
        args.manifest,
        args.output_dir,
        args.output_manifest,
        args.household_noise,
        args.seed,
    )


if __name__ == "__main__":
    main()
