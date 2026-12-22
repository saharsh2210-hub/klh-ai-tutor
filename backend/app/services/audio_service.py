"""Modular TTS / Audio service interface.

Initial implementation uses Browser SpeechSynthesis on the frontend so audio works
instantly with zero external voice API keys. Swap in Piper (offline) or cloud TTS
by adding a provider class here.
"""
from __future__ import annotations

from app.core.config import settings


def get_audio_capabilities() -> dict:
    return {
        "provider": settings.TTS_PROVIDER,
        "mode": "browser-speech-synthesis" if settings.TTS_PROVIDER == "browser" else settings.TTS_PROVIDER,
        "supports_piper_upgrade": True,
        "default_locale": "en-IN",
        "supported_speeds": [0.75, 1.0, 1.25, 1.5],
    }
