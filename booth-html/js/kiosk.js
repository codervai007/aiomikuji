/* AIおみくじ: the visitor screen (START → あなたについて → AI → 引き出し → 演出 → 結果). */
(function () {
  "use strict";
  var OMK = window.OMK, esc = OMK.esc, sfx = OMK.sfx;
  var root = document.getElementById("kiosk");

  var st = OMK.loadSettings();
  OMK.setSoundEnabled(st.sound);
  // omikuji.html?test=win : every draw is a win and nothing is counted (for rehearsals).
  var testWin = new URLSearchParams(location.search).get("test") === "win";

  var S = {
    screen: "idle", lang: "ja", gender: "回答しない", age: "", dept: "", aiUse: "", pick: null,
    draw: null, slip: null, idlePhase: "intro", idleVideo: true, soundBlocked: false,
  };
  var timers = [], stops = [], mon = OMK.emptyMonitor();
  var bgVideo = null;

  var t = function (ja) { return OMK.tr(S.lang, ja); };
  var en = function () { return S.lang === "en"; };
  var mugsLeft = function () { return Math.max(0, st.mugs - st.won); };
  var later = function (fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; };
  var clearScreen = function () {
    timers.forEach(clearTimeout);
    timers = [];
    stops.forEach(function (f) { f(); });
    stops = [];
  };

  /* ---------- monitor ---------- */
  var pushMon = function (patch) {
    mon = Object.assign({}, mon, patch, { at: Date.now() });
    OMK.publishMonitor(mon);
  };
  var setStep = function (i, s, text) {
    pushMon({ steps: mon.steps.map(function (x, j) { return j === i ? { s: s, t: text || "" } : x; }) });
  };

  /* ---------- shared parts ---------- */
  function header() {
    return '<header class="kbar"><a href="index.html" class="logolink" aria-label="ホームへ戻る">' + OMK.logo(64) + "</a>" +
      (testWin ? '<span class="testbadge">テスト（当たり確定・記録なし）</span>' : "") + OMK.langToggle(S.lang) +
      '<span class="counter"><span>' + t("当たり残り") + '</span><b data-mugs-left>' + mugsLeft() + "</b><small>/ " + st.mugs + "</small></span></header>";
  }
  function chipRow(field, label, items, value, delay) {
    return '<div class="krow"><p class="q">' + OMK.scatter(label, delay) + '</p><div class="kchips">' +
      items.map(function (it) {
        return '<button class="kchip' + (value === it ? " on" : "") + '" aria-pressed="' + (value === it) + '" data-act="chip" data-field="' + field + '" data-v="' + esc(it) + '">' +
          OMK.scatter(t(it), delay) + "</button>";
      }).join("") + "</div></div>";
  }
  function no(n) { return en() ? "No. " + n : "第" + OMK.kan(n) + "番"; }

  /* ---------- screens ---------- */
  function idleHtml() {
    var vid = !S.idleVideo ? "" : S.idlePhase === "intro"
      ? '<video class="idlevid" src="media/intro.mp4" poster="media/intro-poster.jpg" preload="auto" autoplay muted playsinline></video>'
      : '<video class="idlevid" src="media/idle.mp4" poster="media/idle-poster.jpg" autoplay muted loop playsinline></video>';
    return '<button class="idle' + (S.idleVideo ? " hasvid" : "") + '" data-act="start" aria-label="' + t("タッチしてスタート") + '">' + vid +
      OMK.sparkle("is1", "#e9525c") + OMK.sparkle("is2", "#86efac") + OMK.sparkle("is3", "#f5cb32") +
      '<div class="idlecard"><p class="pill">' + t("IT Connect Fes 2026 ・ IT統括部") + "</p>" +
      (en() ? "<h1>A fortune written by AI,<br><em>just for you</em></h1>" : "<h1>AIが書く、<br><em>あなただけ</em>のおみくじ</h1>") +
      '<span class="btn primary startbtn' + (S.idlePhase === "loop" ? " show" : "") + '">' + (S.idleVideo ? "START" : t("タッチしてスタート")) + "</span>" +
      '<p class="idlemug">' + (en() ? "Prize mugs <b>" + mugsLeft() + " left</b> / " + st.mugs : "当たりのマグカップ <b>残り " + mugsLeft() + "</b> / " + st.mugs + "個") + "</p></div></button>" +
      OMK.langToggle(S.lang, "idlelang");
  }
  function aboutHtml() {
    return header() + '<main class="kpage"><div class="khd"><h2>' + OMK.scatter(t("あなたについて"), 0, true) + "</h2><p>" + OMK.scatter(t("わかる範囲でOKです。名前は入力しません。"), 0.1) + "</p></div>" +
      '<div class="kcard">' +
      chipRow("gender", t("性別"), OMK.GENDERS, S.gender, 0.15) +
      chipRow("age", t("年齢（任意）"), ["答えない"].concat(OMK.AGES), S.age || "答えない", 0.25) +
      chipRow("dept", t("職種"), ["回答しない"].concat(st.depts), S.dept || "回答しない", 0.35) +
      '</div><nav class="knav"><button class="btn big" data-act="go" data-to="idle">' + t("← もどる") + '</button><button class="btn big primary" data-act="go" data-to="ai">' + t("次へ →") + "</button></nav></main>";
  }
  function aiHtml() {
    var colors = ["#0bbf5c", "#1d86cf", "#f08a1c", "#de1f78"], marks = en() ? ["E", "S", "T", "N"] : ["毎", "時", "試", "初"];
    return header() + '<main class="kpage"><div class="khd"><h2>' + t("お仕事でAIを使っていますか？") + "</h2><p>" + t("タップすると次へすすみます。") + '</p></div><div class="aitiles">' +
      OMK.AI_USE.map(function (a, i) {
        return '<button class="aitile' + (S.aiUse === a ? " on" : "") + '" style="--c:' + colors[i] + '" data-act="ai" data-v="' + a + '"><span class="aimark">' + marks[i] + "</span>" + t(a) + "</button>";
      }).join("") +
      '</div><nav class="knav"><button class="btn big" data-act="go" data-to="about">' + t("← もどる") + '</button><button class="btn big" data-act="go" data-to="pick">' + t("答えずに次へ →") + "</button></nav></main>";
  }
  function pickedHtml() {
    if (S.pick == null) return '<span class="none">' + t("まだ選んでいません") + "</span>";
    return en() ? "No. <b>" + S.pick + "</b>" : "第<b>" + OMK.kan(S.pick) + "</b>番";
  }
  function pickHtml() {
    var drawers = "";
    for (var n = 1; n <= 100; n++) {
      drawers += '<button type="button" class="dr" data-act="drawer" data-n="' + n + '" aria-pressed="' + (S.pick === n) + '" aria-label="' + (en() ? "No. " + n : n + "番") + '">' +
        '<span class="k">' + (en() ? n : OMK.kan(n)) + '</span><span class="a">' + n + "</span><i></i></button>";
    }
    return header() + '<main class="kpage pickpage"><div class="pickcab"><div class="shrine">' +
      '<svg class="roof" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true"><path d="M2 58 Q70 52 112 30 L300 4 L488 30 Q530 52 598 58 Z" fill="#e9525c" stroke="#111827" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><path d="M150 30 L300 12 L450 30" fill="none" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>' +
      '<div class="body"><div class="plate">御神籤</div><div class="cab" role="group" aria-label="' + (en() ? "Drawers 1–100" : "引き出し 1〜100") + '">' + drawers + '</div></div><div class="base"></div></div></div>' +
      '<aside class="pickside"><h2>' + (en() ? "Choose one drawer" : '<span class="nb">引き出しを</span><span class="nb">ひとつ選んでください</span>') + "</h2>" +
      '<div class="picked">' + pickedHtml() + "</div>" +
      '<button class="btn big" data-act="random">' + t("おまかせで選ぶ") + "</button>" +
      '<button class="btn big primary drawbtn" data-act="draw"' + (S.pick == null ? " disabled" : "") + ">" + t("引く！") + "</button>" +
      '<button class="linkbtn" data-act="go" data-to="ai">' + t("← もどる") + "</button></aside></main>";
  }

  var ITEM = { 仕事運: ["仕", "W", "#1d86cf"], 健康運: ["健", "H", "#0bbf5c"], ひとこと: ["言", "M", "#f08a1c"], 適職運: ["適", "C", "#7b4fd6"] };
  function textFor(slip) { return slip.alt[S.lang] || slip.text; }
  function linesOf(tx) { return tx[OMK.MATCH_KEY] ? OMK.KEYS.concat([OMK.MATCH_KEY]) : OMK.KEYS; }
  function slipHtml(slip) {
    var tx = textFor(slip), info = OMK.FORTUNE_INFO[slip.fortune] || {};
    return '<article class="slip' + (slip.win ? " win" : "") + '" aria-label="おみくじ 表面"><div class="sliphd"><span class="tag">' + t("AIおみくじ") + '</span><span class="tag mincho">' + no(slip.no) + "</span></div>" +
      '<div class="luckbox" style="background:' + (info.color || "#fef3dc") + '">' + OMK.fortuneArt(slip.fortune, "art") +
      '<div class="lt"><span>' + t("運勢") + '</span><b class="' + (info.slug || "") + (slip.fortune.length > 2 ? " long" : "") + '">' + slip.fortune + "</b>" +
      (en() ? '<small class="lucken">' + OMK.FORTUNE_EN[slip.fortune].name + "</small>" : "") + "</div></div>" +
      '<ul class="items">' + linesOf(tx).map(function (k) {
        return '<li><span class="ic" style="background:' + ITEM[k][2] + '">' + (en() ? ITEM[k][1] : ITEM[k][0]) + '</span><div><span class="lbl">' + t(k) + "</span><p>" + esc(tx[k]) + "</p></div></li>";
      }).join("") + "</ul>" +
      (slip.win ? '<div class="winbadge" aria-hidden="true">' + t("当たり！") + '</div><p class="wincall"><b>' + t("マグカップ当選") + "</b>" + t("この紙をスタッフにお見せください") + "</p>" : "") +
      '<p class="slipft">' + t("IT Connect Fes 2026 ・ IT統括部") + "</p></article>";
  }
  function resultHtml() {
    var s = S.slip;
    return header() + '<main class="kpage resultpage">' + (s.win ? OMK.confetti() : "") +
      '<div class="resslip"><figure class="tc" style="width:100%;height:auto"><div class="tc-inner" style="width:100%;height:auto"><div class="tc-flip"><div class="tc-face tc-front" style="border-radius:18px">' +
      slipHtml(s) + '<div class="tc-glare" style="border-radius:18px;opacity:0"></div></div></div></div></figure></div>' + asideHtml() + "</main>";
  }
  function asideHtml() {
    var s = S.slip;
    return '<aside class="resside"><p class="reslabel">' + t("あなたの運勢は") + '</p><div data-title-fortune></div>' +
      (en() ? '<p class="resen">' + OMK.FORTUNE_EN[s.fortune].name + "</p>" : "") +
      (s.win ? '<div class="reswin"><div data-title-win></div>' + t("スタッフにお声がけください") + "</div>" : "") +
      '<div class="resbottom">' + qrHtml() + '<div class="resfoot"><p class="resprint">' + t(st.autoPrint ? "印刷しています。プリンターからお受け取りください。" : "スタッフが印刷してお渡しします。") + "</p>" +
      '<div class="resbtns"><button class="btn big primary" data-act="finish">' + t("終わる") + "</button></div>" +
      '<a class="linkbtn homelink" href="index.html"><span aria-hidden="true">⌂</span> <b>' + t("ホームへ戻る") + "</b></a></div></div></aside>";
  }
  /* ---------- QR code with the fortune itself in it (works with no internet) ---------- */
  var FOX_FACE = '<svg class="qrface" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#fff"/>' +
    '<path d="M22 30 L30 8 L44 26 Z" fill="#fff" stroke="#e0562a" stroke-width="3" stroke-linejoin="round"/><path d="M78 30 L70 8 L56 26 Z" fill="#fff" stroke="#e0562a" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M27 26 L31 15 L38 24 Z M73 26 L69 15 L62 24 Z" fill="#ff8a5c"/><path d="M50 24 C70 24 80 36 80 50 C80 62 70 70 60 74 L50 82 L40 74 C30 70 20 62 20 50 C20 36 30 24 50 24 Z" fill="#fff" stroke="#e0562a" stroke-width="3"/>' +
    '<path d="M33 47 Q38 42 43 47 M57 47 Q62 42 67 47" fill="none" stroke="#2a1a12" stroke-width="3.4" stroke-linecap="round"/><path d="M31 40 Q36 35 42 38 M69 40 Q64 35 58 38" fill="none" stroke="#e0562a" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="50" cy="35" r="3" fill="#e0562a"/><path d="M46 60 Q50 57 54 60 Q52 65 50 65 Q48 65 46 60 Z" fill="#2a1a12"/><ellipse cx="34" cy="58" rx="5" ry="3" fill="#ffb3a0" opacity=".8"/><ellipse cx="66" cy="58" rx="5" ry="3" fill="#ffb3a0" opacity=".8"/></svg>';
  function qrHtml() {
    if (!window.QRCode) return "";
    return '<div class="resqr offline"><div class="qrfox"><svg class="qrears" viewBox="0 0 200 60" aria-hidden="true"><path d="M18 60 L40 4 Q44 -2 50 4 L86 60 Z" fill="#ff7a3d"/><path d="M34 60 L44 22 L66 60 Z" fill="#fff1e6"/><path d="M182 60 L160 4 Q156 -2 150 4 L114 60 Z" fill="#ff7a3d"/><path d="M166 60 L156 22 L134 60 Z" fill="#fff1e6"/></svg>' +
      '<div class="qrbox"><img data-qr alt="' + t("スマホで結果を見る") + '">' + FOX_FACE + '</div><svg class="qrtail" viewBox="0 0 60 120" aria-hidden="true"><path d="M4 110 C40 100 58 70 50 38 C46 20 34 8 22 4 C34 22 30 40 18 52 C8 62 2 84 4 110 Z" fill="#ff7a3d"/><path d="M22 4 C34 8 44 18 48 30 C40 26 32 26 26 30 C30 20 28 12 22 4 Z" fill="#fff1e6"/></svg></div>' +
      "<p><b>" + t("スマホで結果を見る") + "</b>" + t("カメラで読み取ると、文がスマホに出ます") + "</p></div>";
  }
  /** The fortune as plain text, so a phone shows it straight from the QR code with no website. */
  function qrText() {
    var s = S.slip, tx = textFor(s);
    var head = t("AIおみくじ") + "　" + no(s.no) + "\n" + t("運勢") + (en() ? ": " + s.fortune + " (" + OMK.FORTUNE_EN[s.fortune].name + ")" : "：" + s.fortune);
    var body = linesOf(tx).map(function (k) { return t(k) + (en() ? ": " : "：") + tx[k]; });
    if (s.win) body.push(en() ? "★ You won a mug! Show this to a staff member." : "★ マグカップ当選！スタッフにお見せください");
    return [head].concat(body, ["IT Connect Fes 2026"]).join("\n");
  }
  function fillQr() {
    var img = root.querySelector("[data-qr]");
    if (!img) return;
    // Level Q keeps the code readable with the fox face on top of it.
    window.QRCode.toDataURL(qrText(), { errorCorrectionLevel: "Q", margin: 1, width: 600, color: { dark: "#2a1209", light: "#ffffff" } }, function (err, url) {
      if (err) img.closest(".resqr").remove();
      else img.src = url;
    });
  }

  /** 日本語/English on the result screen: change the words only (the fire titles and confetti keep going). */
  function relangResult() {
    root.lang = S.lang;
    root.querySelector(".kbar").outerHTML = header();
    root.querySelector(".resslip .slip").outerHTML = slipHtml(S.slip);
    var old = root.querySelector(".resside");
    var keep = [old.querySelector("[data-title-fortune]"), old.querySelector("[data-title-win]")];
    old.outerHTML = asideHtml();
    var side = root.querySelector(".resside");
    side.querySelector("[data-title-fortune]").replaceWith(keep[0]);
    if (keep[1]) side.querySelector("[data-title-win]").replaceWith(keep[1]);
    var pr = root.querySelector(".printarea");
    if (pr) pr.outerHTML = printHtml();
    fillQr();
  }
  /** Black-and-white layout for an 80 mm thermal printer; only shown when printing. */
  function printHtml() {
    var s = S.slip;
    if (!s) return "";
    var tx = textFor(s);
    return '<div class="printarea" aria-hidden="true"><p class="p-title">' + t("AIおみくじ") + "　" + no(s.no) + '</p><p class="p-luck">' + s.fortune + "</p>" +
      (en() ? '<p class="p-read">' + OMK.FORTUNE_EN[s.fortune].name + "</p>" : "") +
      linesOf(tx).map(function (k) { return '<p class="p-item"><b>【' + t(k) + "】</b>" + esc(tx[k]) + "</p>"; }).join("") +
      (s.win ? '<p class="p-win">' + (en() ? "★ WIN ★ You won a mug! Show this slip to a staff member" : "★ 当たり ★ マグカップ当選！この紙をスタッフにお見せください") + "</p>" : "") +
      '<hr><p class="p-item">' + t("相談窓口") + "：" + t("IT統括部 アプリケーションサポート") + '</p><p class="p-foot">IT Connect Fes 2026</p></div>';
  }

  /* ---------- render ---------- */
  function render() {
    clearScreen();
    root.dataset.screen = S.screen;
    root.lang = S.lang;
    var html = "";
    if (S.screen === "idle") html = idleHtml();
    else if (S.screen === "about") html = aboutHtml();
    else if (S.screen === "ai") html = aiHtml();
    else if (S.screen === "pick") html = pickHtml();
    else if (S.screen === "reveal") html = '<div data-reveal></div>';
    else if (S.screen === "result") html = resultHtml();
    root.innerHTML = html + printHtml();

    // Dimmed background video on the question and result screens (kept playing between them).
    if (S.screen !== "idle" && S.screen !== "reveal") {
      if (!bgVideo) {
        bgVideo = document.createElement("video");
        bgVideo.className = "kbg";
        bgVideo.muted = bgVideo.loop = bgVideo.autoplay = bgVideo.playsInline = true;
        bgVideo.setAttribute("aria-hidden", "true");
        bgVideo.src = "media/home-bg.mp4";
        bgVideo.addEventListener("error", function () {
          if (bgVideo.src.indexOf("idle.mp4") < 0) bgVideo.src = "media/idle.mp4";
        });
      }
      root.insertBefore(bgVideo, root.firstChild);
      bgVideo.play().catch(function () {});
    }

    if (S.screen === "idle") enterIdle();
    if (S.screen === "reveal") mountReveal(root.querySelector("[data-reveal]"), S.draw.fortune, S.draw.win, onRevealDone);
    if (S.screen === "result") enterResult();
    if (S.screen !== "idle") OMK.stopAmbient();
  }
  function go(screen) {
    sfx.tap();
    S.screen = screen;
    render();
  }

  /* ---------- START screen: intro once, then the loop; intro again every 45 s ---------- */
  function enterIdle() {
    var v = root.querySelector(".idlevid");
    if (v) {
      if (S.idlePhase === "intro") {
        v.addEventListener("ended", toLoop);
        v.addEventListener("error", toLoop);
        later(toLoop, 12000);
        tryUnmute(v);
      } else {
        v.addEventListener("error", function () { S.idleVideo = false; render(); });
        later(function () { S.idlePhase = "intro"; render(); }, 45000);
        if (st.sound && !S.soundBlocked) OMK.startAmbient("media/idle-ambient.wav");
      }
      later(function () { if (v.error) { S.idleVideo = false; render(); } }, 1500);
    }
  }
  function toLoop() {
    if (S.screen !== "idle" || S.idlePhase !== "intro") return;
    S.idlePhase = "loop";
    render();
  }
  // Intro sound: unmute once it plays. If the browser blocks sound (no tap yet), go back to
  // muted; the first touch anywhere then turns sound on.
  function tryUnmute(v) {
    if (!st.sound) return;
    var go = function () {
      if (!v.muted) return;
      v.muted = false;
      later(function () {
        if (v.paused && !v.ended) {
          v.muted = true;
          v.play().catch(function () {});
          S.soundBlocked = true;
        } else S.soundBlocked = false;
      }, 150);
    };
    if (!v.paused) go();
    else v.addEventListener("playing", go, { once: true });
  }
  window.addEventListener("pointerdown", function () {
    if (!S.soundBlocked) return;
    OMK.unlockAudio();
    S.soundBlocked = false;
    if (S.screen === "idle" && S.idlePhase === "loop" && st.sound) OMK.startAmbient("media/idle-ambient.wav");
  });

  function start() {
    OMK.unlockAudio();
    sfx.tap();
    var steps = OMK.IDLE_STEPS();
    steps[0] = { s: "run", t: "入力中…" };
    mon = OMK.emptyMonitor();
    pushMon({ phase: "input", steps: steps });
    S.screen = "about";
    render();
  }
  function reset() {
    Object.assign(S, { screen: "idle", lang: "ja", gender: "回答しない", age: "", dept: "", aiUse: "", pick: null, draw: null, slip: null, idlePhase: "intro" });
    render();
  }

  /* ---------- the draw ---------- */
  function runDraw() {
    if (S.pick == null) return;
    OMK.unlockAudio();
    var dr = root.querySelector('.dr[data-n="' + S.pick + '"]');
    if (dr) { dr.classList.remove("open"); void dr.offsetWidth; dr.classList.add("open"); }
    var n = S.pick;

    // Fortune and win come from the random generator. Win first: a mug winner always gets 大大吉.
    st = OMK.loadSettings();
    var left = Math.max(0, st.mugs - st.won);
    var win = testWin || (left > 0 && OMK.rnd() < left / Math.max(1, st.expected - st.drawn));
    var fortune = OMK.drawFortune(win);
    if (!testWin) {
      st = OMK.updateSettings(function (s) {
        s.drawn += 1;
        s.won += win ? 1 : 0;
        s.log = s.log.concat([{ t: Date.now(), dept: S.dept || "回答しない", ai: S.aiUse || "未回答", f: fortune, win: win }]).slice(-3000);
        return s;
      });
    }
    S.draw = { fortune: fortune, win: win };
    S.slip = null;
    S.printed = false;

    var match = OMK.pickMatch(st.depts, S.dept);
    var input = { fortune: fortune, age: S.age, gender: S.gender, dept: S.dept, match: match, lang: S.lang };
    var prompt = OMK.buildPrompt(input);
    pushMon({ phase: "drawing", steps: OMK.IDLE_STEPS(), prompt: "", answer: "", checks: "", fortune: fortune, win: win, no: n });
    setStep(0, "done", "第" + OMK.kan(n) + "番 ・ " + (S.dept || "職種未回答"));
    setStep(1, "done", fortune + (win ? " ・ 当たり" : "") + (match ? " ・ 適職：" + match : ""));
    pushMon({ prompt: prompt });
    setStep(2, "done", "差し込み完了");

    // The prepared lines, checked. Used as is, or when the AI doesn't answer in time.
    var text = OMK.templateText(S.dept, match, S.lang);
    var parsed = OMK.parseFortune(text, S.lang);
    if (OMK.checkFortune(parsed, match, S.lang)) parsed = OMK.parseFortune(OMK.templateText(S.dept, match, S.lang), S.lang);
    // The fortune in the other language too, so 日本語/English still works after the draw.
    var other = S.lang === "en" ? "ja" : "en", alt = {};
    alt[S.lang] = parsed;
    alt[other] = OMK.parseFortune(OMK.templateText(S.dept, match, other), other);
    S.slip = { fortune: fortune, text: parsed, alt: alt, win: win, no: n, by: "lines" };

    var usePrepared = function (why) {
      pushMon({ answer: text });
      setStep(3, "done", why ? "用意した文章（" + why + "）" : "用意した文章");
      pushMon({ checks: "確認OK：全項目そろい・文字数OK・不適切な表現なし", phase: "done" });
      setStep(4, "done", "印刷");
    };
    S.aiWait = null;
    if (!st.flowUrl) {
      usePrepared("");
    } else {
      // Ask the Power Automate flow while the reveal video plays (about 10 s).
      setStep(3, "run", "Power Automate（生成AI）に問い合わせ中…");
      var slip = S.slip, lang = S.lang;
      var req = { fortune: fortune, age: S.age || "未回答", gender: S.gender, job: S.dept || "未回答", match: match, lang: lang, no: n };
      S.aiWait = OMK.askFlow(st.flowUrl, req, 8000).then(function (res) {
        if (S.slip !== slip) return;
        if (!match) delete res.lines[OMK.MATCH_KEY];
        var err = OMK.checkFortune(res.lines, match, lang);
        if (err) {
          pushMon({ answer: res.raw.slice(0, 600) });
          setStep(3, "done", "生成AI（Power Automate）");
          pushMon({ checks: "確認NG（" + err + "）→ 用意した安全な文章に差し替えて印刷", phase: "done" });
          setStep(4, "warn", "差し替え");
          return;
        }
        slip.text = slip.alt[lang] = res.lines;
        slip.by = "ai";
        pushMon({ answer: linesText(res.lines, lang) });
        setStep(3, "done", "生成AI（Power Automate）");
        pushMon({ checks: "確認OK：全項目そろい・文字数OK・不適切な表現なし", phase: "done" });
        setStep(4, "done", "印刷");
      }, function (e) {
        if (S.slip === slip) usePrepared(String(e.message || e).slice(0, 40));
      }).then(function () { if (S.slip === slip) S.aiWait = null; });
    }

    later(function () { S.screen = "reveal"; render(); }, 60);
  }
  function onRevealDone() {
    if (S.screen !== "reveal") return;
    // Still waiting for the AI (it gives up after 8 s): show 「おみくじを作っています…」 meanwhile.
    if (S.aiWait) {
      root.insertAdjacentHTML("beforeend", '<div class="waiting">' + t("おみくじを作っています…") + "</div>");
      var w = S.aiWait;
      w.then(function () {
        if (S.screen !== "reveal") return;
        S.screen = "result";
        render();
      });
      return;
    }
    S.screen = "result";
    render();
  }
  function linesText(o, lang) {
    return linesOf(o).map(function (k) { return OMK.tr(lang, k) + (lang === "en" ? ": " : "：") + o[k]; }).join("\n");
  }

  /* ---------- reveal: draw clip → fortune clip → (mug winners) win clip ---------- */
  var DRAW_CLIPS = ["media/draw-1.mp4", "media/draw-2.mp4"];
  function mountReveal(host, fortune, win, onDone) {
    var info = OMK.FORTUNE_INFO[fortune], stage = "draw", done = false, safety = 0;
    var end = function () { if (done) return; done = true; clearTimeout(safety); onDone(); };
    var arm = function (fn, ms) { clearTimeout(safety); safety = later(fn, ms); };
    var play = function (v) {
      if (!v.paused) return;
      v.play().catch(function () { v.muted = true; v.play().catch(function () {}); });
    };
    var skip = '<button class="skip" data-act="skip">' + t("スキップ") + "</button>";
    host.onclick = function (e) { if (e.target.closest("[data-act=skip]")) end(); };

    var showDraw = function () {
      host.innerHTML = '<div class="reveal video"><video class="fullvid" src="' + DRAW_CLIPS[Math.floor(OMK.rnd() * DRAW_CLIPS.length)] + '" playsinline></video>' + skip + "</div>";
      var v = host.querySelector("video");
      v.addEventListener("canplay", function () { play(v); });
      v.addEventListener("ended", showReveal);
      v.addEventListener("error", showReveal);
      arm(showReveal, 9000);
    };
    var finish = function () {
      if (done) return;
      if (win && stage !== "win") return showWin();
      end();
    };
    var showReveal = function () {
      if (stage !== "draw" || done) return;
      stage = "reveal";
      var src = "media/reveal-" + info.slug + ".mp4";
      host.innerHTML = '<div class="reveal video"><video class="bgvid" src="' + src + '" autoplay muted playsinline aria-hidden="true"></video>' +
        '<video class="fgvid" src="' + src + '" playsinline></video>' + skip + '<div class="wflash" aria-hidden="true"></div></div>';
      var fl = host.querySelector(".wflash");
      later(function () { if (fl) fl.remove(); }, 700);
      var v = host.querySelector(".fgvid");
      v.addEventListener("canplay", function () { play(v); });
      v.addEventListener("ended", finish);
      v.addEventListener("error", showTitleAnim);
      arm(finish, 9000);
    };
    // Built-in title animation, used when a fortune clip is missing.
    var showTitleAnim = function () {
      host.innerHTML = '<div class="reveal anim title" style="background:' + info.color + '">' + OMK.sparkle("rs1", "#fff") + OMK.sparkle("rs2", "#e9525c") + OMK.sparkle("rs3", "#fff") + "</div>";
      later(function () {
        sfx.pop();
        if (fortune === "大大吉" || win) sfx.fanfare(); else sfx.chime();
        host.firstChild.insertAdjacentHTML("beforeend", '<div class="rtitle">' + OMK.fortuneArt(fortune, "rart") + '<div class="t3d ' + info.slug + '">' + fortune + "</div>" +
          (win ? '<p class="rwin">' + t("マグカップ当選！") + "</p>" : "") + "</div>");
      }, 200);
      arm(finish, 2800);
    };
    var showWin = function () {
      stage = "win";
      sfx.fanfare();
      host.innerHTML = '<div class="reveal video winclip"><video class="fullvid" src="media/win.mp4" playsinline autoplay></video>' + skip + "</div>";
      var v = host.querySelector("video");
      v.addEventListener("canplay", function () { play(v); });
      v.addEventListener("ended", end);
      v.addEventListener("error", end);
      arm(end, 12000);
    };
    showDraw();
  }

  /* ---------- result ---------- */
  function enterResult() {
    var s = S.slip, info = OMK.FORTUNE_INFO[s.fortune];
    OMK.tilt(root.querySelector(".resslip .tc"), { amp: 10, scale: 1.03, glare: 0.35, shadow: 0.55 });
    fillQr();
    stops.push(OMK.titleVideo(root.querySelector("[data-title-fortune]"), info.slug, s.fortune, '<p class="resluck t3d ' + info.slug + '">' + s.fortune + "</p>"));
    var w = root.querySelector("[data-title-win]");
    if (w) stops.push(OMK.titleVideo(w, "win", t("マグカップ当選！"), "<b>" + t("マグカップ当選！") + "</b>"));
    if (st.autoPrint && !S.printed) {
      S.printed = true;
      later(function () { window.print(); }, 700);
    }
  }

  /* ---------- taps ---------- */
  root.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act],[data-lang]");
    if (!el || !root.contains(el)) return;
    if (el.dataset.lang) {
      OMK.unlockAudio();
      sfx.tap();
      if (S.lang === el.dataset.lang) return;
      S.lang = el.dataset.lang;
      if (S.screen === "result") relangResult(); else render();
      return;
    }
    var act = el.dataset.act;
    if (act === "start") start();
    else if (act === "go") go(el.dataset.to);
    else if (act === "chip") {
      sfx.tap();
      var f = el.dataset.field, v = el.dataset.v;
      if (f === "gender") S.gender = v;
      if (f === "age") S.age = v === "答えない" ? "" : v;
      if (f === "dept") S.dept = v === "回答しない" ? "" : v;
      el.parentNode.querySelectorAll(".kchip").forEach(function (b) {
        var on = b === el;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on);
      });
    } else if (act === "ai") {
      sfx.tap();
      S.aiUse = el.dataset.v;
      root.querySelectorAll(".aitile").forEach(function (b) { b.classList.toggle("on", b === el); });
      later(function () { S.screen = "pick"; render(); }, 250);
    } else if (act === "drawer" || act === "random") {
      sfx.tap();
      S.pick = act === "random" ? 1 + Math.floor(OMK.rnd() * 100) : Number(el.dataset.n);
      root.querySelectorAll(".dr").forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.n) === S.pick); });
      root.querySelector(".picked").innerHTML = pickedHtml();
      root.querySelector(".drawbtn").disabled = false;
    } else if (act === "draw") runDraw();
    else if (act === "finish") { sfx.tap(); S.printed = false; reset(); }
  });
  root.addEventListener("click", function (e) {
    if (e.target.closest("a[href]")) sfx.tap();
  });

  // Mug counts and settings changed in the staff window show up here at once.
  OMK.onSettings(function (next) {
    st = next;
    OMK.setSoundEnabled(st.sound);
    root.querySelectorAll("[data-mugs-left]").forEach(function (b) { b.textContent = mugsLeft(); });
  });

  if (st.sound && !OMK.audioAllowed()) S.soundBlocked = true;
  render();
  OMK.bootSplash();
})();
