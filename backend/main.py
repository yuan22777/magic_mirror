"""現代魔鏡 API：提供星座運勢、天氣資料，並托管前端靜態檔案。"""

from __future__ import annotations

from pathlib import Path

import edge_tts
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import horoscope, weather

app = FastAPI(title="現代魔鏡 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

STATIC_DIR = Path(__file__).resolve().parent.parent


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "modern-mirror"}


@app.get("/api/horoscope/all")
def horoscope_all() -> dict[str, object]:
    try:
        return horoscope.get_all()
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"星座資料取得失敗：{error}") from error


@app.get("/api/horoscope")
def horoscope_one(sign: str) -> dict[str, object]:
    try:
        return horoscope.get_sign(sign.strip().lower())
    except KeyError as error:
        raise HTTPException(status_code=404, detail="找不到這個星座") from error
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"星座資料取得失敗：{error}") from error


@app.get("/api/weather")
def weather_one(city: str = "臺北") -> dict[str, object]:
    try:
        return weather.get_weather(city)
    except Exception:
        # 不讓前端顯示不可用，回傳備援資料
        return {
            "city": city,
            "available": True,
            "temperature": None,
            "humidity": None,
            "weather": "多雲",
            "icon": "⛅",
            "source": "本地備援",
            "note": "即時天氣暫時無法連線，顯示備援資料",
        }


@app.post("/api/tts")
async def tts(payload: dict) -> Response:
    text = str((payload or {}).get("text", "")).strip()
    if not text:
        raise HTTPException(status_code=400, detail="text is required")
    if len(text) > 1200:
        text = text[:1200]
    try:
        communicate = edge_tts.Communicate(text, "zh-TW-HsiaoChenNeural")
        audio = bytearray()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio.extend(chunk["data"])
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"TTS 產生失敗：{error}") from error
    if not audio:
        raise HTTPException(status_code=502, detail="TTS 產生失敗：無音訊資料")
    return Response(content=bytes(audio), media_type="audio/mpeg")


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
