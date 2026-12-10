/* AIおみくじ: shared logic for every page (plain JavaScript, no framework).
   Everything is kept in this browser's localStorage, on this PC only. */
(function () {
  "use strict";
  var OMK = (window.OMK = {});

  /* ---------- fortunes ---------- */
  OMK.FORTUNES = [["大大吉", 10], ["大吉", 40], ["中吉", 50]];
  OMK.FORTUNE_INFO = {
    大大吉: { slug: "daidaikichi", color: "#f5cb32" },
    大吉: { slug: "daikichi", color: "#f6c68b" },
    中吉: { slug: "chukichi", color: "#86efac" },
  };
  OMK.GENDERS = ["女性", "男性", "その他", "回答しない"];
  OMK.AGES = ["20代", "30代", "40代", "50代", "60代", "70代"];
  OMK.AI_USE = ["毎日使っている", "ときどき使う", "試したことがある", "使ったことがない"];
  OMK.AI_USE_COLS = OMK.AI_USE.concat(["未回答"]);
  OMK.DEFAULT_DEPTS = ["営業系", "事務・管理系", "企画・マーケティング系", "IT・エンジニア系", "技術・研究・製造系", "クリエイティブ系", "販売・サービス系"];
  OMK.KEYS = ["仕事運", "健康運", "ひとこと"];
  OMK.MATCH_KEY = "適職運";
  var EN_KEYS = { 仕事運: "Work", 健康運: "Health", ひとこと: "Message", 適職運: "Career" };
  var NG_WORDS = ["死", "病", "不幸", "事故", "最悪", "災", "呪", "失敗する"];
  var NG_WORDS_EN = ["death", "die ", "dying", "illness", "disease", "disaster", "accident", "curse", "worst", "misfortune", "will fail"];

  /** Uniform random number in [0, 1) from the browser's secure generator. */
  OMK.rnd = function () {
    return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  };

  var K = "〇一二三四五六七八九";
  /** 1–100 as kanji numerals: 32 → 三十二. */
  OMK.kan = function (n) {
    if (n === 100) return "百";
    return (n >= 20 ? K[Math.floor(n / 10)] : "") + (n >= 10 ? "十" : "") + (n % 10 ? K[n % 10] : "");
  };

  /** 大大吉 goes to mug winners, and only to them. Everyone else draws 大吉 or 中吉 by weight. */
  OMK.drawFortune = function (win) {
    if (win) return "大大吉";
    var rest = OMK.FORTUNES.filter(function (f) { return f[0] !== "大大吉"; });
    var r = OMK.rnd() * rest.reduce(function (n, f) { return n + f[1]; }, 0);
    for (var i = 0; i < rest.length; i++) {
      if ((r -= rest[i][1]) < 0) return rest[i][0];
    }
    return "中吉";
  };

  /** Another job type from the list that "also suits" the visitor. */
  OMK.pickMatch = function (depts, dept) {
    var pool = depts.filter(function (d) { return d !== dept && d !== "その他" && d !== "回答しない"; });
    return dept && pool.length ? pool[Math.floor(OMK.rnd() * pool.length)] : "";
  };

  /** The instruction shown on the monitor (what a generative AI would be given). */
  OMK.buildPrompt = function (o) {
    var lang = o.lang || "ja";
    var withMatch = !!(o.dept && o.match);
    if (lang === "en") {
      var d = OMK.tr("en", o.dept), m = OMK.tr("en", o.match || "");
      return "You are an omikuji (Japanese fortune slip) writer.\n" +
        "Fortune: " + o.fortune + " (" + (OMK.FORTUNE_EN[o.fortune] || {}).name + ")  Visitor: " + (o.age ? OMK.tr("en", o.age) : "age not given") + " · " + OMK.tr("en", o.gender) +
        "  Job type: " + (d || "not given") + (withMatch ? "  Matching job type: " + m : "") + "\n" +
        "Write Work, Health and Message in English, each one positive sentence of at most 80 characters." + (o.dept ? "\nMake Work fit that kind of job." : "") +
        (withMatch ? "\nFor Career, say that someone in " + d + " would also do well in " + m + ', with a positive reason, in at most 110 characters. Always include "' + m + '".' : "") +
        "\nDon't make assumptions based on gender or age, and give no medical advice.\n" +
        "Output only these " + (withMatch ? 4 : 3) + " lines:\nWork:\nHealth:\nMessage:" + (withMatch ? "\nCareer:" : "");
    }
    return "あなたはおみくじ作家です。\n" +
      "運勢：" + o.fortune + "　対象：" + (o.age || "年齢未回答") + "・" + o.gender + "　職種：" + (o.dept || "未回答") + (withMatch ? "　相性のいい職種：" + o.match : "") + "\n" +
      "仕事運・健康運・ひとことを、各30字以内で前向きな言葉で書いてください。" + (o.dept ? "\n仕事運は、その職種の仕事に合う内容にしてください。" : "") +
      (withMatch ? "\n適職運は「" + o.dept + "のあなたは、" + o.match + "にも向いています」という内容を、前向きな理由を添えて50字以内で書いてください。「" + o.match + "」を必ず入れてください。" : "") +
      "\n性別や年齢による決めつけはせず、医療的な助言はしないでください。\n" +
      "出力は次の" + (withMatch ? 4 : 3) + "行だけにしてください。\n仕事運：\n健康運：\nひとこと：" + (withMatch ? "\n適職運：" : "");
  };

  /**
   * Picks a line not yet shown on this PC (remembered in localStorage), so about 200 visitors
   * never see a repeat. When every line of a list has been used, that list starts over.
   */
  function pickFresh(key, list) {
    var store = "omikuji-used-" + key;
    try {
      var used = JSON.parse(localStorage.getItem(store) || "[]");
      var free = [];
      for (var i = 0; i < list.length; i++) if (used.indexOf(i) < 0) free.push(i);
      if (!free.length) {
        used = [];
        for (i = 0; i < list.length; i++) free.push(i);
      }
      var pick = free[Math.floor(OMK.rnd() * free.length)];
      used.push(pick);
      localStorage.setItem(store, JSON.stringify(used));
      return list[pick];
    } catch (e) {
      return list[Math.floor(OMK.rnd() * list.length)];
    }
  }

  /** One fortune (3 lines, plus 適職運 when a job type was given) as text, from the prepared lines. */
  OMK.templateText = function (dept, match, lang) {
    var P = window.OMK_LINES;
    if (lang === "en") {
      var out = OMK.KEYS.map(function (k) { return EN_KEYS[k] + ": " + pickFresh("en-" + k, P.en[k]); });
      if (dept && match) out.push("Career: " + pickFresh("en-" + OMK.MATCH_KEY, P.matchEn).replace("{d}", OMK.tr("en", dept)).replace("{m}", OMK.tr("en", match)));
      return out.join("\n");
    }
    var lines = OMK.KEYS.map(function (k) { return k + "：" + pickFresh(k, P.lines[k]); });
    if (dept && match) lines.push(OMK.MATCH_KEY + "：" + pickFresh(OMK.MATCH_KEY, P.match).replace("{d}", dept).replace("{m}", match));
    return lines.join("\n");
  };

  OMK.parseFortune = function (t, lang) {
    var o = {};
    OMK.KEYS.concat([OMK.MATCH_KEY]).forEach(function (k) {
      var name = lang === "en" ? EN_KEYS[k] : k;
      var m = t.match(new RegExp("^\\s*\\**" + name + "\\**\\s*[:：]\\s*(.+)$", lang === "en" ? "mi" : "m"));
      if (m) o[k] = m[1].trim();
    });
    return o;
  };

  /** "" when the text is OK to print, otherwise the reason it isn't. */
  OMK.checkFortune = function (o, match, lang) {
    var en = lang === "en", max = en ? 100 : 30, i;
    for (i = 0; i < OMK.KEYS.length; i++) if (!o[OMK.KEYS[i]]) return "3項目がそろっていません";
    for (i = 0; i < OMK.KEYS.length; i++) if (Array.from(o[OMK.KEYS[i]]).length > max) return OMK.KEYS[i] + "が" + max + "字を超えています";
    if (match) {
      var m = o[OMK.MATCH_KEY] || "", name = OMK.tr(lang, match);
      if (!m) return "適職運がありません";
      if (m.toLowerCase().indexOf(name.toLowerCase()) < 0) return "適職運に「" + name + "」が入っていません";
      if (Array.from(m).length > (en ? 140 : 55)) return "適職運が長すぎます";
    }
    var all = OMK.KEYS.concat([OMK.MATCH_KEY]).map(function (k) { return o[k] || ""; }).join(en ? " " : "").toLowerCase() + " ";
    // English words are matched as whole words ("tidying" is not "dying").
    var bad = (en ? NG_WORDS_EN : NG_WORDS).filter(function (w) {
      return en ? new RegExp("\\b" + w.trim() + "\\b").test(all) : all.indexOf(w) >= 0;
    })[0];
    return bad ? "不適切な表現「" + bad + "」を検出" : "";
  };

  /* ---------- Power Automate: the fortune written by AI ---------- */
  var KEY_ALIASES = { 仕事運: ["仕事運", "work"], 健康運: ["健康運", "health"], ひとこと: ["ひとこと", "message"], 適職運: ["適職運", "career", "career match"] };
  /** Turns whatever the flow returned (JSON, JSON inside a string, or "仕事運：…" lines) into fortune lines. */
  OMK.readFlowAnswer = function (raw, lang) {
    var v = raw;
    for (var i = 0; i < 4 && typeof v === "string"; i++) {
      var t = v.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
      try { v = JSON.parse(t); } catch (e) { return OMK.parseFortune(t, lang); }
    }
    if (!v || typeof v !== "object") return {};
    // Unwrap {"text": "..."} or {"body": {...}} from the prompt action or the Response action.
    ["text", "body", "result", "output"].forEach(function (k) {
      if (v[k] != null && !v["仕事運"] && !v.work && !v.Work) v = OMK.readFlowAnswer(v[k], lang);
    });
    var o = {}, low = {};
    Object.keys(v).forEach(function (k) { low[k.toLowerCase()] = v[k]; });
    Object.keys(KEY_ALIASES).forEach(function (k) {
      KEY_ALIASES[k].forEach(function (a) { if (!o[k] && typeof low[a] === "string" && low[a].trim()) o[k] = low[a].trim(); });
    });
    return o;
  };
  /**
   * Asks the flow for this visitor's fortune. Resolves with { lines, raw } or rejects
   * (no URL, no network, not allowed, slower than `ms`).
   * Sent as text/plain so the browser sends it straight away (no pre-check the flow can't answer).
   */
  OMK.askFlow = function (url, data, ms) {
    if (!url) return Promise.reject(new Error("no flow URL"));
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, ms || 8000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(data), signal: ctl.signal })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      })
      .then(function (raw) {
        clearTimeout(timer);
        return { lines: OMK.readFlowAnswer(raw, data.lang), raw: raw };
      }, function (e) {
        clearTimeout(timer);
        throw e.name === "AbortError" ? new Error((ms || 8000) / 1000 + "秒以内に返事がありません") : e;
      });
  };

  /* ---------- English ---------- */
  var EN = {
    当たり残り: "Prizes left", タッチしてスタート: "Touch to start", "IT Connect Fes 2026 ・ IT統括部": "IT Connect Fes 2026 ・ IT Division",
    あなたについて: "About you", "わかる範囲でOKです。名前は入力しません。": "Answer only what you like. We never ask your name.",
    性別: "Gender", "年齢（任意）": "Age (optional)", 女性: "Female", 男性: "Male", その他: "Other", 回答しない: "Prefer not to say", 答えない: "Prefer not to say",
    "20代": "20s", "30代": "30s", "40代": "40s", "50代": "50s", "60代": "60s", "70代": "70s",
    職種: "Job type", 営業系: "Sales", "事務・管理系": "Office & Admin", "企画・マーケティング系": "Planning & Marketing", "IT・エンジニア系": "IT & Engineering",
    "技術・研究・製造系": "Technical, R&D & Manufacturing", クリエイティブ系: "Creative", "販売・サービス系": "Retail & Service",
    "← もどる": "← Back", "次へ →": "Next →",
    "お仕事でAIを使っていますか？": "Do you use AI at work?", "タップすると次へすすみます。": "Tap an answer to continue.",
    毎日使っている: "Every day", ときどき使う: "Sometimes", 試したことがある: "I've tried it", 使ったことがない: "Never", "答えずに次へ →": "Skip →",
    まだ選んでいません: "Not chosen yet", おまかせで選ぶ: "Pick for me", "引く！": "Draw!",
    スキップ: "Skip", "マグカップ当選！": "You won a mug!", "おみくじを作っています…": "Making your fortune…", あなたの運勢は: "Your fortune",
    スタッフにお声がけください: "Please speak to a staff member.",
    "印刷しています。プリンターからお受け取りください。": "Printing now. Please take your slip from the printer.",
    "スタッフが印刷してお渡しします。": "A staff member will print it for you.",
    終わる: "Finish", ホームへ戻る: "Back to home",
    AIおみくじ: "AI Omikuji", 運勢: "Fortune", 仕事運: "Work", 健康運: "Health", ひとこと: "Message", 適職運: "Career match",
    "当たり！": "WIN!", マグカップ当選: "Mug prize", この紙をスタッフにお見せください: "Show this slip to a staff member",
    相談窓口: "Contact", スマホで結果を見る: "See it on your phone",
    "カメラで読み取ると、文がスマホに出ます": "Scan it with your camera", "IT統括部 アプリケーションサポート": "IT Division, Application Support",
  };
  /** The English for a Japanese UI string (unchanged when there is none, e.g. a custom job type). */
  OMK.tr = function (lang, ja) {
    return lang === "en" && EN[ja] ? EN[ja] : ja;
  };
  OMK.FORTUNE_EN = {
    大大吉: { name: "Supreme Blessing" },
    大吉: { name: "Great Blessing" },
    中吉: { name: "Good Blessing" },
  };

  /* ---------- settings and survey log (localStorage) ---------- */
  var SETTINGS_KEY = "omikuji-booth-v3";
  OMK.DEFAULTS = { expected: 200, mugs: 10, drawn: 0, won: 0, depts: OMK.DEFAULT_DEPTS.slice(), deptsV: 2, log: [], sound: true, autoPrint: false, flowUrl: "" };

  function sanitize(raw) {
    raw = raw && typeof raw === "object" ? raw : {};
    var num = function (v, d) { return isFinite(Number(v)) && v !== "" && v != null ? Math.max(0, Math.floor(Number(v))) : d; };
    return {
      expected: Math.max(1, num(raw.expected, 200)),
      mugs: Math.min(50, num(raw.mugs, 10)),
      drawn: num(raw.drawn, 0),
      won: num(raw.won, 0),
      depts: raw.deptsV === 2 && Array.isArray(raw.depts) && raw.depts.length ? raw.depts.map(String).slice(0, 40) : OMK.DEFAULT_DEPTS.slice(),
      deptsV: 2,
      log: Array.isArray(raw.log) ? raw.log.slice(-3000) : [],
      sound: raw.sound !== false,
      autoPrint: raw.autoPrint === true,
      // Power Automate flow (HTTP trigger) that writes the fortune with AI. Empty = prepared lines only.
      flowUrl: typeof raw.flowUrl === "string" && /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(raw.flowUrl.trim()) ? raw.flowUrl.trim() : "",
    };
  }
  OMK.loadSettings = function () {
    try {
      return sanitize(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"));
    } catch (e) {
      return sanitize(null);
    }
  };
  OMK.saveSettings = function (st) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(st));
    } catch (e) { /* storage unavailable */ }
  };
  /** Changes some settings and saves them. Returns the new settings. */
  OMK.updateSettings = function (fn) {
    var st = OMK.loadSettings();
    var next = sanitize(fn(st) || st);
    OMK.saveSettings(next);
    return next;
  };
  /** Calls fn whenever another window (kiosk, monitor, staff) changes the settings. */
  OMK.onSettings = function (fn) {
    window.addEventListener("storage", function (e) {
      if (e.key === SETTINGS_KEY) fn(OMK.loadSettings());
    });
  };

  /* ---------- live state shared with the monitor window ---------- */
  var MON_KEY = "omikuji-monitor-last";
  OMK.IDLE_STEPS = function () {
    return [0, 1, 2, 3, 4].map(function () { return { s: "idle", t: "" }; });
  };
  OMK.emptyMonitor = function () {
    return { phase: "idle", steps: OMK.IDLE_STEPS(), prompt: "", answer: "", checks: "", at: 0 };
  };
  OMK.publishMonitor = function (state) {
    try {
      localStorage.setItem(MON_KEY, JSON.stringify(state));
    } catch (e) { /* ignore */ }
  };
  OMK.readMonitor = function () {
    try {
      return JSON.parse(localStorage.getItem(MON_KEY) || "null") || OMK.emptyMonitor();
    } catch (e) {
      return OMK.emptyMonitor();
    }
  };
  OMK.onMonitor = function (fn) {
    window.addEventListener("storage", function (e) {
      if (e.key === MON_KEY) fn(OMK.readMonitor());
    });
  };

  /* ---------- sound: small synthesized effects + the looping fire sound ---------- */
  var ctx = null, enabled = true;
  OMK.setSoundEnabled = function (on) { enabled = on; };
  /** Call from a tap: browsers allow sound only after the page has been touched. */
  OMK.unlockAudio = function () {
    try {
      if (!ctx) ctx = new AudioContext();
      if (ctx.state === "suspended") ctx.resume();
    } catch (e) { ctx = null; }
  };
  /** True when the browser lets this page play sound right now. */
  OMK.audioAllowed = function () {
    try {
      if (!ctx) ctx = new AudioContext();
    } catch (e) { return false; }
    return ctx.state === "running" || !!(navigator.userActivation && navigator.userActivation.hasBeenActive);
  };
  function tone(freq, start, dur, type, gain, toFreq) {
    if (!ctx) return;
    var t = ctx.currentTime + start, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "triangle";
    o.frequency.setValueAtTime(freq, t);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain || 0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  OMK.sfx = {
    tap: function () { if (enabled) tone(880, 0, 0.06, "sine", 0.08); },
    pop: function () { if (enabled) tone(320, 0, 0.18, "sine", 0.25, 1100); },
    chime: function () { if (enabled) [1047, 1319, 1568].forEach(function (f, i) { tone(f, i * 0.09, 0.9, "triangle", 0.14); }); },
    fanfare: function () {
      if (!enabled) return;
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.12, 0.35, "square", 0.07); });
      [1047, 1319, 1568, 2093].forEach(function (f) { tone(f, 0.5, 1.4, "triangle", 0.09); });
    },
  };
  // Looping fire sound under the START screen. An <audio> element works from local files.
  var amb = null;
  OMK.startAmbient = function (url) {
    if (!enabled || (amb && !amb.paused)) return;
    if (!amb) {
      amb = new Audio(url);
      amb.loop = true;
    }
    amb.volume = 0.6;
    var p = amb.play();
    if (p && p.catch) p.catch(function () {});
  };
  OMK.stopAmbient = function () {
    if (amb && !amb.paused) amb.pause();
  };

  /* ---------- small helpers ---------- */
  OMK.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  OMK.$ = function (sel, root) { return (root || document).querySelector(sel); };

  /** Loading screen: hides #boot once the page, fonts and first video are ready (at least 0.9 s). */
  OMK.bootSplash = function () {
    var el = document.getElementById("boot");
    if (!el) return;
    var start = performance.now(), done = false;
    var hide = function () {
      if (done) return;
      done = true;
      setTimeout(function () {
        el.classList.add("boot-out");
        setTimeout(function () { el.remove(); }, 700);
      }, Math.max(0, 900 - (performance.now() - start)));
    };
    var pageReady = new Promise(function (r) { if (document.readyState === "complete") r(); else window.addEventListener("load", r, { once: true }); });
    var fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    var videoReady = new Promise(function (r) {
      var v = document.querySelector("video:not(.boot-vid)");
      if (!v || v.readyState >= 3) return r();
      v.addEventListener("canplay", r, { once: true });
      v.addEventListener("error", r, { once: true });
    });
    Promise.all([pageReady, fontsReady, videoReady]).then(hide);
    setTimeout(hide, 6000);
  };
})();
