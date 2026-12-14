"""今日星座運勢爬蟲：取自星座小熊首頁的「今日星座運勢」區塊。"""

from __future__ import annotations

import re
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from lxml import html

SOURCE_NAME = "星座小熊"
SOURCE_URL = "https://www.bluesbear.tw/"
CACHE_TTL = 60 * 60
SIGN_KEYS = (
    "aries",
    "taurus",
    "gemini",
    "cancer",
    "leo",
    "virgo",
    "libra",
    "scorpio",
    "sagittarius",
    "capricorn",
    "aquarius",
    "pisces",
)

_lock = threading.Lock()
_cache: dict[str, Any] = {"payload": None, "ts": 0.0}


def _clean(value: str | None) -> str:
    return " ".join((value or "").split())


def _text(node: Any) -> str:
    if not node:
        return ""
    first = node[0] if isinstance(node, list) else node
    return _clean(first.text_content())


def _stars(node: Any) -> int:
    element = node[0] if isinstance(node, list) else node
    if element is None:
        return 0
    label = element.get("aria-label") or ""
    numbers = re.findall(r"\d+", label)
    if len(numbers) >= 2:
        return int(numbers[-1])
    return "".join(element.xpath("./text()")).count("★")


def _parse_sign(section: Any, lucky_king: str) -> dict[str, Any]:
    name = _text(section.xpath("./div[contains(@class,'bbh-panel-head')]//h4"))
    name = re.sub(r"\s*幸運王\s*$", "", name)
    meta = _text(section.xpath(".//p[contains(@class,'bbh-sign-meta')]"))
    symbol = _text(section.xpath(".//span[contains(@class,'bbh-symbol')]"))

    scores: dict[str, int] = {}
    for row in section.xpath(".//dl[contains(@class,'bbh-meters')]/div"):
        label = _text(row.xpath("./dt"))
        if label:
            scores[label] = _stars(row.xpath("./dd//span[contains(@class,'bbh-stars')]"))

    color_node = section.xpath(
        ".//dl[contains(@class,'bbh-lucky-items')]/div[dt[contains(.,'幸運色')]]/dd"
    )
    color_text = _text(color_node)
    color_hex = ""
    if color_node:
        match = re.search(r"background:\s*(#[0-9a-fA-F]{6})", color_node[0].get("style") or "")
        if match:
            color_hex = match.group(1)

    tip = _text(section.xpath(".//p[contains(@class,'bbh-tip')]"))
    tip = re.sub(r"^布魯斯小叮嚀\s*", "", tip)

    overall = _stars(section.xpath(".//div[contains(@class,'bbh-overall')]//span[contains(@class,'bbh-stars')]"))
    key = section.get("data-sign") or ""

    return {
        "key": key,
        "name": name,
        "symbol": symbol,
        "meta": meta,
        "score": overall,
        "stars": "★" * overall + "☆" * (5 - overall),
        "message": _text(section.xpath(".//p[contains(@class,'bbh-message')]")),
        "scores": scores,
        "lucky_color": color_text,
        "lucky_color_hex": color_hex,
        "lucky_number": _text(section.xpath(".//dd[contains(@class,'bbh-number')]")),
        "tip": tip,
        "is_lucky_king": name == lucky_king,
    }


def _fetch_payload() -> dict[str, Any]:
    response = httpx.get(
        SOURCE_URL,
        timeout=15.0,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
            )
        },
        follow_redirects=True,
    )
    response.raise_for_status()
    doc = html.fromstring(response.text)

    sections = doc.xpath("//section[contains(@class,'bbh-panel')]")
    if len(sections) < 12:
        raise ValueError("星座來源版面已變動，無法取得完整的 12 星座資料")

    date_text = _text(doc.xpath("//p[contains(@class,'bbh-date')]"))
    lucky_text = _text(doc.xpath("//p[contains(@class,'bbh-lucky')]"))
    lucky_match = re.search(r"([\u4e00-\u9fff]{2,3}座)", lucky_text)
    lucky_king = lucky_match.group(1) if lucky_match else _clean(lucky_text.replace("今日幸運王", ""))

    signs = {
        section.get("data-sign"): _parse_sign(section, lucky_king)
        for section in sections
        if section.get("data-sign") in SIGN_KEYS
    }
    if len(signs) < 12:
        raise ValueError("星座資料解析不完整")

    now = datetime.now(timezone(timedelta(hours=8)))
    return {
        "source": {"name": SOURCE_NAME, "url": SOURCE_URL},
        "date": date_text,
        "lucky_king": lucky_king,
        "fetched_at": now.isoformat(timespec="seconds"),
        "signs": signs,
    }


def get_all(force: bool = False) -> dict[str, Any]:
    """回傳 12 星座資料；網路失敗時沿用最後一份快取。"""

    with _lock:
        payload = _cache["payload"]
        fresh = time.time() - _cache["ts"] < CACHE_TTL
        if payload is not None and fresh and not force:
            return payload

    try:
        payload = _fetch_payload()
    except Exception:
        if payload is None:
            raise
        return payload

    with _lock:
        _cache["payload"] = payload
        _cache["ts"] = time.time()
    return payload


def get_sign(key: str) -> dict[str, Any]:
    payload = get_all()
    sign = payload["signs"].get(key)
    if sign is None:
        raise KeyError(key)
    return {
        **sign,
        "source": payload["source"],
        "date": payload["date"],
        "fetched_at": payload["fetched_at"],
        "lucky_king": payload["lucky_king"],
    }
