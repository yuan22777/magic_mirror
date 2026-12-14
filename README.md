# 現代魔鏡 Mirror of Today

全螢幕前鏡頭 + 毛玻璃資訊卡的網頁版魔鏡。支援星座運勢語音播報、可視化塔羅抽牌、人臉辨識自動播報，以及幸運色主題變色。

## 啟動

```bash
pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8670
```

開啟 <http://127.0.0.1:8670>，按下「開啟魔鏡」並允許鏡頭權限。

> 建議使用 `127.0.0.1:8670`，避免 `localhost` 連到其他本機服務。  
> 鏡頭需在 `127.0.0.1` 或 `HTTPS` 環境使用；`file://` 無法取得鏡頭。  

## 功能

- **鏡面感**：`#mirror-video` 使用 `scaleX(-1)` 水平翻轉，搭配毛玻璃卡片與發光邊框。
- **星座運勢**：後端爬取[星座小熊](https://www.bluesbear.tw/)首頁「今日星座運勢」，取得 12 星座的整體／愛情／工作／財運星等、幸運色、幸運數字與小叮嚀，並以 Web Speech API 中文朗讀。
- **幸運色主題**：顯示運勢時，介面會依幸運色（`lucky_color_hex` 或中文色名對照）同步改變幸運色點、星等、分數條、訊息邊框等視覺色彩。
- **線上塔羅**：78 張牌（22 大阿卡納 + 56 小阿卡納），五選一翻牌，可看到牌背/牌面並抽取結果，含正／逆位牌義與語音建議。
- **人臉辨識自動播報**：頂欄 `👤` 可開啟人臉辨識面板。登錄「姓名 + 星座」後，偵測到已登錄人物會自動選取星座、顯示運勢並語音播報。人臉描述資料僅存於瀏覽器 `localStorage`，不會上傳；辨識模型由 CDN 載入，需網路連線，同一人物有 120 秒播報冷卻。
- **天氣**：右上角城市可切換。預設使用 Open-Meteo（免金鑰）；設定中央氣象署授權碼後會優先使用氣象署觀測資料。

## 氣象署資料（選用）

```bash
# PowerShell
$env:CWA_API_KEY = "CWA-XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8670
```

授權碼可至[中央氣象署開放資料平臺](https://opendata.cwa.gov.tw/)免費申請。未設定時自動回退到 Open-Meteo。

## API

| Method | Path | 說明 |
| --- | --- | --- |
| GET | `/api/health` | 健康檢查 |
| GET | `/api/horoscope/all` | 12 星座今日運勢 |
| GET | `/api/horoscope?sign=aquarius` | 單一星座運勢 |
| GET | `/api/weather?city=台北` | 指定城市目前天氣 |

星座資料快取 1 小時，天氣快取 10 分鐘；上游失敗時會沿用最後一份成功資料，前端另有離線範例資料備援。

## 檔案

```text
index.html            頁面結構、功能入口、人臉辨識面板
styles.css            鏡面／毛玻璃／塔羅／幸運色主題／人臉面板樣式
js/app.js             鏡頭、API、語音、塔羅、幸運色主題、人臉辨識邏輯
js/tarot-data.js      78 張塔羅牌資料
backend/main.py       FastAPI 入口 + 靜態檔案托管
backend/horoscope.py  星座爬蟲
backend/weather.py    天氣資料服務
requirements.txt      Python 相依套件
```

星座與塔羅內容僅供娛樂參考。

[作品集](https://sefinal.yuan09078.workers.dev/)