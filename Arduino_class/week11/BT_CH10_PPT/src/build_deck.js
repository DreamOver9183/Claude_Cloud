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
  // 同 CONTENT，但沒有標題版面配置區（「裝置溝通」頁用自訂位置的文字方塊當標題）
  pres.defineSlideMaster({
    title: "CONTENT_PLAIN",
    background: { color: C.white },
    objects: footer(C.muted),
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.muted, fontFace: FONT, align: "right" },
  });
  pres.defineSlideMaster({
    title: "DARK",
    background: { color: C.deep },
    objects: [...footer(C.onDarkMuted), titlePh(C.onDark)],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.onDarkMuted, fontFace: FONT, align: "right" },
  });

  const ic = {
    phone: await icon(Md.MdSmartphone, C.white),
    chip: await icon(Md.MdMemory, C.white),
    bt: await icon(Md.MdBluetooth, C.teal),
    bulb: await icon(Md.MdLightbulb, C.ink),
    toggle: await icon(Md.MdToggleOn, C.ink),
    boot: await icon(Md.MdRadioButtonChecked, C.ink),
    check: await icon(Md.MdCheckCircle, C.amber),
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
    s.addText("嵌入式系統 Week 11｜CH10 藍牙", t({ x: 0.95, y: 2.088, w: 7, h: 0.4, fontSize: 16, color: C.amber, bold: true, margin: 0 }));
    s.addText("手機用語音與按鈕\n控制 LED", t({ x: 0.95, y: 3.2, w: 7.2, h: 2.3, fontSize: 54, bold: true, color: C.onDark, margin: 0, valign: "top", lineSpacingMultiple: 1.1 }));

    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.5, y: 1.2, w: 4.1, h: 5.0, rectRadius: 0.15, fill: { color: C.deepCard }, line: { color: C.deepCard } });
    s.addText("組員", t({ x: 8.9, y: 1.5, w: 3.3, h: 0.45, fontSize: 18, bold: true, color: C.amber, margin: 0 }));
    s.addText(`第 ${GROUP} 組`, t({ x: 11.1, y: 1.473, w: 3, h: 0.6, fontSize: 28, bold: true, color: C.amber, margin: 0, valign: "middle" }));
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

  // ───────── 2. 系統架構 ─────────
  pres.addSection({ title: "系統設計" });
  {
    const s = pres.addSlide({ masterName: "CONTENT_PLAIN", sectionTitle: "系統設計" });
    s.addText("裝置溝通", t({ x: 0.6, y: 0.466, w: 1.885, h: 0.606, fontSize: 30, bold: true, color: C.deep }));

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
    s.addImage({ data: ic.bt, x: (x1 + x2) / 2 - 0.3, y: 3.25, w: 0.6, h: 0.6, altText: "藍牙圖示" });
    s.addShape(pres.shapes.LINE, { x: x1 + 0.15, y: 4.75, w: x2 - x1 - 0.3, h: 0, line: { color: C.amber, width: 3, beginArrowType: "triangle" } });
    s.addText("板子 Notify TX：1～5", t({ x: x1, y: 4.9, w: x2 - x1, h: 0.45, fontSize: 18, bold: true, color: C.ink, align: "center", margin: 0 }));

    s.addNotes(
      "📌 關鍵字便利貼：App ➔ 兩條通道（下行 a/b、上行 1～5）➔ ESP32-S3\n\n" +
        "🎙️ 講稿：\n整個系統只有兩個角色：左邊手機 App、右邊 ESP32-S3，中間只靠兩條 BLE 通道。\n" +
        "上面這條是手機往板子送，只會送 a 或 b，就是開燈、關燈。下面這條是板子往手機送，用 Notify 主動推 1 到 5 的編號。\n" +
        "（重點）語音辨識跟唸學號都在手機端做，板子只負責收指令跟回報編號，所以韌體可以很單純。"
    );
  }

  // ───────── 3. 通訊協定 ─────────
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "系統設計" });
    s.addText("指令", { placeholder: "title" });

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

  // ───────── 4. 硬體電路圖 ─────────
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "系統設計" });
    s.addText("線路圖", { placeholder: "title" });

    // 手繪電路圖，依原圖長寬比置中放在左側
    const drawing = path.join(ASSETS, "circuit_hand.png");
    const meta = await sharp(drawing).metadata();
    const cW = 8.3, cH = cW * (meta.height / meta.width);
    s.addImage({ path: drawing, x: 0.6, y: 1.55 + (4.9 - cH) / 2, w: cW, h: cH, altText: "手繪電路圖：GPIO 13 經 1 kΩ 電阻接 LED 到 GND；GPIO 4、5、6、7、15 各經一路開關 SW1～5 接到 GND" });

    const items = [
      [ic.bulb, "輸出｜LED", "GPIO 13 送高電位\n就點亮"],
      [ic.toggle, "輸入｜指撥開關", "內部上拉，撥 ON＝LOW\n50 ms 去彈跳"],
      [ic.boot, "BOOT 鍵", "板載按鍵（GPIO 0）\n每按一次依序送 1→5"],
    ];
    items.forEach(([data, k, v], i) => {
      const y = 1.75 + i * 1.6;
      dot(s, 9.15, y, 0.6, data, k);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 17, color: C.ink, breakLine: true } },
          { text: v, options: { fontSize: 13, color: C.muted } },
        ],
        t({ x: 9.9, y: y - 0.1, w: 2.95, h: 1.25, margin: 0, valign: "top", paraSpaceAfter: 2 })
      );
    });
    s.addNotes(
      "📌 關鍵字便利貼：LED 一路輸出 ➔ 開關五路輸入 ➔ 全部共地 ➔ BOOT 鍵備援\n\n" +
        "🎙️ 講稿：\n先看電路圖，分成輸出和輸入。（指右下那一路）輸出是 GPIO 13，串一顆 1 kΩ 限流電阻接 LED，再回到地。\n" +
        "（指左邊五路）輸入是五個指撥開關，一端接 GPIO 4、5、6、7、15，另一端全部接到同一個地。程式開內部上拉，所以不用外接電阻，撥到 ON 就讀到 LOW，再加 50 毫秒去彈跳。\n" +
        "（補充）腳位有刻意避開 ESP32-S3 的開機腳跟 USB 腳。沒接開關的時候，按板子上的 BOOT 鍵也能輪流送 1 到 5。"
    );
  }

  // ───────── 5. 實物照片 ─────────
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "系統設計" });
    s.addText("實作", { placeholder: "title" });

    // 裁掉鍵盤、滑鼠等背景；sharp 重新編碼時不保留照片的 EXIF 資訊
    const CROP = { left: 758, top: 614, width: 2765, height: 2048 };
    const photo = await sharp(path.join(ASSETS, "hardware.jpg")).extract(CROP).resize({ width: 1800 }).jpeg({ quality: 88 }).toBuffer();
    const pX = 0.6, pY = 1.45, pH = 5.3, pW = pH * (CROP.width / CROP.height);
    s.addImage({ data: imgData(photo, "image/jpeg"), x: pX, y: pY, w: pW, h: pH, altText: "實物照片：ESP32-S3 插在端子擴充板上，左下是紅色指撥開關，右側是電阻和綠色 LED" });

    // 標號位置：照片內的相對座標（0～1）
    const marks = [
      [0.5, 0.57, "ESP32-S3 開發板"],
      [0.055, 0.73, "指撥開關"],
      [0.69, 0.33, "限流電阻", "1 kΩ"],
      [0.775, 0.555, "綠色 LED"],
    ];
    const lx = pX + pW + 0.45;
    marks.forEach(([fx, fy, k, v], i) => {
      const d = 0.46;
      s.addShape(pres.shapes.OVAL, { x: pX + fx * pW - d / 2, y: pY + fy * pH - d / 2, w: d, h: d, fill: { color: C.amber }, line: { color: C.ink, width: 1.5 } });
      s.addText(String(i + 1), t({ x: pX + fx * pW - d / 2, y: pY + fy * pH - d / 2, w: d, h: d, fontSize: 16, bold: true, color: C.ink, align: "center", valign: "middle", margin: 0 }));
      const y = 1.75 + i * 1.25;
      numDot(s, lx, y + 0.14, 0.54, i + 1);
      s.addText(
        [
          { text: k, options: { bold: true, fontSize: 19, color: C.ink, breakLine: Boolean(v) } },
          ...(v ? [{ text: v, options: { fontSize: 14, color: C.muted } }] : []),
        ],
        t({ x: lx + 0.75, y, w: W - 0.5 - (lx + 0.75), h: 0.82, margin: 0, valign: "middle" })
      );
    });
    s.addNotes(
      "📌 關鍵字便利貼：開發板 ➔ 指撥開關 ➔ 電阻 ➔ LED\n\n" +
        "🎙️ 講稿：\n這是我們實際接好的板子，照編號看。一號是 ESP32-S3，插在端子擴充板上。二號是左下紅色的指撥開關，一共八位，我們用其中五位。\n" +
        "（指右邊）三號跟四號就是剛剛電路圖右下那一路：一顆 1 kΩ 的電阻，加上綠色 LED。"
    );
  }

  // ───────── 6. App 畫面 ─────────
  pres.addSection({ title: "成果展示" });
  {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "成果展示" });
    s.addText("APP畫面", { placeholder: "title" });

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
