/* AIおみくじ: start page with the three screens. */
(function () {
  "use strict";
  var OMK = window.OMK;
  var SCREENS = [
    ["omikuji.html", "media/card-omikuji.jpg", "一", "おみくじ画面", "来場者がさわるタッチパネルの画面。全画面・横向きで使います。"],
    ["monitor.html", "media/intro-poster.jpg", "二", "裏側モニター", "ブース後方の大きな画面。おみくじ画面の動きがリアルタイムで映ります。"],
    ["staff.html", "media/home-bg-poster.jpg", "三", "スタッフ設定", "当たりの数・職種・アンケート集計（PINが必要）。"],
  ];
  var root = document.getElementById("home");
  root.innerHTML = '<div class="wrap"><div class="herocard">' + OMK.sparkle("sp1", "#e9525c") + OMK.sparkle("sp2", "#86efac") +
    "<div>" + OMK.logo(200, "homelogo") + '<h1 class="sr-only">AIおみくじ ブース</h1><p class="lead">同じパソコンで「おみくじ画面」と「裏側モニター」を別々のウィンドウで開くと、自動で連動します。</p></div>' +
    '<div class="herovidwrap"><video class="herovid" src="media/hero.mp4" poster="media/intro-poster.jpg" autoplay muted loop playsinline aria-label="AIからおみくじへ変わる映像"></video></div></div>' +
    '<div class="launch">' + SCREENS.map(function (s) {
      return '<figure class="tc" style="width:100%;height:300px"><div class="tc-inner" style="width:100%;height:300px"><div class="tc-flip">' +
        '<div class="tc-face tc-front" style="border-radius:18px"><img src="' + s[1] + '" alt="' + s[3] + '" class="tc-img" style="border-radius:18px"><div class="tcshade"></div>' +
        '<div class="tc-layer" style="transform:translateZ(40px)"><h3 class="tctitle"><span class="num">' + s[2] + "</span>" + s[3] + '</h3><span class="tchint">タップで裏返す</span></div>' +
        '<div class="tc-glare" style="border-radius:18px;opacity:0"></div></div>' +
        '<div class="tc-face tc-back" style="border-radius:18px" hidden><div class="tcback"><h3><span class="num">' + s[2] + "</span>" + s[3] + "</h3><p>" + s[4] +
        '</p><a class="btn primary" href="' + s[0] + '">開く →</a></div><div class="tc-glare" style="border-radius:18px;opacity:0"></div></div>' +
        "</div></div></figure>";
    }).join("") + "</div></div>";
  root.querySelectorAll(".tc").forEach(function (fig) {
    OMK.tilt(fig, {
      amp: 12, scale: 1.05, glare: 0.5, shadow: 0.5,
      onTap: function (e) { if (!e.target.closest("a")) OMK.flipCard(fig); },
    });
  });
  OMK.bootSplash();
})();
