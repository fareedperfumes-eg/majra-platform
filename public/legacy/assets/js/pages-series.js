/* ==========================================================================
   السلسلة: صفحة المواسم والحلقات، وصفحة الحلقة (مشغّل + نص + تقدم).
   التقدم محلي في المتصفح فقط، مفيش سيرفر.
   ========================================================================== */
(function () {
  "use strict";
  var App = window.App;
  var Pages = (window.Pages = window.Pages || {});
  var KEY = "rafid.series.v1";

  function seasons() { return (window.SERIES && window.SERIES.seasons) || []; }
  function load() {
    try { return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function save(o) {
    try { window.localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode */ }
  }
  function allEps() {
    var out = [];
    seasons().forEach(function (s) { (s.episodes || []).forEach(function (e) { out.push({ season: s, ep: e }); }); });
    return out;
  }
  function find(id) {
    var hit = null;
    allEps().forEach(function (x) { if (x.ep.id === id) hit = x; });
    return hit;
  }
  function first() { return allEps()[0] || null; }
  function state(id) { return load()[id] || null; }
  function stamp(id, patch) {
    var m = load();
    var cur = m[id] || {};
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) cur[k] = patch[k];
    cur.at = Date.now();
    m[id] = cur;
    save(m);
    return cur;
  }
  function lastWatched() {
    var m = load(), best = null;
    for (var id in m) if (m[id] && (!best || (m[id].at || 0) > (best.at || 0))) best = { id: id, at: m[id].at || 0 };
    return best ? find(best.id) : null;
  }
  function clock(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return App.ltr(m + ":" + (s < 10 ? "0" + s : s));
  }
  function chip(st, ep) {
    if (ep && ep.status === "soon") return '<span class="chip outline">' + App.esc(App.lang === "ar" ? "قريب" : "soon") + "</span>";
    if (st && st.done) return '<span class="chip built dot">' + App.esc(App.lang === "ar" ? "خلصتها" : "watched") + "</span>";
    if (st && st.sec > 5) return '<span class="chip outline">' + App.esc(App.lang === "ar" ? "وقفت عند " : "at ") + clock(st.sec) + "</span>";
    if (ep && ep.status === "available") return '<span class="chip built">' + App.esc(App.lang === "ar" ? "متاحة" : "available") + "</span>";
    return '<span class="chip outline">' + App.esc(App.lang === "ar" ? "لسه ما بدأتش" : "not started") + "</span>";
  }

  Pages.series = {
    render: function () {
      var ss = seasons();
      if (!ss.length) return '<div class="wrap"><p>' + App.esc(App.lang === "ar" ? "السلسلة لسه ما وصلتش." : "The series has not arrived yet.") + "</p></div>";
      var s = ss[0];
      var eps = s.episodes || [];
      var m = load();
      var done = eps.filter(function (e) { return m[e.id] && m[e.id].done; }).length;
      var last = lastWatched();
      var pct = eps.length ? Math.round((done / eps.length) * 100) : 0;
      var rows = eps.map(function (e) {
        return '<li class="ser-row"><a href="episode.html?ep=' + encodeURIComponent(e.id) + '">' +
          '<span class="ser-num">' + App.ltr(String(e.n)) + "</span>" +
          '<span class="ser-t"><b>' + App.esc(e.title.ar) + "</b>" +
            '<span class="ser-sub">' + App.esc(App.lang === "ar" ? "حلقة " : "episode ") + App.ltr(e.n + " / " + eps.length) +
            " · " + App.ltr(String(e.minutes)) + (App.lang === "ar" ? " د" : " min") + "</span></span>" +
          chip(m[e.id], e) + "</a></li>";
      }).join("");
      var cont = "";
      if (last) {
        cont = '<div class="ser-cont"><div><h3>' + App.esc(App.lang === "ar" ? "واصل من مكانك" : "Continue where you stopped") + "</h3>" +
          "<p>" + App.esc(last.ep.title.ar) + " · " + App.esc(App.lang === "ar" ? "حلقة " : "episode ") + App.ltr(last.ep.n + " / " + (last.season.episodes || []).length) + "</p></div>" +
          '<a class="btn" href="episode.html?ep=' + encodeURIComponent(last.ep.id) + '">' +
          App.esc(App.lang === "ar" ? "كمّل" : "Resume") + "</a></div>";
      }
      return '<div class="wrap ser">' +
        '<p class="kicker">' + App.esc(App.lang === "ar" ? "سلسلة" : "Series") + "</p>" +
        "<h1>" + App.esc(s.title.ar) + "</h1>" +
        '<p class="lead">' + App.esc(s.note ? s.note.ar : "") + "</p>" +
        '<div class="ser-prog"><div class="ser-bar"><i style="width:' + pct + '%"></i></div>' +
        "<span>" + App.esc(App.lang === "ar" ? "خلصت " : "watched ") + App.ltr(done + " / " + eps.length) + "</span></div>" +
        cont +
        '<ol class="ser-list">' + rows + "</ol>" +
        '<p class="muted">' + App.esc(App.lang === "ar"
          ? "الفيديو بيحمّل لما تدوس عليه بس. الصوت والملصق أخف على نت ضعيف."
          : "The video only loads when you press play. Audio and the poster are lighter on a weak connection.") + "</p>" +
        "</div>";
    }
  };


  /* الحقول الجديدة: الوحدات، وأرقام الحلقة بمصادرها، وسكربت الفيديو، وأسئلة آخر الحلقة.
     الصفحة القديمة بتعرضها تحت النص، والصفحة الحيّة (Next) بتعرضها بنفس الترتيب. */
  function extra(e) {
    var ar = function (x) { return App.lang === "ar" ? App.esc(x) : App.esc(x); };
    var out = "";
    if (e.idea && e.idea.ar) {
      out += '<section class="block"><h2>' + ar("فكرة الحلقة") + "</h2><p>" + ar(e.idea.ar) + "</p></section>";
    }
    if (e.units && e.units.length) {
      out += '<section class="block"><h2>' + ar("الوحدات اللي الحلقة بتخدمها") + "</h2><ul class=\"list\">";
      e.units.forEach(function (u) {
        out += "<li><span class=\"mono\" dir=\"ltr\">" + App.esc(u.code) + "</span> " + ar(u.title) +
          (u.part ? ' <span class="chip outline">' + ar("جزئي") + "</span>" : "") + "</li>";
      });
      out += "</ul></section>";
    }
    if (e.numbers && e.numbers.length) {
      out += '<section class="block"><h2>' + ar("أرقام الحلقة ومصادرها") + "</h2>" +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        "<th>" + ar("القيمة") + "</th><th>" + ar("أين تظهر") + "</th><th>" + ar("المصدر") + "</th><th>" + ar("الصفحة") + "</th>" +
        "</tr></thead><tbody>";
      e.numbers.forEach(function (n) {
        out += '<tr><td class="mono" dir="ltr">' + App.esc(n.v) + "</td><td>" + ar(n.what) + "</td><td>" + ar(n.src) + "</td><td>" + ar(n.page) + "</td></tr>";
      });
      out += "</tbody></table></div></section>";
    }
    if (e.script && e.script.scenes && e.script.scenes.length) {
      var total = e.script.scenes.reduce(function (a, x) { return a + (x.dur || 0); }, 0);
      out += '<section class="block"><h2>' + ar("سكربت الفيديو") + "</h2><p class=\"muted\">" +
        App.esc(String(e.script.scenes.length)) + " " + ar("مشاهد") + " · " + App.ltr(Math.round(total / 60)) + " " + ar("دقائق") + "</p><ol class=\"list\">";
      e.script.scenes.forEach(function (sc) {
        out += "<li><b>" + ar("مشهد") + " " + App.ltr(String(sc.n)) + "</b> · " + App.ltr(String(sc.dur)) + " " + ar("ثانية") +
          "<p>" + ar(sc.vo) + "</p><p class=\"muted\">" + ar("على الشاشة:") + " " + ar(sc.screen) + "</p></li>";
      });
      out += "</ol></section>";
    }
    if (e.quiz && e.quiz.length) {
      out += '<section class="block"><h2>' + ar("أسئلة آخر الحلقة") + "</h2><ol class=\"list\">";
      e.quiz.forEach(function (q) {
        out += "<li><b>" + ar(q.q) + "</b><ul class=\"list\">";
        (q.options || []).forEach(function (o, j) {
          out += "<li>" + (j === q.a ? "✓ " : "· ") + ar(o) + "</li>";
        });
        out += "</ul><p class=\"muted\">" + ar("ليه:") + " " + ar(q.why) + "</p></li>";
      });
      out += "</ol></section>";
    }
    return out;
  }

  Pages.episode = {
    render: function () {
      var id = App.qs("ep");
      var hit = find(id) || first();
      if (!hit) return '<div class="wrap"><p>' + App.esc(App.lang === "ar" ? "الحلقة مش موجودة." : "Episode not found.") + "</p></div>";
      var e = hit.ep, s = hit.season, total = (s.episodes || []).length;
      var st = state(e.id);
      var idx = -1;
      (s.episodes || []).forEach(function (x, i) { if (x.id === e.id) idx = i; });
      var next = idx >= 0 ? s.episodes[idx + 1] : null;
      var prev = idx > 0 ? s.episodes[idx - 1] : null;
      /* two sources, one page: an unlisted YouTube id, a hosted mp4, or nothing.
         No player until one of them exists: an empty frame is a promise the page cannot keep. */
      var player = "";
      if (e.videoId) {
        player = '<div class="ep-player ep-embed"><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(e.videoId) +
          '" title="' + App.esc(e.title.ar) + '" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
      } else if (e.video) {
        player = '<div class="ep-player"><video id="epVideo" class="ep-video" poster="' + e.poster + '" preload="none" playsinline controls>' +
          '<source src="' + e.video + '" type="video/mp4"></video></div>';
      } else if (e.poster) {
        player = '<figure class="ep-figure"><img src="' + e.poster + '" alt="" loading="lazy" width="640" height="360"></figure>';
      }
      var audio = e.audio
        ? '<button class="btn ghost" id="epAudioBtn" type="button">' + App.esc(App.lang === "ar" ? "اسمع الحلقة" : "Listen to the episode") + "</button>" +
          '<audio id="epAudio" preload="none" controls hidden src="' + e.audio + '"></audio>'
        : '<button class="btn ghost" type="button" disabled title="' + App.esc(App.lang === "ar" ? "النسخة الصوتية لسه" : "Audio not yet") + '">' +
          App.esc(App.lang === "ar" ? "النسخة الصوتية (لسه)" : "Audio (not yet)") + "</button>";
      var nav = '<div class="ep-nav">' +
        (prev ? '<a class="btn ghost sm" href="episode.html?ep=' + encodeURIComponent(prev.id) + '">' + App.esc(App.lang === "ar" ? "الحلقة السابقة" : "Previous") + "</a>" : "<span></span>") +
        (next ? '<a class="btn sm" href="episode.html?ep=' + encodeURIComponent(next.id) + '">' + App.esc(App.lang === "ar" ? "الحلقة اللي بعدها" : "Next episode") + "</a>" : "") +
        "</div>";
      return '<div class="wrap ep">' +
        '<p class="kicker"><a href="series.html">' + App.esc(s.title.ar) + "</a> · " +
          App.esc(App.lang === "ar" ? "حلقة " : "episode ") + App.ltr(e.n + " / " + total) + "</p>" +
        "<h1>" + App.esc(e.title.ar) + "</h1>" +
        '<p class="muted">' + App.ltr(String(e.minutes)) + (App.lang === "ar" ? " دقايق" : " min") + " · " + chip(st, e) + "</p>" +
        player + '<div class="ep-tools">' + audio + "</div>" +
        '<div id="epProgress" class="ep-prog" data-ep="' + e.id + '"></div>' +
        '<h2 id="epText">' + App.esc(App.lang === "ar" ? "نص الحلقة" : "Episode text") + "</h2>" +
        '<p class="muted">' + App.esc(App.lang === "ar"
          ? "النص هو نفسه اللي بيدخل البحث وعارض الدروس، مش صفحة فيديو بس."
          : "The same text feeds search and the lesson viewer.") + "</p>" +
        '<div id="epDeck" class="ep-deck"></div>' +
        nav + "</div>";
    },
    after: function () {
      var id = App.qs("ep");
      var hit = find(id) || first();
      if (!hit) return;
      var e = hit.ep;
      var st = state(e.id) || {};
      stamp(e.id, { seen: true });

      var deckEl = document.getElementById("epDeck");
      if (deckEl && window.Deck && e.transcript && e.transcript.length) {
        var lesson = { intro: { ar: "", en: "" }, blocks: e.transcript };
        window.Deck.create(deckEl, window.Deck.buildSlides(lesson, 1, { kicker: App.lang === "ar" ? "نص الحلقة" : "Episode text" }), {});
      }

      var deckHost = document.getElementById("epDeck");
      if (deckHost && deckHost.parentNode && extra(e)) {
        var extraEl = document.createElement("div");
        extraEl.className = "ep-extra";
        extraEl.innerHTML = extra(e);
        deckHost.parentNode.insertBefore(extraEl, deckHost.nextSibling);
      }

      var line = document.getElementById("epProgress");
      function paint(sec) {
        if (!line) return;
        line.innerHTML = sec > 5
          ? '<span class="chip outline">' + App.esc(App.lang === "ar" ? "وقفت عند " : "stopped at ") + clock(sec) + "</span>"
          : "";
      }
      paint(st.sec || 0);

      var v = document.getElementById("epVideo");
      if (v) {
        if (st.sec > 5) {
          v.addEventListener("loadedmetadata", function once() {
            v.removeEventListener("loadedmetadata", once);
            try { v.currentTime = st.sec; } catch (err) { /* ignore */ }
          });
        }
        var last = 0;
        v.addEventListener("timeupdate", function () {
          if (Math.abs(v.currentTime - last) < 4) return;
          last = v.currentTime;
          var done = v.duration ? v.currentTime / v.duration > 0.9 : false;
          stamp(e.id, { sec: Math.round(v.currentTime), done: done || !!(state(e.id) || {}).done });
          paint(v.currentTime);
        });
        v.addEventListener("ended", function () { stamp(e.id, { done: true, sec: Math.round(v.duration || 0) }); });
      }

      var ab = document.getElementById("epAudioBtn");
      var au = document.getElementById("epAudio");
      if (ab && au) ab.addEventListener("click", function () {
        au.hidden = false;
        ab.hidden = true;
        au.play().catch(function () { /* user can press play */ });
      });
    }
  };
})();
