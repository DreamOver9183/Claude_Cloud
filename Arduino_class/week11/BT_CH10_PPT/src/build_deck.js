// 產生第 3 組 BT_CH10 藍牙作業簡報：node src/build_deck.js  → export/3.pptx
// 5 頁精簡版，順序對照教材 CH10 範例一：接線 → Arduino 程式碼 → App 程式碼 → 實作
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
    voiceOut: await icon(Md.MdRecordVoiceOver, ink),
    mic: await icon(Md.MdMic, ink),
    chip: await icon(Md.MdMemory, "FFFFFF"),
    check: await icon(Md.MdCheckCircle, THEME.colors.accent1),
    arrow: await icon(Md.MdArrowForward, THEME.colors.accent1),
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
  const codePanel = (s, src, { x, y, w, marks = {}, fontSize = 13, caption, lineH = LINE_H, gutter = 0.6 }) => {
    const LINE_H = lineH;
    const { runs, count } = codeRuns(src);
    const padTop = 0.25;
    const h = padTop * 2 + count * LINE_H;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: HEX.code }, line: { color: HEX.code }, objectName: "程式碼面板" });
    s.addText(runs, {
      x: x + gutter, y: y + padTop, w: w - gutter - 0.2, h: count * LINE_H,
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

  // ═════════ 1. 封面＋做法 ═════════
  pres.addSection({ title: "開場" });
  {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: "開場" });
    const cover = await sharp(photoBuf).extract({ left: 470, top: 0, width: 570, height: 720 }).jpeg({ quality: 90 }).toBuffer();
    s.addImage({ data: imgData(cover, "image/jpeg"), x: 7.4, y: 0, w: 5.933, h: 7.5, altText: "實作照片：手機 App 與 ESP32-S3 麵包板" });

    s.addText("嵌入式系統 Week 11｜CH10 藍牙", t({ x: 0.7, y: 0.7, w: 6.4, h: 0.4, fontSize: 16, color: K.copper, bold: true, margin: 0 }));
    s.addText("手機用語音與開關\n控制 LED", t({ x: 0.7, y: 1.2, w: 6.5, h: 1.9, fontSize: 44, bold: true, color: K.white, margin: 0, valign: "top", lineSpacingMultiple: 1.1 }));
    s.addText("ESP32-S3 BLE × 自寫 Android App", t({ x: 0.7, y: 3.15, w: 6.5, h: 0.45, fontSize: 20, color: HEX.onDarkMuted, margin: 0 }));
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 3.8, w: 6.3, h: 0.9, rectRadius: 0.1, fill: { color: HEX.deepCard }, line: { color: HEX.deepCard }, objectName: "做法說明" });
    s.addText(
      [
        { text: "為什麼不照課本做？", options: { bold: true, color: K.copper, breakLine: true } },
        { text: "課本用 Uno＋HC-06 傳統藍牙；ESP32-S3 只有 BLE，所以板子和 App 都改寫", options: { color: K.white } },
      ],
      t({ x: 0.9, y: 3.8, w: 6.0, h: 0.9, fontSize: 13, margin: 0, valign: "middle" })
    );
    numPad(s, 0.7, 5.0, 0.45, GROUP, 16);
    s.addText(`第 ${GROUP} 組`, t({ x: 1.3, y: 4.95, w: 3, h: 0.55, fontSize: 24, bold: true, color: K.copper, margin: 0, valign: "middle" }));
    MEMBERS.forEach((id, i) => {
      const col = i < 3 ? 0 : 1;
      const row = i < 3 ? i : i - 3;
      const x = 0.7 + col * 3.25;
      const y = 5.7 + row * 0.5;
      s.addText(id, t({ x, y, w: 1.5, h: 0.38, fontSize: 15, bold: true, color: K.white, margin: 0, valign: "middle" }));
      // 姓名欄：留給組員自行填寫
      s.addShape(pres.shapes.LINE, { x: x + 1.6, y: y + 0.32, w: 1.2, h: 0, line: { color: HEX.onDarkMuted, width: 1 } });
    });
    s.addNotes(
      "📌 關鍵字便利貼：第 3 組 ➔ 手機用按鈕、語音控制 LED ➔ 撥開關唸學號 ➔ 改用 BLE\n\n" +
        "🎙️ 講稿：\n大家好，我們是第 3 組。這次作業要讓手機連上板子，用按鈕和語音控制 LED，板子撥開關時手機要唸出學號。\n" +
        "課本範例用 Uno 加 HC-06，走傳統藍牙；我們的 ESP32-S3 只支援 BLE，所以板子程式和手機 App 都自己改寫。接下來依序講接線、Arduino 程式、App 程式，最後看影片。\n\n" +
        "（提醒：封面姓名欄請自行填上）"
    );
  }

  // ═════════ 2. 接線＋系統架構 ═════════
  pres.addSection({ title: "硬體與程式" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "硬體與程式" });
    s.addText("硬體接線與系統架構", { placeholder: "kicker" });
    s.addText("接線很簡單，手機和板子只靠兩條 BLE 通道", { placeholder: "title" });

    // 左：接線圖（向量繪製）
    const bx = 0.6, by = 1.75, bw = 2.2, bh = 4.75;
    const wire = { color: K.ink, width: 1.75 };
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: by, w: bw, h: bh, rectRadius: 0.12, fill: { color: K.deep }, line: { color: K.deep }, objectName: "ESP32-S3 開發板" });
    s.addImage({ data: ic.chip, x: bx + 0.22, y: by + 0.25, w: 0.5, h: 0.5, altText: "晶片圖示" });
    s.addText(
      [
        { text: "ESP32-S3", options: { bold: true, fontSize: 16, color: K.white, breakLine: true } },
        { text: "DevKit", options: { fontSize: 12, color: HEX.onDarkMuted } },
      ],
      t({ x: bx + 0.22, y: by + 0.8, w: 1.2, h: 0.6, margin: 0 })
    );
    const pinX = bx + bw;
    const pinLabel = (label, y) => {
      s.addText(label, t({ x: pinX - 1.05, y: y - 0.16, w: 0.95, h: 0.32, fontSize: 12, bold: true, color: K.white, align: "right", margin: 0, valign: "middle" }));
      s.addShape(pres.shapes.RECTANGLE, { x: pinX - 0.06, y: y - 0.06, w: 0.12, h: 0.12, fill: { color: K.copper }, line: { color: K.copper }, objectName: `腳位 ${label}` });
    };
    const busX = 6.85, gndY = 6.2, ly = 2.05;
    pinLabel("GPIO 13", ly);
    s.addShape(pres.shapes.LINE, { x: pinX, y: ly, w: 0.9, h: 0, line: wire });
    s.addShape(pres.shapes.RECTANGLE, { x: pinX + 0.9, y: ly - 0.14, w: 0.8, h: 0.28, fill: { color: "E8D3B0" }, line: { color: K.ink, width: 1 }, objectName: "電阻" });
    s.addText("220 Ω", t({ x: pinX + 0.8, y: ly - 0.5, w: 1.0, h: 0.3, fontSize: 12, color: K.ink, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: pinX + 1.7, y: ly, w: 0.7, h: 0, line: wire });
    s.addShape(pres.shapes.ISOSCELES_TRIANGLE, { x: pinX + 2.4, y: ly - 0.2, w: 0.4, h: 0.4, rotate: 90, fill: { color: K.on }, line: { color: K.ink, width: 1 }, objectName: "LED" });
    s.addShape(pres.shapes.LINE, { x: pinX + 2.8, y: ly - 0.2, w: 0, h: 0.4, line: { color: K.ink, width: 2 } });
    s.addText("LED", t({ x: pinX + 2.2, y: ly - 0.55, w: 0.8, h: 0.3, fontSize: 12, bold: true, color: K.on, align: "center", margin: 0 }));
    s.addShape(pres.shapes.LINE, { x: pinX + 2.8, y: ly, w: busX - (pinX + 2.8), h: 0, line: wire });
    SWITCH_PINS.forEach((p, i) => {
      const y = 3.0 + i * 0.58;
      pinLabel(p, y);
      s.addShape(pres.shapes.LINE, { x: pinX, y, w: 1.3, h: 0, line: wire });
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: pinX + 1.3, y: y - 0.17, w: 0.85, h: 0.34, rectRadius: 0.05, fill: { color: K.off }, line: { color: K.off }, objectName: `開關 ${i + 1}` });
      s.addShape(pres.shapes.RECTANGLE, { x: pinX + 1.77, y: y - 0.1, w: 0.26, h: 0.2, fill: { color: "FFFFFF" }, line: { color: "FFFFFF" }, objectName: "開關撥桿" });
      s.addText(`SW${i + 1}`, t({ x: pinX + 1.33, y: y - 0.17, w: 0.45, h: 0.34, fontSize: 10, bold: true, color: K.white, margin: 0, valign: "middle", align: "center" }));
      s.addShape(pres.shapes.LINE, { x: pinX + 2.15, y, w: busX - (pinX + 2.15), h: 0, line: wire });
      s.addText(`送 "${i + 1}"`, t({ x: pinX + 2.3, y: y - 0.3, w: 0.9, h: 0.26, fontSize: 11, color: K.pcb, margin: 0 }));
    });
    pinLabel("GND", gndY);
    s.addShape(pres.shapes.LINE, { x: busX, y: ly, w: 0, h: gndY - ly, line: wire });
    s.addShape(pres.shapes.LINE, { x: pinX, y: gndY, w: busX - pinX, h: 0, line: wire });
    s.addText("GND（共地）", t({ x: pinX + 1.5, y: gndY - 0.34, w: 1.6, h: 0.3, fontSize: 12, bold: true, color: K.ink, margin: 0 }));
    s.addText("INPUT_PULLUP：撥到 ON 接地變 LOW；沒接開關可按 BOOT 鍵測試", t({ x: bx, y: 6.6, w: 6.4, h: 0.3, fontSize: 11, color: K.muted, margin: 0 }));

    // 右：兩條 BLE 通道
    const rx = 7.45, rw = 5.25;
    card(s, rx, 1.75, rw, 1.65);
    s.addText(
      [
        { text: "手機 → 板子", options: { bold: true, color: K.ink } },
        { text: "　RX 特徵 · Write", options: { color: K.pcb } },
      ],
      t({ x: rx + 0.25, y: 1.85, w: rw - 0.5, h: 0.4, fontSize: 15, margin: 0, valign: "middle" })
    );
    [["a", "LED 開", K.on], ["b", "LED 關", K.off]].forEach(([k, v, col], i) => {
      const x = rx + 0.25 + i * 2.5;
      s.addShape(pres.shapes.OVAL, { x, y: 2.42, w: 0.78, h: 0.78, fill: { color: col }, line: { color: col }, objectName: `指令 ${k}` });
      s.addText(k, t({ x, y: 2.42, w: 0.78, h: 0.78, fontSize: 30, bold: true, color: K.white, align: "center", valign: "middle", margin: 0 }));
      s.addText(v, t({ x: x + 0.95, y: 2.42, w: 1.4, h: 0.78, fontSize: 20, bold: true, color: K.ink, valign: "middle", margin: 0 }));
    });

    card(s, rx, 3.6, rw, 2.9);
    s.addText(
      [
        { text: "板子 → 手機", options: { bold: true, color: K.ink } },
        { text: "　TX 特徵 · Notify", options: { color: K.copper } },
      ],
      t({ x: rx + 0.25, y: 3.7, w: rw - 0.5, h: 0.4, fontSize: 15, margin: 0, valign: "middle" })
    );
    s.addText("撥第 n 個開關 → 送 \"n\" → 手機唸出學號", t({ x: rx + 0.25, y: 4.1, w: rw - 0.5, h: 0.35, fontSize: 13, color: K.muted, margin: 0, valign: "middle" }));
    MEMBERS.forEach((id, i) => {
      const y = 4.55 + i * 0.37;
      numPad(s, rx + 0.3, y + 0.03, 0.3, i + 1, 11);
      s.addText(SWITCH_PINS[i], t({ x: rx + 0.8, y, w: 1.3, h: 0.36, fontSize: 13, color: K.muted, margin: 0, valign: "middle" }));
      s.addText(id, t({ x: rx + 2.2, y, w: 2.6, h: 0.36, fontSize: 15, bold: true, color: K.ink, margin: 0, valign: "middle" }));
    });
    s.addText("裝置 ESP32-S3-BLE-54｜Nordic UART Service 6E400001-…", t({ x: rx, y: 6.6, w: rw, h: 0.3, fontSize: 11, color: K.muted, margin: 0 }));
    s.addNotes(
      "📌 關鍵字便利貼：LED 接 GPIO 13 ➔ 5 個開關共地 ➔ 下行 a/b ➔ 上行 1～5 對學號\n\n" +
        "🎙️ 講稿：\n左邊是接線圖：GPIO 13 串 220 歐姆電阻接 LED；5 個指撥開關接 GPIO 4、5、6、7、15，另一端共地，程式開內部上拉，撥到 ON 就讀到 LOW。\n" +
        "右邊是手機和板子之間的兩條 BLE 通道，用的是 Nordic UART Service：手機寫入 a 開燈、b 關燈；板子撥第幾個開關就 Notify 第幾號，手機查表唸出對應學號。\n" +
        "（重點）語音辨識和唸學號都在手機端做，所以板子程式很單純。"
    );
  }

  // ═════════ 3. Arduino 程式碼 ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "硬體與程式" });
    s.addText("Arduino 程式碼｜BT_CH10.ino", { placeholder: "kicker" });
    s.addText("韌體三段：開 BLE 服務、收 a／b、送開關編號", { placeholder: "title" });
    const src = `// setup()：建立 Nordic UART 服務
pTx = svc->createCharacteristic(TX_UUID, PROPERTY_NOTIFY);
pRx = svc->createCharacteristic(RX_UUID, PROPERTY_WRITE);
pRx->setCallbacks(new MyCallbacks());
adv->addServiceUUID(SERVICE_UUID);  adv->start();

// onWrite()：手機寫入 a / b
for (char ch : c->getValue())
  if (ch == 'a' || ch == 'b') pendingLedCmd = ch;

// loop()：執行指令、掃開關
if (pendingLedCmd) setLedState(pendingLedCmd == 'a');
for (uint8_t i = 0; i < 5; i++)
  if (updateButtonPressed(extButtons[i], now))
    sendCodeToPhone(i + 1);   // Notify "1"～"5"`;
    codePanel(s, src, { x: 0.6, y: 1.75, w: 7.4, marks: { 2: 1, 3: 2, 9: 3, 14: 4 }, fontSize: 12.5, lineH: 0.26, caption: "節錄自 BT_CH10.ino，已簡化名稱、省略大寫指令與臨界區保護" });
    callouts(
      s,
      [
        ["TX 特徵：Notify", "板子主動把開關編號推給手機"],
        ["RX 特徵：Write", "手機寫入 a／b 時觸發 onWrite；廣播帶 Service UUID，App 才掃得到"],
        ["onWrite 只記指令", "回呼在 BLE 執行緒，真正切 GPIO 13 留給 loop 做"],
        ["去彈跳、只送一次", "穩定 50 ms 才算數，撥到 ON 送 1 byte 字元 '1'～'5'"],
      ],
      { x: 8.4, y: 1.85, w: 4.3, gap: 1.18 }
    );
    s.addNotes(
      "📌 關鍵字便利貼：TX Notify ➔ RX Write ➔ onWrite 記指令 ➔ loop 切燈、掃開關\n\n" +
        "🎙️ 講稿：\n課本用 SoftwareSerial 開序列埠，我們改成在 setup 開一個 BLE 服務，裡面兩個特徵：TX 設成 Notify，讓板子能主動推資料；RX 設成 Write，手機寫入時會呼叫 onWrite。\n" +
        "onWrite 跑在 BLE 的執行緒，所以只把 a 或 b 記下來，真正開關 LED 留給 loop 做。\n" +
        "loop 另外掃 5 個開關，每個都做 50 毫秒去彈跳，撥到 ON 那一下才送一次編號，對應課本的 hc06.write(1) 到 write(5)。"
    );
  }

  // ═════════ 4. App 程式碼 ═════════
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "硬體與程式" });
    s.addText("App 程式碼｜Kotlin＋Jetpack Compose", { placeholder: "kicker" });
    s.addText("App：按鈕、語音送 a／b，收到編號就唸學號", { placeholder: "title" });

    // 左：App 截圖
    const ph = await roundImg(path.join(ASSETS, "app_dark_led_on.png"), 70);
    const pH = 4.85, pW = pH * (ph.w / ph.h), pX = 0.68, pY = 1.83;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: pX - 0.08, y: pY - 0.08, w: pW + 0.16, h: pH + 0.16, rectRadius: 0.28, fill: { color: K.ink }, line: { color: K.ink }, objectName: "手機外框" });
    s.addImage({ data: ph.data, x: pX, y: pY, w: pW, h: pH, altText: "App 截圖：已連線，LED 開" });

    // 右上：連線四步
    const cx = 3.3;
    const steps = [
      ["1 掃描", "過濾 NUS UUID"],
      ["2 連線", "connectGatt(LE)"],
      ["3 找服務", "discoverServices"],
      ["4 開通知", "寫 CCCD 0x2902"],
    ];
    s.addText("連線四步（BleLedClient.kt）：第 4 步成功才算連上", t({ x: cx, y: 1.7, w: 9.4, h: 0.35, fontSize: 14, bold: true, color: K.pcb, margin: 0 }));
    const sw = 2.05, sg = 0.4;
    steps.forEach(([head, code], i) => {
      const x = cx + i * (sw + sg);
      card(s, x, 2.15, sw, 0.85);
      s.addText(
        [
          { text: head, options: { bold: true, fontSize: 15, color: K.ink, fontFace: FONT, breakLine: true } },
          { text: code, options: { fontSize: 11, color: K.muted, fontFace: MONO } },
        ],
        { x: x + 0.15, y: 2.15, w: sw - 0.25, h: 0.85, margin: 0, valign: "middle", isTextBox: true, lang: "zh-TW" }
      );
      if (i < steps.length - 1) s.addImage({ data: ic.arrow, x: x + sw + 0.07, y: 2.43, w: 0.26, h: 0.26, altText: "下一步" });
    });

    // 右下左：語音 → a/b
    const colW = 4.55, c1 = cx, c2 = cx + colW + 0.3;
    pad(s, c1, 3.3, 0.42, ic.mic, "語音");
    s.addText("語音 → a／b（Protocol.kt）", t({ x: c1 + 0.55, y: 3.3, w: colW - 0.55, h: 0.42, fontSize: 15, bold: true, color: K.ink, margin: 0, valign: "middle" }));
    const src = `val on  = "開" in t || "亮" in t
val off = "關" in t || "熄" in t
return when {
  on && !off -> LedCmd.ON    // 送 "a"
  off && !on -> LedCmd.OFF   // 送 "b"
  else -> null               // 不送
}`;
    codePanel(s, src, { x: c1, y: 3.85, w: colW, fontSize: 12, lineH: 0.26, gutter: 0.25 });
    s.addText("「開關」兩字都有就不送；按鈕也走同一個 LedCmd", t({ x: c1, y: 6.27, w: colW, h: 0.35, fontSize: 12, color: K.muted, margin: 0, valign: "top" }));

    // 右下右：Notify → 學號
    pad(s, c2, 3.3, 0.42, ic.voiceOut, "學號");
    s.addText("Notify → 唸學號（LedViewModel.kt）", t({ x: c2 + 0.55, y: 3.3, w: colW - 0.55, h: 0.42, fontSize: 15, bold: true, color: K.ink, margin: 0, valign: "middle" }));
    const flow = [
      ["收到 \"3\"", "parseNotify 只收 '1'～'5'"],
      ["查學號表", "第 3 號 → 1311432021"],
      ["TTS 逐字唸", "「1 3 1 1 4 3 2 0 2 1」"],
    ];
    flow.forEach(([k, v], i) => {
      const y = 3.85 + i * 0.73;
      card(s, c2, y, colW, 0.6);
      numPad(s, c2 + 0.15, y + 0.14, 0.32, i + 1, 11);
      s.addText(k, t({ x: c2 + 0.6, y, w: 1.35, h: 0.6, fontSize: 14, bold: true, color: K.ink, margin: 0, valign: "middle" }));
      s.addText(v, t({ x: c2 + 1.95, y, w: colW - 2.05, h: 0.6, fontSize: 12, color: K.muted, margin: 0, valign: "middle" }));
    });
    s.addText("數字間加空格，TTS 才不會唸成「十三億…」", t({ x: c2, y: 6.27, w: colW, h: 0.35, fontSize: 12, color: K.muted, margin: 0, valign: "top" }));
    s.addNotes(
      "📌 關鍵字便利貼：連線四步 ➔ 語音／按鈕變 a、b ➔ Notify 查表 ➔ TTS 逐字唸\n\n" +
        "🎙️ 講稿：\n左邊是 App 畫面，只有一頁：上面連線狀態、中間大圓鈕開關燈、下面語音和學號卡。\n" +
        "連線分四步：掃描時只找有 Nordic UART 服務的裝置、connectGatt 連線、找出 RX 和 TX 特徵，最後寫 CCCD 開啟通知，這步成功才算連上。\n" +
        "控制部分：按鈕和語音最後都變成同一個指令，寫入 a 或 b。語音有「開」就開、有「關」就關，兩個字都有，像「開關」，就不送，避免誤動作。\n" +
        "學號部分：收到板子送來的編號就查表，在數字中間加空格再交給 TTS，所以會一個數字一個數字唸。"
    );
  }

  // ═════════ 5. 實作影片＋結果 ═════════
  pres.addSection({ title: "成果" });
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: "成果" });
    s.addText("實作影片與結果", { placeholder: "kicker" });
    s.addText("四項功能都做到，15 項實機驗收全部通過", { placeholder: "title" });

    const cover = await sharp(photoBuf).png().toBuffer();
    const vX = 0.6, vY = 1.7, vW = 7.6, vH = 4.275;
    s.addMedia({ type: "online", link: VIDEO_EMBED, x: vX, y: vY, w: vW, h: vH, cover: "data:" + imgData(cover) });
    s.addText("影片順序：連線 → 按鈕開關燈 → 撥開關唸學號 → 語音開關燈", t({ x: vX, y: vY + vH + 0.12, w: vW, h: 0.32, fontSize: 13, color: K.white, margin: 0 }));
    s.addText("點影片播放（需網路，PowerPoint 2016 以上）；無法播放時請掃 QR code", t({ x: vX, y: vY + vH + 0.45, w: vW, h: 0.3, fontSize: 11, color: HEX.onDarkMuted, margin: 0 }));

    const rx = 8.65, rw = 4.05;
    s.addText("15 / 15", t({ x: rx, y: 1.6, w: rw, h: 0.85, fontSize: 54, bold: true, color: K.copper, margin: 0, valign: "middle" }));
    s.addText("實機驗收通過（Zenfone 10）", t({ x: rx, y: 2.45, w: rw, h: 0.35, fontSize: 14, color: K.white, margin: 0 }));
    s.addText("解決的問題", t({ x: rx, y: 3.0, w: rw, h: 0.35, fontSize: 14, bold: true, color: K.copper, margin: 0 }));
    [
      ["沒有傳統藍牙", "改 BLE＋自寫 App"],
      ["nRF 佔住連線", "測 App 前先斷開"],
      ["「開關」歧義", "兩字都有就不送"],
    ].forEach(([k, v], i) => {
      const y = 3.42 + i * 0.52;
      s.addImage({ data: ic.check, x: rx, y: y + 0.08, w: 0.28, h: 0.28, altText: "已解決" });
      s.addText(
        [
          { text: k, options: { bold: true, color: K.white } },
          { text: ` → ${v}`, options: { color: HEX.onDarkMuted } },
        ],
        t({ x: rx + 0.4, y, w: rw - 0.4, h: 0.44, fontSize: 13, margin: 0, valign: "middle" })
      );
    });

    const qr = await QRCode.toBuffer(VIDEO_SHORT, { margin: 1, width: 400, color: { dark: "#1C2A26", light: "#FFFFFF" } });
    const qS = 1.2, qY = 5.25;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: rx, y: qY, w: qS + 0.16, h: qS + 0.16, rectRadius: 0.08, fill: { color: K.white }, line: { color: K.white }, objectName: "QR 底" });
    s.addImage({ data: imgData(qr), x: rx + 0.08, y: qY + 0.08, w: qS, h: qS, hyperlink: { url: VIDEO_SHORT, tooltip: "在 YouTube 觀看" }, altText: "實作影片 QR code" });
    s.addText(
      [
        { text: "youtu.be/" + VIDEO_ID, options: { hyperlink: { url: VIDEO_SHORT, tooltip: "在 YouTube 觀看" }, color: K.copper, bold: true, fontSize: 12, breakLine: true } },
        { text: "謝謝聆聽｜Q & A", options: { color: K.white, bold: true, fontSize: 18 } },
      ],
      t({ x: rx + qS + 0.35, y: qY, w: rw - qS - 0.35, h: qS + 0.16, margin: 0, valign: "middle", paraSpaceAfter: 6 })
    );
    s.addNotes(
      "📌 關鍵字便利貼：看影片 ➔ 15 項全過 ➔ 三個問題 ➔ Q&A\n\n" +
        "🎙️ 講稿：\n直接看實作影片，順序跟作業要求一樣：連線、按鈕開關燈、撥開關唸學號、語音開關燈。（點影片播放）\n" +
        "我們在 Zenfone 10 上跑了 15 項驗收，全部通過。過程中卡過三件事：ESP32-S3 沒有傳統藍牙，所以改 BLE、自己寫 App；用 nRF Connect 測試時它會佔住連線，測 App 前要先斷開；語音聽到「開關」這種兩個字都有的話，我們選擇不送指令。\n" +
        "以上是第 3 組的報告，謝謝大家，有問題歡迎提問。\n（若現場沒有網路：改掃 QR code）"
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
