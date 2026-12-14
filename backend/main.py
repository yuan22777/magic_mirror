"""現代魔鏡 API：提供星座運勢、天氣資料，並托管前端靜態檔案。"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import horoscope, weather

app = FastAPI(title="現代魔鏡 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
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
def weather_one(city: str = "台北") -> dict[str, object]:
    try:
        return weather.get_weather(city)
    except Exception as error:
        return JSONResponse(
            status_code=502,
            content={"detail": f"天氣資料取得失敗：{error}", "available": False},
        )


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
