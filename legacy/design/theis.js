/* ==========================================================================
   مَجْرَى — theis.js
   The shared transient Theis solve that well3d.js reads (global.RF.Theis).

   well3d.js documents this contract:
     RF.Theis.solve({ Q, T, lS, t, rw }) -> { sw, R, S, sAt(r) }
       s(r,t) = Q W(u) / (4 pi T),   u = r^2 S / (4 T t),   R = 1.5 sqrt(T t / S)

   This file was missing from the repository, so well3d.js could only print
   "design/theis.js غير محمّل". It is written here to that documented contract,
   and W(u) is the same routine sims/drawdown-cone.html uses (power series for
   u < 1, midpoint integration above it), so the 2D simulation and the 3D scene
   cannot disagree on a number.
   ========================================================================== */
(function (global) {
  "use strict";

  function fact(k) { var f = 1, i; for (i = 2; i <= k; i++) f *= i; return f; }

  function W(u) {
    if (u <= 0) return 40;
    if (u < 1) {
      var s = -0.5772156649 - Math.log(u), k, sign = 1;
      for (k = 1; k < 40; k++) { s += sign * Math.pow(u, k) / (k * fact(k)); sign = -sign; }
      return s;
    }
    var n = 4000, h = u / n, sum = 0, i, x;
    for (i = 0; i < n; i++) { x = u + (i + 0.5) * h; sum += Math.exp(-x) / x * h; }
    return sum;
  }

  function solve(p) {
    var Q = p.Q, T = p.T, t = p.t, rw = p.rw, S = Math.pow(10, p.lS);
    var c = 4 * Math.PI * T;
    function sAt(r) { return Q * W(r * r * S / (4 * T * t)) / c; }
    return {
      sw: sAt(rw),
      R: 1.5 * Math.sqrt(T * t / S),
      S: S, Q: Q, T: T, t: t, rw: rw,
      u: rw * rw * S / (4 * T * t),
      sAt: sAt
    };
  }

  var RF = global.RF = global.RF || {};
  RF.Theis = { solve: solve, W: W };
})(typeof window !== "undefined" ? window : this);
