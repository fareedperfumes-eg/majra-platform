(function () {
  "use strict";
  var S = window.SERIES;
  if (!S) return;
  function docs() {
    var out = [];
    (S.seasons || []).forEach(function (se) {
      (se.episodes || []).forEach(function (ep) {
        var text = "";
        (ep.transcript || []).forEach(function (b) {
          if (b.ar) text += " " + b.ar;
          if (b.lines) text += " " + b.lines.join(" ");
          if (b.cap && b.cap.ar) text += " " + b.cap.ar;
          if (b.items) b.items.forEach(function (it) { text += " " + (it.ar || it); });
        });
        out.push([
          "الحلقة " + ep.n + ": " + ep.title.ar,
          "episode.html?ep=" + encodeURIComponent(ep.id),
          "lesson",
          "سلسلة " + se.title.ar + " · حلقة " + ep.n + " من " + se.episodes.length,
          text.replace(/\s+/g, " ").trim(),
          ""
        ]);
      });
    });
    return out;
  }
  window.SERIES_SEARCH_DOCS = docs;
  if (window.SEARCH_UNIFIED && window.SEARCH_UNIFIED.docs) {
    docs().forEach(function (d) { window.SEARCH_UNIFIED.docs.push(d); });
    window.SEARCH_UNIFIED.count = window.SEARCH_UNIFIED.docs.length;
  }
})();
