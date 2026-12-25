from contextlib import asynccontextmanager
import json
import logging
import os
import urllib.error
import urllib.request
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from transformers import pipeline

load_dotenv()

logger = logging.getLogger("feelings_named.api")
logging.basicConfig(level=logging.INFO)

MODEL_NAME = os.getenv("MODEL_NAME", "j-hartmann/emotion-english-distilroberta-base")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
REQUIRE_FIREBASE_AUTH = os.getenv("REQUIRE_FIREBASE_AUTH", "false").lower() == "true"
FIREBASE_WEB_API_KEY = os.getenv("FIREBASE_WEB_API_KEY", "").strip()

VALID_EMOTIONS = {
    "joy": "Joy",
    "sadness": "Sadness",
    "anger": "Anger",
    "fear": "Fear",
    "surprise": "Surprise",
    "disgust": "Disgust",
    "neutral": "Neutral",
}

classifier = None


def load_emotion_pipeline():
    global classifier
    if classifier is None:
        logger.info("Loading Hugging Face model: %s", MODEL_NAME)
        classifier = pipeline(
            task="text-classification",
            model=MODEL_NAME,
            top_k=None,
        )
        logger.info("Emotion classification pipeline ready.")
    return classifier


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        load_emotion_pipeline()
    except Exception as exc:
        logger.warning("Model preload deferred or failed during startup: %s", exc)
    yield


app = FastAPI(
    title="Emotional Awareness Learning App — Emotion Analysis API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1500)


class EmotionScore(BaseModel):
    emotion: str
    label: str
    confidence: float


class AnalyzeResponse(BaseModel):
    emotion: str
    label: str
    confidence: float
    scores: list[EmotionScore]
    disclaimer: str


def verify_firebase_token_if_required(authorization: Optional[str]) -> None:
    if not REQUIRE_FIREBASE_AUTH:
        return

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication required to analyze emotions.",
        )

    id_token = authorization.split(" ", 1)[1].strip()
    if not id_token:
        raise HTTPException(status_code=401, detail="Invalid authentication token.")

    if not FIREBASE_WEB_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Server authentication verification is not configured.",
        )

    url = f"https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={FIREBASE_WEB_API_KEY}"
    body = json.dumps({"idToken": id_token}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if not data.get("users"):
                raise HTTPException(status_code=401, detail="Invalid or expired session.")
    except urllib.error.HTTPError as exc:
        raise HTTPException(
            status_code=401,
            detail="Your session could not be verified. Please log in again.",
        ) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Authentication service is temporarily unavailable.",
        ) from exc


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "model": MODEL_NAME,
        "model_loaded": classifier is not None,
    }


@app.post("/api/analyze-emotion", response_model=AnalyzeResponse)
def analyze_emotion(
    payload: AnalyzeRequest,
    authorization: Optional[str] = Header(default=None),
):
    verify_firebase_token_if_required(authorization)

    cleaned_text = payload.text.strip()
    if len(cleaned_text) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please write a few words describing how you feel.",
        )

    try:
        model_pipe = load_emotion_pipeline()
        raw_results = model_pipe(cleaned_text, truncation=True, max_length=512)
    except Exception as exc:
        logger.error("Emotion inference failed: %s", exc)
        raise HTTPException(
            status_code=503,
            detail="The AI emotion model is still warming up or unavailable. Please try again in a moment.",
        ) from exc

    # transformers top_k=None returns [ [ {label, score}, ... ] ] for a single string
    items = raw_results[0] if raw_results and isinstance(raw_results[0], list) else raw_results

    normalized: list[EmotionScore] = []
    for item in items:
        key = str(item.get("label", "")).strip().lower()
        if key not in VALID_EMOTIONS:
            continue
        score_pct = round(float(item.get("score", 0.0)) * 100, 1)
        normalized.append(
            EmotionScore(
                emotion=key,
                label=VALID_EMOTIONS[key],
                confidence=score_pct,
            )
        )

    if not normalized:
        raise HTTPException(
            status_code=500,
            detail="Could not interpret emotion scores from the model.",
        )

    normalized.sort(key=lambda x: x.confidence, reverse=True)
    top = normalized[0]

    return AnalyzeResponse(
        emotion=top.emotion,
        label=top.label,
        confidence=top.confidence,
        scores=normalized,
        disclaimer=(
            "For emotional awareness and self-reflection only. "
            "AI emotion detection is not a medical or clinical diagnosis."
        ),
    )
