"""Audio preprocessing: convert uploaded clips to normalized mono WAV via ffmpeg."""

from __future__ import annotations

import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np

from .config import DEFAULT_SAMPLE_RATE

NORMALIZATION_PEAK = 0.95
PCM16_MAX = 32767.0


class AudioPreprocessingError(RuntimeError):
    """Raised when uploaded audio cannot be decoded or converted to mono WAV."""


def _normalize_mono_wav_in_place(wav_path: Path) -> None:
    """Peak-normalize a 16-bit mono WAV file in place without clipping silence."""
    with wave.open(str(wav_path), "rb") as reader:
        params = reader.getparams()
        raw_frames = reader.readframes(params.nframes)

    if not raw_frames:
        raise AudioPreprocessingError("Preprocessed audio is empty.")

    samples = np.frombuffer(raw_frames, dtype=np.int16).astype(np.float32)
    peak = float(np.max(np.abs(samples)))
    if peak > 0.0:
        scale = (NORMALIZATION_PEAK * PCM16_MAX) / peak
        samples = np.clip(samples * scale, -PCM16_MAX, PCM16_MAX)

    normalized_bytes = samples.astype(np.int16).tobytes()
    with wave.open(str(wav_path), "wb") as writer:
        writer.setparams(params)
        writer.writeframes(normalized_bytes)


def _is_ready_mono_pcm16_wav(wav_path: Path, sample_rate: int) -> bool:
    """Return True if wav_path is already 16-bit mono PCM WAV at sample_rate."""
    try:
        with wave.open(str(wav_path), "rb") as reader:
            return (
                reader.getnchannels() == 1
                and reader.getsampwidth() == 2
                and reader.getframerate() == sample_rate
                and reader.getnframes() > 0
            )
    except (wave.Error, EOFError, OSError):
        return False


def preprocess_audio_to_mono_wav(
    input_path: Path,
    output_path: Path,
    sample_rate: int = DEFAULT_SAMPLE_RATE,
    ffmpeg_bin: str = "ffmpeg",
) -> Path:
    """Convert any audio file to peak-normalized mono 16-bit PCM WAV.

    If input_path is already a valid 16-bit mono PCM WAV at sample_rate,
    normalize it directly without invoking ffmpeg (so serverless hosts like
    Vercel work without an ffmpeg binary).
    """
    if _is_ready_mono_pcm16_wav(input_path, sample_rate):
        shutil.copyfile(input_path, output_path)
        _normalize_mono_wav_in_place(output_path)
        return output_path

    command = [
        ffmpeg_bin,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(input_path),
        "-ac",
        "1",
        "-ar",
        str(sample_rate),
        "-c:a",
        "pcm_s16le",
        str(output_path),
    ]
    try:
        completed = subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError as exc:
        raise AudioPreprocessingError(
            f"ffmpeg executable not found ({ffmpeg_bin!r}). Install ffmpeg to preprocess audio."
        ) from exc

    if completed.returncode != 0 or not output_path.exists():
        stderr = completed.stderr.strip() or "ffmpeg failed to decode audio"
        raise AudioPreprocessingError(f"Audio conversion failed: {stderr}")

    _normalize_mono_wav_in_place(output_path)
    return output_path
