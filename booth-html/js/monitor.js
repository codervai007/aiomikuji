/* AIおみくじ: 裏側モニター. Follows the おみくじ screen open in another window of this browser. */
(function () {
  "use strict";
  var OMK = window.OMK, esc = OMK.esc;
  var root = document.getElementById("monitor");
  var STEPS = [
    ["来場者", "入力する", "性別・年齢・職種を選び、引き出しを選ぶ"],
    ["プログラム", "運勢・当たりを抽選", "公平さのため、AIではなく乱数で決める"],
    ["プログラム", "指示文を組み立てる", "抽選結果と入力を、指示文に差し込む"],
    ["生成AI", "文章を書く", "指示文を読み、その人向けの文章をその場で作る"],
    ["プログラム", "確認して印刷", "文字数や不適切な表現をチェックする"],
  ];
  var m = OMK.readMonitor(), st = OMK.loadSettings();

  root.innerHTML = '<video class="kbg" src="media/home-bg.mp4" autoplay muted loop playsinline aria-hidden="true"></video>' +
    '<header class="mhd"><div><p class="pill">IT Connect Fes 2026 ・ IT統括部 アプリケーションサポート</p><h1 class="mtitle"><a href="index.html" class="logolink" aria-label="ホームへ戻る">' +
    OMK.logo(110) + '</a><span>裏側モニター</span></h1></div><div class="mstats" data-stats></div></header>' +
    '<ol class="mflow" data-flow></ol><div class="mpair"><section><h2>① プログラムが作る指示文</h2><pre data-prompt></pre></section>' +
    '<section class="manswer"><h2>② 生成AIの答え</h2><pre data-answer></pre><div data-extra></div></section></div>' +
    '<footer class="mfoot">' + OMK.sparkle("ms1", "#e9525c") + "<p><b>ポイント</b>AIに任せるのは「文章づくり」だけ。公平さが必要な抽選や、安全のための確認はプログラムと人が担います。</p></footer>";

  var q = function (s) { return root.querySelector(s); };
  function draw() {
    var stale = m.phase === "idle" || (m.phase === "done" && Date.now() - m.at > 45000);
    var used = st.log.filter(function (r) { return r.ai === "毎日使っている" || r.ai === "ときどき使う"; }).length;
    var answered = st.log.filter(function (r) { return r.ai !== "未回答"; }).length;
    q("[data-stats]").innerHTML = "<div><span>体験した人</span><b>" + st.drawn + "</b></div><div><span>当たり残り</span><b>" + Math.max(0, st.mugs - st.won) + "<small>/" + st.mugs +
      "</small></b></div><div><span>業務でAIを使う人</span><b>" + (answered ? Math.round((used / answered) * 100) : 0) + "<small>%</small></b></div>";
    q("[data-flow]").innerHTML = STEPS.map(function (x, i) {
      var step = (m.steps || [])[i] || { s: "idle", t: "" }, s = stale ? "idle" : step.s;
      return '<li data-s="' + s + '"><span class="mnode">' + (i + 1) + '</span><span class="' + (i === 3 ? "mwho ai" : "mwho") + '">' + x[0] + "</span><b>" + x[1] + "</b><em>" +
        esc(stale ? x[2] : step.t || x[2]) + "</em></li>";
    }).join("");
    q("[data-prompt]").textContent = stale ? "次の方をお待ちしています。\nタッチパネルでおみくじを引くと、ここにAIへの指示文が表示されます。" : m.prompt || "…";
    q("[data-answer]").textContent = stale ? "AIは「次に来そうな言葉」を1つずつ選んで文章を組み立てます。\nだから同じ運勢でも、毎回ちがう文章になります。" : m.answer || "…";
    var extra = "";
    if (!stale && m.checks) extra += '<p class="mchecks">' + esc(m.checks) + "</p>";
    if (!stale && m.fortune) {
      extra += '<div class="mresult" style="background:' + OMK.FORTUNE_INFO[m.fortune].color + '">' + OMK.fortuneArt(m.fortune, "mart") + "<b>" + m.fortune + "</b>" +
        (m.win ? '<span class="mwin">当たり！</span>' : "") + "</div>";
    }
    var ex = q("[data-extra]");
    if (ex.innerHTML !== extra) ex.innerHTML = extra;
  }

  OMK.onMonitor(function (next) { m = next; draw(); });
  OMK.onSettings(function (next) { st = next; draw(); });
  setInterval(draw, 2000);
  draw();
  OMK.bootSplash();
})();
