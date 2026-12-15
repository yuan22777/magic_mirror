"""天氣資料：優先使用中央氣象署開放資料（需 API 金鑰），否則使用 Open-Meteo。"""

from __future__ import annotations

import json
import math
import os
import threading
import time
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

try:
    import httpx  # type: ignore
except Exception:  # pragma: no cover
    httpx = None  # type: ignore

CWA_API_KEY = os.getenv("CWA_API_KEY", "").strip()
CWA_URL = "https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0001-001"
GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
CACHE_TTL = 10 * 60

CITY_COORDS: dict[str, tuple[float, float]] = {
    "基隆": (25.1276, 121.7392),
    "臺北": (25.0330, 121.5654),
    "新北": (25.0120, 121.4650),
    "桃園": (24.9936, 121.3010),
    "新竹": (24.8138, 120.9675),
    "苗栗": (24.5602, 120.8214),
    "臺中": (24.1477, 120.6736),
    "彰化": (24.0518, 120.5161),
    "南投": (23.9609, 120.9719),
    "雲林": (23.7092, 120.4313),
    "嘉義": (23.4801, 120.4491),
    "臺南": (22.9997, 120.2270),
    "高雄": (22.6273, 120.3014),
    "屏東": (22.6697, 120.4869),
    "宜蘭": (24.7021, 121.7378),
    "花蓮": (23.9872, 121.6016),
    "臺東": (22.7583, 121.1444),
    "澎湖": (23.5711, 119.5793),
    "金門": (24.4403, 118.3200),
    "馬祖": (26.1600, 119.9500),
}

WMO_WEATHER: dict[int, tuple[str, str]] = {
    0: ("晴朗", "☀️"),
    1: ("大致晴朗", "🌤️"),
    2: ("局部多雲", "⛅"),
    3: ("陰天", "☁️"),
    45: ("有霧", "🌫️"),
    48: ("霧凇", "🌫️"),
    51: ("細雨", "🌦️"),
    53: ("細雨", "🌦️"),
    55: ("綿綿細雨", "🌧️"),
    56: ("凍雨", "🌧️"),
    57: ("凍雨", "🌧️"),
    61: ("下雨", "🌧️"),
    63: ("下雨", "🌧️"),
    65: ("大雨", "🌧️"),
    66: ("凍雨", "🌧️"),
    67: ("強凍雨", "🌧️"),
    71: ("下雪", "🌨️"),
    73: ("下雪", "🌨️"),
    75: ("大雪", "❄️"),
    77: ("霰雪", "🌨️"),
    80: ("陣雨", "🌦️"),
    81: ("陣雨", "🌧️"),
    82: ("強陣雨", "⛈️"),
    85: ("陣雪", "🌨️"),
    86: ("強陣雪", "🌨️"),
    95: ("雷陣雨", "⛈️"),
    96: ("雷雨伴冰雹", "⛈️"),
    99: ("強雷雨伴冰雹", "⛈️"),
}

_lock = threading.Lock()
_cache: dict[str, Any] = {"city": None, "payload": None, "ts": 0.0}


def _http_get_json(url: str, params: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    if httpx is not None:
        response = httpx.get(url, params=params, timeout=timeout)
        response.raise_for_status()
        return response.json()
    query = urlencode(params)
    req = Request(f"{url}?{query}", headers={"User-Agent": "modern-mirror/1.0"})
    with urlopen(req, timeout=timeout) as resp:  # noqa: S310
        return json.loads(resp.read().decode("utf-8"))


def _normalize_city(city: str) -> str:
    name = (city or "臺北").strip()
    for suffix in ("特別市", "自治市", "市", "縣", "區", "鄉"):
        if name.endswith(suffix) and len(name) > len(suffix):
            name = name[: -len(suffix)]
            break
    aliases = {
        "台北": "臺北", "台中": "臺中", "台南": "臺南", "台東": "臺東",
        "馬祖": "馬祖", "連江": "馬祖", "金門縣": "金門",
    }
    return aliases.get(name, name)


def _describe_wmo(code: int) -> tuple[str, str]:
    return WMO_WEATHER.get(code, ("多雲", "⛅"))


def _describe_cwa(text: str) -> tuple[str, str]:
    if any(word in text for word in ("雷", "電")):
        return "雷陣雨", "⛈️"
    if any(word in text for word in ("雨", "陣雨")):
        return "下雨", "🌧️"
    if any(word in text for word in ("陰", "雲")):
        return "多雲", "⛅"
    if "霧" in text:
        return "有霧", "🌫️"
    if "晴" in text:
        return "晴朗", "☀️"
    return text or "多雲", "⛅"


def _element(location: dict[str, Any], name: str) -> str:
    for element in location.get("weatherElement", []):
        if element.get("elementName") == name:
            value = element.get("elementValue", {})
            return str(value.get("value", "")).strip()
    return ""


def _fetch_cwa(lat: float, lon: float) -> dict[str, Any] | None:
    if not CWA_API_KEY:
        return None
    try:
        data = _http_get_json(CWA_URL, {"Authorization": CWA_API_KEY}, timeout=15.0)
        locations = data["records"]["location"]
    except Exception:
        return None

    def distance(location: dict[str, Any]) -> float:
        try:
            dlat = float(location["lat"]) - lat
            dlon = (float(location["lon"]) - lon) * math.cos(math.radians(lat))
            return dlat * dlat + dlon * dlon
        except (KeyError, TypeError, ValueError):
            return float("inf")

    station = min(locations, key=distance, default=None)
    if station is None:
        return None

    try:
        temperature = float(_element(station, "TEMP"))
    except ValueError:
        return None

    humidity_text = _element(station, "HUMD")
    try:
        humidity = float(humidity_text)
        humidity = humidity * 100 if humidity <= 1 else humidity
    except ValueError:
        humidity = None

    weather, icon = _describe_cwa(_element(station, "WX"))
    return {
        "temperature": round(temperature, 1),
        "humidity": round(humidity) if humidity is not None else None,
        "wind_speed": None,
        "precipitation": None,
        "weather": weather,
        "icon": icon,
        "station": station.get("locationName", ""),
        "source": "中央氣象署",
        "observed_at": _element(station, "time") or None,
    }


def _geocode(city: str) -> tuple[float, float]:
    if city in CITY_COORDS:
        return CITY_COORDS[city]
    try:
        data = _http_get_json(
            GEOCODE_URL,
            {"name": city, "count": 1, "language": "zh", "format": "json"},
            timeout=10.0,
        )
        results = data.get("results") or []
        if results:
            return float(results[0]["latitude"]), float(results[0]["longitude"])
    except Exception:
        pass
    return CITY_COORDS["臺北"]


def _fetch_open_meteo(lat: float, lon: float) -> dict[str, Any]:
    data = _http_get_json(
        OPEN_METEO_URL,
        {
            "latitude": lat,
            "longitude": lon,
            "current": (
                "temperature_2m,relative_humidity_2m,apparent_temperature,"
                "weather_code,wind_speed_10m,precipitation"
            ),
            "timezone": "Asia/Taipei",
        },
        timeout=15.0,
    )
    current = data["current"]
    weather, icon = _describe_wmo(int(current.get("weather_code", 3)))
    return {
        "temperature": current.get("temperature_2m"),
        "humidity": current.get("relative_humidity_2m"),
        "feels_like": current.get("apparent_temperature"),
        "wind_speed": current.get("wind_speed_10m"),
        "precipitation": current.get("precipitation"),
        "weather": weather,
        "icon": icon,
        "station": None,
        "source": "Open-Meteo",
        "observed_at": current.get("time"),
    }


def _fallback_payload(name: str) -> dict[str, Any]:
    # 離線/連線失敗時仍回傳可顯示資料，避免前端一直顯示不可用
    return {
        "city": name,
        "available": True,
        "temperature": None,
        "humidity": None,
        "feels_like": None,
        "wind_speed": None,
        "precipitation": None,
        "weather": "多雲",
        "icon": "⛅",
        "station": None,
        "source": "本地備援",
        "observed_at": None,
        "note": "即時天氣暫時無法連線，顯示備援資料",
    }


def get_weather(city: str = "臺北") -> dict[str, Any]:
    name = _normalize_city(city)

    with _lock:
        payload = _cache["payload"]
        if payload is not None and _cache["city"] == name and time.time() - _cache["ts"] < CACHE_TTL:
            return payload

    try:
        lat, lon = _geocode(name)
        data = _fetch_cwa(lat, lon)
        if data is None:
            data = _fetch_open_meteo(lat, lon)
        payload = {"city": name, "available": True, **data}
    except Exception:
        payload = _fallback_payload(name)

    with _lock:
        _cache["city"] = name
        _cache["payload"] = payload
        _cache["ts"] = time.time()
    return payload
