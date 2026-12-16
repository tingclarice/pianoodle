"""Runtime configuration for the Pianoodle backend."""

from __future__ import annotations

import os
from dataclasses import dataclass

DEFAULT_CONFIDENCE_THRESHOLD = 0.5
DEFAULT_SAMPLE_RATE = 22_050


def validate_confidence_threshold(value: float) -> float:
    """Validate that a confidence threshold is within [0.0, 1.0]."""
    if not 0.0 <= value <= 1.0:
        raise ValueError(f"confidence_threshold must be between 0.0 and 1.0, got {value}")
    return float(value)


@dataclass(frozen=True)
class Settings:
    """Backend settings loaded from environment variables."""

    confidence_threshold: float = DEFAULT_CONFIDENCE_THRESHOLD
    sample_rate: int = DEFAULT_SAMPLE_RATE
    ffmpeg_bin: str = "ffmpeg"
    cors_origins: tuple[str, ...] = ("*",)

    @classmethod
    def from_env(cls) -> Settings:
        raw_threshold = os.getenv("CONFIDENCE_THRESHOLD")
        threshold = (
            validate_confidence_threshold(float(raw_threshold))
            if raw_threshold is not None and raw_threshold.strip() != ""
            else DEFAULT_CONFIDENCE_THRESHOLD
        )

        raw_sample_rate = os.getenv("SAMPLE_RATE")
        sample_rate = int(raw_sample_rate) if raw_sample_rate else DEFAULT_SAMPLE_RATE
        if sample_rate <= 0:
            raise ValueError(f"SAMPLE_RATE must be positive, got {sample_rate}")

        ffmpeg_bin = os.getenv("FFMPEG_BIN", "ffmpeg").strip() or "ffmpeg"

        raw_origins = os.getenv("CORS_ORIGINS", "*")
        cors_origins = tuple(
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        ) or ("*",)

        return cls(
            confidence_threshold=threshold,
            sample_rate=sample_rate,
            ffmpeg_bin=ffmpeg_bin,
            cors_origins=cors_origins,
        )
