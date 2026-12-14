const MAJORS = [
  { num: "0", name: "愚者", emoji: "🌬️", up: "嶄新的開始，帶著輕盈與信任出發。", rev: "一時衝動可能讓計畫失焦。", advice: "先跨出一小步，但別忘了看一看腳下。" },
  { num: "I", name: "魔術師", emoji: "✨", up: "資源齊備，你已有能力把想法化為行動。", rev: "才華被分散，需要重新聚焦。", advice: "把最想做的那件事，今天先完成一點點。" },
  { num: "II", name: "女祭司", emoji: "🌙", up: "答案還在直覺裡，安靜傾聽。", rev: "忽略內在聲音，容易被外界帶著走。", advice: "給自己十分鐘不看手機的安靜。" },
  { num: "III", name: "皇后", emoji: "👑", up: "滋養與豐盛，照顧別人也別忘了自己。", rev: "過度付出，界線需要被溫柔地劃回來。", advice: "今天容許自己被照顧。" },
  { num: "IV", name: "皇帝", emoji: "🏛️", up: "秩序與結構，紀律會帶來安全感。", rev: "固執或控制欲讓關係緊繃。", advice: "把規則訂好，然後留一點彈性。" },
  { num: "V", name: "教宗", emoji: "📜", up: "尋求導師或既有智慧，能少走彎路。", rev: "不適合盲從，請保留懷疑。", advice: "問一個你信任的人，再自己做決定。" },
  { num: "VI", name: "戀人", emoji: "💞", up: "心意相近，選擇跟著價值觀走。", rev: "搖擺不定，需先釐清自己要什麼。", advice: "誠實說出你的需要。" },
  { num: "VII", name: "戰車", emoji: "🏇", up: "意志堅定，方向明確就能快速前進。", rev: "急躁使節奏失控。", advice: "先穩住方向，再踩油門。" },
  { num: "VIII", name: "力量", emoji: "🦁", up: "溫柔而堅定，比硬碰硬更有力。", rev: "自我懷疑消耗了勇氣。", advice: "對自己說一句肯定的話。" },
  { num: "IX", name: "隱者", emoji: "🏮", up: "向內沉澱，獨處會帶來答案。", rev: "孤立過久，需要重新連結。", advice: "一個人想完，再找人聊聊。" },
  { num: "X", name: "命運之輪", emoji: "🎡", up: "轉機出現，順著變化走。", rev: "卡關是提醒你換個角度。", advice: "把意外當成調整路線的契機。" },
  { num: "XI", name: "正義", emoji: "⚖️", up: "公平與因果，做出誠實的判斷。", rev: "偏差的標準需要被校正。", advice: "把事實和情緒分開來看。" },
  { num: "XII", name: "倒吊人", emoji: "🙃", up: "換個視角，停滯也有它的禮物。", rev: "無謂的犧牲該停止了。", advice: "先暫停，不急著給答案。" },
  { num: "XIII", name: "死神", emoji: "🦋", up: "結束是為了新生，告別舊模式。", rev: "害怕改變而拖延放下。", advice: "清掉一項不再適合你的習慣。" },
  { num: "XIV", name: "節度", emoji: "🏺", up: "調和與耐心，慢慢來比較快。", rev: "失衡的節奏需要重整。", advice: "把行程排鬆一點。" },
  { num: "XV", name: "惡魔", emoji: "⛓️", up: "察覺束縛：欲望、習慣或依賴。", rev: "正在掙脫，別急著否定自己。", advice: "認出那個綁住你的念頭。" },
  { num: "XVI", name: "高塔", emoji: "⚡", up: "突然的變化揭開真相，雖不舒服卻必要。", rev: "延後崩解只是累積壓力。", advice: "面對該面對的，反而會輕鬆。" },
  { num: "XVII", name: "星星", emoji: "⭐", up: "希望與療癒，信任正在發光。", rev: "信心動搖，需要重新滋養。", advice: "記得一件今天值得感恩的小事。" },
  { num: "XVIII", name: "月亮", emoji: "🌕", up: "迷霧與潛意識，別急著下結論。", rev: "混亂正在散去，真相浮現。", advice: "把擔心寫下來，會比想著小。" },
  { num: "XIX", name: "太陽", emoji: "☀️", up: "清晰、喜悅與被看見，好消息靠近。", rev: "短暫陰霾，快樂仍在那裡。", advice: "大方接受別人的稱讚。" },
  { num: "XX", name: "審判", emoji: "📯", up: "重新評估後，迎來新的呼喚。", rev: "自我批判過重，該原諒自己。", advice: "為過去的自己說句謝謝。" },
  { num: "XXI", name: "世界", emoji: "🌍", up: "階段完成，值得慶祝與整合。", rev: "收尾還差最後一步。", advice: "把已完成的事記下來。" }
].map((card) => ({ ...card, id: `major-${card.num}`, arcana: "大阿卡納", name: card.name }));

const SUITS = [
  { key: "wands", name: "權杖", emoji: "🔥", focus: "行動力與熱情" },
  { key: "cups", name: "聖杯", emoji: "💧", focus: "情感與關係" },
  { key: "swords", name: "寶劍", emoji: "⚔️", focus: "思考與溝通" },
  { key: "pentacles", name: "錢幣", emoji: "🪙", focus: "工作與金錢" }
];

const RANKS = [
  { label: "一", up: "新的契機正在萌芽。", rev: "起步混亂，先釐清動機。", advice: "從最小的一步開始。" },
  { label: "二", up: "出現選擇與規劃的契機。", rev: "猶豫讓機會溜走。", advice: "列出兩個選項，選一個先試。" },
  { label: "三", up: "初步成果出現，合作有進展。", rev: "溝通不良影響進度。", advice: "主動同步一次進度。" },
  { label: "四", up: "需要休息與重整，別急著衝。", rev: "倦怠感升高，邊界要顧好。", advice: "今天準時下班。" },
  { label: "五", up: "衝突與失落，但仍有轉圜。", rev: "正在修復，別急著翻頁。", advice: "先照顧情緒，再處理事情。" },
  { label: "六", up: "調整步伐，走向更平穩的狀態。", rev: "難以放下過去的比較。", advice: "專注在自己的節奏。" },
  { label: "七", up: "堅持立場，守住你的選擇。", rev: "防衛心過重，聽進不同意見。", advice: "先聽完，再回應。" },
  { label: "八", up: "快速推進，事情有了流動。", rev: "急於求成反而卡住。", advice: "把步驟拆細一點。" },
  { label: "九", up: "接近完成，需要再多撐一下。", rev: "疲憊讓你想要放棄。", advice: "再堅持一小段就好。" },
  { label: "十", up: "一個階段圓滿，責任也跟著到來。", rev: "扛太多，該學會分工。", advice: "把不必要的擔子放下。" },
  { label: "侍從", up: "新消息或好奇心的到來。", rev: "分心或三分鐘熱度。", advice: "保持好奇，但選一件事深入。" },
  { label: "騎士", up: "行動力滿滿，向前衝刺。", rev: "魯莽或進退失據。", advice: "先確認方向再加速。" },
  { label: "王后", up: "成熟滋養，溫柔地掌握主導。", rev: "過度遷就或情緒耗損。", advice: "照顧別人前先照顧自己。" },
  { label: "國王", up: "穩定掌控，能承擔責任。", rev: "固執或傲慢使人心遠。", advice: "用信任取代控制。" }
];

const MINORS = SUITS.flatMap((suit) =>
  RANKS.map((rank, index) => ({
    id: `${suit.key}-${index + 1}`,
    arcana: "小阿卡納",
    num: rank.label,
    name: `${suit.name}${rank.label}`,
    emoji: suit.emoji,
    up: `${rank.up}${suit.focus}正被點亮。`,
    rev: `${rank.rev}${suit.focus}需要被重新調整。`,
    advice: rank.advice
  }))
);

window.TAROT_DECK = [...MAJORS, ...MINORS];
