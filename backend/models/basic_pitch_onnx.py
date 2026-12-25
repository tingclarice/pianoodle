"""Lightweight Basic Pitch detector using ONNX Runtime (no TensorFlow or librosa)."""

from __future__ import annotations

import wave
from pathlib import Path
from typing import Any

import numpy as np

AUDIO_SAMPLE_RATE = 22_050
FFT_HOP = 256
AUDIO_WINDOW_LENGTH = 2
AUDIO_N_SAMPLES = AUDIO_SAMPLE_RATE * AUDIO_WINDOW_LENGTH - FFT_HOP  # 43844
ANNOTATIONS_FPS = AUDIO_SAMPLE_RATE // FFT_HOP  # 86
N_OVERLAPPING_FRAMES = 30
OVERLAP_LEN = N_OVERLAPPING_FRAMES * FFT_HOP  # 7680
HOP_SIZE = AUDIO_N_SAMPLES - OVERLAP_LEN  # 36164
MIDI_OFFSET = 21  # piano key index 0 == A0 (MIDI 21)

DEFAULT_MODEL_PATH = Path(__file__).resolve().parent / "nmp.onnx"


def _read_mono_wav_float32(audio_path: Path, target_sr: int = AUDIO_SAMPLE_RATE) -> np.ndarray:
    """Read a PCM WAV clip as float32 mono samples in [-1, 1], resampling if needed."""
    with wave.open(str(audio_path), "rb") as reader:
        channels = reader.getnchannels()
        sample_width = reader.getsampwidth()
        sample_rate = reader.getframerate()
        raw_frames = reader.readframes(reader.getnframes())

    if not raw_frames:
        return np.zeros((0,), dtype=np.float32)

    if sample_width == 2:
        samples = np.frombuffer(raw_frames, dtype=np.int16).astype(np.float32) / 32768.0
    elif sample_width == 4:
        samples = np.frombuffer(raw_frames, dtype=np.int32).astype(np.float32) / 2147483648.0
    elif sample_width == 1:
        samples = (np.frombuffer(raw_frames, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    else:
        raise ValueError(f"Unsupported WAV sample width: {sample_width} bytes")

    if channels > 1:
        samples = samples.reshape(-1, channels).mean(axis=1)

    if sample_rate != target_sr and samples.size > 1:
        new_length = max(1, int(round(samples.size * target_sr / sample_rate)))
        old_idx = np.linspace(0.0, 1.0, num=samples.size, dtype=np.float64)
        new_idx = np.linspace(0.0, 1.0, num=new_length, dtype=np.float64)
        samples = np.interp(new_idx, old_idx, samples).astype(np.float32)

    return samples.astype(np.float32, copy=False)


def _unwrap_output(output: np.ndarray, audio_original_length: int) -> np.ndarray:
    """Trim overlap padding and flatten batched windows into (n_frames, n_bins)."""
    half_olap = N_OVERLAPPING_FRAMES // 2
    if half_olap > 0:
        output = output[:, half_olap:-half_olap, :]
    n_frames_original = int(np.floor(audio_original_length * (ANNOTATIONS_FPS / AUDIO_SAMPLE_RATE)))
    flat = output.reshape(output.shape[0] * output.shape[1], output.shape[2])
    return flat[:n_frames_original, :]


def _pick_dominant_note(notes: np.ndarray, onsets: np.ndarray) -> tuple[int | None, float]:
    """Select the strongest monophonic piano note from Basic Pitch note/onset activations."""
    if notes.size == 0:
        return None, 0.0

    # Combine note sustain activation with a small boost from onset peaks so
    # repeated/short piano notes stand out clearly without over-amplifying noise.
    combined = notes
    if onsets.shape == notes.shape:
        combined = np.clip(0.85 * notes + 0.15 * np.maximum(onsets, 0.0), 0.0, 1.0)

    # Restrict to realistic piano range (C2=36..C7=96 -> bin 15..75) if active,
    # otherwise fall back to full 88-key range.
    lo_bin = max(0, 36 - MIDI_OFFSET)
    hi_bin = min(notes.shape[1], 97 - MIDI_OFFSET)
    window = combined[:, lo_bin:hi_bin]
    if window.size == 0:
        return None, 0.0

    # Average top sustained frames per pitch class bin so a single glitch frame
    # can't beat a clearly held note.
    top_k = min(5, window.shape[0])
    sorted_vals = np.sort(window, axis=0)[-top_k:, :]
    bin_scores = sorted_vals.mean(axis=0)

    best_rel_bin = int(np.argmax(bin_scores))
    best_confidence = float(bin_scores[best_rel_bin])
    if best_confidence <= 0.0:
        return None, 0.0

    midi = MIDI_OFFSET + lo_bin + best_rel_bin
    return midi, best_confidence


class BasicPitchOnnxDetector:
    """Runs the bundled Basic Pitch ONNX model once loaded at startup."""

    def __init__(self, model_path: Path = DEFAULT_MODEL_PATH) -> None:
        try:
            import onnxruntime as ort
        except ImportError as exc:
            raise RuntimeError(
                "Basic Pitch ONNX inference requires onnxruntime; install it with `pip install onnxruntime`."
            ) from exc

        if not model_path.exists():
            raise RuntimeError(f"ONNX model file not found: {model_path}")

        self._session: Any = ort.InferenceSession(
            str(model_path),
            providers=["CPUExecutionProvider"],
        )

    def detect(self, audio_path: Path) -> tuple[int | None, float]:
        audio = _read_mono_wav_float32(audio_path, target_sr=AUDIO_SAMPLE_RATE)
        if audio.size == 0:
            return None, 0.0

        original_length = audio.shape[0]
        padded = np.concatenate([np.zeros((OVERLAP_LEN // 2,), dtype=np.float32), audio])

        note_batches: list[np.ndarray] = []
        onset_batches: list[np.ndarray] = []
        for start in range(0, padded.shape[0], HOP_SIZE):
            chunk = padded[start : start + AUDIO_N_SAMPLES]
            if chunk.shape[0] < AUDIO_N_SAMPLES:
                chunk = np.pad(chunk, (0, AUDIO_N_SAMPLES - chunk.shape[0]))
            x = chunk.reshape(1, AUDIO_N_SAMPLES, 1).astype(np.float32, copy=False)
            note_out, onset_out = self._session.run(
                ["StatefulPartitionedCall:1", "StatefulPartitionedCall:2"],
                {"serving_default_input_2:0": x},
            )
            note_batches.append(note_out)
            onset_batches.append(onset_out)

        notes = _unwrap_output(np.concatenate(note_batches, axis=0), original_length)
        onsets = _unwrap_output(np.concatenate(onset_batches, axis=0), original_length)
        return _pick_dominant_note(notes, onsets)
