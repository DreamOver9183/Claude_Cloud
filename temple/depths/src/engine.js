/* 古廟地宮迴廊：規則引擎。
 * 試玩頁（建置時內嵌）、命令列驗證程式與關卡搜尋都用這一份，規則只寫一次。
 *
 * 座標：欄 A–I（左到右），排 1–9（下到上）。入口在起點格下方，出口在終點格上方。
 * 每一步的結算順序：
 *   ① 你踩上相鄰的一格（踩到機關石板就立刻翻轉全場石柱）
 *   ② 所有石像同時做下一個動作
 *   ③ 你的格子被打到，或行者走進你的格子，就失敗
 *   ④ 千里眼檢查你是否站在牠的視線上；是的話，下一步牠射穿整條視線
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TempleEngine = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const COLS = "ABCDEFGHI";
  const DIRS = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
  const ORDER = ["N", "E", "S", "W"];
  const OPP = { N: "S", S: "N", E: "W", W: "E" };
  const MAXPIPS = { lion: 2, archer: 3 };
  const FIXED_KINDS = ["guard", "lion", "archer", "eye", "stone"];
  const KINDS = ["guard", "lion", "archer", "eye", "monk"];
  const ENTRANCE = -1;
  const EXIT = -2;

  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const mod = (a, n) => ((a % n) + n) % n;

  /* ---------- 關卡編譯 ---------- */

  function compile(spec) {
    const W = spec.w, H = spec.h, N = W * H;
    const idx = (k) => {
      const c = COLS.indexOf(k[0]), r = +k.slice(1) - 1;
      if (c < 0 || c >= W || !(r >= 0 && r < H)) throw new Error("格子超出地圖：" + k);
      return r * W + c;
    };
    const key = (i) => (i === EXIT ? "出口" : i === ENTRANCE ? "入口" : COLS[i % W] + (Math.floor(i / W) + 1));
    const xy = (i) => [i % W, Math.floor(i / W)];
    const at = (x, y) => (x >= 0 && x < W && y >= 0 && y < H ? y * W + x : -1);
    const L = {
      spec, W, H, N, idx, key, xy, at,
      hole: new Uint8Array(N),
      fixed: new Int16Array(N).fill(-1),
      plate: new Uint8Array(N),
      pillar: new Int8Array(N).fill(-1), // -1 沒有石柱；0 一開始降下；1 一開始升起
      statues: [], monks: [], eyes: [],
      shadow: !!spec.shadow,
      start: idx(spec.start), exit: idx(spec.exit),
      P: 1,
    };
    for (const k of spec.holes || []) L.hole[idx(k)] = 1;
    for (const k of spec.plates || []) L.plate[idx(k)] = 1;
    for (const p of spec.pillars || []) L.pillar[idx(p.at)] = p.up ? 1 : 0;
    L.hasGates = (spec.plates || []).length > 0 && (spec.pillars || []).length > 0;

    (spec.statues || []).forEach((s0, i) => {
      const s = Object.assign({}, s0, { i, cell: idx(s0.at), phase: s0.phase || 0 });
      if (s.kind === "monk") {
        const a = idx(s.track[0]), b = idx(s.track[1]);
        const [ax, ay] = xy(a), [bx, by] = xy(b);
        if (ax !== bx && ay !== by) throw new Error(s.name + " 的路線必須是直線");
        const n = Math.abs(bx - ax) + Math.abs(by - ay) + 1;
        const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
        s.cells = [];
        for (let j = 0; j < n; j++) s.cells.push(at(ax + sx * j, ay + sy * j));
        s.fwd = Object.keys(DIRS).find((d) => DIRS[d][0] === sx && DIRS[d][1] === sy);
        s.back = OPP[s.fwd];
        s.per = 2 * (n - 1);
        const j = s.cells.indexOf(s.cell);
        if (j < 0) throw new Error(s.name + " 不在自己的路線上");
        if (s.dir === s.fwd && j < n - 1) s.phi = j;
        else if (s.dir === s.back && j > 0) s.phi = s.per - j;
        else throw new Error(s.name + " 的行進方向不對");
        L.monks.push(s);
        L.P = lcm(L.P, s.per);
      } else {
        if (!FIXED_KINDS.includes(s.kind)) throw new Error("不認得的石像：" + s.kind);
        L.fixed[s.cell] = i;
        if (s.kind === "guard") L.P = lcm(L.P, 8);
        if (s.kind === "lion") L.P = lcm(L.P, 3);
        if (s.kind === "archer") L.P = lcm(L.P, 4);
        if (s.kind === "eye") L.eyes.push(s);
      }
      L.statues.push(s);
    });
    return L;
  }

  /* ---------- 石像在第 t 步之後的狀態（t = 已經做完的動作數） ---------- */

  const turnsDone = (s, t) => Math.floor((s.phase + t) / 2) - Math.floor(s.phase / 2);
  const facing = (s, t) => (s.kind === "guard" ? ORDER[(ORDER.indexOf(s.dir) + turnsDone(s, t)) % 4] : s.dir);
  const guardAttacksNext = (s, t) => (s.phase + t) % 2 === 0;
  const pips = (s, t) => (s.phase + t) % (MAXPIPS[s.kind] + 1);
  function monkIndex(s, t) {
    const k = mod(s.phi + t, s.per), n = s.cells.length;
    return k <= n - 1 ? k : s.per - k;
  }
  const monkCell = (s, t) => s.cells[monkIndex(s, t)];
  const monkNextDir = (s, t) => (mod(s.phi + t, s.per) < s.cells.length - 1 ? s.fwd : s.back);

  const raised = (L, i, g) => L.pillar[i] >= 0 && (L.pillar[i] ^ g) === 1;

  // 從石像往 dir 一直延伸到牆、固定石像或升起的石柱為止（深淵、行者、影子都擋不住）
  function line(L, from, dir, g) {
    const out = [];
    const [dx, dy] = DIRS[dir];
    let [x, y] = L.xy(from);
    for (;;) {
      x += dx; y += dy;
      const i = L.at(x, y);
      if (i < 0 || L.fixed[i] >= 0 || raised(L, i, g)) break;
      out.push(i);
    }
    return out;
  }

  const sees = (L, e, pos, g) => pos >= 0 && line(L, e.cell, e.dir, g).includes(pos);

  /* 第 t 步（t >= 1）石像 s 的動作。ctx = { g: 這一步的石柱狀態, locked: 每座千里眼是否鎖定 } */
  function action(L, s, t, ctx) {
    const [x, y] = L.xy(s.cell);
    if (s.kind === "guard") {
      if (guardAttacksNext(s, t - 1)) {
        const d = facing(s, t - 1), [dx, dy] = DIRS[d], tgt = L.at(x + dx, y + dy);
        return { kind: "attack", dir: d, target: tgt, cells: tgt >= 0 ? [tgt] : [] };
      }
      return { kind: "turn", dir: facing(s, t), cells: [] };
    }
    if (s.kind === "lion" || s.kind === "archer") {
      const max = MAXPIPS[s.kind], before = (s.phase + t - 1) % (max + 1);
      if (before < max) return { kind: "charge", pips: before + 1, max, cells: [] };
      if (s.kind === "archer") return { kind: "shoot", cells: line(L, s.cell, s.dir, ctx.g) };
      const [dx, dy] = DIRS[s.dir], fx = x + dx, fy = y + dy, px = dy, py = -dx;
      const cells = [[fx + px, fy + py], [fx, fy], [fx - px, fy - py]].map(([a, b]) => L.at(a, b)).filter((i) => i >= 0);
      return { kind: "sweep", cells };
    }
    if (s.kind === "stone") return { kind: "idle", cells: [] };
    if (s.kind === "eye") {
      const k = L.eyes.indexOf(s);
      if (ctx.locked && ctx.locked[k]) return { kind: "gaze", cells: line(L, s.cell, s.dir, ctx.g) };
      return { kind: "watch", cells: [] };
    }
    // 行者：沿路線走一格，走進的那一格算被打到
    const to = monkCell(s, t);
    return { kind: "walk", dir: monkNextDir(s, t - 1), from: monkCell(s, t - 1), to, cells: [to] };
  }

  function hitsAt(L, t, ctx) {
    const m = new Map();
    if (t < 1) return m;
    for (const s of L.statues) {
      for (const c of action(L, s, t, ctx).cells) {
        if (!m.has(c)) m.set(c, []);
        m.get(c).push(s);
      }
    }
    return m;
  }

  /* ---------- 移動 ---------- */

  // 在第 t 步結束時（還沒走第 t+1 步）能不能踩 i
  function free(L, i, t, g, prev) {
    if (i < 0 || L.hole[i] || L.fixed[i] >= 0 || raised(L, i, g)) return false;
    if (L.shadow && i === prev) return false;
    for (const m of L.monks) if (monkCell(m, t) === i) return false;
    return true;
  }

  function neighbors(L, i) {
    const [x, y] = L.xy(i), out = [];
    for (const d of ORDER) {
      const n = L.at(x + DIRS[d][0], y + DIRS[d][1]);
      if (n >= 0) out.push(n);
    }
    return out;
  }

  // st = { t, pos, prev, g }；pos = ENTRANCE 表示還在入口
  function moves(L, st) {
    if (st.pos === EXIT) return [];
    if (st.pos === ENTRANCE) return free(L, L.start, 0, st.g, ENTRANCE) ? [L.start] : [];
    const out = neighbors(L, st.pos).filter((n) => free(L, n, st.t, st.g, st.prev));
    if (st.pos === L.exit) out.push(EXIT);
    return out;
  }

  const lockedFor = (L, st) => L.eyes.map((e) => sees(L, e, st.pos, st.g));

  function step(L, st, to) {
    const t = st.t + 1;
    if (to === EXIT) return { state: { t, pos: EXIT, prev: st.pos, g: st.g }, hits: new Map(), hit: false, ctx: null };
    const g = st.g ^ L.plate[to];
    const ctx = { g, locked: lockedFor(L, st) };
    const hits = hitsAt(L, t, ctx);
    const by = hits.get(to) || null;
    return { state: { t, pos: to, prev: st.pos, g }, hits, hit: !!by, by, ctx };
  }

  const initial = () => ({ t: 0, pos: ENTRANCE, prev: ENTRANCE, g: 0 });

  // 照路線走一遍，回傳每一步的畫面資料（frames[0] 是還在入口）
  function simulate(L, path) {
    let st = initial();
    const frames = [{ state: st, hits: new Map(), hit: false, ctx: null }];
    for (const to of path) {
      const ok = moves(L, st).includes(to);
      const r = step(L, st, to);
      r.illegal = !ok;
      frames.push(r);
      st = r.state;
      if (r.hit || !ok) break;
    }
    return frames;
  }

  /* ---------- 窮舉求解 ---------- */

  // 預先算好「第 tm 步、石柱狀態 g、千里眼鎖定組合 mask」時每一格會不會被打
  function hitTable(L) {
    const E = L.eyes.length, tab = [];
    for (let tm = 0; tm < L.P; tm++) {
      const t = tm === 0 ? L.P : tm;
      tab.push([0, 1].map((g) => {
        const rows = [];
        for (let mask = 0; mask < 1 << E; mask++) {
          const locked = L.eyes.map((_, k) => !!(mask >> k & 1));
          const arr = new Uint8Array(L.N);
          for (const c of hitsAt(L, t, { g, locked }).keys()) arr[c] = 1;
          rows.push(arr);
        }
        return rows;
      }));
    }
    return tab;
  }

  /* 回傳 { best, count, paths, states }
   *   best  最少步數（含走出出口那一步），無解為 null
   *   count 最短路線的數量
   *   paths 前幾條最短路線（格子代號陣列，最後是 "出口"） */
  function solve(L, opts) {
    const maxPaths = (opts && opts.maxPaths) || 12;
    const P = L.P, N = L.N, E = L.eyes.length;
    const usePrev = L.shadow || E > 0;
    const tab = hitTable(L);
    const sight = [0, 1].map((g) => L.eyes.map((e) => {
      const a = new Uint8Array(N);
      for (const c of line(L, e.cell, e.dir, g)) a[c] = 1;
      return a;
    }));
    const pcode = (pos, prev) => {
      if (!usePrev || prev < 0) return 4;
      const [x, y] = L.xy(pos), [px, py] = L.xy(prev);
      return ORDER.findIndex((d) => DIRS[d][0] === px - x && DIRS[d][1] === py - y);
    };
    const enc = (pos, prev, tm, g) => ((pos * 5 + pcode(pos, prev)) * P + tm) * 2 + g;
    const seen = new Map(); // key -> { pos, prev, g, t, ways, preds }

    if (!free(L, L.start, 0, 0, ENTRANCE)) return { best: null, count: 0, paths: [], states: 0 };
    const g0 = L.plate[L.start];
    if (tab[1 % P][g0][0][L.start]) return { best: null, count: 0, paths: [], states: 0 };
    const k0 = enc(L.start, ENTRANCE, 1 % P, g0);
    seen.set(k0, { pos: L.start, prev: ENTRANCE, g: g0, t: 1, ways: 1, preds: [] });
    let frontier = [k0], t = 1, ends = [];
    const nb = [];
    for (let i = 0; i < N; i++) nb.push(neighbors(L, i));

    while (frontier.length) {
      ends = frontier.filter((k) => seen.get(k).pos === L.exit);
      if (ends.length) break;
      const next = [];
      const tm1 = (t + 1) % P;
      for (const k of frontier) {
        const s = seen.get(k);
        let mask = 0;
        if (E) { const pg = s.g; for (let e = 0; e < E; e++) if (sight[pg][e][s.pos]) mask |= 1 << e; }
        for (const n of nb[s.pos]) {
          if (!free(L, n, t, s.g, usePrev ? s.prev : ENTRANCE)) continue;
          const g = s.g ^ L.plate[n];
          if (tab[tm1][g][mask][n]) continue;
          const nk = enc(n, s.pos, tm1, g);
          const o = seen.get(nk);
          if (!o) {
            seen.set(nk, { pos: n, prev: s.pos, g, t: t + 1, ways: s.ways, preds: [k] });
            next.push(nk);
          } else if (o.t === t + 1) {
            o.ways += s.ways;
            o.preds.push(k);
          }
        }
      }
      frontier = next;
      t += 1;
    }
    if (!ends.length) return { best: null, count: 0, paths: [], states: seen.size };

    const paths = [];
    const walk = (k, acc) => {
      if (paths.length >= maxPaths) return;
      const s = seen.get(k), here = [L.key(s.pos)].concat(acc);
      if (!s.preds.length) { paths.push(here.concat(["出口"])); return; }
      for (const p of s.preds) walk(p, here);
    };
    for (const k of ends) walk(k, []);
    const count = ends.reduce((a, k) => a + seen.get(k).ways, 0);
    return { best: t + 1, count, paths, states: seen.size };
  }

  // 沒有任何石像、石柱全降下時的最短距離（衡量「被迫拖延」了幾步）
  function bareDistance(L) {
    const dist = new Map([[L.start, 1]]), q = [L.start];
    while (q.length) {
      const c = q.shift();
      if (c === L.exit) return dist.get(c) + 1;
      for (const n of neighbors(L, c)) {
        if (L.hole[n] || L.fixed[n] >= 0 || L.pillar[n] === 1 || dist.has(n)) continue;
        dist.set(n, dist.get(c) + 1);
        q.push(n);
      }
    }
    return null;
  }

  // 把第 i 座石像換成不會動的石塊（行者則直接拿掉）後重解：看每座石像擋掉了什麼
  function without(spec, i) {
    const statues = spec.statues.map((s, j) => (j !== i ? s : s.kind === "monk" ? null : { kind: "stone", name: "石塊", at: s.at }));
    return Object.assign({}, spec, { statues: statues.filter(Boolean) });
  }

  /* ---------- 檢查自訂地圖 ---------- */

  function validate(spec) {
    const errs = [];
    if (!(spec.w >= 3 && spec.w <= 9 && spec.h >= 3 && spec.h <= 9)) errs.push("地圖大小要在 3×3 到 9×9 之間。");
    let L;
    try { L = compile(spec); } catch (e) { return errs.concat([e.message]); }
    const [, sy] = L.xy(L.start), [, ey] = L.xy(L.exit);
    if (sy !== 0) errs.push("起點要在最下排。");
    if (ey !== L.H - 1) errs.push("終點要在最上排。");
    const used = new Map();
    const claim = (i, what) => {
      if (used.has(i)) errs.push(L.key(i) + " 同時放了" + used.get(i) + "和" + what + "。");
      else used.set(i, what);
    };
    for (const s of L.statues) if (s.kind !== "monk") claim(s.cell, s.name);
    for (let i = 0; i < L.N; i++) {
      if (L.hole[i]) claim(i, "深淵");
      if (L.plate[i]) claim(i, "機關石板");
      if (L.pillar[i] >= 0) claim(i, "石柱");
    }
    for (const m of L.monks) for (const c of m.cells) {
      if (used.has(c)) errs.push(m.name + " 的路線經過 " + L.key(c) + "（" + used.get(c) + "）。");
    }
    for (let a = 0; a < L.monks.length; a++) for (let b = a + 1; b < L.monks.length; b++) {
      if (L.monks[a].cells.some((c) => L.monks[b].cells.includes(c))) errs.push(L.monks[a].name + " 和 " + L.monks[b].name + " 的路線重疊。");
    }
    for (const [i, what] of [[L.start, "起點"], [L.exit, "終點"]]) {
      if (L.hole[i] || L.fixed[i] >= 0 || L.pillar[i] >= 0) errs.push(what + " " + L.key(i) + " 不能放深淵、石像或石柱。");
    }
    return errs;
  }

  /* ---------- 地圖代碼（只用英數字和連字號，可放進網址 #map-…） ----------
   * 第一段：寬、高、起點欄、終點欄、影子(0/1)，例如 68CD1
   * 之後每段一種東西：x 深淵、p 機關石板、u 升起的石柱、d 降下的石柱（後面接格子代號）
   *   g 刀衛、l 石獅、a 弓手：格子 + 面向 + 初始狀態，例如 gB7N1
   *   e 千里眼：格子 + 面向；m 石僧：路線起點 + 路線終點 + 目前位置 + 行進方向 */
  const KIND_CODE = { guard: "g", lion: "l", archer: "a", eye: "e", monk: "m" };
  const CODE_KIND = { g: "guard", l: "lion", a: "archer", e: "eye", m: "monk" };
  const KIND_NAME = { guard: "刀衛", lion: "石獅", archer: "弓手", eye: "千里眼", monk: "石僧", stone: "石塊" };
  const TAGS = "甲乙丙丁戊己庚辛壬癸";

  function encode(spec) {
    const parts = ["" + spec.w + spec.h + spec.start[0] + spec.exit[0] + (spec.shadow ? 1 : 0)];
    if ((spec.holes || []).length) parts.push("x" + spec.holes.join(""));
    if ((spec.plates || []).length) parts.push("p" + spec.plates.join(""));
    const up = (spec.pillars || []).filter((p) => p.up).map((p) => p.at);
    const down = (spec.pillars || []).filter((p) => !p.up).map((p) => p.at);
    if (up.length) parts.push("u" + up.join(""));
    if (down.length) parts.push("d" + down.join(""));
    for (const s of spec.statues || []) {
      if (s.kind === "monk") parts.push("m" + s.track[0] + s.track[1] + s.at + s.dir);
      else if (s.kind === "eye") parts.push("e" + s.at + s.dir);
      else if (KIND_CODE[s.kind]) parts.push(KIND_CODE[s.kind] + s.at + s.dir + (s.phase || 0));
    }
    return parts.join("-");
  }

  // 依種類幫石像取名：同種只有一座就叫「石獅」，兩座以上就是「石獅甲、石獅乙」
  function nameStatues(spec) {
    const count = {}, seen = {};
    for (const s of spec.statues) count[s.kind] = (count[s.kind] || 0) + 1;
    for (const s of spec.statues) {
      const n = seen[s.kind] = (seen[s.kind] || 0) + 1;
      s.tag = count[s.kind] > 1 ? TAGS[n - 1] || String(n) : "";
      s.name = KIND_NAME[s.kind] + s.tag;
    }
    return spec;
  }

  function decode(code) {
    const parts = String(code).trim().split("-").filter(Boolean);
    const head = parts.shift() || "";
    const m = /^([3-9])([3-9])([A-I])([A-I])([01])$/.exec(head);
    if (!m) throw new Error("地圖代碼的開頭看不懂：" + head);
    const w = +m[1], h = +m[2];
    const spec = { w, h, start: m[3] + "1", exit: m[4] + h, shadow: m[5] === "1", holes: [], plates: [], pillars: [], statues: [] };
    const cells = (s) => (s.match(/[A-I][1-9]/g) || []);
    for (const p of parts) {
      const t = p[0], rest = p.slice(1);
      if (t === "x") spec.holes.push(...cells(rest));
      else if (t === "p") spec.plates.push(...cells(rest));
      else if (t === "u") spec.pillars.push(...cells(rest).map((at) => ({ at, up: true })));
      else if (t === "d") spec.pillars.push(...cells(rest).map((at) => ({ at, up: false })));
      else if (t === "m") {
        const q = /^([A-I][1-9])([A-I][1-9])([A-I][1-9])([NESW])$/.exec(rest);
        if (!q) throw new Error("石僧的代碼看不懂：" + p);
        spec.statues.push({ kind: "monk", track: [q[1], q[2]], at: q[3], dir: q[4] });
      } else if (CODE_KIND[t]) {
        const q = /^([A-I][1-9])([NESW])([0-3])?$/.exec(rest);
        if (!q) throw new Error("石像的代碼看不懂：" + p);
        const s = { kind: CODE_KIND[t], at: q[1], dir: q[2] };
        if (t !== "e") s.phase = +(q[3] || 0);
        spec.statues.push(s);
      } else throw new Error("地圖代碼裡有看不懂的段落：" + p);
    }
    return nameStatues(spec);
  }

  return {
    COLS, DIRS, ORDER, MAXPIPS, KINDS, FIXED_KINDS, ENTRANCE, EXIT, KIND_NAME,
    encode, decode, nameStatues,
    compile, facing, guardAttacksNext, pips, monkCell, monkNextDir, raised, line, sees,
    action, hitsAt, free, neighbors, moves, step, initial, simulate, lockedFor,
    solve, bareDistance, without, validate,
  };
});
