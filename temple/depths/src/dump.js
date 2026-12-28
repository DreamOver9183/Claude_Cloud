/* 輸出 9 關的關卡代碼、宣稱的答案，以及引擎逐步算出的結果，給 crosscheck.py 比對。
 * 用法：node src/dump.js > 檔案（平常不用自己跑，crosscheck.py 會呼叫）
 * 走法有三種：已知解答、隨機走、只走安全格的隨機走。亂數種子固定，每次輸出相同。 */
const E = require("./engine.js");
const TALK = require("../../quick/src/talk.js");
const FLOORS = require("./levels.js");
const QUICK = require("../../quick/src/levels.js");

const WALKS = 300, MAXSTEP = 60;
const FLOOR_BEST = { f1: [16, 1], f2: [20, 1], f3: [30, 1] }; // levels.js 只寫解答，步數是 README 的宣稱值

const LEVELS = [
  ...TALK.map((l) => ({ name: l.tier, code: l.code, best: l.best, count: l.count, path: l.route || l.sample })),
  ...FLOORS.map((l) => ({ name: "地宮" + l.name, code: E.encode(l.spec), best: FLOOR_BEST[l.id][0], count: FLOOR_BEST[l.id][1], path: l.solution })),
  ...QUICK.map((l) => ({ name: "速解・" + l.name, code: l.code, best: l.best, count: l.count, path: l.route })),
];

let seed = 20261230;
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 4294967296) * n); };

function record(L, st, to) { // 一步：能走哪些格、走去哪、被打的格子、石柱狀態、失敗與否
  const opts = E.moves(L, st), r = E.step(L, st, to);
  return { r, out: { opts: opts.map(L.key).sort(), to: L.key(to), hits: [...r.hits.keys()].map(L.key).sort(), g: r.state.g, dead: r.hit, won: to === E.EXIT, t: r.state.t } };
}
function walk(L, pick) {
  const steps = [];
  let st = E.initial();
  while (steps.length < MAXSTEP) {
    const opts = E.moves(L, st);
    if (!opts.length) break;
    const { r, out } = record(L, st, pick(opts, st, steps.length));
    steps.push(out);
    st = r.state;
    if (r.hit || out.won) break;
  }
  return steps;
}

const out = LEVELS.map((lv) => {
  const L = E.compile(E.decode(lv.code)), known = lv.path.split(" ").map((k) => (k === "出口" ? E.EXIT : L.idx(k)));
  const any = (opts) => opts[rnd(opts.length)];
  const safe = (opts, st) => { const ok = opts.filter((n) => !E.step(L, st, n).hit); return any(ok.length ? ok : opts); };
  return {
    name: lv.name, code: lv.code, best: lv.best, count: lv.count,
    walks: [walk(L, (_, __, i) => known[i])].concat(Array.from({ length: WALKS }, () => walk(L, any)), Array.from({ length: WALKS }, () => walk(L, safe))),
  };
});
process.stdout.write(JSON.stringify(out));
