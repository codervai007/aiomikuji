/* AIおみくじ: スタッフ設定 (behind a PIN). */
(function () {
  "use strict";
  var OMK = window.OMK, esc = OMK.esc;
  var root = document.getElementById("staff");

  // The PIN only keeps visitors out of this screen; it is not strong security.
  // To change it, edit the number below.
  var PIN = "1234";
  var OK_KEY = "omikuji-staff-ok";

  var st = OMK.loadSettings(), armed = false, armTimer = 0;
  var save = function (fn) { st = OMK.updateSettings(fn); drawTally(); drawProb(); };

  function pinScreen() {
    root.innerHTML = '<main class="pinpage"><form class="pincard"><h1>スタッフ設定</h1><p class="small">PINを入力してください</p>' +
      '<input type="password" inputmode="numeric" autocomplete="off" aria-label="PIN" autofocus><p class="warn" hidden>PINがちがいます</p>' +
      '<button class="btn primary big" type="submit">ひらく</button></form></main>';
    var form = root.querySelector("form"), input = form.querySelector("input"), warn = form.querySelector(".warn");
    input.addEventListener("input", function () { warn.hidden = true; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (input.value === PIN) {
        try { sessionStorage.setItem(OK_KEY, "1"); } catch (err) { /* ignore */ }
        panel();
      } else {
        warn.hidden = false;
        input.value = "";
      }
    });
    input.focus();
  }

  function panel() {
    root.innerHTML = '<main class="staffpage"><div class="wrap"><div class="sechd"><div><h2>スタッフ設定</h2><p>この端末のおみくじ画面・モニターに、すぐに反映されます。</p></div>' +
      '<div class="cta"><a class="btn" href="omikuji.html" target="_blank">おみくじ画面を開く</a><a class="btn" href="monitor.html" target="_blank">モニターを開く</a></div></div>' +
      '<section class="staff open"><h3 style="margin-top:8px">ブースの動き</h3><div class="srow">' +
      '<label class="toggle"><input type="checkbox" data-k="sound"' + (st.sound ? " checked" : "") + "> 効果音を鳴らす</label>" +
      '<label class="toggle"><input type="checkbox" data-k="autoPrint"' + (st.autoPrint ? " checked" : "") + "> 結果画面で自動印刷する</label>" +
      '<a class="btn" href="omikuji.html?test=win" target="_blank" rel="noreferrer">当たりをテストする（記録されません）</a></div>' +
      '<p class="small">start-booth.bat で起動すると、印刷ダイアログなしで既定のプリンター（80mmサーマル推奨）に出ます。</p></section>' +
      '<section class="staff open"><h3 style="margin-top:8px">生成AI（Power Automate）</h3>' +
      '<p class="small">フローの「HTTP 要求の受信時」のURLを貼り付けると、おみくじの文をAIが書きます。空欄なら用意した文章だけを使います。8秒以内に返事がないときも用意した文章を使います。</p>' +
      '<div class="srow"><label style="flex:1 1 420px">フローのURL <input type="url" data-flow placeholder="https://…" value="' + esc(st.flowUrl) + '" style="width:100%"></label>' +
      '<button class="ghost" type="button" data-flowtest>接続テスト</button></div>' +
      '<pre class="small" data-flowout style="white-space:pre-wrap;margin:8px 0 0" hidden></pre></section>' +
      '<section class="staff open"><p class="small">当たり確率 ＝ 残りのマグカップ ÷ 残りの想定来場者。1日を通して均等に当たりが出ます。設定はこの端末だけに保存されます。</p>' +
      '<div class="srow"><label>想定来場者 <input type="number" min="1" data-k="expected" value="' + st.expected + '"></label>' +
      '<label>マグカップ数 <input type="number" min="0" max="50" data-k="mugs" value="' + st.mugs + '"></label>' +
      '<button class="ghost" type="button" data-reset>カウントと記録をリセット</button><span class="small" data-prob></span></div>' +
      '<h3>職種リスト</h3><p class="small">1行に1職種。欄の外をタップすると、おみくじ画面に反映されます（「回答しない」は自動で付きます）。</p>' +
      '<textarea rows="8" aria-label="職種リスト" data-depts>' + esc(st.depts.join("\n")) + "</textarea>" +
      '<h3>アンケート集計（AIの利用 × 職種）</h3><p class="small" data-summary></p><div class="scroll"><table class="tally"><tbody data-tally></tbody></table></div>' +
      '<div class="srow"><button class="ghost" type="button" data-csv>CSVをコピー</button><button class="ghost" type="button" data-dl>CSVを保存</button><span class="small" data-msg></span></div>' +
      '<textarea rows="6" readonly aria-label="CSV" data-csvbox hidden></textarea>' +
      '<p class="small">記録するのは時刻・職種・AIの利用・運勢・当たりだけです（性別・年齢は記録しません）。</p></section></div></main>';

    var q = function (s) { return root.querySelector(s); };
    root.querySelectorAll("input[type=checkbox]").forEach(function (c) {
      c.addEventListener("change", function () { save(function (s) { s[c.dataset.k] = c.checked; return s; }); });
    });
    q("[data-k=expected]").addEventListener("input", function (e) {
      save(function (s) { s.expected = Math.max(1, Number(e.target.value) || 1); return s; });
    });
    q("[data-k=mugs]").addEventListener("input", function (e) {
      save(function (s) { s.mugs = Math.min(50, Math.max(0, Number(e.target.value) || 0)); return s; });
    });
    q("[data-flow]").addEventListener("change", function (e) {
      var v = e.target.value.trim();
      save(function (s) { s.flowUrl = v; return s; });
      if (v && !st.flowUrl) flowOut("URLは https:// で始まる必要があります。", true);
    });
    q("[data-flowtest]").addEventListener("click", function () {
      var v = q("[data-flow]").value.trim();
      save(function (s) { s.flowUrl = v; return s; });
      if (!st.flowUrl) return flowOut("URLを入力してください（https:// で始まるもの）。", true);
      flowOut("送信中…（最大8秒）");
      var sample = { fortune: "大吉", age: "30代", gender: "回答しない", job: "営業系", match: "IT・エンジニア系", lang: "ja", no: 1 };
      var t0 = Date.now();
      OMK.askFlow(st.flowUrl, sample, 8000).then(function (res) {
        var sec = ((Date.now() - t0) / 1000).toFixed(1), err = OMK.checkFortune(res.lines, sample.match, "ja");
        var lines = Object.keys(res.lines).map(function (k) { return k + "：" + res.lines[k]; }).join("\n");
        flowOut((err ? "返事は来ましたが、使えない内容です（" + err + "）。\n" : "OK（" + sec + "秒）。この文がおみくじに使われます。\n") +
          (lines || "（仕事運・健康運・ひとこと が見つかりません）") + "\n\n受け取った内容：\n" + res.raw.slice(0, 800), !!err);
      }, function (e) {
        flowOut("つながりませんでした：" + (e.message || e) + "\n・URLが正しいか\n・フローがオンになっているか\n・「応答」アクションに Access-Control-Allow-Origin: * があるか\n・このPCがインターネットにつながっているか", true);
      });
    });
    q("[data-reset]").addEventListener("click", function (e) {
      if (!armed) {
        armed = true;
        e.target.textContent = "もう一度押すとリセット";
        armTimer = setTimeout(function () { armed = false; e.target.textContent = "カウントと記録をリセット"; }, 3000);
        return;
      }
      clearTimeout(armTimer);
      armed = false;
      e.target.textContent = "カウントと記録をリセット";
      save(function (s) { s.drawn = 0; s.won = 0; s.log = []; return s; });
    });
    q("[data-depts]").addEventListener("blur", function (e) {
      var seen = {}, list = e.target.value.split("\n").map(function (s) { return s.trim(); }).filter(function (s) { return s && !seen[s] && (seen[s] = 1); }).slice(0, 40);
      save(function (s) { s.depts = list.length ? list : OMK.DEFAULT_DEPTS.slice(); return s; });
      e.target.value = st.depts.join("\n");
    });
    q("[data-csv]").addEventListener("click", function () {
      var text = csv(), box = q("[data-csvbox]"), msg = q("[data-msg]");
      navigator.clipboard.writeText(text).then(function () {
        msg.textContent = st.log.length + "件をコピーしました";
        box.hidden = true;
      }, function () {
        box.value = text;
        box.hidden = false;
        msg.textContent = "コピーできなかったので、下の欄から選択してコピーしてください";
      });
    });
    q("[data-dl]").addEventListener("click", function () {
      // With a BOM so Excel opens the Japanese text correctly.
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + csv()], { type: "text/csv" }));
      a.download = "aiomikuji-" + new Date().toISOString().slice(0, 10) + ".csv";
      a.click();
      q("[data-msg]").textContent = st.log.length + "件を保存しました";
    });
    drawProb();
    drawTally();
  }

  function flowOut(text, bad) {
    var el = root.querySelector("[data-flowout]");
    el.hidden = false;
    el.textContent = text;
    el.style.color = bad ? "#ff8a80" : "";
  }
  function drawProb() {
    var el = root.querySelector("[data-prob]");
    if (!el) return;
    var left = Math.max(0, st.mugs - st.won), prob = Math.min(1, left / Math.max(1, st.expected - st.drawn));
    el.textContent = "次の1枚の当たり確率：" + (prob * 100).toFixed(1) + "%";
  }
  function drawTally() {
    var body = root.querySelector("[data-tally]");
    if (!body) return;
    var cnt = function (d, a) { return st.log.filter(function (r) { return (d == null || r.dept === d) && (a == null || r.ai === a); }).length; };
    var rows = [];
    st.depts.concat(st.log.map(function (r) { return r.dept; }), ["回答しない"]).forEach(function (d) {
      if (rows.indexOf(d) < 0 && (cnt(d, null) || st.depts.indexOf(d) >= 0)) rows.push(d);
    });
    var used = cnt(null, "毎日使っている") + cnt(null, "ときどき使う"), answered = st.log.length - cnt(null, "未回答");
    root.querySelector("[data-summary]").textContent = st.log.length
      ? "回答 " + answered + "人のうち、業務でAIを使っている（毎日＋ときどき）：" + used + "人（" + (answered ? Math.round((used / answered) * 100) : 0) + "%）"
      : "まだ記録がありません";
    body.innerHTML = "<tr><th>職種</th>" + OMK.AI_USE_COLS.map(function (a) { return "<th>" + a + "</th>"; }).join("") + "<th>計</th></tr>" +
      rows.map(function (d) {
        return "<tr><td>" + esc(d) + "</td>" + OMK.AI_USE_COLS.map(function (a) { return "<td>" + cnt(d, a) + "</td>"; }).join("") + "<td>" + cnt(d, null) + "</td></tr>";
      }).join("") +
      "<tr><td>合計</td>" + OMK.AI_USE_COLS.map(function (a) { return "<td>" + cnt(null, a) + "</td>"; }).join("") + "<td>" + st.log.length + "</td></tr>";
  }
  function csv() {
    return "時刻,職種,AIの利用,運勢,当たり\n" + st.log.map(function (r) {
      return [new Date(r.t).toLocaleString("ja-JP"), r.dept, r.ai, r.f, r.win ? "当たり" : ""].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\n");
  }

  // Draws made on the おみくじ screen update the tally here.
  OMK.onSettings(function (next) { st = next; drawTally(); drawProb(); });

  var ok = false;
  try { ok = sessionStorage.getItem(OK_KEY) === "1"; } catch (e) { /* ignore */ }
  if (ok) panel(); else pinScreen();
  OMK.bootSplash();
})();
