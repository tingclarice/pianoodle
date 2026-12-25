"""Tests for pitch-class decision logic, mono preprocessing, and /api/evaluate-note."""

from __future__ import annotations

import io
import math
import struct
import wave
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings
from backend.app.decision import evaluate_note, parse_target_pitch_class
from backend.app.main import create_app


def _make_stereo_wav_bytes(
    freq_hz: float = 261.63,
    duration_s: float = 0.25,
    sample_rate: int = 44_100,
    amplitude: float = 0.2,
) -> bytes:
    """Generate a quiet stereo 16-bit PCM WAV clip in memory."""
    num_frames = int(sample_rate * duration_s)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(num_frames):
            sample = int(amplitude * 32767 * math.sin(2 * math.pi * freq_hz * i / sample_rate))
            frames.extend(struct.pack("<hh", sample, sample))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


class StubDetector:
    """In-memory detector that verifies mono WAV preprocessing and counts calls."""

    def __init__(self, midi: int | None, confidence: float) -> None:
        self.midi = midi
        self.confidence = confidence
        self.calls: int = 0
        self.last_channels: int | None = None
        self.last_sample_rate: int | None = None

    def detect(self, audio_path: Path) -> tuple[int | None, float]:
        self.calls += 1
        with wave.open(str(audio_path), "rb") as wf:
            self.last_channels = wf.getnchannels()
            self.last_sample_rate = wf.getframerate()
        return self.midi, self.confidence


def test_parse_target_pitch_class_accepts_pitch_classes_octaves_and_flats() -> None:
    assert parse_target_pitch_class("C") == 0
    assert parse_target_pitch_class("C4") == 0
    assert parse_target_pitch_class("c#5") == 1
    assert parse_target_pitch_class("Db") == 1
    assert parse_target_pitch_class("Bb3") == 10
    with pytest.raises(ValueError):
        parse_target_pitch_class("H4")


def test_evaluate_note_compares_pitch_class_ignoring_octave() -> None:
    res = evaluate_note(midi=72, confidence=0.85, target_note="C4", confidence_threshold=0.5)
    assert res.detected_note == "C"
    assert res.midi == 72
    assert res.result == "correct"


def test_evaluate_note_low_confidence_returns_try_again_not_incorrect() -> None:
    # Even when detected pitch class (D, midi 62) differs from target (C),
    # low confidence must return try_again rather than incorrect.
    res = evaluate_note(midi=62, confidence=0.45, target_note="C", confidence_threshold=0.6)
    assert res.detected_note == "D"
    assert res.midi == 62
    assert res.result == "try_again"


def test_evaluate_note_high_confidence_mismatch_returns_incorrect() -> None:
    res = evaluate_note(midi=62, confidence=0.85, target_note="C", confidence_threshold=0.6)
    assert res.detected_note == "D"
    assert res.midi == 62
    assert res.result == "incorrect"


def test_evaluate_note_undetected_returns_try_again() -> None:
    res = evaluate_note(midi=None, confidence=0.0, target_note="G", confidence_threshold=0.5)
    assert res.detected_note is None
    assert res.midi is None
    assert res.result == "try_again"


def test_endpoint_preprocesses_stereo_to_mono_and_uses_configurable_threshold() -> None:
    detector = StubDetector(midi=72, confidence=0.4)
    settings = Settings(confidence_threshold=0.6)
    app = create_app(detector=detector, settings=settings)

    wav_bytes = _make_stereo_wav_bytes()

    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json() == {
            "status": "ok",
            "model_loaded": True,
            "confidence_threshold": 0.6,
        }

        # Confidence 0.4 < configured threshold 0.6 -> try_again
        resp_low = client.post(
            "/api/evaluate-note",
            files={"audio": ("stereo.wav", wav_bytes, "audio/wav")},
            data={"target_note": "C4"},
        )
        assert resp_low.status_code == 200
        assert resp_low.json() == {
            "detected_note": "C",
            "midi": 72,
            "confidence": 0.4,
            "result": "try_again",
        }
        assert detector.last_channels == 1
        assert detector.last_sample_rate == 22_050

        # Per-request threshold override 0.35 -> confidence 0.4 >= 0.35 -> correct
        resp_override = client.post(
            "/api/evaluate-note",
            files={"audio": ("stereo.wav", wav_bytes, "audio/wav")},
            data={"target_note": "C", "confidence_threshold": "0.35"},
        )
        assert resp_override.status_code == 200
        assert resp_override.json() == {
            "detected_note": "C",
            "midi": 72,
            "confidence": 0.4,
            "result": "correct",
        }
        assert detector.calls == 2


def test_endpoint_rejects_invalid_target_note_and_empty_audio() -> None:
    detector = StubDetector(midi=60, confidence=0.9)
    app = create_app(detector=detector, settings=Settings(confidence_threshold=0.5))

    with TestClient(app) as client:
        bad_note = client.post(
            "/api/evaluate-note",
            files={"audio": ("clip.wav", _make_stereo_wav_bytes(), "audio/wav")},
            data={"target_note": "Z9"},
        )
        assert bad_note.status_code == 422

        empty_audio = client.post(
            "/api/evaluate-note",
            files={"audio": ("empty.wav", b"", "audio/wav")},
            data={"target_note": "C4"},
        )
        assert empty_audio.status_code == 400


def test_endpoint_accepts_ready_mono_wav_without_ffmpeg() -> None:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(22_050)
        samples = [int(0.2 * 32767 * math.sin(2 * math.pi * 261.63 * i / 22_050)) for i in range(4410)]
        wf.writeframes(struct.pack(f"<{len(samples)}h", *samples))

    detector = StubDetector(midi=60, confidence=0.9)
    settings = Settings(confidence_threshold=0.5, ffmpeg_bin="nonexistent-ffmpeg-binary")
    app = create_app(detector=detector, settings=settings)

    with TestClient(app) as client:
        resp = client.post(
            "/api/evaluate-note",
            files={"audio": ("clip.wav", buf.getvalue(), "audio/wav")},
            data={"target_note": "C4"},
        )
        assert resp.status_code == 200
        assert resp.json()["result"] == "correct"
        assert detector.last_channels == 1
        assert detector.last_sample_rate == 22_050
