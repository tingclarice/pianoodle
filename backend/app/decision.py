"""Pitch-class decision logic for evaluating a played piano note."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal

from backend.app.config import validate_confidence_threshold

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

_PITCH_CLASS_MAP: dict[str, int] = {
    "C": 0,
    "B#": 0,
    "C#": 1,
    "DB": 1,
    "D": 2,
    "D#": 3,
    "EB": 3,
    "E": 4,
    "FB": 4,
    "F": 5,
    "E#": 5,
    "F#": 6,
    "GB": 6,
    "G": 7,
    "G#": 8,
    "AB": 8,
    "A": 9,
    "A#": 10,
    "BB": 10,
    "B": 11,
    "CB": 11,
}

_NOTE_PATTERN = re.compile(r"^([A-Ga-g])([#b]?)(-?\d+)?$")

EvaluationVerdict = Literal["correct", "try_again", "incorrect"]


@dataclass(frozen=True)
class EvaluationResult:
    """Minimal note evaluation payload returned by the backend."""

    detected_note: str | None
    midi: int | None
    confidence: float
    result: EvaluationVerdict


def parse_target_pitch_class(target_note: str) -> int:
    """Parse a note name (e.g. 'C', 'F#', 'Bb', 'C4') to its pitch class (0-11)."""
    cleaned = target_note.strip()
    match = _NOTE_PATTERN.fullmatch(cleaned)
    if not match:
        raise ValueError(f"Invalid target_note: {target_note!r}")

    letter, accidental, _ = match.groups()
    key = f"{letter.upper()}{accidental.upper()}"
    if key not in _PITCH_CLASS_MAP:
        raise ValueError(f"Unsupported target_note: {target_note!r}")
    return _PITCH_CLASS_MAP[key]


def midi_to_pitch_class_name(midi: int) -> str:
    """Convert a MIDI note number to its pitch class name (ignoring octave)."""
    return NOTE_NAMES[midi % 12]


def evaluate_note(
    midi: int | None,
    confidence: float,
    target_note: str,
    confidence_threshold: float,
) -> EvaluationResult:
    """Compare detected MIDI pitch class against target_note with a confidence gate.

    Low confidence or undetected audio always yields ``try_again``, never ``incorrect``.
    """
    target_pitch_class = parse_target_pitch_class(target_note)
    threshold = validate_confidence_threshold(confidence_threshold)
    clamped_confidence = round(float(confidence), 4)

    if midi is None:
        return EvaluationResult(
            detected_note=None,
            midi=None,
            confidence=clamped_confidence,
            result="try_again",
        )

    detected_note = midi_to_pitch_class_name(midi)
    if confidence < threshold:
        verdict: EvaluationVerdict = "try_again"
    elif (midi % 12) == target_pitch_class:
        verdict = "correct"
    else:
        verdict = "incorrect"

    return EvaluationResult(
        detected_note=detected_note,
        midi=int(midi),
        confidence=clamped_confidence,
        result=verdict,
    )
