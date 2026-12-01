// 產生第 3 組 BT_CH10 藍牙作業簡報：node src/build_deck.js  → export/3.pptx
// 章節順序對照教材 CH10 範例一（第 14～23 頁）：元件與接線 → Arduino 程式碼 → App 程式碼 → 操作 → 實作
const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const QRCode = require("qrcode");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const Md = require("react-icons/md");
const { applyTheme } = require("./apply_theme");

const GROUP = "3";
const VIDEO_ID = "l9gpdsBQrcI";
const VIDEO_SHORT = `https://youtu.be/${VIDEO_ID}`;
const VIDEO_EMBED = `https://www.youtube.com/embed/${VIDEO_ID}`;
// 學號表：要和 BT_CH10.ino 的 STUDENT_IDS、App 的 Protocol.kt 一致
const MEMBERS = ["1311432054", "1311432026", "1311432021", "1311432062", "1311432000"];
const SWITCH_PINS = ["GPIO 4", "GPIO 5", "GPIO 6", "GPIO 7", "GPIO 15"];

const ASSETS = path.join(__dirname, "assets");
const OUT = path.join(__dirname, "..", "export", `${GROUP}.pptx`);

// 配色：電路板綠（結構、深色頁）＋銅箔橘（重點）＋白底；LED 開／關沿用 App 的綠／紅
const THEME = {
  name: "BT_CH10 PCB",
  colors: {
    dk1: "1C2A26", // 內文
    lt1: "FFFFFF",
    dk2: "0E2A23", // 深色頁底、結構色
    lt2: "EDF3F0", // 淺色卡片
    accent1: "D9822B", // 銅箔：強調
    accent2: "2F6B58", // 電路板綠：次要結構、小標
    accent3: "2E7D32", // LED 開
    accent4: "C62828", // LED 關
    accent5: "5D6E68", // 次要文字
    accent6: "C9D7D1", // 框線
    hlink: "D9822B",
    folHlink: "9C5A1C",
  },
};
// 不在主題色票裡的輔助色（深色頁卡片、程式碼面板）
const HEX = {
  deepCard: "1C4A3F",
  onDarkMuted: "A8C4BA",
  code: "10201B",
  codeText: "E4ECE8",
  kw: "F3A85E",
  str: "A5D6A7",
  com: "8FA89F",
  num: "F5CD7A",
  ink: THEME.colors.dk1,
  deep: THEME.colors.dk2,
};
const FONT = "Microsoft JhengHei"; // 中文字型（主題的東亞字型是空的，所以每段文字都要指定）
const MONO = "Consolas";

const icon = async (Comp, color, px = 256) => {
  const svg = renderToStaticMarkup(React.createElement(Comp, { color: `#${color}`, size: px }));
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + png.toString("base64");
};
const imgData = (buf, mime = "image/png") => `${mime};base64,` + buf.toString("base64");

const roundImg = async (input, radius) => {
  const meta = await sharp(input).metadata();
  const mask = Buffer.from(
    `<svg width="${meta.width}" height="${meta.height}"><rect width="${meta.width}" height="${meta.height}" rx="${radius}" ry="${radius}"/></svg>`
  );
  const buf = await sharp(input).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  return { data: imgData(buf), w: meta.width, h: meta.height };
};

// ───────── 簡易語法上色（C++ / Kotlin 共用） ─────────
const KEYWORDS = new Set(
  "void char bool int uint8_t for if else return new while String fun val var when private null true false in it".split(" ")
);
function codeRuns(src) {
  const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)')|(\b\d+\b)|(\b[A-Za-z_]\w*\b)|([\s\S])/gm;
  const lines = src.replace(/\n$/, "").split("\n");
  const runs = [];
  lines.forEach((line, li) => {
    const parts = [];
    const push = (text, color) => {
      const last = parts[parts.length - 1];
      if (last && last.color === color) last.text += text;
      else parts.push({ text, color });
    };
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(line))) {
      if (m[1]) push(m[1], HEX.com);
      else if (m[2] || m[3]) push(m[2] || m[3], HEX.str);
      else if (m[4]) push(m[4], HEX.num);
      else if (m[5]) push(m[5], KEYWORDS.has(m[5]) ? HEX.kw : HEX.codeText);
      else push(m[6], HEX.codeText);
    }
    if (parts.length === 0) parts.push({ text: " ", color: HEX.codeText });
    parts.forEach((p, pi) => {
      const isLast = pi === parts.length - 1;
      runs.push({
        text: p.text,
        options: { color: p.color, fontFace: MONO, breakLine: isLast && li < lines.length - 1 },
      });
    });
  });
  return { runs, count: lines.length };
}

async function main() {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333 × 7.5 in
  pres.title = `第 ${GROUP} 組 BT_CH10 藍牙作業`;
  pres.subject = "手機透過語音與開關控制 LED 開與關";
  pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

  const SC = pres.SchemeColor;
  const K = {
    ink: SC.text1,
    white: SC.background1,
    deep: SC.text2,
    card: SC.background2,
    copper: SC.accent1,
    pcb: SC.accent2,
    on: SC.accent3,
    off: SC.accent4,
    muted: SC.accent5,
    line: SC.accent6,
  };
  const t = (o = {}) => ({ fontFace: FONT, lang: "zh-TW", isTextBox: true, ...o });

  // ───────── 版面配置（layouts） ─────────
  const footer = (color) => ({
    text: {
      text: `第 ${GROUP} 組｜嵌入式系統 Week 11｜CH10 藍牙`,
      options: t({ x: 0.6, y: 7.0, w: 7, h: 0.3, fontSize: 10, color, margin: 0 }),
    },
  });
  const kickerPh = (color) => ({
    placeholder: {
      options: { name: "kicker", type: "body", x: 0.6, y: 0.32, w: 12.1, h: 0.36, fontSize: 14, bold: true, color, fontFace: FONT, valign: "middle", align: "left", margin: 0 },
      text: "",
    },
  });
  const titlePh = (color) => ({
    placeholder: {
      options: { name: "title", type: "title", x: 0.6, y: 0.7, w: 12.1, h: 0.75, fontSize: 30, bold: true, color, fontFace: FONT, valign: "middle", align: "left", margin: 0 },
      text: "",
    },
  });
  const slideNum = (color) => ({ x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color, fontFace: FONT, align: "right" });

  pres.defineSlideMaster({ title: "COVER", background: { color: HEX.deep } });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: "FFFFFF" },
    objects: [footer(K.muted), kickerPh(K.pcb), titlePh(K.ink)],
    slideNumber: slideNum(K.muted),
  });
  pres.defineSlideMaster({
    title: "DARK",
    background: { color: HEX.deep },
    objects: [footer(HEX.onDarkMuted), kickerPh(K.copper), titlePh(K.white)],
    slideNumber: slideNum(HEX.onDarkMuted),
  });

  const ink = HEX.ink;
  const ic = {
    link: await icon(Md.MdBluetoothConnected, ink),
    touch: await icon(Md.MdTouchApp, ink),
    voiceOut: await icon(Md.MdRecordVoiceOver, ink),
    mic: await icon(Md.MdMic, ink),
    search: await icon(Md.MdBluetoothSearching, ink),
    plug: await icon(Md.MdLink, ink),
    list: await icon(Md.MdListAlt, ink),
    bell: await icon(Md.MdNotificationsActive, ink),
    phone: await icon(Md.MdSmartphone, "FFFFFF"),
    chip: await icon(Md.MdMemory, "FFFFFF"),
    bt: await icon(Md.MdBluetooth, THEME.colors.accent2),
    btOff: await icon(Md.MdBluetoothDisabled, ink),
    sync: await icon(Md.MdSyncProblem, ink),
    hearing: await icon(Md.MdHearing, ink),
    check: await icon(Md.MdCheckCircle, THEME.colors.accent1),
    arrow: await icon(Md.MdArrowForward, THEME.colors.accent1),
    warn: await icon(Md.MdWarningAmber, THEME.colors.accent1),
    shield: await icon(Md.MdLockOpen, ink),
    timer: await icon(Md.MdTimer, ink),
  };

  // 視覺母題：銅箔焊墊（銅色圓＋深色圖示／數字）
  const pad = (s, x, y, d, data, altText = "") => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: K.copper }, line: { color: K.copper }, objectName: `焊墊 ${altText}` });
    s.addImage({ data, x: x + d * 0.22, y: y + d * 0.22, w: d * 0.56, h: d * 0.56, altText });
  };
  const numPad = (s, x, y, d, n, fontSize = 14) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: K.copper }, line: { color: K.copper }, objectName: `編號 ${n}` });
    s.addText(String(n), t({ x, y, w: d, h: d, fontSize, bold: true, color: K.ink, align: "center", valign: "middle", margin: 0 }));
  };

  // 程式碼面板：左側行號旁放銅色編號，對應右側說明
  const LINE_H = 0.27; // 每行高度（in），搭配 lineSpacing 19.44pt
  const codePanel = (s, src, { x, y, w, marks = {}, fontSize = 13, caption, lineH = LINE_H }) => {
    const LINE_H = lineH;
    const { runs, count } = codeRuns(src);
    const padTop = 0.25;
    const h = padTop * 2 + count * LINE_H;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: HEX.code }, line: { color: HEX.code }, objectName: "程式碼面板" });
    s.addText(runs, {
      x: x + 0.6, y: y + padTop, w: w - 0.8, h: count * LINE_H,
      fontSize, lineSpacing: LINE_H * 72, margin: 0, valign: "top", isTextBox: true, lang: "zh-TW", fontFace: MONO, objectName: "程式碼",
    });
    Object.entries(marks).forEach(([line, n]) => {
      const cy = y + padTop + (Number(line) - 1) * LINE_H + LINE_H / 2 + 0.05;
      numPad(s, x + 0.17, cy - 0.15, 0.3, n, 11);
    });
    if (caption) s.addText(caption, t({ x, y: y + h + 0.08, w, h: 0.3, fontSize: 11, color: K.muted, margin: 0 }));
    return h;
  };
  // 程式碼右側的編號說明
  const callouts = (s, items, { x, y, w, gap = 1.12 }) => {
    items.forEach(([head, body], i) => {
      const yy = y + i * gap;
      numPad(s, x, yy + 0.02, 0.42, i + 1, 15);
      s.addText(
        [
          { text: head, options: { bold: true, fontSize: 17, color: K.ink, breakLine: true } },
          { text: body, options: { fontSize: 14, color: K.muted } },
        ],
        t({ x: x + 0.6, y: yy - 0.05, w: w - 0.6, h: gap - 0.12, margin: 0, valign: "top", paraSpaceAfter: 2 })
      );
    });
  };
  const card = (s, x, y, w, h, fill = K.card, line = K.line) =>
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: line }, objectName: "卡片" });

  const photoBuf = fs.readFileSync(path.join(ASSETS, "yt_thumb.jpg"));

  // ═════════ 1. 封面 ═════════
  pres.addSection({ title: "開場" });
  {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: "開場" });
    const cover = await sharp(photoBuf).extract({ left: 470, top: 0, width: 570, height: 720 }).jpeg({ quality: 90 }).toBuffer();
    s.addImage({ data: imgData(cover, "image/jpeg"), x: 7.4, y: 0, w: 5.933, h: 7.5, altText: "實作照片：手機 App 與 ESP32-S3 麵包板" });

    s.addText("嵌入式系統 Week 11｜CH10 藍牙", t({ x: 0.7, y: 0.8, w: 6.4, h: 0.4, fontSize: 16, color: K.copper, bold: true, margin: 0 }));
    s.addText("手機用語音與開關\n控制 LED", t({ x: 0.7, y: 1.35, w: 6.5, h: 2.0, fontSize: 44, bold: true, color: K.white, margin: 0, valign: "top", lineSpacingMultiple: 1.1 }));
    s.addText("ESP32-S3 BLE × 自寫 Android App", t({ x: 0.7, y: 3.4, w: 6.5, h: 0.5, fontSize: 20, color: HEX.onDarkMuted, margin: 0 }));
    numPad(s, 0.7, 4.15, 0.5, GROUP, 18);
    s.addText(`第 ${GROUP} 組`, t({ x: 1.35, y: 4.1, w: 3, h: 0.6, fontSize: 26, bold: true, color: K.copper, margin: 0, valign: "middle" }));

    MEMBERS.forEach((id, i) => {
      const col = i < 3 ? 0 : 1;
      const row = i < 3 ? i : i - 3;
      const x = 0.7 + col * 3.25;
      const y = 5.05 + row * 0.55;
      s.addText(id, t({ x, y, w: 1.5, h: 0.4, fontSize: 15, bold: true, color: K.white, margin: 0, valign: "middle" }));
      // 姓名欄：留給組員自行填寫
      s.addShape(pres.shapes.LINE, { x: x + 1.6, y: y + 0.34, w: 1.2, h: 0, line: { color: HEX.onDarkMuted, width: 1 } });
    });
    s.addNotes(
      "📌 關鍵字便利貼：第 3 組 ➔ 手機控制 LED ➔ ESP32-S3 BLE\n\n" +
        "🎙️ 講稿：\n大家好，我們是第 3 組。這次作業是讓手機用按鈕和語音控制 LED，板子上撥開關時，手機要把對應的學號唸出來。" +
        "我們會照課本範例的順序報告：先講硬體接線，再講 Arduino 程式和 App 程式，最後看實作影片。\n\n" +
        "（提醒：封面姓名欄請自行填上）"
    );
  }

  // ═════════ 2. 作業要求與做法差異 ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "開場" });
    s.addText("作業要求", { placeholder: "kicker" });
    s.addText("同樣四項功能，改用 ESP32-S3 的 BLE 實作", { placeholder: "title" });

    const reqs = [
      [ic.link, "連線", "挑裝置連上板子"],
      [ic.touch, "按鈕", "點一下開／關燈"],
      [ic.voiceOut, "學號", "撥開關唸出學號"],
      [ic.mic, "語音", "說「開」「關」"],
    ];
    const cw = 2.85, gap = 0.233;
    reqs.forEach(([data, k, v], i) => {
      const x = 0.6 + i * (cw + gap);
      card(s, x, 1.75, cw, 1.45);
      pad(s, x + 0.25, 2.12, 0.7, data, k);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 19, color: K.ink, breakLine: true } },
          { text: v, options: { fontSize: 14, color: K.muted } },
        ],
        t({ x: x + 1.1, y: 1.85, w: cw - 1.25, h: 1.25, margin: 0, valign: "middle" })
      );
    });

    const hdr = (txt, fill) => ({ text: txt, options: { bold: true, color: K.white, fill: { color: fill }, fontFace: FONT, fontSize: 15, align: "left" } });
    const cell = (txt, o = {}) => ({ text: txt, options: { fontSize: 15, color: K.ink, fontFace: FONT, ...o } });
    const rows = [
      [hdr("項目", K.pcb), hdr("課本範例（CH10_1）", K.muted), hdr("本組做法", K.deep)],
      [cell("開發板", { bold: true }), cell("Arduino Uno", { color: K.muted }), cell("ESP32-S3（內建藍牙）", { bold: true })],
      [cell("藍牙", { bold: true }), cell("HC-06 傳統藍牙 SPP", { color: K.muted }), cell("BLE：Nordic UART Service", { bold: true })],
      [cell("板子程式", { bold: true }), cell("SoftwareSerial 收發字元", { color: K.muted }), cell("BLE 特徵：Write 收 a/b、Notify 送 1～5", { bold: true })],
      [cell("手機端", { bold: true }), cell("App Inventor ＋ BluetoothClient", { color: K.muted }), cell("自寫 Kotlin App ＋ BluetoothGatt", { bold: true })],
    ];
    s.addTable(rows, { x: 0.6, y: 3.6, w: 12.1, colW: [1.9, 4.4, 5.8], rowH: 0.52, border: { type: "solid", pt: 0.75, color: K.line }, valign: "middle", margin: [0, 0.12, 0, 0.12] });
    s.addText("ESP32-S3 只支援 BLE，不能用 HC-06 那套傳統藍牙，所以板子和手機兩端都改寫。", t({ x: 0.6, y: 6.35, w: 12.1, h: 0.4, fontSize: 14, color: K.pcb, bold: true, margin: 0 }));
    s.addNotes(
      "📌 關鍵字便利貼：四項功能 ➔ 範例是 Uno＋HC-06 ➔ ESP32-S3 只有 BLE ➔ 兩端都改寫\n\n" +
        "🎙️ 講稿：\n作業要做四件事：連線、按鈕開關燈、撥開關唸學號、語音開關燈。（指上排）\n" +
        "課本範例用 Uno 加 HC-06，走傳統藍牙，手機端用 App Inventor。可是我們的 ESP32-S3 只支援 BLE，HC-06 那套直接用不了。\n" +
        "所以功能不變，但板子改用 BLE 的 Nordic UART Service，手機端自己用 Kotlin 寫 App。下表就是兩邊的對照。"
    );
  }

  // ═════════ 3. 硬體接線圖 ═════════
  pres.addSection({ title: "硬體" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "硬體" });
    s.addText("使用元件與硬體接線", { placeholder: "kicker" });
    s.addText("1 顆 LED、5 個指撥開關，全部接到 ESP32-S3", { placeholder: "title" });

    // 接線圖（向量繪製）
    const bx = 0.6, by = 1.75, bw = 2.3, bh = 4.75;
    const wire = { color: K.ink, width: 1.75 };
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: by, w: bw, h: bh, rectRadius: 0.12, fill: { color: K.deep }, line: { color: K.deep }, objectName: "ESP32-S3 開發板" });
    s.addImage({ data: ic.chip, x: bx + 0.25, y: by + 0.25, w: 0.55, h: 0.55, altText: "晶片圖示" });
    s.addText(
      [
        { text: "ESP32-S3", options: { bold: true, fontSize: 17, color: K.white, breakLine: true } },
        { text: "DevKit", options: { fontSize: 12, color: HEX.onDarkMuted } },
      ],
      t({ x: bx + 0.25, y: by + 0.85, w: 1.2, h: 0.65, margin: 0 })
    );
    const pinX = bx + bw; // 腳位在開發板右緣
    const pinLabel = (label, y) => {
      s.addText(label, t({ x: pinX - 1.05, y: y - 0.16, w: 0.95, h: 0.32, fontSize: 12, bold: true, color: K.white, align: "right", margin: 0, valign: "middle" }));
      s.addShape(pres.shapes.RECTANGLE, { x: pinX - 0.06, y: y - 0.06, w: 0.12, h: 0.12, fill: { color: K.copper }, line: { color: K.copper }, objectName: `腳位 ${label}` });
    };
    const busX = 7.6;
    const gndY = 6.2;

    // LED：GPIO 13 → 220Ω → LED → GND
    const ly = 2.05;
    pinLabel("GPIO 13", ly);
    s.addShape(pres.shapes.LINE, { x: pinX, y: ly, w: 1.3, h: 0, line: wire });
    s.addShape(pres.shapes.RECTANGLE, { x: pinX + 1.3, y: ly - 0.14, w: 0.9, h: 0.28, fill: { color: "E8D3B0" }, line: { color: K.ink, width: 1 }, objectName: "電阻" });
    s.addText("220 Ω", t({ x: pinX + 1.2, y: ly - 0.5, w: 1.1, h: 0.3, fontSize: 12, color: K.ink, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: pinX + 2.2, y: ly, w: 0.9, h: 0, line: wire });
    s.addShape(pres.shapes.ISOSCELES_TRIANGLE, { x: pinX + 3.1, y: ly - 0.2, w: 0.4, h: 0.4, rotate: 90, fill: { color: K.on }, line: { color: K.ink, width: 1 }, objectName: "LED" });
    s.addShape(pres.shapes.LINE, { x: pinX + 3.5, y: ly - 0.2, w: 0, h: 0.4, line: { color: K.ink, width: 2 } });
    s.addText("LED", t({ x: pinX + 2.9, y: ly - 0.55, w: 0.8, h: 0.3, fontSize: 12, bold: true, color: K.on, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: pinX + 3.5, y: ly, w: busX - (pinX + 3.5), h: 0, line: wire });

    // 5 個指撥開關：GPIO → SW → GND
    SWITCH_PINS.forEach((p, i) => {
      const y = 3.0 + i * 0.58;
      pinLabel(p, y);
      s.addShape(pres.shapes.LINE, { x: pinX, y, w: 1.75, h: 0, line: wire });
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: pinX + 1.75, y: y - 0.17, w: 0.85, h: 0.34, rectRadius: 0.05, fill: { color: K.off }, line: { color: K.off }, objectName: `開關 ${i + 1}` });
      s.addShape(pres.shapes.RECTANGLE, { x: pinX + 2.22, y: y - 0.1, w: 0.26, h: 0.2, fill: { color: "FFFFFF" }, line: { color: "FFFFFF" }, objectName: "開關撥桿" });
      s.addText(`SW${i + 1}`, t({ x: pinX + 1.78, y: y - 0.17, w: 0.45, h: 0.34, fontSize: 10, bold: true, color: K.white, margin: 0, valign: "middle", align: "center" }));
      s.addShape(pres.shapes.LINE, { x: pinX + 2.6, y, w: busX - (pinX + 2.6), h: 0, line: wire });
      s.addText(`送 "${i + 1}"`, t({ x: pinX + 2.75, y: y - 0.3, w: 0.9, h: 0.26, fontSize: 11, color: K.pcb, margin: 0 }));
    });
    // GND 匯流
    pinLabel("GND", gndY);
    s.addShape(pres.shapes.LINE, { x: busX, y: ly, w: 0, h: gndY - ly, line: wire });
    s.addShape(pres.shapes.LINE, { x: pinX, y: gndY, w: busX - pinX, h: 0, line: wire });
    s.addText("GND（共地）", t({ x: pinX + 1.9, y: gndY - 0.34, w: 1.6, h: 0.3, fontSize: 12, bold: true, color: K.ink, margin: 0 }));
    s.addText("INPUT_PULLUP：平時 HIGH，撥到 ON 接地變 LOW", t({ x: bx, y: 6.6, w: 7.2, h: 0.3, fontSize: 12, color: K.muted, margin: 0 }));

    // 右欄：實物照片＋元件清單
    const rx = 8.3, rw = 4.4;
    const photo = await sharp(photoBuf).extract({ left: 360, top: 330, width: 760, height: 390 }).jpeg({ quality: 90 }).toBuffer();
    const ph = await roundImg(photo, 24);
    const phH = rw * (390 / 760);
    s.addImage({ data: ph.data, x: rx, y: 1.75, w: rw, h: phH, altText: "實際接線照片：左下紅色指撥開關，右下 LED" });
    s.addText("實際接線：左下紅色為指撥開關，右下為 LED", t({ x: rx, y: 1.75 + phH + 0.06, w: rw, h: 0.28, fontSize: 11, color: K.muted, margin: 0 }));
    const bom = [
      ["ESP32-S3 開發板", "× 1"],
      ["LED ＋ 220 Ω 電阻", "× 1"],
      ["5 位指撥開關", "× 1"],
      ["麵包板、杜邦線", "若干"],
    ];
    const by2 = 4.4;
    s.addText("使用元件", t({ x: rx, y: by2, w: rw, h: 0.35, fontSize: 15, bold: true, color: K.pcb, margin: 0 }));
    bom.forEach(([k, v], i) => {
      const y = by2 + 0.45 + i * 0.42;
      s.addText(k, t({ x: rx, y, w: 3.2, h: 0.36, fontSize: 14, color: K.ink, margin: 0, valign: "middle" }));
      s.addText(v, t({ x: rx + 3.2, y, w: 1.2, h: 0.36, fontSize: 14, color: K.muted, margin: 0, valign: "middle", align: "right" }));
      s.addShape(pres.shapes.LINE, { x: rx, y: y + 0.39, w: rw, h: 0, line: { color: K.line, width: 0.75 } });
    });
    s.addNotes(
      "📌 關鍵字便利貼：LED 接 GPIO 13 ➔ 開關接 4/5/6/7/15 ➔ 另一端共地 ➔ 內部上拉\n\n" +
        "🎙️ 講稿：\n這是我們的接線圖，對應課本的硬體接線圖。上面一條是輸出：GPIO 13 串 220 歐姆電阻到 LED，再接地。\n" +
        "下面五條是輸入：指撥開關一端接 GPIO 4、5、6、7、15，另一端全部接地。程式開內部上拉，所以撥到 ON 時讀到 LOW。\n" +
        "（補充）腳位刻意避開 ESP32-S3 的開機腳、USB 腳和 Flash 腳。沒接開關時，也可以按板子上的 BOOT 鍵輪流送 1 到 5 來測試。右邊是實際接線的照片。"
    );
  }

  // ═════════ 4. 系統架構 ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "硬體" });
    s.addText("系統架構", { placeholder: "kicker" });
    s.addText("手機和板子只靠兩條 BLE 通道溝通", { placeholder: "title" });

    const node = (x, iconData, name, sub, chips) => {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.8, w: 3.4, h: 4.3, rectRadius: 0.15, fill: { color: K.deep }, line: { color: K.deep }, objectName: name });
      s.addImage({ data: iconData, x: x + 1.3, y: 2.05, w: 0.8, h: 0.8, altText: name });
      s.addText(
        [
          { text: name, options: { bold: true, fontSize: 22, color: K.white, breakLine: true } },
          { text: sub, options: { fontSize: 14, color: HEX.onDarkMuted } },
        ],
        t({ x: x + 0.2, y: 2.95, w: 3.0, h: 0.95, align: "center", margin: 0, valign: "middle" })
      );
      chips.forEach((c, i) => {
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.35, y: 4.15 + i * 0.85, w: 2.7, h: 0.65, rectRadius: 0.1, fill: { color: HEX.deepCard }, line: { color: HEX.deepCard }, objectName: c });
        s.addText(c, t({ x: x + 0.35, y: 4.15 + i * 0.85, w: 2.7, h: 0.65, fontSize: 15, color: K.white, align: "center", valign: "middle", margin: 0 }));
      });
    };
    node(0.6, ic.phone, "Android App", "Kotlin · Jetpack Compose", ["語音辨識（zh-TW）", "TTS 唸學號"]);
    node(9.33, ic.chip, "ESP32-S3", "BT_CH10.ino", ["LED · GPIO 13", "開關 · GPIO 4～15"]);

    const x1 = 4.2, x2 = 9.13, mw = x2 - x1;
    s.addText("RX 特徵（Write）", t({ x: x1, y: 1.85, w: mw, h: 0.3, fontSize: 13, color: K.pcb, bold: true, align: "center", margin: 0 }));
    s.addText("手機寫入：a 開燈／b 關燈", t({ x: x1, y: 2.2, w: mw, h: 0.45, fontSize: 18, bold: true, color: K.ink, align: "center", margin: 0, valign: "middle" }));
    s.addShape(pres.shapes.LINE, { x: x1 + 0.15, y: 2.85, w: mw - 0.3, h: 0, line: { color: K.pcb, width: 3, endArrowType: "triangle" } });
    s.addImage({ data: ic.bt, x: (x1 + x2) / 2 - 0.3, y: 3.35, w: 0.6, h: 0.6, altText: "藍牙圖示" });
    s.addText("Nordic UART Service", t({ x: x1, y: 3.95, w: mw, h: 0.35, fontSize: 14, color: K.pcb, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: x1 + 0.15, y: 4.85, w: mw - 0.3, h: 0, line: { color: K.copper, width: 3, beginArrowType: "triangle" } });
    s.addText("板子 Notify：撥第幾個開關就送 1～5", t({ x: x1, y: 5.05, w: mw, h: 0.45, fontSize: 18, bold: true, color: K.ink, align: "center", margin: 0, valign: "middle" }));
    s.addText("TX 特徵（Notify）", t({ x: x1, y: 5.55, w: mw, h: 0.3, fontSize: 13, color: K.copper, bold: true, align: "center", margin: 0 }));
    s.addText("裝置名稱 ESP32-S3-BLE-54｜Service 6E400001-…｜RX 6E400002-…｜TX 6E400003-…（B5A3-F393-E0A9-E50E24DCCA9E）", t({ x: 0.6, y: 6.4, w: 12.1, h: 0.35, fontSize: 12, color: K.muted, align: "center", margin: 0 }));
    s.addNotes(
      "📌 關鍵字便利貼：App ➔ 兩條通道（下行 a/b、上行 1～5）➔ ESP32-S3\n\n" +
        "🎙️ 講稿：\n整個系統只有兩個角色：左邊手機 App、右邊 ESP32-S3，中間只靠兩條 BLE 通道，也就是 Nordic UART Service 的兩個特徵。\n" +
        "上面這條 RX 是手機往板子寫，只會寫 a 或 b。下面這條 TX 是板子用 Notify 主動推 1 到 5 的編號給手機。\n" +
        "（重點）語音辨識跟唸學號都在手機端做，板子只負責收指令跟回報編號，所以韌體很單純。接下來先看板子的程式。"
    );
  }

  // ═════════ 5. Arduino 程式碼 1：setup ═════════
  pres.addSection({ title: "Arduino 程式碼" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Arduino 程式碼" });
    s.addText("Arduino 程式碼 1／2｜setup()", { placeholder: "kicker" });
    s.addText("先開好 BLE 服務：RX 收指令、TX 送編號", { placeholder: "title" });
    const src = `BLEDevice::init("ESP32-S3-BLE-54");
pServer = BLEDevice::createServer();
BLEService *svc = pServer->createService(SERVICE_UUID);

// TX：板子 → 手機
pTx = svc->createCharacteristic(TX_UUID, PROPERTY_NOTIFY);
pTx->addDescriptor(new BLE2902());

// RX：手機 → 板子
pRx = svc->createCharacteristic(RX_UUID, PROPERTY_WRITE);
pRx->setCallbacks(new MyCallbacks());

svc->start();
adv->addServiceUUID(SERVICE_UUID);
adv->start();`;
    codePanel(s, src, { x: 0.6, y: 1.75, w: 7.4, marks: { 1: 1, 6: 2, 10: 3, 14: 4 }, caption: "節錄自 BT_CH10.ino，已簡化名稱" });
    callouts(
      s,
      [
        ["裝置名稱 ESP32-S3-BLE-54", "手機掃描清單上顯示的就是這個名字"],
        ["TX 特徵（6E400003）", "設成 Notify，板子可主動推資料；BLE2902 讓手機能開啟通知"],
        ["RX 特徵（6E400002）", "設成 Write；手機一寫入就觸發 MyCallbacks 的 onWrite"],
        ["廣播 Service UUID", "App 掃描時用這個 UUID 過濾，只列出我們的板子"],
      ],
      { x: 8.4, y: 1.85, w: 4.3, gap: 1.18 }
    );
    s.addNotes(
      "📌 關鍵字便利貼：init 名稱 ➔ TX Notify ➔ RX Write ➔ 廣播 UUID\n\n" +
        "🎙️ 講稿：\n課本範例用 SoftwareSerial 開一個序列埠，我們改成在 setup 裡開一個 BLE 服務。\n" +
        "第一步設定裝置名稱；第二步建立 TX 特徵，設成 Notify，板子才能主動推資料給手機；第三步建立 RX 特徵，設成 Write，手機寫入時會呼叫我們的回呼函式。\n" +
        "最後開始廣播，而且廣播裡帶 Service UUID，App 掃描時就能只找我們這塊板子。"
    );
  }

  // ═════════ 6. Arduino 程式碼 2：onWrite + loop ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Arduino 程式碼" });
    s.addText("Arduino 程式碼 2／2｜onWrite() ＋ loop()", { placeholder: "kicker" });
    s.addText("loop() 做兩件事：執行 a／b、把開關編號推給手機", { placeholder: "title" });
    const src = `void onWrite(BLECharacteristic *c) {   // BLE 執行緒
  for (char ch : c->getValue())
    if (ch == 'a' || ch == 'b') pendingLedCmd = ch;
}

void loop() {
  if (pendingLedCmd) setLedState(pendingLedCmd == 'a');
  for (uint8_t i = 0; i < 5; i++)
    if (updateButtonPressed(extButtons[i], now))
      sendCodeToPhone(i + 1);
}

void sendCodeToPhone(uint8_t n) {
  char payload[2] = {char('0' + n), '\\0'};
  pTx->setValue((uint8_t *)payload, 1);
  pTx->notify();
}`;
    codePanel(s, src, { x: 0.6, y: 1.7, w: 7.4, marks: { 2: 1, 7: 2, 9: 3, 15: 4 }, fontSize: 12.5, lineH: 0.25, caption: "節錄自 BT_CH10.ino，省略大寫指令與臨界區保護" });
    callouts(
      s,
      [
        ["onWrite 只記下指令", "回呼在 BLE 執行緒，只存下 a 或 b（portMUX 保護）"],
        ["loop 才切 LED", "GPIO 13 和板載 LED 一起亮滅，序列埠同步印出狀態"],
        ["開關去彈跳", "穩定 50 ms 才算數，撥到 ON 只送一次"],
        ["Notify 只送 1 byte", "字元 '1'～'5'；沒連線就只印 log"],
      ],
      { x: 8.4, y: 1.8, w: 4.3, gap: 1.18 }
    );
    s.addNotes(
      "📌 關鍵字便利貼：onWrite 記指令 ➔ loop 切 LED ➔ 去彈跳 ➔ Notify 1 byte\n\n" +
        "🎙️ 講稿：\n手機寫入 a 或 b 時會觸發 onWrite。這個函式跑在 BLE 的執行緒，所以我們只把指令記下來，真正切 LED 留給 loop 做，比較安全。\n" +
        "loop 的另一件事是掃五個開關：每個開關都做 50 毫秒去彈跳，而且只在撥到 ON 的那一下送一次，不會一直灌資料給手機。\n" +
        "送出去的內容就是一個字元，'1' 到 '5'。對照課本範例的 hc06.write(1)，概念一樣，只是改成 BLE Notify。"
    );
  }

  // ═════════ 7. App 程式碼 1：連線 ═════════
  pres.addSection({ title: "App 程式碼" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "App 程式碼" });
    s.addText("App 程式碼 1／3｜BleLedClient.kt", { placeholder: "kicker" });
    s.addText("連線分四步，開好通知才算連上", { placeholder: "title" });
    const steps = [
      [ic.search, "掃描", "ScanFilter\n.setServiceUuid(NUS)", "只列出有 NUS 服務的裝置，10 秒自動停止"],
      [ic.plug, "連線", "connectGatt(\n  TRANSPORT_LE)", "指定走 BLE，10 秒連不上就逾時"],
      [ic.list, "找服務", "discoverServices()", "取出 RX、TX 兩個特徵，缺一個就斷開"],
      [ic.bell, "開通知", "寫入 CCCD 0x2902\nENABLE_NOTIFICATION", "成功後狀態變「已連線」"],
    ];
    const cw = 2.7, gap = 0.433, top = 1.8, ch = 3.25;
    steps.forEach(([data, head, code, desc], i) => {
      const x = 0.6 + i * (cw + gap);
      card(s, x, top, cw, ch);
      pad(s, x + 0.25, top + 0.25, 0.7, data, head);
      s.addText(`${i + 1}`, t({ x: x + cw - 0.75, y: top + 0.2, w: 0.5, h: 0.6, fontSize: 28, bold: true, color: K.line, align: "right", margin: 0 }));
      s.addText(head, t({ x: x + 0.25, y: top + 1.05, w: cw - 0.5, h: 0.45, fontSize: 20, bold: true, color: K.ink, margin: 0 }));
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.2, y: top + 1.55, w: cw - 0.4, h: 0.72, rectRadius: 0.08, fill: { color: HEX.code }, line: { color: HEX.code }, objectName: "程式片段" });
      s.addText(code, { x: x + 0.32, y: top + 1.55, w: cw - 0.6, h: 0.72, fontSize: 11, color: HEX.codeText, fontFace: MONO, margin: 0, valign: "middle", isTextBox: true });
      s.addText(desc, t({ x: x + 0.25, y: top + 2.38, w: cw - 0.5, h: 0.8, fontSize: 13, color: K.muted, margin: 0, valign: "top" }));
      if (i < steps.length - 1) s.addImage({ data: ic.arrow, x: x + cw + 0.04, y: top + ch / 2 - 0.18, w: 0.36, h: 0.36, altText: "下一步" });
    });

    const ny = 5.5;
    [
      [ic.shield, "權限", "Android 12 以上要「鄰近裝置」權限（BLUETOOTH_SCAN、BLUETOOTH_CONNECT），藍牙沒開會請使用者打開"],
      [ic.timer, "失敗處理", "任何一步失敗、逾時或藍牙被關掉，都斷開並回到「未連線」，畫面顯示原因"],
    ].forEach(([data, head, body], i) => {
      const x = 0.6 + i * 6.2;
      pad(s, x, ny + 0.05, 0.55, data, head);
      s.addText(
        [
          { text: head, options: { bold: true, fontSize: 15, color: K.ink, breakLine: true } },
          { text: body, options: { fontSize: 13, color: K.muted } },
        ],
        t({ x: x + 0.7, y: ny, w: 5.2, h: 1.1, margin: 0, valign: "top" })
      );
    });
    s.addNotes(
      "📌 關鍵字便利貼：掃描 ➔ 連線 ➔ 找服務 ➔ 開通知 ➔ 已連線\n\n" +
        "🎙️ 講稿：\n課本的 App Inventor 是用 BluetoothClient 直接連，BLE 要多幾個步驟，我們拆成四步。\n" +
        "第一步掃描，只找有 Nordic UART 服務的裝置；第二步用 connectGatt 連線，指定走 BLE；第三步找服務，拿到 RX、TX 兩個特徵；第四步寫入 CCCD 開啟通知，這一步成功才算真的連上，之後板子推的編號才收得到。\n" +
        "（補充）任何一步失敗或逾時，App 都會斷開回到未連線，並顯示原因，不會卡住。"
    );
  }

  // ═════════ 8. App 程式碼 2：按鈕＋語音 → a/b ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "App 程式碼" });
    s.addText("App 程式碼 2／3｜Protocol.kt", { placeholder: "kicker" });
    s.addText("按鈕和語音最後都變成同一個寫入：a 或 b", { placeholder: "title" });

    // 上排流程：按鈕／語音 → LedCmd → 寫入 RX
    const fy = 1.75;
    const chip = (x, y, w, h, fill, txt, color) => {
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: fill }, line: { color: fill }, objectName: "流程" });
      s.addText(txt, t({ x, y, w, h, fontSize: 15, bold: true, color, align: "center", valign: "middle", margin: 0 }));
    };
    pad(s, 0.6, fy, 0.55, ic.touch, "按鈕");
    chip(1.3, fy, 3.1, 0.55, K.card, "點大圓鈕：開↔關切換", K.ink);
    pad(s, 0.6, fy + 0.75, 0.55, ic.mic, "語音");
    chip(1.3, fy + 0.75, 3.1, 0.55, K.card, "語音辨識（zh-TW）→ 文字", K.ink);
    s.addImage({ data: ic.arrow, x: 4.55, y: fy + 0.46, w: 0.36, h: 0.36, altText: "轉換" });
    chip(5.05, fy + 0.3, 2.3, 0.7, K.deep, "LedCmd ON／OFF", K.white);
    s.addImage({ data: ic.arrow, x: 7.5, y: fy + 0.46, w: 0.36, h: 0.36, altText: "寫入" });
    chip(8.0, fy + 0.3, 1.9, 0.7, K.on, "寫入 \"a\"", K.white);
    chip(10.1, fy + 0.3, 1.9, 0.7, K.off, "寫入 \"b\"", K.white);

    const src = `fun parseVoice(text: String): LedCmd? {
    val on  = listOf("開", "开", "亮").any { it in text }
    val off = listOf("關", "关", "熄").any { it in text }
    return when {
        on && !off -> LedCmd.ON     // 送 "a"
        off && !on -> LedCmd.OFF    // 送 "b"
        else -> null                // 聽不懂：不送
    }
}`;
    codePanel(s, src, { x: 0.6, y: 3.4, w: 7.3, caption: "節錄自 Protocol.kt；只取辨識結果的第一個候選" });

    // 右：例子
    const ex = [
      ["「開燈」", "a｜開", K.on],
      ["「把燈關掉」", "b｜關", K.off],
      ["「熄燈」", "b｜關", K.off],
      ["「開關」", "不送，提示重說", K.muted],
    ];
    s.addText("聽到的話 → 送出的指令", t({ x: 8.4, y: 3.4, w: 4.3, h: 0.35, fontSize: 15, bold: true, color: K.pcb, margin: 0 }));
    ex.forEach(([heard, res, col], i) => {
      const y = 3.9 + i * 0.66;
      card(s, 8.4, y, 4.3, 0.54);
      s.addText(heard, t({ x: 8.6, y, w: 2.0, h: 0.54, fontSize: 15, color: K.ink, margin: 0, valign: "middle" }));
      s.addText(res, t({ x: 10.5, y, w: 2.05, h: 0.54, fontSize: 15, bold: true, color: col, margin: 0, valign: "middle", align: "right" }));
    });
    s.addNotes(
      "📌 關鍵字便利貼：兩種輸入 ➔ 同一個 LedCmd ➔ 寫入 a/b ➔ 兩字都有就不動\n\n" +
        "🎙️ 講稿：\n手機有兩種方式控制 LED：點大圓鈕，或用語音。兩條路最後都變成同一個 LedCmd，再寫入 a 或 b，對應課本第 19 頁和第 21 頁的積木。\n" +
        "語音的判斷在 parseVoice：有「開」或「亮」就是開，有「關」或「熄」就是關，簡體字也接受。\n" +
        "（重點）如果一句話同時有開跟關，例如「開關」，我們就不送任何指令，只提示使用者重說。寧可不動，也不要誤開誤關。"
    );
  }

  // ═════════ 9. App 程式碼 3：學號播報 ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "App 程式碼" });
    s.addText("App 程式碼 3／3｜LedViewModel.kt", { placeholder: "kicker" });
    s.addText("收到編號就查表，學號逐字唸出來", { placeholder: "title" });

    // 左：學號表
    const hdr = (txt) => ({ text: txt, options: { bold: true, color: K.white, fill: { color: K.deep }, fontFace: FONT, fontSize: 15, align: "center" } });
    const rows = [[hdr("Notify"), hdr("開關腳位"), hdr("手機唸出的學號")]];
    MEMBERS.forEach((id, i) => {
      const fill = { color: i % 2 ? K.white : K.card };
      rows.push([
        { text: `"${i + 1}"`, options: { bold: true, fontSize: 16, color: K.copper, fill, fontFace: FONT, align: "center" } },
        { text: SWITCH_PINS[i], options: { fontSize: 15, color: K.muted, fill, fontFace: FONT, align: "center" } },
        { text: id, options: { bold: true, fontSize: 17, color: K.ink, fill, fontFace: FONT, align: "center" } },
      ]);
    });
    s.addTable(rows, { x: 0.6, y: 1.75, w: 5.6, colW: [1.3, 1.6, 2.7], rowH: 0.56, border: { type: "solid", pt: 0.75, color: K.line }, valign: "middle" });
    s.addText("韌體 STUDENT_IDS 和 App Protocol.kt 用同一張表", t({ x: 0.6, y: 5.25, w: 5.6, h: 0.3, fontSize: 12, color: K.muted, margin: 0 }));

    const src = `private fun onNotify(code: Int) {
    val id = Protocol.STUDENT_IDS[code] ?: return
    _ui.update { it.copy(lastStudentId = id) }
    speak(id)
}
private fun speak(id: String) =
    tts.speak(Protocol.spaceDigits(id), QUEUE_FLUSH, …)`;
    codePanel(s, src, { x: 6.6, y: 1.75, w: 6.1, marks: { 2: 1, 3: 2, 7: 3 }, fontSize: 11.5, caption: "節錄自 LedViewModel.kt，已簡化" });
    callouts(
      s,
      [
        ["查表", "parseNotify 只接受 1 byte 的 '1'～'5'，其他直接丟掉"],
        ["顯示", "畫面的學號卡更新，可按「再唸一次」"],
        ["逐字唸", "數字間加空格「1 3 1 1 …」，TTS 不會唸成「十三億…」"],
      ],
      { x: 6.6, y: 4.6, w: 6.1, gap: 0.78 }
    );
    s.addNotes(
      "📌 關鍵字便利貼：Notify 1～5 ➔ 查學號表 ➔ 顯示 ➔ 逐字唸\n\n" +
        "🎙️ 講稿：\n這頁對應課本第 20 頁的唸學號積木。板子撥第幾個開關就送第幾號，App 收到後查左邊這張表。\n" +
        "查到學號後先顯示在畫面上，再交給 TextToSpeech 唸出來。\n" +
        "（小細節）如果直接把 1311432054 丟給 TTS，它會唸成十三億多，所以我們在數字中間加空格，讓它一個數字一個數字唸。另外課本那頁編號 4 的學號有筆誤，我們的韌體和 App 是用同一張表，不會對不上。"
    );
  }

  // ═════════ 10. App 畫面與操作 ═════════
  pres.addSection({ title: "成果" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "成果" });
    s.addText("App 操作說明", { placeholder: "kicker" });
    s.addText("打開 App 後，四步完成全部功能", { placeholder: "title" });

    const ph = await roundImg(path.join(ASSETS, "app_dark_led_on.png"), 70);
    const pH = 5.15, pW = pH * (ph.w / ph.h), pX = 1.3, pY = 1.6;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: pX - 0.08, y: pY - 0.08, w: pW + 0.16, h: pH + 0.16, rectRadius: 0.3, fill: { color: K.ink }, line: { color: K.ink }, objectName: "手機外框" });
    s.addImage({ data: ph.data, x: pX, y: pY, w: pW, h: pH, altText: "App 截圖：已連線，LED 開" });

    const steps = [
      ["掃描並連線", "按「掃描裝置」，允許「鄰近裝置」權限，點清單裡的 ESP32-S3-BLE-54"],
      ["點大圓鈕開關燈", "綠＝開、紅＝關、灰＝剛連上狀態未知；板子 LED 同步亮滅"],
      ["語音控制", "按「語音控制」，說「開」或「關」"],
      ["撥開關聽學號", "撥板子上的開關 1～5，畫面顯示學號並唸出來"],
    ];
    steps.forEach(([k, v], i) => {
      const y = 1.7 + i * 0.95;
      numPad(s, 4.6, y, 0.5, i + 1, 16);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 18, color: K.ink, breakLine: true } },
          { text: v, options: { fontSize: 14, color: K.muted } },
        ],
        t({ x: 5.3, y: y - 0.06, w: 7.4, h: 0.85, margin: 0, valign: "top" })
      );
    });
    card(s, 4.6, 5.65, 8.1, 0.95);
    s.addImage({ data: ic.warn, x: 4.85, y: 5.86, w: 0.5, h: 0.5, altText: "注意" });
    s.addText(
      [
        { text: "注意：", options: { bold: true, color: K.ink } },
        { text: "板子一次只能連一支手機。若 nRF Connect 還連著板子，要先按 DISCONNECT，App 才掃得到。", options: { color: K.ink } },
      ],
      t({ x: 5.5, y: 5.65, w: 7.05, h: 0.95, fontSize: 14, margin: 0, valign: "middle" })
    );
    s.addNotes(
      "📌 關鍵字便利貼：掃描連線 ➔ 大圓鈕 ➔ 語音 ➔ 撥開關聽學號 ➔ 先斷開 nRF\n\n" +
        "🎙️ 講稿：\n這是 App 的畫面，只有一頁，對應課本第 22 頁的操作說明。\n" +
        "第一步掃描並連線，第一次會要求鄰近裝置權限。連上後點中間的大圓鈕開關燈，顏色直接顯示目前狀態。按語音控制可以說開或關。撥板子上的開關，下面的學號卡會顯示學號並唸出來。\n" +
        "（提醒）板子同時只能接一支手機，我們之前用 nRF Connect 測試時它會自動重連，把板子佔住，所以要先斷開。"
    );
  }

  // ═════════ 11. 實作影片 ═════════
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: "成果" });
    s.addText("實作影片", { placeholder: "kicker" });
    s.addText("Demo：連線 → 按鈕 → 學號 → 語音", { placeholder: "title" });

    const cover = await sharp(photoBuf).png().toBuffer();
    const vX = 0.6, vY = 1.65, vW = 8.4, vH = 4.725;
    s.addMedia({ type: "online", link: VIDEO_EMBED, x: vX, y: vY, w: vW, h: vH, cover: "data:" + imgData(cover) });
    s.addText("點影片播放（需網路，PowerPoint 2016 以上）；無法播放時請掃右側 QR code", t({ x: vX, y: vY + vH + 0.1, w: vW, h: 0.3, fontSize: 11, color: HEX.onDarkMuted, margin: 0 }));

    const qr = await QRCode.toBuffer(VIDEO_SHORT, { margin: 1, width: 600, color: { dark: "#1C2A26", light: "#FFFFFF" } });
    const qX = 9.75, qS = 2.4;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: qX - 0.15, y: vY, w: qS + 0.3, h: qS + 0.3, rectRadius: 0.12, fill: { color: K.white }, line: { color: K.white }, objectName: "QR 底" });
    s.addImage({ data: imgData(qr), x: qX, y: vY + 0.15, w: qS, h: qS, hyperlink: { url: VIDEO_SHORT, tooltip: "在 YouTube 觀看" }, altText: "實作影片 QR code" });
    s.addText([{ text: "youtu.be/" + VIDEO_ID, options: { hyperlink: { url: VIDEO_SHORT, tooltip: "在 YouTube 觀看" }, color: K.copper, bold: true } }], t({ x: qX - 0.15, y: vY + qS + 0.4, w: qS + 0.3, h: 0.35, fontSize: 14, align: "center", margin: 0 }));

    ["連線", "按鈕開關燈", "撥開關唸學號", "語音開關燈"].forEach((k, i) => {
      const y = 5.0 + i * 0.4;
      s.addImage({ data: ic.check, x: qX - 0.1, y: y + 0.04, w: 0.28, h: 0.28, altText: "勾選" });
      s.addText(k, t({ x: qX + 0.3, y, w: 2.6, h: 0.36, fontSize: 15, color: K.white, margin: 0, valign: "middle" }));
    });
    s.addNotes(
      "📌 關鍵字便利貼：連線 ➔ 按鈕 ➔ 撥開關聽學號 ➔ 語音開、關\n\n" +
        "🎙️ 講稿：\n接下來直接看實作影片，順序跟作業要求一樣。（點影片播放）\n" +
        "先從清單選 ESP32-S3 連線；接著點圓鈕開燈關燈；再撥指撥開關，手機會唸出學號；最後對手機說「開」「關」控制 LED。\n" +
        "（若現場沒有網路：改掃右邊 QR code，或直接點連結開 YouTube）"
    );
  }

  // ═════════ 12. 問題與解法 ═════════
  pres.addSection({ title: "結語" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "結語" });
    s.addText("遇到的問題", { placeholder: "kicker" });
    s.addText("卡關的三件事，都已找到解法", { placeholder: "title" });
    const rows = [
      [ic.btOff, "傳統藍牙用不了", "ESP32-S3 不支援 HC-06 用的 SPP，課本 App 連不上", "改走 BLE Nordic UART，自寫 Kotlin App"],
      [ic.sync, "nRF Connect 搶走連線", "板子一次只接一支手機，nRF 會自動重連把板子佔住", "測 App 前先在 nRF 斷開；App 掃不到時會提示"],
      [ic.hearing, "「開關」聽不懂", "一句話同時有「開」和「關」，不知道要開還是關", "只看第一個辨識結果；兩字都有就不送指令"],
    ];
    rows.forEach(([data, head, prob, fix], i) => {
      const y = 1.75 + i * 1.6;
      card(s, 0.6, y, 6.6, 1.35);
      pad(s, 0.85, y + 0.3, 0.75, data, head);
      s.addText(
        [
          { text: head, options: { bold: true, fontSize: 18, color: K.ink, breakLine: true } },
          { text: prob, options: { fontSize: 14, color: K.muted } },
        ],
        t({ x: 1.85, y: y + 0.1, w: 5.2, h: 1.15, margin: 0, valign: "middle" })
      );
      s.addImage({ data: ic.arrow, x: 7.37, y: y + 0.47, w: 0.4, h: 0.4, altText: "解法" });
      card(s, 7.95, y, 4.75, 1.35, K.white, K.pcb);
      s.addText(
        [
          { text: "解法", options: { bold: true, fontSize: 13, color: K.pcb, breakLine: true } },
          { text: fix, options: { bold: true, fontSize: 15, color: K.ink } },
        ],
        t({ x: 8.2, y: y + 0.1, w: 4.3, h: 1.15, margin: 0, valign: "middle" })
      );
    });
    s.addNotes(
      "📌 關鍵字便利貼：藍牙規格 ➔ 連線被搶 ➔ 語意歧義\n\n" +
        "🎙️ 講稿：\n做的過程中卡過三個地方。第一個就是開場講的，傳統藍牙用不了，所以改 BLE、自己寫 App。\n" +
        "（重點，多講）第二個最常遇到：我們先用 nRF Connect 測韌體，結果 nRF 會自動重連，把板子佔住，App 就掃不到。後來規定測 App 前一定先在 nRF 斷開，App 掃不到時也會提醒。\n" +
        "第三個是語音：「開關」這個詞同時有開跟關，我們只看第一個辨識結果，兩個字都有就不動作。"
    );
  }

  // ═════════ 13. 結果與心得 ═════════
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: "結語" });
    s.addText("結果與心得", { placeholder: "kicker" });
    s.addText("15 項實機驗收全部通過", { placeholder: "title" });
    s.addText("15 / 15", t({ x: 0.6, y: 1.8, w: 5.4, h: 1.6, fontSize: 88, bold: true, color: K.copper, margin: 0, valign: "middle" }));
    s.addText("實機驗收項目通過（Zenfone 10）", t({ x: 0.6, y: 3.5, w: 5.6, h: 0.45, fontSize: 18, color: K.white, margin: 0 }));
    s.addText("建置・權限・掃描・連線・開關燈\n學號播報・語音・斷線重連・板子重開", t({ x: 0.6, y: 4.05, w: 5.6, h: 0.9, fontSize: 14, color: HEX.onDarkMuted, margin: 0, valign: "top", lineSpacingMultiple: 1.3 }));

    const lessons = [
      ["先定協定", "a／b、1～5 和學號表先定好，App 和韌體可以分開寫、分開測"],
      ["一次一個連線", "BLE 板子只接一支手機，測試工具要記得斷開"],
      ["寧可不動", "語音遇到模稜兩可的句子，不送指令比誤開好"],
    ];
    lessons.forEach(([k, v], i) => {
      const y = 1.8 + i * 1.25;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.8, y, w: 5.9, h: 1.05, rectRadius: 0.1, fill: { color: HEX.deepCard }, line: { color: HEX.deepCard }, objectName: k });
      numPad(s, 7.05, y + 0.29, 0.46, i + 1, 15);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 18, color: K.white, breakLine: true } },
          { text: v, options: { fontSize: 14, color: HEX.onDarkMuted } },
        ],
        t({ x: 7.75, y, w: 4.8, h: 1.05, margin: 0, valign: "middle" })
      );
    });
    s.addText("謝謝聆聽｜Q & A", t({ x: 0.6, y: 5.9, w: 5.4, h: 0.5, fontSize: 22, bold: true, color: K.white, margin: 0 }));
    s.addNotes(
      "📌 關鍵字便利貼：15 項全過 ➔ 先定協定 ➔ 一次一個連線 ➔ 寧可不動\n\n" +
        "🎙️ 講稿：\n最後，我們在 Zenfone 10 上跑了 15 項驗收，從建置、權限、連線、開關燈、學號播報到斷線重連、板子重開，全部通過。\n" +
        "三個心得：第一，先把協定和學號表定好，兩邊可以分開做；第二，BLE 一次只能一個連線，這個坑大家一定會遇到；第三，語音控制要想清楚聽不懂時怎麼辦。\n" +
        "以上是第 3 組的報告，謝謝大家，有問題歡迎提問。"
    );
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await pres.writeFile({ fileName: OUT });
  // 寫入主題色；同時移除 ZIP 裡的資料夾項目（OneDrive／雲端共同編輯開這類檔案常失敗）
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
