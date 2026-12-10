/* AIおみくじ: visual pieces (letters flying in, fire titles, tilting card, confetti). */
(function () {
  "use strict";
  var OMK = window.OMK, esc = OMK.esc;

  /** Four-point sparkle. */
  OMK.sparkle = function (cls, color) {
    return '<svg class="sp ' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1C13 8.5 15.5 11 23 12C15.5 13 13 15.5 12 23C11 15.5 8.5 13 1 12C8.5 11 11 8.5 12 1Z" fill="' +
      color + '" stroke="#111827" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  };

  /** The logo picture (black background blends away on the dark screens). */
  OMK.logo = function (height, cls) {
    return '<img src="media/logo.png" alt="AIおみくじ" class="logoimg ' + (cls || "") + '" style="height:' + height + 'px;width:auto">';
  };

  /** 3D fire icon per fortune. */
  var ART_LABEL = { 大大吉: "富士山と朝日", 大吉: "だるま", 中吉: "小判" };
  OMK.fortuneArt = function (fortune, cls) {
    var slug = (OMK.FORTUNE_INFO[fortune] || OMK.FORTUNE_INFO["中吉"]).slug;
    return '<img class="' + (cls || "") + ' artimg" src="media/art/' + slug + '.jpg" alt="' + (ART_LABEL[fortune] || "") + '" width="280" height="280" decoding="async">';
  };

  /** 日本語 / English switch. */
  OMK.langToggle = function (lang, cls) {
    return '<div class="langtoggle ' + (cls || "") + '" role="group" aria-label="言語 / Language">' +
      '<button type="button" data-lang="ja" aria-pressed="' + (lang === "ja") + '" class="' + (lang === "ja" ? "on" : "") + '">日本語</button>' +
      '<button type="button" data-lang="en" aria-pressed="' + (lang === "en") + '" class="' + (lang === "en" ? "on" : "") + '">English</button></div>';
  };

  /* ---------- letters that start scattered and fly into place ---------- */
  var COLORS = ["#ffd76a", "#ff9f43", "#ff5e62", "#ff6ad5", "#c56cf0", "#7c8cff", "#4dd9ff", "#6dffb0"];
  OMK.scatter = function (text, delay, gradient) {
    delay = delay || 0;
    var chars = Array.from(text), n = chars.filter(function (c) { return c !== " "; }).length, i = 0, r = Math.random;
    var words = [[]];
    chars.forEach(function (c) {
      if (c === " ") return words.push([]);
      var st = "--sc:" + COLORS[Math.floor(r() * COLORS.length)] + ";--sx:" + ((r() - 0.5) * 90).toFixed(1) + "vw;--sy:" + ((r() - 0.5) * 80).toFixed(1) +
        "vh;--sr:" + ((r() - 0.5) * 540).toFixed(0) + "deg;--ss:" + (0.4 + r() * 1.4).toFixed(2) + ";animation-delay:" + (delay + r() * 0.6 + i * 0.025).toFixed(3) + "s";
      if (gradient && n > 1) st += ";background-size:" + n * 100 + "% 100%;background-position:" + ((i / (n - 1)) * 100).toFixed(2) + "% 0";
      words[words.length - 1].push('<span class="scl" style="' + st + '">' + esc(c) + "</span>");
      i++;
    });
    return '<span class="' + (gradient ? "scatter grad" : "scatter") + '"><span class="sr-only">' + esc(text) + '</span><span aria-hidden="true">' +
      words.map(function (w, wi) { return (wi > 0 ? " " : "") + '<span class="scw">' + w.join("") + "</span>"; }).join("") + "</span></span>";
  };

  /* ---------- burning title clip with the black background removed (WebGL) ---------- */
  var VS = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
  var FS = "precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb;float m=max(c.r,max(c.g,c.b));float a=smoothstep(.07,.42,m);" +
    "vec2 d=(u-.5)/vec2(.5,.5);float e=1.-smoothstep(.72,1.,length(d*vec2(.86,.9)));gl_FragColor=vec4(c*e*min(1.,a*1.15),a*e);}";

  /**
   * Puts a title clip into `host`: the intro plays once, then a seamless loop.
   * Brightness becomes transparency, so the black background disappears.
   * Without WebGL the video is shown with a CSS screen blend; if it can't play, `fallbackHtml` is shown.
   * Returns a function that stops it.
   */
  OMK.titleVideo = function (host, slug, label, fallbackHtml) {
    host.innerHTML = '<div class="titlevid gl" role="img" aria-label="' + esc(label) + '"><video muted playsinline autoplay preload="auto"></video><canvas></canvas></div>';
    var wrap = host.firstChild, v = wrap.querySelector("video"), canvas = wrap.querySelector("canvas");
    var raf = 0, stopped = false, phase = "intro";
    var noGl = function () {
      cancelAnimationFrame(raf);
      wrap.className = "titlevid blend";
      if (canvas.parentNode) canvas.remove();
    };
    v.addEventListener("ended", function () {
      if (phase !== "intro") return;
      phase = "loop";
      v.src = "media/title/" + slug + "-loop.mp4";
      v.loop = true;
      v.play().catch(function () {});
    });
    v.addEventListener("error", function () {
      if (!stopped) host.innerHTML = fallbackHtml;
      cancelAnimationFrame(raf);
    });
    v.src = "media/title/" + slug + "-intro.mp4";
    v.play().catch(function () {});

    var gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) { noGl(); return stop; }
    var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { noGl(); return stop; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); });
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); });
    gl.clearColor(0, 0, 0, 0);
    var draw = function () {
      raf = requestAnimationFrame(draw);
      if (v.readyState < 2 || !v.videoWidth) return;
      if (canvas.width !== v.videoWidth) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
      } catch (e) {
        // Chrome refuses local video in WebGL unless started with --allow-file-access-from-files.
        noGl();
        return;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    raf = requestAnimationFrame(draw);
    function stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      v.pause();
    }
    return stop;
  };

  /* ---------- a card that tilts toward the pointer, with glare ---------- */
  /**
   * Turns `fig` (a <figure class="tc">) into a tilting card. Its .tc-inner is rotated;
   * a .tc-glare inside follows the pointer. When `onTap` is given, a tap calls it (used to flip).
   */
  OMK.tilt = function (fig, opt) {
    opt = opt || {};
    var amp = opt.amp || 12, scaleTo = opt.scale || 1.05, glare = opt.glare || 0, shadow = opt.shadow || 0;
    var inner = fig.querySelector(".tc-inner"), glares = function () { return fig.querySelectorAll(".tc-glare"); };
    var cur = { rx: 0, ry: 0, s: 1, g: 0 }, tgt = { rx: 0, ry: 0, s: 1, g: 0 }, gx = 50, gy = 50, raf = 0, hover = false;
    var step = function () {
      var moving = false;
      ["rx", "ry", "s", "g"].forEach(function (k) {
        var d = tgt[k] - cur[k];
        if (Math.abs(d) > 0.0005) { cur[k] += d * 0.14; moving = true; } else cur[k] = tgt[k];
      });
      inner.style.transform = "rotateX(" + cur.rx.toFixed(2) + "deg) rotateY(" + cur.ry.toFixed(2) + "deg) scale(" + cur.s.toFixed(3) + ")";
      inner.style.filter = shadow > 0 && hover ? "drop-shadow(0 28px 40px rgba(0,0,0," + shadow + "))" : "drop-shadow(0 12px 24px rgba(0,0,0," + shadow * 0.6 + "))";
      glares().forEach(function (g) {
        g.style.opacity = cur.g.toFixed(3);
        g.style.background = "radial-gradient(circle at " + gx + "% " + gy + "%, rgba(255,255,255," + glare + ") 0%, rgba(255,255,255,0) 55%)";
      });
      raf = moving ? requestAnimationFrame(step) : 0;
    };
    var kick = function () { if (!raf) raf = requestAnimationFrame(step); };
    fig.addEventListener("pointermove", function (e) {
      var r = fig.getBoundingClientRect();
      tgt.rx = ((e.clientY - r.top - r.height / 2) / (r.height / 2)) * -amp;
      tgt.ry = ((e.clientX - r.left - r.width / 2) / (r.width / 2)) * amp;
      gx = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
      gy = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
      kick();
    });
    fig.addEventListener("pointerenter", function () { hover = true; tgt.s = scaleTo; tgt.g = 1; kick(); });
    fig.addEventListener("pointerleave", function () { hover = false; tgt.s = 1; tgt.rx = 0; tgt.ry = 0; tgt.g = 0; kick(); });
    if (opt.onTap) fig.addEventListener("click", opt.onTap);
    step();
  };

  /** Flips a card in two halves (turn edge-on, swap the face, turn back), showing one face at a time. */
  OMK.flipCard = function (fig) {
    var flip = fig.querySelector(".tc-flip"), front = fig.querySelector(".tc-front"), back = fig.querySelector(".tc-back");
    if (!back || fig.dataset.busy) return;
    fig.dataset.busy = "1";
    flip.style.transition = "transform .18s ease-in";
    flip.style.transform = "rotateY(90deg)";
    setTimeout(function () {
      var toBack = back.hidden;
      back.hidden = !toBack;
      front.style.display = toBack ? "none" : "";
      flip.style.transition = "none";
      flip.style.transform = "rotateY(-90deg)";
      void flip.offsetWidth;
      flip.style.transition = "transform .35s cubic-bezier(.2,1.4,.4,1)";
      flip.style.transform = "rotateY(0deg)";
      setTimeout(function () { delete fig.dataset.busy; }, 360);
    }, 180);
  };

  /* ---------- confetti for mug winners ---------- */
  var CONFETTI = ["#e9525c", "#f5cb32", "#1d86cf", "#0bbf5c", "#de1f78", "#f6c68b"];
  OMK.confetti = function () {
    var s = "";
    for (var i = 0; i < 36; i++) {
      s += '<i style="left:' + Math.round(OMK.rnd() * 100) + "%;animation-delay:" + (OMK.rnd() * 1.2).toFixed(2) + "s;animation-duration:" + (2.4 + OMK.rnd() * 1.6).toFixed(2) +
        "s;background:" + CONFETTI[i % CONFETTI.length] + ";transform:rotate(" + Math.round(OMK.rnd() * 360) + 'deg)"></i>';
    }
    return '<div class="confetti" aria-hidden="true">' + s + "</div>";
  };
})();
