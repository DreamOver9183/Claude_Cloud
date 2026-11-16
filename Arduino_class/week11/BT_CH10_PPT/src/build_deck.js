// 產生第 3 組 BT_CH10 藍牙作業簡報：node src/build_deck.js  → export/3.pptx
const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const QRCode = require("qrcode");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const Md = require("react-icons/md");

const GROUP = "3";
const VIDEO_ID = "l9gpdsBQrcI";
const VIDEO_SHORT = `https://youtu.be/${VIDEO_ID}`;
const VIDEO_EMBED = `https://www.youtube.com/embed/${VIDEO_ID}`;
const MEMBERS = ["1311432054", "1311432026", "1311432021", "1311432062", "1311432000"];
const SWITCH_PINS = ["GPIO 4", "GPIO 5", "GPIO 6", "GPIO 7", "GPIO 15"];

const ASSETS = path.join(__dirname, "assets");
const OUT = path.join(__dirname, "..", "export", `${GROUP}.pptx`);

// 60-30-10：白底 60%／深青 30%（標題、結構、深色頁）／LED 琥珀 10%（重點）
const C = {
  ink: "1F2A30",      // 內文
  deep: "0E3B43",     // 結構色、深色頁底
  deepCard: "17505A", // 深色頁上的卡片
  teal: "1F7A8C",     // 次要結構
  amber: "F2A541",    // 強調（LED 光）
  green: "2E7D32",    // LED 開（與 App 一致）
  red: "C62828",      // LED 關（與 App 一致）
  card: "EEF3F3",     // 淺色卡片
  line: "C9D6D8",
  muted: "5C6B73",
  onDark: "FFFFFF",
  onDarkMuted: "B8CCCF",
  white: "FFFFFF",
};
const FONT = "Microsoft JhengHei";
const W = 13.333;

const icon = async (Comp, color, px = 256) => {
  const svg = renderToStaticMarkup(React.createElement(Comp, { color: `#${color}`, size: px }));
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + png.toString("base64");
};
const imgData = (buf, mime = "image/png") => `${mime};base64,` + buf.toString("base64");

// 手機截圖：圓角
const roundPhone = async (file, radius = 70) => {
  const meta = await sharp(file).metadata();
  const mask = Buffer.from(
    `<svg width="${meta.width}" height="${meta.height}"><rect width="${meta.width}" height="${meta.height}" rx="${radius}" ry="${radius}"/></svg>`
  );
  const buf = await sharp(file).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  return { data: imgData(buf), w: meta.width, h: meta.height };
};

const t = (o = {}) => ({ fontFace: FONT, lang: "zh-TW", isTextBox: true, ...o });

async function main() {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";
  pres.title = `第 ${GROUP} 組 BT_CH10 藍牙作業`;
  pres.subject = "手機透過語音與開關控制 LED 開與關";
  pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

  const footer = (color) => [
    { text: { text: `第 ${GROUP} 組｜嵌入式系統 Week 11 藍牙作業`, options: t({ x: 0.6, y: 7.0, w: 7, h: 0.3, fontSize: 10, color, margin: 0 }) } },
  ];
  const titlePh = (color) => ({
    placeholder: {
      options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontSize: 30, bold: true, color, fontFace: FONT, valign: "middle", align: "left", margin: 0 },
      text: "",
    },
  });

  pres.defineSlideMaster({ title: "COVER", background: { color: C.deep } });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: C.white },
    objects: [...footer(C.muted), titlePh(C.deep)],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.muted, fontFace: FONT, align: "right" },
  });
  pres.defineSlideMaster({
    title: "DARK",
    background: { color: C.deep },
    objects: [...footer(C.onDarkMuted), titlePh(C.onDark)],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.onDarkMuted, fontFace: FONT, align: "right" },
  });

  const ic = {
    link: await icon(Md.MdBluetoothConnected, C.ink),
    touch: await icon(Md.MdTouchApp, C.ink),
    voiceOut: await icon(Md.MdRecordVoiceOver, C.ink),
    mic: await icon(Md.MdMic, C.ink),
    phone: await icon(Md.MdSmartphone, C.white),
    chip: await icon(Md.MdMemory, C.white),
    bt: await icon(Md.MdBluetooth, C.teal),
    bulb: await icon(Md.MdLightbulb, C.ink),
    toggle: await icon(Md.MdToggleOn, C.ink),
    boot: await icon(Md.MdRadioButtonChecked, C.ink),
    btOff: await icon(Md.MdBluetoothDisabled, C.white),
    sync: await icon(Md.MdSyncProblem, C.white),
    hearing: await icon(Md.MdHearing, C.white),
    check: await icon(Md.MdCheckCircle, C.amber),
    arrowDown: await icon(Md.MdArrowDownward, C.amber),
  };
  // 琥珀圓底＋深色圖示（全份簡報的視覺母題：LED 光點）
  const dot = (s, x, y, d, data, altText = "") => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: C.amber }, line: { color: C.amber } });
    s.addImage({ data, x: x + d * 0.2, y: y + d * 0.2, w: d * 0.6, h: d * 0.6, altText });
  };
  const numDot = (s, x, y, d, n) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: C.amber }, line: { color: C.amber } });
    s.addText(String(n), t({ x, y, w: d, h: d, fontSize: 16, bold: true, color: C.ink, align: "center", valign: "middle", margin: 0 }));
  };

  // ───────── 1. 封面 ─────────
  pres.addSection({ title: "開場" });
  {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: "開場" });
    s.addText("嵌入式系統 Week 11｜CH10 藍牙", t({ x: 0.8, y: 0.9, w: 7, h: 0.4, fontSize: 16, color: C.amber, bold: true, margin: 0 }));
    s.addText("手機用語音與按鈕\n控制 LED", t({ x: 0.8, y: 1.55, w: 7.2, h: 2.3, fontSize: 48, bold: true, color: C.onDark, margin: 0, valign: "top", lineSpacingMultiple: 1.1 }));
    s.addText("ESP32-S3 BLE × 自製 Android App", t({ x: 0.8, y: 4.0, w: 7.2, h: 0.5, fontSize: 22, color: C.onDarkMuted, margin: 0 }));
    s.addShape(pres.shapes.OVAL, { x: 0.8, y: 4.95, w: 0.32, h: 0.32, fill: { color: C.amber }, line: { color: C.amber } });
    s.addText(`第 ${GROUP} 組`, t({ x: 1.3, y: 4.8, w: 3, h: 0.6, fontSize: 28, bold: true, color: C.amber, margin: 0, valign: "middle" }));

    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.5, y: 1.2, w: 4.1, h: 5.0, rectRadius: 0.15, fill: { color: C.deepCard }, line: { color: C.deepCard } });
    s.addText("組員", t({ x: 8.9, y: 1.5, w: 3.3, h: 0.45, fontSize: 18, bold: true, color: C.amber, margin: 0 }));
    MEMBERS.forEach((id, i) => {
      const y = 2.2 + i * 0.75;
      s.addText(id, t({ x: 8.9, y, w: 1.8, h: 0.5, fontSize: 18, bold: true, color: C.onDark, margin: 0, valign: "middle" }));
      // 姓名欄：留給組員自行填寫
      s.addShape(pres.shapes.LINE, { x: 10.85, y: y + 0.42, w: 1.4, h: 0, line: { color: C.onDarkMuted, width: 1 } });
    });
    s.addNotes(
      "📌 關鍵字便利貼：第 3 組 ➔ 手機控制 LED ➔ ESP32-S3 BLE\n\n" +
        "🎙️ 講稿：\n大家好，我們是第 3 組。這次的作業是讓手機用兩種方式控制 LED：按按鈕，或直接用講的。" +
        "另外板子上撥開關，手機要把對應的學號唸出來。（停一下）我們用的是 ESP32-S3，所以做法跟課堂範例不太一樣，等一下會說明為什麼。\n\n" +
        "（提醒：封面姓名欄請自行填上）"
    );
  }

  // ───────── 2. SCQA：為什麼自己寫 App ─────────
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "開場" });
    s.addText("ESP32-S3 只有 BLE，所以我們自己寫 App", { placeholder: "title" });

    s.addText("作業要求：手機控制 LED", t({ x: 0.6, y: 1.5, w: 5.8, h: 0.45, fontSize: 18, bold: true, color: C.teal, margin: 0 }));
    const reqs = [
      [ic.link, "連線", "從清單挑裝置，連上板子"],
      [ic.touch, "按鈕", "點一下，LED 開／關"],
      [ic.voiceOut, "學號", "撥開關，手機唸出學號"],
      [ic.mic, "語音", "說「開」「關」控制 LED"],
    ];
    reqs.forEach(([data, k, v], i) => {
      const y = 2.15 + i * 1.1;
      dot(s, 0.6, y, 0.75, data, k);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 20, color: C.ink, breakLine: true } },
          { text: v, options: { fontSize: 15, color: C.muted } },
        ],
        t({ x: 1.6, y: y - 0.08, w: 4.8, h: 0.92, margin: 0, valign: "middle" })
      );
    });

    // 右：範例 vs 本組
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.0, y: 1.5, w: 5.7, h: 1.85, rectRadius: 0.12, fill: { color: C.card }, line: { color: C.line } });
    s.addText(
      [
        { text: "課堂範例", options: { bold: true, fontSize: 16, color: C.muted, breakLine: true } },
        { text: "Arduino Uno ＋ HC-06", options: { bold: true, fontSize: 22, color: C.ink, breakLine: true } },
        { text: "傳統藍牙 SPP ＋ App Inventor", options: { fontSize: 15, color: C.muted } },
      ],
      t({ x: 7.35, y: 1.6, w: 5.1, h: 1.65, margin: 0, valign: "middle" })
    );
    s.addImage({ data: ic.arrowDown, x: 7.35, y: 3.5, w: 0.55, h: 0.55, altText: "向下箭頭" });
    s.addText(
      [{ text: "ESP32-S3 不支援傳統藍牙", options: { bold: true, color: C.red } }],
      t({ x: 8.0, y: 3.5, w: 4.6, h: 0.55, fontSize: 16, margin: 0, valign: "middle" })
    );
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.0, y: 4.2, w: 5.7, h: 2.0, rectRadius: 0.12, fill: { color: C.deep }, line: { color: C.deep } });
    s.addText(
      [
        { text: "本組做法", options: { bold: true, fontSize: 16, color: C.amber, breakLine: true } },
        { text: "ESP32-S3 內建 BLE", options: { bold: true, fontSize: 22, color: C.onDark, breakLine: true } },
        { text: "Nordic UART Service ＋ 自寫 Kotlin App", options: { fontSize: 15, color: C.onDarkMuted } },
      ],
      t({ x: 7.35, y: 4.3, w: 5.1, h: 1.8, margin: 0, valign: "middle" })
    );
    s.addNotes(
      "📌 關鍵字便利貼：四個要求 ➔ 範例是 HC-06 ➔ ESP32-S3 只有 BLE ➔ 自己寫 App\n\n" +
        "🎙️ 講稿：\n先講作業要做什麼：連線、按鈕開關燈、撥開關唸學號、語音開關燈，一共四件事。（手指左邊）\n" +
        "課堂範例用的是 Uno 加 HC-06，走傳統藍牙，手機端用 App Inventor。可是我們手上的 ESP32-S3 只支援 BLE，HC-06 那套直接用不了——這是我們一開始卡住的地方。\n" +
        "所以我們改走 BLE 的 Nordic UART Service，手機端乾脆自己寫一支 Kotlin App。後面幾頁就是這個做法的細節。"
    );
  }

  // ───────── 3. 系統架構 ─────────
  pres.addSection({ title: "系統設計" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "系統設計" });
    s.addText("手機和板子只靠兩條 BLE 通道溝通", { placeholder: "title" });

    const node = (x, iconData, name, sub, chips) => {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.7, w: 3.4, h: 4.3, rectRadius: 0.15, fill: { color: C.deep }, line: { color: C.deep } });
      s.addImage({ data: iconData, x: x + 1.3, y: 1.95, w: 0.8, h: 0.8, altText: name });
      s.addText(
        [
          { text: name, options: { bold: true, fontSize: 22, color: C.onDark, breakLine: true } },
          { text: sub, options: { fontSize: 14, color: C.onDarkMuted } },
        ],
        t({ x: x + 0.2, y: 2.85, w: 3.0, h: 0.95, align: "center", margin: 0, valign: "middle" })
      );
      chips.forEach((c, i) => {
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.35, y: 4.05 + i * 0.85, w: 2.7, h: 0.65, rectRadius: 0.1, fill: { color: C.deepCard }, line: { color: C.deepCard } });
        s.addText(c, t({ x: x + 0.35, y: 4.05 + i * 0.85, w: 2.7, h: 0.65, fontSize: 15, color: C.onDark, align: "center", valign: "middle", margin: 0 }));
      });
    };
    node(0.6, ic.phone, "Android App", "Kotlin · Jetpack Compose", ["語音辨識（zh-TW）", "TTS 唸學號"]);
    node(9.33, ic.chip, "ESP32-S3", "BT_CH10.ino", ["LED · GPIO 13", "開關 · GPIO 4–15"]);

    // 中間兩條通道
    const x1 = 4.2, x2 = 9.13;
    s.addText("手機寫入 RX：a ／ b", t({ x: x1, y: 2.05, w: x2 - x1, h: 0.45, fontSize: 18, bold: true, color: C.ink, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: x1 + 0.15, y: 2.6, w: x2 - x1 - 0.3, h: 0, line: { color: C.teal, width: 3, endArrowType: "triangle" } });
    s.addImage({ data: ic.bt, x: (x1 + x2) / 2 - 0.3, y: 3.15, w: 0.6, h: 0.6, altText: "藍牙圖示" });
    s.addText("Nordic UART Service", t({ x: x1, y: 3.75, w: x2 - x1, h: 0.4, fontSize: 14, color: C.teal, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: x1 + 0.15, y: 4.75, w: x2 - x1 - 0.3, h: 0, line: { color: C.amber, width: 3, beginArrowType: "triangle" } });
    s.addText("板子 Notify TX：1～5", t({ x: x1, y: 4.9, w: x2 - x1, h: 0.45, fontSize: 18, bold: true, color: C.ink, align: "center", margin: 0 }));

    s.addText("裝置名稱 ESP32-S3-BLE-54｜Service UUID 6E400001-B5A3-F393-E0A9-E50E24DCCA9E", t({ x: 0.6, y: 6.3, w: 12.1, h: 0.35, fontSize: 12, color: C.muted, align: "center", margin: 0 }));
    s.addNotes(
      "📌 關鍵字便利貼：App ➔ 兩條通道（下行 a/b、上行 1～5）➔ ESP32-S3\n\n" +
        "🎙️ 講稿：\n整個系統只有兩個角色：左邊手機 App、右邊 ESP32-S3，中間只靠兩條 BLE 通道。\n" +
        "上面這條是手機往板子送，只會送 a 或 b，就是開燈、關燈。下面這條是板子往手機送，用 Notify 主動推 1 到 5 的編號。\n" +
        "（重點）語音辨識跟唸學號都在手機端做，板子只負責收指令跟回報編號，所以韌體可以很單純。"
    );
  }

  // ───────── 4. 通訊協定 ─────────
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "系統設計" });
    s.addText("1 個字元就是 1 個指令", { placeholder: "title" });

    s.addText("手機 → 板子", t({ x: 0.6, y: 1.5, w: 4.6, h: 0.45, fontSize: 18, bold: true, color: C.teal, margin: 0 }));
    [["a", "LED 開", C.green], ["b", "LED 關", C.red]].forEach(([k, v, col], i) => {
      const y = 2.15 + i * 2.05;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y, w: 4.6, h: 1.75, rectRadius: 0.15, fill: { color: C.card }, line: { color: C.line } });
      s.addShape(pres.shapes.OVAL, { x: 0.95, y: y + 0.3, w: 1.15, h: 1.15, fill: { color: col }, line: { color: col } });
      s.addText(k, t({ x: 0.95, y: y + 0.3, w: 1.15, h: 1.15, fontSize: 44, bold: true, color: C.white, align: "center", valign: "middle", margin: 0 }));
      s.addText(v, t({ x: 2.45, y, w: 2.6, h: 1.75, fontSize: 28, bold: true, color: C.ink, valign: "middle", margin: 0 }));
    });

    s.addText("板子 → 手機（撥開關或按 BOOT 鍵）", t({ x: 5.9, y: 1.5, w: 6.8, h: 0.45, fontSize: 18, bold: true, color: C.teal, margin: 0 }));
    const hdr = (txt) => ({ text: txt, options: { bold: true, color: C.white, fill: { color: C.deep }, fontFace: FONT, fontSize: 16, align: "center" } });
    const rows = [[hdr("Notify"), hdr("開關腳位"), hdr("手機唸出的學號")]];
    MEMBERS.forEach((id, i) => {
      const fill = { color: i % 2 ? C.white : C.card };
      rows.push([
        { text: String(i + 1), options: { bold: true, fontSize: 18, color: C.ink, fill, fontFace: FONT, align: "center" } },
        { text: SWITCH_PINS[i], options: { fontSize: 16, color: C.muted, fill, fontFace: FONT, align: "center" } },
        { text: id, options: { bold: true, fontSize: 18, color: C.ink, fill, fontFace: FONT, align: "center" } },
      ]);
    });
    s.addTable(rows, { x: 5.9, y: 2.15, w: 6.8, colW: [1.5, 2.0, 3.3], rowH: 0.62, border: { type: "solid", pt: 0.75, color: C.line }, valign: "middle" });
    s.addNotes(
      "📌 關鍵字便利貼：a 開、b 關 ➔ 1 到 5 對應學號 ➔ App 和韌體各自對同一張表\n\n" +
        "🎙️ 講稿：\n協定我們刻意設計得很小：手機送 a 就開燈、送 b 就關燈，就這兩個字母。\n" +
        "反過來，板子撥第幾個開關就送第幾號，手機查右邊這張表，把學號一個數字一個數字唸出來。\n" +
        "（個人經驗）先把這張表定死，App 跟韌體就可以分開寫、分開用 nRF Connect 測，最後接起來幾乎沒有對不上的問題。"
    );
  }

  // ───────── 5. 硬體接線 ─────────
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "系統設計" });
    s.addText("1 顆 LED、5 個指撥開關，全部接在 ESP32-S3", { placeholder: "title" });

    const photo = await sharp(path.join(ASSETS, "yt_thumb.jpg")).extract({ left: 360, top: 300, width: 720, height: 420 }).jpeg({ quality: 90 }).toBuffer();
    s.addImage({ data: imgData(photo, "image/jpeg"), x: 0.6, y: 1.6, w: 6.4, h: 3.733, altText: "ESP32-S3 麵包板接線照片：指撥開關、LED 與手機 App" });
    s.addText("實際接線（影片截圖）：左下紅色為指撥開關，右下為 LED", t({ x: 0.6, y: 5.45, w: 6.4, h: 0.35, fontSize: 12, color: C.muted, margin: 0 }));

    const items = [
      [ic.bulb, "輸出｜LED", "GPIO 13 → 220 Ω → LED → GND"],
      [ic.toggle, "輸入｜指撥開關", "GPIO 4、5、6、7、15 → 開關 → GND\n內部上拉，50 ms 去彈跳"],
      [ic.boot, "備援｜BOOT 鍵", "沒接開關也能測：每按一次依序送 1→5"],
    ];
    items.forEach(([data, k, v], i) => {
      const y = 1.7 + i * 1.6;
      dot(s, 7.5, y, 0.75, data, k);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 19, color: C.ink, breakLine: true } },
          { text: v, options: { fontSize: 15, color: C.muted } },
        ],
        t({ x: 8.45, y: y - 0.1, w: 4.3, h: 1.3, margin: 0, valign: "top", paraSpaceAfter: 2 })
      );
    });
    s.addNotes(
      "📌 關鍵字便利貼：LED 一顆 ➔ 開關五個共地 ➔ BOOT 鍵備援\n\n" +
        "🎙️ 講稿：\n硬體很簡單，分成輸出、輸入兩組。輸出是一顆 LED，接 GPIO 13，串一顆限流電阻到地。\n" +
        "輸入是五個指撥開關，一端接 GPIO 4、5、6、7、15，另一端全部接地，程式開內部上拉，所以撥到 ON 就是 LOW，再加 50 毫秒去彈跳。\n" +
        "（補充）腳位有刻意避開 ESP32-S3 的開機腳跟 USB 腳。另外沒接開關的時候，按板子上的 BOOT 鍵也能輪流送 1 到 5，方便測試。"
    );
  }

  // ───────── 6. App 畫面 ─────────
  pres.addSection({ title: "成果展示" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "成果展示" });
    s.addText("一個畫面完成連線、開關燈、聽學號", { placeholder: "title" });

    const ph = await roundPhone(path.join(ASSETS, "app_dark_led_on.png"));
    const pH = 5.25, pW = pH * (ph.w / ph.h), pX = 1.4, pY = 1.45;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: pX - 0.08, y: pY - 0.08, w: pW + 0.16, h: pH + 0.16, rectRadius: 0.3, fill: { color: C.ink }, line: { color: C.ink } });
    s.addImage({ data: ph.data, x: pX, y: pY, w: pW, h: pH, altText: "App 截圖：已連線，LED 開" });

    // 依截圖中各元件的高度（比例）對齊說明列
    const rows = [
      [0.09, "連線狀態", "綠色＝已連線；旁邊可隨時斷開"],
      [0.26, "LED 大圓鈕", "點一下切換：綠＝開、紅＝關、灰＝未知"],
      [0.425, "語音控制", "說「開」或「關」，聽不懂就不動作"],
      [0.575, "學號播報", "撥開關後顯示學號並唸出，可再唸一次"],
    ];
    rows.forEach(([f, k, v], i) => {
      const cy = pY + f * pH;
      s.addShape(pres.shapes.LINE, { x: pX + pW + 0.12, y: cy, w: 4.6 - (pX + pW + 0.12), h: 0, line: { color: C.amber, width: 1.5, dashType: "dash" } });
      numDot(s, 4.6, cy - 0.27, 0.54, i + 1);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 19, color: C.ink, breakLine: true } },
          { text: v, options: { fontSize: 15, color: C.muted } },
        ],
        t({ x: 5.35, y: cy - 0.45, w: 7.35, h: 0.9, margin: 0, valign: "middle" })
      );
    });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.6, y: 5.35, w: 8.1, h: 0.9, rectRadius: 0.12, fill: { color: C.card }, line: { color: C.line } });
    s.addText(
      [
        { text: "輕量：", options: { bold: true, color: C.teal } },
        { text: "單一畫面、無第三方套件；支援深色／淺色模式，Android 12 以上可用", options: { color: C.ink } },
      ],
      t({ x: 4.85, y: 5.35, w: 7.7, h: 0.9, fontSize: 15, margin: 0, valign: "middle" })
    );
    s.addNotes(
      "📌 關鍵字便利貼：一個畫面 ➔ 狀態 ➔ 大圓鈕 ➔ 語音 ➔ 學號\n\n" +
        "🎙️ 講稿：\nApp 只有一個畫面，由上往下就是操作順序。最上面的膠囊顯示連線狀態，綠色代表連上了。\n" +
        "（重點）中間的大圓鈕是最常用的，點一下就開關燈，顏色直接告訴你現在是開還是關，不用看字。\n" +
        "下面是語音按鈕跟學號卡。語音聽不懂的時候我們選擇不動作，避免誤開誤關，這點下一頁問題那邊會再說。"
    );
  }

  // ───────── 7. 實作影片 ─────────
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: "成果展示" });
    s.addText("Demo：連線 → 按鈕 → 學號 → 語音", { placeholder: "title" });

    const cover = await sharp(path.join(ASSETS, "yt_thumb.jpg")).png().toBuffer();
    const vX = 0.6, vY = 1.45, vW = 8.4, vH = 4.725;
    s.addMedia({ type: "online", link: VIDEO_EMBED, x: vX, y: vY, w: vW, h: vH, cover: "data:" + imgData(cover) });
    s.addText("點影片播放（需網路，PowerPoint 2016 以上）；無法播放時請掃右側 QR code", t({ x: vX, y: vY + vH + 0.12, w: vW, h: 0.35, fontSize: 12, color: C.onDarkMuted, margin: 0 }));

    const qr = await QRCode.toBuffer(VIDEO_SHORT, { margin: 1, width: 600, color: { dark: "#1F2A30", light: "#FFFFFF" } });
    const qX = 9.6, qS = 2.4;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: qX - 0.15, y: 1.45, w: qS + 0.3, h: qS + 0.3, rectRadius: 0.12, fill: { color: C.white }, line: { color: C.white } });
    s.addImage({ data: imgData(qr), x: qX, y: 1.6, w: qS, h: qS, hyperlink: { url: VIDEO_SHORT, tooltip: "在 YouTube 觀看" }, altText: "實作影片 QR code" });
    s.addText([{ text: "youtu.be/" + VIDEO_ID, options: { hyperlink: { url: VIDEO_SHORT, tooltip: "在 YouTube 觀看" }, color: C.amber, bold: true } }], t({ x: qX - 0.15, y: 4.25, w: qS + 0.3, h: 0.4, fontSize: 15, align: "center", margin: 0 }));

    ["連線", "按鈕開關燈", "撥開關唸學號", "語音開關燈"].forEach((k, i) => {
      const y = 4.9 + i * 0.42;
      s.addImage({ data: ic.check, x: qX - 0.1, y: y + 0.04, w: 0.3, h: 0.3, altText: "勾選" });
      s.addText(k, t({ x: qX + 0.35, y, w: 2.6, h: 0.38, fontSize: 15, color: C.onDark, margin: 0, valign: "middle" }));
    });
    s.addNotes(
      "📌 關鍵字便利貼：連線 ➔ 按鈕 ➔ 撥開關聽學號 ➔ 語音開、關\n\n" +
        "🎙️ 講稿：\n接下來直接看影片，順序跟作業要求一樣。（點影片播放）\n" +
        "先從清單選 ESP32-S3 連線；接著點圓鈕開燈關燈；再撥指撥開關，手機會唸出學號；最後對手機說「開」「關」控制 LED。\n" +
        "（若現場沒有網路：改掃右邊 QR code，或直接點連結開 YouTube）"
    );
  }

  // ───────── 8. 問題與解法 ─────────
  pres.addSection({ title: "結語" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "結語" });
    s.addText("卡關的三件事，都已找到解法", { placeholder: "title" });
    const cards = [
      [ic.btOff, "傳統藍牙用不了", "ESP32-S3 不支援 HC-06 用的 SPP", "改走 BLE Nordic UART，自寫 Kotlin App"],
      [ic.sync, "nRF 搶走連線", "板子一次只接一支手機，nRF Connect 會自動重連", "測試前先在 nRF 斷開；掃不到時 App 會提示"],
      [ic.hearing, "「開關」聽不懂", "一句話同時有「開」和「關」", "只看第一個辨識結果；兩字都有就不送指令"],
    ];
    const cw = 3.85, gap = 0.3;
    cards.forEach(([data, head, prob, fix], i) => {
      const x = 0.6 + i * (cw + gap);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.6, w: cw, h: 4.9, rectRadius: 0.15, fill: { color: C.card }, line: { color: C.line } });
      s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: 1.9, w: 0.8, h: 0.8, fill: { color: C.deep }, line: { color: C.deep } });
      s.addImage({ data, x: x + 0.53, y: 2.08, w: 0.44, h: 0.44, altText: head });
      s.addText(head, t({ x: x + 0.35, y: 2.85, w: cw - 0.7, h: 0.55, fontSize: 21, bold: true, color: C.ink, margin: 0, valign: "middle" }));
      s.addText(
        [
          { text: "問題", options: { bold: true, color: C.muted, fontSize: 14, breakLine: true } },
          { text: prob, options: { color: C.ink, fontSize: 15 } },
        ],
        t({ x: x + 0.35, y: 3.5, w: cw - 0.7, h: 1.2, margin: 0, valign: "top" })
      );
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.2, y: 4.8, w: cw - 0.4, h: 1.5, rectRadius: 0.1, fill: { color: C.white }, line: { color: C.teal, width: 1 } });
      s.addText(
        [
          { text: "解法", options: { bold: true, color: C.teal, fontSize: 14, breakLine: true } },
          { text: fix, options: { color: C.ink, fontSize: 15, bold: true } },
        ],
        t({ x: x + 0.4, y: 4.85, w: cw - 0.8, h: 1.4, margin: 0, valign: "middle" })
      );
    });
    s.addNotes(
      "📌 關鍵字便利貼：藍牙規格 ➔ 連線被搶 ➔ 語意歧義\n\n" +
        "🎙️ 講稿：\n做的過程中卡過三個地方，第一個就是開場講的，傳統藍牙用不了，所以改 BLE。\n" +
        "（重點，多講）第二個最常遇到：我們先用 nRF Connect 測韌體，結果 nRF 會自動重連，把板子佔住，App 就掃不到。後來規定測 App 前一定先在 nRF 斷開，App 掃不到時也會提醒這件事。\n" +
        "第三個是語音：「開關」這個詞同時有開跟關，我們的規則是只看辨識的第一個結果，兩個字都有就不動作，寧可不動也不要誤動。"
    );
  }

  // ───────── 9. 結果與心得 ─────────
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: "結語" });
    s.addText("15 項實機驗收全部通過", { placeholder: "title" });
    s.addText("15 / 15", t({ x: 0.6, y: 1.7, w: 5.4, h: 1.7, fontSize: 88, bold: true, color: C.amber, margin: 0, valign: "middle" }));
    s.addText("實機驗收項目通過（Zenfone 10）", t({ x: 0.6, y: 3.45, w: 5.6, h: 0.45, fontSize: 18, color: C.onDark, margin: 0 }));
    s.addText("建置・權限・掃描・連線・開關燈\n學號播報・語音・斷線重連・板子重開", t({ x: 0.6, y: 4.05, w: 5.6, h: 0.9, fontSize: 14, color: C.onDarkMuted, margin: 0, valign: "top", lineSpacingMultiple: 1.3 }));

    s.addText("心得", t({ x: 6.8, y: 1.7, w: 5.9, h: 0.45, fontSize: 18, bold: true, color: C.amber, margin: 0 }));
    const lessons = [
      ["先定協定", "a／b、1～5 先定好，App 和韌體可以分開測"],
      ["一次一個連線", "BLE 板子只接一支手機，測試工具要記得斷開"],
      ["寧可不動", "語音遇到模稜兩可的句子，不送指令比誤開好"],
    ];
    lessons.forEach(([k, v], i) => {
      const y = 2.35 + i * 1.2;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.8, y, w: 5.9, h: 1.0, rectRadius: 0.1, fill: { color: C.deepCard }, line: { color: C.deepCard } });
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 18, color: C.onDark, breakLine: true } },
          { text: v, options: { fontSize: 14, color: C.onDarkMuted } },
        ],
        t({ x: 7.1, y, w: 5.4, h: 1.0, margin: 0, valign: "middle" })
      );
    });
    s.addText("謝謝聆聽｜Q & A", t({ x: 0.6, y: 5.85, w: 5.4, h: 0.5, fontSize: 20, bold: true, color: C.onDark, margin: 0 }));
    s.addNotes(
      "📌 關鍵字便利貼：15 項全過 ➔ 先定協定 ➔ 一次一個連線 ➔ 寧可不動\n\n" +
        "🎙️ 講稿：\n最後，我們在 Zenfone 10 上跑了 15 項驗收，從建置、權限、連線、開關燈、學號播報到斷線重連、板子重開，全部通過。\n" +
        "三個心得：第一，先把協定定好，兩邊可以分開做；第二，BLE 一次只能一個連線，這個坑大家一定會遇到；第三，語音控制要想清楚聽不懂時怎麼辦。\n" +
        "以上是第 3 組的報告，謝謝大家，有問題歡迎提問。"
    );
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await pres.writeFile({ fileName: OUT });
  // 移除 ZIP 裡的資料夾項目（OneDrive／雲端共同編輯開這類檔案常失敗）
  const JSZip = require("jszip");
  const src = await JSZip.loadAsync(fs.readFileSync(OUT));
  const dst = new JSZip();
  const names = Object.keys(src.files).filter((n) => !src.files[n].dir);
  names.sort((a, b) => (a === "[Content_Types].xml" ? -1 : b === "[Content_Types].xml" ? 1 : 0));
  for (const n of names) dst.file(n, await src.files[n].async("nodebuffer"), { createFolders: false });
  fs.writeFileSync(OUT, await dst.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("wrote", OUT);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
