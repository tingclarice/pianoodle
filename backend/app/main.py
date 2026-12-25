"""FastAPI backend for Pianoodle note evaluation."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
import sys
import tempfile

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .config import Settings, validate_confidence_threshold
from .decision import (
    EvaluationVerdict,
    evaluate_note,
    parse_target_pitch_class,
)
from .preprocessing import (
    AudioPreprocessingError,
    preprocess_audio_to_mono_wav,
)

# Support both `uvicorn backend.app.main:app` (repo root) and Vercel with
# Root Directory set to `backend/`.
try:
    from backend.models.basic_pitch import PitchDetector
except ImportError:
    _backend_root = str(Path(__file__).resolve().parent.parent)
    if _backend_root not in sys.path:
        sys.path.insert(0, _backend_root)
    from models.basic_pitch import PitchDetector  # type: ignore[no-redef]


def _load_default_detector() -> PitchDetector:
    """Prefer the lightweight ONNX detector when available; fall back to Basic Pitch."""
    try:
        from backend.models.basic_pitch_onnx import BasicPitchOnnxDetector
    except ImportError:
        from models.basic_pitch_onnx import BasicPitchOnnxDetector  # type: ignore[no-redef]

    try:
        return BasicPitchOnnxDetector()
    except RuntimeError:
        try:
            from backend.models.basic_pitch import BasicPitchDetector
        except ImportError:
            from models.basic_pitch import BasicPitchDetector  # type: ignore[no-redef]
        return BasicPitchDetector()


class EvaluateNoteResponse(BaseModel):
    detected_note: str | None
    midi: int | None
    confidence: float
    result: EvaluationVerdict


def create_app(
    detector: PitchDetector | None = None,
    settings: Settings | None = None,
) -> FastAPI:
    """Create the FastAPI app and load the Basic Pitch model once at startup."""
    app_settings = settings or Settings.from_env()

    def _ensure_state(app: FastAPI) -> None:
        if getattr(app.state, "settings", None) is None:
            app.state.settings = app_settings
        if getattr(app.state, "detector", None) is None:
            app.state.detector = detector if detector is not None else _load_default_detector()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        _ensure_state(app)
        yield

    app = FastAPI(
        title="Pianoodle Backend API",
        version="0.1.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(app_settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/")
    def root() -> dict[str, str]:
        return {"service": "pianoodle-backend", "status": "ok"}

    @app.get("/health")
    def health(request: Request) -> dict[str, object]:
        _ensure_state(request.app)
        active_settings: Settings = request.app.state.settings
        return {
            "status": "ok",
            "model_loaded": getattr(request.app.state, "detector", None) is not None,
            "confidence_threshold": active_settings.confidence_threshold,
        }

    @app.post("/api/evaluate-note", response_model=EvaluateNoteResponse)
    async def evaluate_note_endpoint(
        request: Request,
        audio: UploadFile = File(...),
        target_note: str = Form(...),
        confidence_threshold: float | None = Form(default=None),
    ) -> EvaluateNoteResponse:
        _ensure_state(request.app)
        active_settings: Settings = request.app.state.settings
        active_detector: PitchDetector = request.app.state.detector

        try:
            parse_target_pitch_class(target_note)
            threshold = (
                validate_confidence_threshold(confidence_threshold)
                if confidence_threshold is not None
                else active_settings.confidence_threshold
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        raw_audio = await audio.read()
        if not raw_audio:
            raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")

        suffix = Path(audio.filename or "clip.wav").suffix or ".wav"

        def _process_and_detect() -> tuple[int | None, float]:
            with tempfile.TemporaryDirectory(prefix="pianoodle_") as tmp_dir:
                tmp_path = Path(tmp_dir)
                input_path = tmp_path / f"input{suffix}"
                mono_wav_path = tmp_path / "mono.wav"
                input_path.write_bytes(raw_audio)
                preprocess_audio_to_mono_wav(
                    input_path=input_path,
                    output_path=mono_wav_path,
                    sample_rate=active_settings.sample_rate,
                    ffmpeg_bin=active_settings.ffmpeg_bin,
                )
                return active_detector.detect(mono_wav_path)

        try:
            midi, confidence = await run_in_threadpool(_process_and_detect)
        except AudioPreprocessingError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        evaluation = evaluate_note(
            midi=midi,
            confidence=confidence,
            target_note=target_note,
            confidence_threshold=threshold,
        )
        return EvaluateNoteResponse(
            detected_note=evaluation.detected_note,
            midi=evaluation.midi,
            confidence=evaluation.confidence,
            result=evaluation.result,
        )

    return app


app = create_app()
