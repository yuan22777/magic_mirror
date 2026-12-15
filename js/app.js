const ZODIAC = [
  { key: "aries", name: "牡羊座", symbol: "♈", trait: "行動力", color: "番茄紅", hex: "#e5533d", start: [3, 21] },
  { key: "taurus", name: "金牛座", symbol: "♉", trait: "穩定性", color: "森林綠", hex: "#3f8f5a", start: [4, 20] },
  { key: "gemini", name: "雙子座", symbol: "♊", trait: "好奇心", color: "天空藍", hex: "#5aa9e6", start: [5, 21] },
  { key: "cancer", name: "巨蟹座", symbol: "♋", trait: "細膩感", color: "米白色", hex: "#f5f0e6", start: [6, 22] },
  { key: "leo", name: "獅子座", symbol: "♌", trait: "熱情", color: "金黃色", hex: "#f2c14e", start: [7, 23] },
  { key: "virgo", name: "處女座", symbol: "♍", trait: "專注力", color: "鼠尾草綠", hex: "#9caf88", start: [8, 23] },
  { key: "libra", name: "天秤座", symbol: "♎", trait: "平衡感", color: "霧粉色", hex: "#e8b4b8", start: [9, 23] },
  { key: "scorpio", name: "天蠍座", symbol: "♏", trait: "洞察力", color: "深紫色", hex: "#6d3b8d", start: [10, 24] },
  { key: "sagittarius", name: "射手座", symbol: "♐", trait: "樂觀", color: "奶油黃", hex: "#f7dc8a", start: [11, 23] },
  { key: "capricorn", name: "摩羯座", symbol: "♑", trait: "耐心", color: "琥珀色", hex: "#b0752b", start: [12, 22] },
  { key: "aquarius", name: "水瓶座", symbol: "♒", trait: "想像力", color: "湖水藍", hex: "#4fb8c9", start: [1, 20] },
  { key: "pisces", name: "雙魚座", symbol: "♓", trait: "感受力", color: "薰衣草紫", hex: "#b39ddb", start: [2, 19] }
];

const SIGN_BY_KEY = Object.fromEntries(ZODIAC.map((sign) => [sign.key, sign]));

const state = {
  selectedSign: "",
  horoscopeAll: null,
  speechEnabled: true,
  speechAudio: null,
  speechAbort: null,
  tarotDrawn: false,
  stream: null,
  toastTimer: null,
  faceEnabled: true,
  faceModelsReady: false,
  faceMatcher: null,
  facePeople: [],
  faceTimer: null,
  faceDetecting: false,
  lastFaceMatch: "",
  lastFaceAnnounce: 0
};

const FACE_STORE = "modern-mirror-faces-v1";
const FACE_ANNOUNCE_COOLDOWN = 120000;

const $ = (id) => document.getElementById(id);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showToast(message, duration = 3400) {
  const toast = $("toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { toast.hidden = true; }, duration);
}

function updateClock() {
  const now = new Date();
  $("clock-time").textContent = now.toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
  $("clock-date").textContent = now.toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "short" });
}

function todaySignKey() {
  const today = new Date();
  const month = today.getMonth() + 1;
  const day = today.getDate();
  let key = "capricorn";
  for (const sign of ZODIAC) {
    if (month > sign.start[0] || (month === sign.start[0] && day >= sign.start[1])) {
      key = sign.key;
    }
  }
  if (month === 1 && day < 20) key = "capricorn";
  return key;
}

function renderZodiac() {
  const list = $("zodiac-list");
  ZODIAC.forEach((sign) => {
    const button = element("button", "zodiac-chip");
    button.type = "button";
    button.dataset.sign = sign.key;
    button.setAttribute("aria-pressed", "false");
    button.appendChild(element("span", "", sign.symbol));
    button.appendChild(document.createTextNode(sign.name));
    button.addEventListener("click", () => selectSign(sign.key));
    list.appendChild(button);
  });
}

function selectSign(key) {
  state.selectedSign = key;
  document.querySelectorAll(".zodiac-chip").forEach((button) => {
    const active = button.dataset.sign === key;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

async function apiGet(path) {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function loadHoroscopeAll(silent = true) {
  try {
    state.horoscopeAll = await apiGet("/api/horoscope/all");
  } catch (error) {
    state.horoscopeAll = null;
    if (!silent) showToast("星座服務暫時無法連線，先使用離線範例資料。");
  }
}

async function loadWeather(city = "臺北") {
  const icon = $("weather-icon");
  const temp = $("weather-temp");
  const desc = $("weather-desc");
  const fallback = () => {
    icon.textContent = "⛅";
    temp.textContent = "--°C";
    desc.textContent = "多雲";
    icon.title = "即時天氣連線失敗，顯示備援資料";
  };
  try {
    const data = await apiGet(`/api/weather?city=${encodeURIComponent(city)}`);
    if (!data || data.available === false) { fallback(); return; }
    icon.textContent = data.icon || "⛅";
    temp.textContent = data.temperature == null ? "--°C" : `${Math.round(data.temperature)}°C`;
    desc.textContent = data.weather || "多雲";
    icon.title = data.source ? `來源：${data.source}` : "";
  } catch (_) {
    // 後端不可用時，直接嘗試 Open-Meteo（支援 CORS）
    try {
      const coords = {
        "基隆":[25.1276,121.7392],"臺北":[25.033,121.5654],"新北":[25.012,121.465],"桃園":[24.9936,121.301],
        "新竹":[24.8138,120.9675],"苗栗":[24.5602,120.8214],"臺中":[24.1477,120.6736],"彰化":[24.0518,120.5161],
        "南投":[23.9609,120.9719],"雲林":[23.7092,120.4313],"嘉義":[23.4801,120.4491],"臺南":[22.9997,120.227],
        "高雄":[22.6273,120.3014],"屏東":[22.6697,120.4869],"宜蘭":[24.7021,121.7378],"花蓮":[23.9872,121.6016],
        "臺東":[22.7583,121.1444],"澎湖":[23.5711,119.5793],"金門":[24.4403,118.3200],"馬祖":[26.16,119.95]
      };
      const name = (city || "臺北").replace(/(特別市|自治市|市|縣)$/,"");
      const c = coords[name] || coords["臺北"];
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${c[0]}&longitude=${c[1]}&current=temperature_2m,weather_code&timezone=Asia/Taipei`;
      const r = await fetch(url);
      if (!r.ok) throw new Error("weather");
      const j = await r.json();
      const cur = j.current || {};
      const code = Number(cur.weather_code ?? 3);
      const map = {0:["晴朗","☀️"],1:["大致晴朗","🌤️"],2:["局部多雲","⛅"],3:["陰天","☁️"],45:["有霧","🌫️"],48:["霧凇","🌫️"],51:["細雨","🌦️"],53:["細雨","🌦️"],55:["綿綿細雨","🌧️"],61:["下雨","🌧️"],63:["下雨","🌧️"],65:["大雨","🌧️"],80:["陣雨","🌦️"],81:["陣雨","🌧️"],82:["強陣雨","⛈️"],95:["雷陣雨","⛈️"]};
      const m = map[code] || ["多雲","⛅"];
      icon.textContent = m[1];
      temp.textContent = cur.temperature_2m == null ? "--°C" : `${Math.round(cur.temperature_2m)}°C`;
      desc.textContent = m[0];
      icon.title = "來源：Open-Meteo";
    } catch (_) {
      fallback();
    }
  }
}


function fallbackSign(key) {
  const sign = SIGN_BY_KEY[key] || ZODIAC[0];
  return {
    key: sign.key,
    name: sign.name,
    symbol: sign.symbol,
    meta: "",
    score: 3,
    stars: "★★★☆☆",
    message: `今天的${sign.name}適合把腳步放慢一些，${sign.trait}會幫你迎來一點小驚喜。`,
    scores: { 愛情: 3, 工作: 3, 財運: 3 },
    lucky_color: sign.color,
    lucky_color_hex: sign.hex,
    lucky_number: "7",
    tip: "深呼吸三次，再開始今天的第一件事。",
    date: "",
    source: { name: "離線範例資料", url: "" }
  };
}

async function getSignData(key) {
  try {
    return await apiGet(`/api/horoscope?sign=${encodeURIComponent(key)}`);
  } catch (error) {
    const cached = state.horoscopeAll?.signs?.[key];
    if (cached) {
      return {
        ...cached,
        source: state.horoscopeAll.source,
        date: state.horoscopeAll.date,
        fetched_at: state.horoscopeAll.fetched_at
      };
    }
    showToast("星座服務暫時無法連線，先使用離線範例資料。");
    return fallbackSign(key);
  }
}

const LUCKY_COLOR_HEX = {
  "番茄紅": "#e5533d", "森林綠": "#3f8f5a", "天空藍": "#5aa9e6", "米白色": "#f5f0e6",
  "金黃色": "#f2c14e", "鼠尾草綠": "#9caf88", "霧粉色": "#e8b4b8", "深紫色": "#6d3b8d",
  "奶油黃": "#f7dc8a", "琥珀色": "#b0752b", "湖水藍": "#4fb8c9", "薰衣草紫": "#b39ddb",
  "紅色": "#ef4444", "橙色": "#f97316", "黃色": "#eab308", "綠色": "#22c55e",
  "藍色": "#3b82f6", "靛色": "#6366f1", "紫色": "#8b5cf6", "粉色": "#ec4899",
  "粉紅色": "#ec4899", "白色": "#f8fafc", "黑色": "#334155", "灰色": "#94a3b8",
  "銀色": "#cbd5e1", "金色": "#f59e0b", "咖啡色": "#92400e", "棕色": "#92400e",
  "珊瑚色": "#fb7185", "薄荷綠": "#34d399", "檸檬黃": "#fde047", "寶藍色": "#2563eb",
  "酒紅色": "#991b1b", "孔雀藍": "#0891b2", "玫瑰粉": "#fda4af", "象牙白": "#fffbeb"
};

function normalizeHex(hex) {
  const value = String(hex || "").trim();
  const match = value.match(/#([0-9a-fA-F]{6})/);
  return match ? `#${match[1].toLowerCase()}` : "";
}

function hexToRgba(hex, alpha) {
  const clean = normalizeHex(hex);
  if (!clean) return `rgba(167, 139, 250, ${alpha})`;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function resolveLuckyHex(data, sign) {
  return normalizeHex(data?.lucky_color_hex)
    || LUCKY_COLOR_HEX[String(data?.lucky_color || "").trim()]
    || normalizeHex(sign?.hex)
    || "#d4af37";
}

function applyLuckyTheme(hex) {
  const clean = normalizeHex(hex);
  const root = document.documentElement;
  if (!clean) {
    root.classList.remove("lucky-theme");
    ["--lucky-color", "--lucky-glow", "--lucky-soft"].forEach((k) => root.style.removeProperty(k));
    return;
  }
  root.classList.add("lucky-theme");
  root.style.setProperty("--lucky-color", clean);
  root.style.setProperty("--lucky-glow", hexToRgba(clean, 0.45));
  root.style.setProperty("--lucky-soft", hexToRgba(clean, 0.16));
}

function renderHoroscope(data) {
  const sign = SIGN_BY_KEY[data.key] || {};
  const luckyHex = resolveLuckyHex(data, sign);
  $("h-symbol").textContent = data.symbol || sign.symbol || "✦";
  $("h-date").textContent = data.date || "今日運勢";
  $("h-name").textContent = data.name || sign.name || "";
  $("h-meta").textContent = data.meta || "";
  $("h-stars").textContent = data.stars || "★".repeat(data.score || 0) + "☆".repeat(5 - (data.score || 0));
  $("h-score-label").textContent = `整體指數 ${data.score ?? 3} / 5`;
  $("h-message").textContent = data.message || "";
  $("h-color-text").textContent = data.lucky_color || "—";
  $("h-color-dot").style.background = luckyHex;
  $("h-color-dot").style.boxShadow = `0 0 12px ${hexToRgba(luckyHex, 0.8)}`;
  $("h-color-dot").style.color = luckyHex;
  $("h-number").textContent = data.lucky_number || "—";
  $("h-tip").textContent = data.tip || "";
  $("h-source").textContent = `資料來源：${data.source?.name || "離線範例"}　·　更新時間：${data.fetched_at || "—"}`;
  applyLuckyTheme(luckyHex);

  const grid = $("h-scores");
  grid.replaceChildren();
  Object.entries(data.scores || {}).forEach(([label, value]) => {
    const item = element("div", "score-item");
    const top = element("div", "score-item-top");
    top.appendChild(element("span", "", label));
    top.appendChild(element("b", "", `${value}/5`));
    const bar = element("div", "bar");
    const fill = element("i");
    fill.style.setProperty("--pct", `${(Number(value) || 0) * 20}%`);
    bar.appendChild(fill);
    item.append(top, bar);
    grid.appendChild(item);
  });

  const card = $("horoscope-card");
  card.hidden = false;
  card.style.animation = "none";
  void card.offsetWidth;
  card.style.animation = "";
  card.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function numberToZh(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value ?? "");
  const digits = "零一二三四五六七八九";
  if (n < 10) return digits[n];
  if (n < 20) return "十" + (n % 10 ? digits[n % 10] : "");
  if (n < 100) return digits[Math.floor(n / 10)] + "十" + (n % 10 ? digits[n % 10] : "");
  return String(n);
}

function horoscopeSpeech(data) {
  const parts = [];
  parts.push(data.date ? `今天是${data.date}。` : "今日星座運勢。");
  parts.push(`${data.name}的整體運勢是${data.score ?? 3}顆星。`);
  if (data.message) parts.push(data.message);
  const scores = data.scores || {};
  ["愛情", "工作", "財運"].forEach((key) => {
    if (scores[key] != null) parts.push(`${key}${scores[key]}顆星。`);
  });
  if (data.lucky_color) parts.push(`幸運色是${data.lucky_color}。`);
  if (data.lucky_number) parts.push(`幸運數字是${numberToZh(data.lucky_number)}。`);
  if (data.tip) parts.push(`今日小叮嚀：${data.tip}`);
  return parts.join(" ");
}

function speakWithBrowser(text) {
  return new Promise((resolve, reject) => {
    if (!("speechSynthesis" in window)) {
      reject(new Error("瀏覽器不支援語音播放"));
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-TW";
    utterance.rate = 0.96;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const zhVoice = voices.find((v) => /zh-TW|zh_TW|cmn-Hant|Chinese.*Taiwan/i.test(`${v.lang} ${v.name}`))
      || voices.find((v) => /^zh/i.test(v.lang));
    if (zhVoice) utterance.voice = zhVoice;
    utterance.onend = () => resolve();
    utterance.onerror = (event) => {
      if (event?.error === "canceled" || event?.error === "interrupted") resolve();
      else reject(new Error(event?.error || "瀏覽器語音播放失敗"));
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

async function speak(text) {
  if (!state.speechEnabled || !text) return;
  stopSpeech();
  const status = $("speech-status");
  const label = $("speech-label");
  const controller = new AbortController();
  state.speechAbort = controller;
  status.hidden = false;
  label.textContent = "魔鏡正在準備語音…";
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal
    });
    if (!response.ok) {
      let detail = "語音生成失敗";
      try {
        const data = await response.json();
        detail = data.detail || detail;
      } catch (_) {}
      throw new Error(detail);
    }
    const blob = await response.blob();
    if (controller.signal.aborted) return;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    state.speechAudio = audio;
    audio.onplay = () => { label.textContent = "魔鏡正在說話…"; };
    const cleanup = () => {
      if (state.speechAudio === audio) state.speechAudio = null;
      URL.revokeObjectURL(url);
      status.hidden = true;
    };
    audio.onended = cleanup;
    audio.onerror = () => {
      cleanup();
      if (!controller.signal.aborted) showToast("語音播放失敗，請再試一次。");
    };
    await audio.play();
  } catch (error) {
    if (error?.name === "AbortError") return;
    try {
      label.textContent = "魔鏡正在說話…";
      await speakWithBrowser(text);
      if (state.speechAbort === controller) status.hidden = true;
    } catch (fallbackError) {
      if (error?.name === "AbortError") return;
      status.hidden = true;
      showToast(`語音播放失敗：${fallbackError?.message || error?.message || "未知錯誤"}`);
    }
  }
}

function stopSpeech() {
  if (state.speechAbort) {
    state.speechAbort.abort();
    state.speechAbort = null;
  }
  if (state.speechAudio) {
    state.speechAudio.pause();
    state.speechAudio.currentTime = 0;
    state.speechAudio = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  const status = $("speech-status");
  if (status) status.hidden = true;
}

async function handleHoroscope() {
  const button = $("btn-horoscope");
  button.disabled = true;
  try {
    const data = await getSignData(state.selectedSign);
    renderHoroscope(data);
    speak(horoscopeSpeech(data));
  } finally {
    button.disabled = false;
  }
}

function setCardFace(card, picked) {
  const front = card.querySelector(".tarot-front");
  front.replaceChildren();
  front.appendChild(element("span", "face-emoji", picked.emoji || "✦"));
  front.appendChild(element("span", "face-name", picked.name));
  front.appendChild(element("span", "face-num", `${picked.arcana} · ${picked.num}`));
}

function openTarot() {
  const spread = $("tarot-spread");
  spread.replaceChildren();
  $("tarot-result").hidden = true;
  $("tarot-hint").textContent = "閉上眼睛深呼吸，憑直覺選一張牌。";
  state.tarotDrawn = false;

  for (let index = 0; index < 5; index += 1) {
    const card = element("button", "tarot-card");
    card.type = "button";
    card.setAttribute("aria-label", `第 ${index + 1} 張牌，尚未翻開`);
    card.innerHTML = '<span class="tarot-inner">' +
      '<span class="tarot-face tarot-back"><span class="mark">✦</span><span class="frame">MIRROR TAROT</span></span>' +
      '<span class="tarot-face tarot-front"></span></span>';
    card.addEventListener("click", () => drawTarot(card));
    spread.appendChild(card);
  }
  $("tarot-modal").hidden = false;
}

function drawTarot(chosen) {
  if (state.tarotDrawn) return;

  const deck = window.TAROT_DECK || [];
  if (!deck.length) {
    showToast("塔羅牌資料尚未載入。");
    return;
  }
  state.tarotDrawn = true;

  const picked = deck[Math.floor(Math.random() * deck.length)];
  const reversed = Math.random() < 0.35;
  const orientation = reversed ? "逆位" : "正位";
  const meaning = reversed ? picked.rev : picked.up;

  setCardFace(chosen, picked);
  chosen.classList.add("is-flipped");
  chosen.setAttribute("aria-label", `${picked.name}，${orientation}`);
  document.querySelectorAll(".tarot-card").forEach((card) => {
    if (card !== chosen) card.classList.add("is-dim");
  });
  $("tarot-hint").textContent = "牌面已揭開，聽聽魔鏡怎麼說。";

  setTimeout(() => {
    const face = $("tarot-card-face");
    face.replaceChildren();
    face.appendChild(document.createTextNode(picked.emoji || "✦"));
    face.appendChild(element("small", "", `${picked.name} · ${picked.num}`));
    $("tarot-orientation").textContent = `${picked.arcana}　·　${orientation}`;
    $("tarot-name").textContent = picked.name;
    $("tarot-meaning").textContent = meaning;
    $("tarot-advice").textContent = `魔鏡的建議：${picked.advice}`;
    $("tarot-result").hidden = false;
    speak(`你抽到的是${picked.name}，${orientation}。${meaning} 魔鏡的建議：${picked.advice}`);
  }, 680);
}

function closeTarot() {
  $("tarot-modal").hidden = true;
  stopSpeech();
}

function cameraErrorMessage(error) {
  switch (error?.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "鏡頭權限被拒絕了。請在網址列的權限設定中允許使用鏡頭，然後再試一次。";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "找不到可用的鏡頭裝置，請確認裝置已連線。";
    case "NotReadableError":
    case "TrackStartError":
      return "鏡頭可能正被其他程式佔用，請關閉其他程式後再試。";
    case "OverconstrainedError":
      return "鏡頭不支援目前要求的畫質，請換一個裝置試試。";
    default:
      return `無法開啟鏡頭：${error?.message || error || "未知錯誤"}`;
  }
}

async function startCamera() {
  const button = $("start-camera");
  const errorBox = $("camera-error");
  errorBox.hidden = true;
  button.disabled = true;
  button.textContent = "正在喚醒魔鏡…";

  if (!navigator.mediaDevices?.getUserMedia) {
    errorBox.textContent = "這個瀏覽器不支援鏡頭功能，請使用最新版 Chrome、Edge 或 Safari，並透過 localhost 或 HTTPS 開啟。";
    errorBox.hidden = false;
    button.disabled = false;
    button.textContent = "重新開啟魔鏡";
    return;
  }

  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    const video = $("mirror-video");
    video.srcObject = state.stream;
    await video.play();

    const gate = $("gate");
    gate.classList.add("is-hidden");
    setTimeout(() => { gate.hidden = true; }, 520);
    $("mirror-ui").hidden = false;
    $("topbar").hidden = false;
    await enableFaceRecognition(true);
  } catch (error) {
    errorBox.textContent = cameraErrorMessage(error);
    errorBox.hidden = false;
    button.disabled = false;
    button.textContent = "重新開啟魔鏡";
  }
}

function bindEvents() {
  $("start-camera").addEventListener("click", startCamera);
  $("btn-horoscope").addEventListener("click", handleHoroscope);
  $("btn-tarot").addEventListener("click", openTarot);
  $("tarot-again").addEventListener("click", openTarot);

  document.querySelectorAll("[data-close-horoscope]").forEach((node) => {
    node.addEventListener("click", () => { $("horoscope-card").hidden = true; });
  });
  document.querySelectorAll("[data-close-tarot]").forEach((node) => {
    node.addEventListener("click", closeTarot);
  });

  $("city-select").addEventListener("change", (event) => loadWeather(event.target.value));

  $("speech-toggle").addEventListener("click", (event) => {
    state.speechEnabled = !state.speechEnabled;
    event.currentTarget.setAttribute("aria-pressed", String(state.speechEnabled));
    event.currentTarget.textContent = state.speechEnabled ? "🔊" : "🔇";
    if (!state.speechEnabled) stopSpeech();
    showToast(state.speechEnabled ? "語音播報已開啟。" : "語音播報已靜音。", 1800);
  });
  $("stop-speech").addEventListener("click", () => {
    stopSpeech();
    showToast("已停止語音。", 1600);
  });

  $("face-toggle").addEventListener("click", toggleFaceRecognition);
  $("face-register").addEventListener("click", registerCurrentFace);
  $("face-clear").addEventListener("click", clearFacePeople);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!$("tarot-modal").hidden) closeTarot();
      else if (!$("horoscope-card").hidden) $("horoscope-card").hidden = true;
    }
  });

  window.addEventListener("pagehide", () => {
    state.stream?.getTracks().forEach((track) => track.stop());
    stopFaceRecognition();
    stopSpeech();
  });
}

function loadFaceStore() {
  try {
    const raw = localStorage.getItem(FACE_STORE);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && p.name && p.sign && Array.isArray(p.descriptor))
      .map((p) => ({ name: String(p.name), sign: String(p.sign), descriptor: p.descriptor.map(Number) }));
  } catch {
    return [];
  }
}

function saveFaceStore() {
  localStorage.setItem(FACE_STORE, JSON.stringify(state.facePeople));
}

function renderFacePeople() {
  const wrap = $("face-people");
  if (!wrap) return;
  wrap.replaceChildren();
  if (!state.facePeople.length) {
    wrap.appendChild(element("span", "result-meta", "尚未登錄人物。"));
    return;
  }
  state.facePeople.forEach((person, index) => {
    const sign = SIGN_BY_KEY[person.sign];
    const chip = element("span", "face-person");
    chip.appendChild(document.createTextNode(`${person.name} · ${sign?.name || person.sign}`));
    const remove = element("button", "", "×");
    remove.type = "button";
    remove.title = `移除 ${person.name}`;
    remove.addEventListener("click", () => {
      state.facePeople.splice(index, 1);
      saveFaceStore();
      buildFaceMatcher();
      renderFacePeople();
      showToast("已移除人物。", 1600);
    });
    chip.appendChild(remove);
    wrap.appendChild(chip);
  });
}

function populateFaceSignSelect() {
  const select = $("face-sign");
  if (!select) return;
  select.replaceChildren();
  ZODIAC.forEach((sign) => {
    const option = document.createElement("option");
    option.value = sign.key;
    option.textContent = `${sign.symbol} ${sign.name}`;
    if (sign.key === state.selectedSign) option.selected = true;
    select.appendChild(option);
  });
}

function setFaceStatus(text, isMatch = false) {
  const box = $("face-status");
  const label = $("face-status-text");
  if (!box || !label) return;
  label.textContent = text;
  box.hidden = !text;
  box.classList.toggle("is-match", Boolean(isMatch));
}

async function loadFaceModels() {
  if (state.faceModelsReady) return true;
  if (!window.faceapi) {
    setFaceStatus("人臉辨識函式庫載入失敗，請確認網路連線。");
    $("face-model-status").textContent = "函式庫未載入";
    return false;
  }
  $("face-model-status").textContent = "模型載入中…";
  setFaceStatus("人臉辨識模型載入中…");
  const bases = [
    "https://justadudewhohacks.github.io/face-api.js/models",
    "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model"
  ];
  let lastError;
  for (const base of bases) {
    try {
      await Promise.all([
        window.faceapi.nets.tinyFaceDetector.loadFromUri(base),
        window.faceapi.nets.faceLandmark68Net.loadFromUri(base),
        window.faceapi.nets.faceRecognitionNet.loadFromUri(base)
      ]);
      state.faceModelsReady = true;
      $("face-model-status").textContent = "模型已就緒";
      setFaceStatus("人臉辨識已啟用，等待偵測…");
      return true;
    } catch (error) {
      lastError = error;
    }
  }
  $("face-model-status").textContent = "模型載入失敗";
  setFaceStatus(`模型載入失敗：${lastError?.message || "請檢查網路"}`);
  return false;
}

function buildFaceMatcher() {
  if (!window.faceapi || !state.facePeople.length) {
    state.faceMatcher = null;
    return;
  }
  try {
    const labeled = state.facePeople.map((p) => {
      const desc = new Float32Array(p.descriptor);
      return new window.faceapi.LabeledFaceDescriptors(`${p.name}|||${p.sign}`, [desc]);
    });
    state.faceMatcher = new window.faceapi.FaceMatcher(labeled, 0.5);
  } catch {
    state.faceMatcher = null;
  }
}

async function detectFaceLoop() {
  if (!state.faceEnabled || state.faceDetecting) return;
  const video = $("mirror-video");
  if (!video || video.readyState < 2 || !state.faceModelsReady || !window.faceapi) return;
  state.faceDetecting = true;
  try {
    const detection = await window.faceapi
      .detectSingleFace(video, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!state.faceEnabled) return;
    if (!detection) {
      setFaceStatus(state.facePeople.length ? "人臉辨識中，未偵測到已登錄人物…" : "人臉辨識中，請先登錄人物。");
      state.lastFaceMatch = "";
      return;
    }
    if (!state.faceMatcher) {
      setFaceStatus("偵測到人臉，但尚未登錄人物。");
      return;
    }
    const match = state.faceMatcher.findBestMatch(detection.descriptor);
    if (match.label === "unknown") {
      setFaceStatus("偵測到人臉，但不是已登錄人物。");
      state.lastFaceMatch = "";
      return;
    }
    const [name, signKey] = match.label.split("|||");
    const sign = SIGN_BY_KEY[signKey];
    if (!sign) return;
    setFaceStatus(`辨識到 ${name}（${sign.name}）`, true);
    const now = Date.now();
    if (state.lastFaceMatch === match.label && now - state.lastFaceAnnounce < FACE_ANNOUNCE_COOLDOWN) return;
    state.lastFaceMatch = match.label;
    state.lastFaceAnnounce = now;
    selectSign(signKey);
    showToast(`辨識到 ${name}，為你播報${sign.name}運勢。`);
    const data = await getSignData(signKey);
    renderHoroscope(data);
    speak(`${name}你好，${horoscopeSpeech(data)}`);
    stopFaceRecognition();
    syncFaceUI();
    showToast(`已辨識 ${name}，人臉辨識已自動關閉。`, 2200);
  } catch (error) {
    setFaceStatus(`辨識發生錯誤：${error?.message || "未知錯誤"}`);
  } finally {
    state.faceDetecting = false;
  }
}

async function startFaceRecognition() {
  if (state.faceTimer) return;
  const ok = await loadFaceModels();
  if (!ok || !state.faceEnabled) return;
  buildFaceMatcher();
  setFaceStatus(state.facePeople.length ? "人臉辨識中，偵測到已登錄人物將自動播報…" : "人臉辨識中，請按 👤 登錄人物。");
  state.faceTimer = setInterval(detectFaceLoop, 1800);
  detectFaceLoop();
}

function syncFaceUI() {
  const toggle = $("face-toggle");
  if (toggle) toggle.setAttribute("aria-pressed", String(state.faceEnabled));
  const panel = $("face-panel");
  if (panel) panel.hidden = !state.faceEnabled;
}

function stopFaceRecognition() {
  if (state.faceTimer) {
    clearInterval(state.faceTimer);
    state.faceTimer = null;
  }
  state.faceEnabled = false;
  state.faceDetecting = false;
  state.lastFaceMatch = "";
  setFaceStatus("");
  syncFaceUI();
}

async function enableFaceRecognition(silent = false) {
  state.faceEnabled = true;
  syncFaceUI();
  populateFaceSignSelect();
  renderFacePeople();
  if (state.stream) await startFaceRecognition();
  else setFaceStatus("請先開啟魔鏡鏡頭。");
  if (!silent) showToast("人臉辨識已開啟。", 1800);
}

async function toggleFaceRecognition() {
  if (state.faceEnabled) {
    stopFaceRecognition();
    showToast("人臉辨識已關閉。", 1800);
    return;
  }
  await enableFaceRecognition(false);
}

async function registerCurrentFace() {
  if (!state.faceEnabled) {
    showToast("請先開啟人臉辨識。");
    return;
  }
  const name = $("face-name").value.trim();
  const signKey = $("face-sign").value;
  if (!name) { showToast("請輸入人物名稱。"); return; }
  if (!SIGN_BY_KEY[signKey]) { showToast("請選擇星座。"); return; }
  const ok = await loadFaceModels();
  if (!ok) return;
  const video = $("mirror-video");
  if (!video || video.readyState < 2) { showToast("鏡頭尚未就緒。"); return; }

  const button = $("face-register");
  button.disabled = true;
  button.textContent = "登錄中…";
  try {
    const detection = await window.faceapi
      .detectSingleFace(video, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!detection) { showToast("未偵測到清晰人臉，請正對鏡頭再試一次。"); return; }
    const descriptor = Array.from(detection.descriptor);
    const existing = state.facePeople.findIndex((p) => p.name === name);
    const person = { name, sign: signKey, descriptor };
    if (existing >= 0) state.facePeople[existing] = person;
    else state.facePeople.push(person);
    saveFaceStore();
    buildFaceMatcher();
    renderFacePeople();
    $("face-name").value = "";
    showToast(`已登錄 ${name}（${SIGN_BY_KEY[signKey].name}）。`);
    setFaceStatus(`已登錄 ${name}，等待下次辨識。`, true);
  } catch (error) {
    showToast(`登錄失敗：${error?.message || "未知錯誤"}`);
  } finally {
    button.disabled = false;
    button.textContent = "登錄目前人臉";
  }
}

function clearFacePeople() {
  if (!state.facePeople.length) { showToast("目前沒有已登錄人物。", 1600); return; }
  if (!confirm("確定要清除所有已登錄的人臉資料嗎？")) return;
  state.facePeople = [];
  saveFaceStore();
  buildFaceMatcher();
  renderFacePeople();
  setFaceStatus("已清除所有人臉資料。");
  showToast("已清除人臉資料。", 1800);
}

function init() {
  renderZodiac();
  bindEvents();
  state.facePeople = loadFaceStore();
  populateFaceSignSelect();
  renderFacePeople();
  selectSign(todaySignKey());
  updateClock();
  setInterval(updateClock, 1000);
  loadWeather();
  loadHoroscopeAll();
}

init();
