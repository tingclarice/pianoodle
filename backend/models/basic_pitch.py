"""Basic Pitch model wrapper loaded once at backend startup."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Protocol


class PitchDetector(Protocol):
    """Common pitch detector interface matching the evaluation pipeline."""

    def detect(self, audio_path: Path) -> tuple[int | None, float]:
        """Return (midi_note, confidence) or (None, 0.0) if no note is detected."""


class BasicPitchDetector:
    """Basic Pitch detector with its model loaded once on initialization."""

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
