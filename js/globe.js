/* Brightvane hero globe.
   Draws a dot-matrix Earth (Natural Earth land, public domain) on a canvas,
   with industries pinned to real cities and arcs flying between them.
   Spins on its own, can be dragged, follows the site theme, and pauses
   when off screen. Respects prefers-reduced-motion (draws one still frame). */
(function () {
  var box = document.querySelector('.globe__box');
  var stage = box && box.querySelector('.globe__stage');
  var canvas = stage && stage.querySelector('canvas');
  if (!canvas || !canvas.getContext) return;

  // Land mask: rows every 1.5deg from -56 to 80, round(240*cos(lat)) cells per row, 1 bit per cell.
  var LAND = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAAAAAAAAADjAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAABgAAAAAAAAPAAAAAAAAAAAAAAAAAADAAAAAAAAAHgAAAAAAAAAAAAAAAAIAEAAAAAAAAA/AAAAAAAAAAAAAAAAAMADAAAAAAAAAH4AAAAAAAAAAAAAAAAAAACAAAAAAAAAH+AAAAAAAAAAAAAAAAAaAAYAAAAAAAAAf8AAAAAAAAAAAAAAAAAfgAAAAAAAAAAAD/AAAAAAAAAAAAAAABAD/AAgAAAAAAAAAD/4AAAAAA+AAAAAAAA+BfwAAAAAAAAAAAAf/gAAAAAD+AAAAAAAA/H/4AAAAAAAAAAAAP/4AAAAAB/gAAAAAAAP///AAAAAAAAAAAAA//gAAAAAD/gAAAAAAAf///AAAAAAAAAAAAAf/4AAAAAB/4AAAAAAAH///wAAAAAAAAAAAAA//gAAAAAH/wAAAAAAAP///wAAAAAAAAAAAAA//wAAAAAD/8DAAAAAAD///4AAAAAAAAAAAAAH//wAAAAAf/wcAAAAAAP///gAAAAAAAAAAAAAH//4AAAAAf/wcAAAAAAD///gBAAAAAAAAAAAAB///AAAAAH/+BwAAAAAAD//8AAAAAAAAAAAAAAH//+AAAAAP/+DgAAAAAAB//4AAAAAAAAAAAAAAH///AAAAAP//x4AAAAAAAf/cAAAAAAAAAAAAAAD///4AAAAB//+GAAAAAAAB/jgAIAAAAAAAAAAAA////AAAAAD//8MAAAAAAABfEAAAAAAAAAAAAAAB////AAAAAD//4AAAAAAAAAPEAAAAAAAAAAAAAAB////wAAAAB//+AAAAAAAAAABAAAAAAAAAAAAAAAf///+AAAAAf//gAAAAAAABIABgAAAAAAAAAAAAAH////4AAAAB//8AAAAAAAHAAHsAAAAAAAAAAAAAAf////gAAAAP//wAAAAAADQAAPwQAAAAAAAAAAAAB////8AAAAA///AAAAAAAYAAB+EAAAAAAAAAAAAAD////wAAAAB///gAAAAAA4MSP8EAAAAAAAAAAAAAD///8AAAAAD///gAAAAABx9gNgAAAAAAAAAAAAAAD///wAAAAAD///wAAAAABh8AIAAAAAAAAAAAAAAAB///gAAAAAD///4AAAAADh+5AAAAAAAAAAAAAAAAA///AAAAAAD///+AAAAAGg+AAAAAAAAAAAAAAAAAA///AAAAAAH///+AAAAAbAcAAAAAAAAAAAAAAAAAB//4AAAAPw////+AAAAAGAcAAAAAAAAAAAAAAAAAD/8AAAAB//////8AAAgAQAhgAAAAAAAAAAAAAAAHf/gAAAAP//////wAAUAEAAcAAAAAAAAAAAAAAABh/wAAAAD//////8AAGAACAEAAAAAAAAAAAAAAAAwFAAAAAD//////jAADgATwCgAAAAAAAAAAAAAAA4AAAAAAD//////wAADgAfwFAAAAAAAAAAAAAAAHwAAAAAAH/////+8AAPAB/AAAAAAAAAAAAAAAAFyAAAAAAAf/////n4AB4Av4DAAAAAAAAAAAAAAH+AAAAAAAH/////z/gA/AP4AgAAAAAAAAAAAAAPjADAAAAAH/////n/wB/gfyAAAAAAAAAAAAAAB+GBgAAAAAf////+//AH/H/IAAAAAAAAAAAAAAPgAwAAAAAH/////P/wP/7/+AAAAAAAAAAAAAAPgAAAAAAAH////+f/gf////IAAAAAAAAAAAAL+AAAAAAAAf////v+QP////9AAAAAAAAAAAAF/AGgAAAAAP////v+H/////8AAAAAAAAAAAAf+AYAAAAAA////9/v//////gAAAAAAAAAAAH/2IAAAAAAH/////P//////gAAAAAAAAAABf//gAAAAAA//99////////8AAAAAAAAAAA///4AAAAAAf/wgP///////wQAAAAAAAAAH///gAAAAAD/wAD///////4HAAAAAAAAAP///4AAAAACfgAH///////DPAAAAAAAAD///+AAAAADwwA//P/////xDAAAAAAAAH///8AAAAAPgEn/5/////4wIAAAAAAAD///+AAAAAPhBn/z/////3AQAAAAAAAf///8AAAAD8GeY4//////wAAAAAAAA////wAAAAP534HH/////+GAAAAAAAP///9AAAAA/Pye//////+MAAAAAAD////0AAAAf/9fP/////+AAAAAAAP///2AAAAH//////////gAAAAAAf///4wAAAf/////////8AAAAAA////+gAACf/////////QAAAAAP//9/wAAF3/////////BAAAAB///f8AABZ////////8DAAIAH//5/gAAOIf//////4BgAEAf//D4AAAhT//////+BwADA//4PwAAECP//////gYAHB//wMAAAA8///////yAD///4OBgAB7//////+uA///8BBgAD3///////8D///5x4MB////////////4w8OA7v//////n///mPgAP5/////4//opD8AHwb////h8nr4/gDgH///AAB44PwAAn/94AAN2H8AAg/4AAABB/AAA+AAAHA/gAIcIAADfwQAAAAA38YAgAA=';
  var D = Math.PI / 180;
  var INDUSTRIES = [
    ['eCommerce', 25.2, 55.3], ['Real estate', 51.5, -0.1], ['Fintech', 40.7, -74.0],
    ['Supply chain', 1.35, 103.8], ['Events & ticketing', -23.5, -46.6], ['Food & delivery', 6.5, 3.4],
    ['HR & recruiting', -33.9, 151.2], ['Marketing & growth', 37.8, -122.4], ['Healthcare', -26.2, 28.0],
    ['Logistics', 35.7, 139.7], ['Travel & hospitality', 19.4, -99.1], ['EdTech', 43.2, 76.9]
  ];
  var W = 580, H = 560, CX = 290, CY = 272, R = 205;

  function vec(lat, lon) {
    var a = lat * D, b = lon * D;
    return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
  }

  var bin = atob(LAND), pts = [], i = 0;
  for (var r = 0; r < 91; r++) {
    var lat = -56 + r * 1.5;
    var n = Math.max(1, Math.floor(240 * Math.cos(lat * D) + 0.5));
    for (var j = 0; j < n; j++, i++) {
      if ((bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1) {
        var v = vec(lat, -180 + (j + 0.5) * 360 / n);
        pts.push(v[0], v[1], v[2]);
      }
    }
  }
  var land = new Float32Array(pts);
  var pins = INDUSTRIES.map(function (d, k) { return { label: d[0], v: vec(d[1], d[2]), phase: k * 0.37 }; });
  var meridians = [];
  for (var m = 0; m < 12; m++) {
    var line = [];
    for (var s = 0; s <= 40; s++) line.push(vec(-80 + s * 4, m * 30));
    meridians.push(line);
  }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rot = -0.9, vel = 0, drag = false, dragX = 0, last = performance.now();
  var scale = 1, dpr = 1, visible = true, raf = 0;
  var g = canvas.getContext('2d');

  function newArc(start) {
    var a = Math.floor(Math.random() * pins.length);
    var b = Math.floor(Math.random() * (pins.length - 1)); if (b >= a) b++;
    return { a: a, b: b, start: start, dur: 2200 + Math.random() * 1200 };
  }
  var arcs = [0, 1, 2, 3, 4].map(function (k) { return newArc(last - k * 700); });

  function theme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark ? {
      dot: '#8193FF', back: 0.12, glow: 'rgba(69,96,255,0.28)',
      sphere: ['rgba(46,58,128,0.92)', 'rgba(22,28,66,0.9)', 'rgba(14,18,42,0.95)'],
      rim: 'rgba(129,147,255,0.45)', grid: 'rgba(129,147,255,0.12)',
      pill: '#121628', pillLine: '#2A3156', text: '#EEF0F8', core: '#0A0D18'
    } : {
      dot: '#2B47F5', back: 0.09, glow: 'rgba(29,51,194,0.34)',
      sphere: ['rgba(255,255,255,1)', 'rgba(232,236,255,0.97)', 'rgba(168,181,255,0.98)'],
      rim: 'rgba(43,71,245,0.35)', grid: 'rgba(43,71,245,0.10)',
      pill: '#FFFFFF', pillLine: '#E6E7E1', text: '#0E1222', core: '#FFFFFF'
    };
  }

  function resize() {
    scale = box.clientWidth / W || 1;
    stage.style.transform = 'scale(' + scale + ')';
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    draw(performance.now(), true);
  }

  function roundRect(x, y, w, h, rr) {
    g.beginPath();
    g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.closePath();
  }

  function draw(now, still) {
    var T = theme();
    var dt = Math.min(64, now - last) / 1000; last = now;
    if (!still && !reduce && !drag) { rot += dt * 0.16 + vel; vel *= 0.94; }
    var tilt = 0.36 + (reduce ? 0 : Math.sin(now / 5200) * 0.05);
    var cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
    function proj(x, y, z, h) {
      var x1 = x * cr + z * sr, z1 = z * cr - x * sr;
      var y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
      return [CX + x1 * R * h, CY - y2 * R * h, z2, (x1 * x1 + y2 * y2) * h * h];
    }
    var k, p;
    g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    g.clearRect(0, 0, W, H);

    var gr = g.createRadialGradient(CX, CY + 22, R * 0.86, CX, CY + 22, R * 1.13);
    gr.addColorStop(0, T.glow); gr.addColorStop(1, 'rgba(43,71,245,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(CX, CY + 22, R * 1.13, 0, 7); g.fill();

    var front = [];
    g.fillStyle = T.dot; g.globalAlpha = T.back;
    for (k = 0; k < land.length; k += 3) {
      p = proj(land[k], land[k + 1], land[k + 2], 1);
      if (p[2] < 0) g.fillRect(p[0] - 0.8, p[1] - 0.8, 1.6, 1.6); else front.push(p);
    }
    g.globalAlpha = 1;
    gr = g.createRadialGradient(CX - R * 0.12, CY - R * 0.5, R * 0.1, CX, CY - R * 0.06, R * 1.06);
    gr.addColorStop(0, T.sphere[0]); gr.addColorStop(0.62, T.sphere[1]); gr.addColorStop(1, T.sphere[2]);
    g.fillStyle = gr; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.fill();
    g.strokeStyle = T.rim; g.lineWidth = 1; g.stroke();

    g.strokeStyle = T.grid;
    meridians.forEach(function (line) {
      g.beginPath(); var on = false;
      line.forEach(function (v) {
        var q = proj(v[0], v[1], v[2], 1);
        if (q[2] > 0) { if (on) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on = true; } else on = false;
      });
      g.stroke();
    });

    g.fillStyle = T.dot;
    for (k = 0; k < front.length; k++) {
      p = front[k];
      g.globalAlpha = 0.28 + 0.72 * p[2];
      g.beginPath(); g.arc(p[0], p[1], 0.7 + 1.25 * p[2], 0, 6.3); g.fill();
    }
    g.globalAlpha = 1;

    arcs = arcs.map(function (arc) {
      var t = (now - arc.start) / arc.dur;
      if (reduce) return arc;
      if (t > 1.45) return newArc(now);
      if (t < 0) return arc;
      var va = pins[arc.a].v, vb = pins[arc.b].v;
      var dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
      var om = Math.acos(dot), so = Math.sin(om) || 1, lift = 0.08 + 0.24 * om / Math.PI;
      function at(u) {
        var ka = Math.sin((1 - u) * om) / so, kb = Math.sin(u * om) / so, h = 1 + lift * Math.sin(Math.PI * u);
        return proj(va[0] * ka + vb[0] * kb, va[1] * ka + vb[1] * kb, va[2] * ka + vb[2] * kb, h);
      }
      var head = Math.min(1, t), tail = Math.max(0, Math.min(1, t - 0.45));
      g.lineWidth = 2; g.strokeStyle = T.dot; g.lineCap = 'round';
      var prev = at(tail);
      for (var s2 = 1; s2 <= 28; s2++) {
        var q = at(tail + (head - tail) * s2 / 28);
        if ((q[2] > 0 || q[3] > 1) && (prev[2] > 0 || prev[3] > 1)) {
          g.globalAlpha = 0.15 + 0.85 * s2 / 28;
          g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(q[0], q[1]); g.stroke();
        }
        prev = q;
      }
      if (t <= 1 && (prev[2] > 0 || prev[3] > 1)) {
        g.globalAlpha = 1; g.fillStyle = T.core; g.beginPath(); g.arc(prev[0], prev[1], 3.2, 0, 6.3); g.fill();
        g.fillStyle = T.dot; g.beginPath(); g.arc(prev[0], prev[1], 2, 0, 6.3); g.fill();
      }
      g.globalAlpha = 1;
      return arc;
    });

    // Labels: larger in stage units on small screens so they stay readable.
    var ls = Math.max(1, 0.8 / scale);
    g.font = '600 ' + (12.5 * ls).toFixed(1) + 'px Inter, system-ui, sans-serif';
    g.textBaseline = 'middle';
    var shown = pins.map(function (pin) { return { pin: pin, p: proj(pin.v[0], pin.v[1], pin.v[2], 1) }; })
      .filter(function (o) { return o.p[2] > 0.05; })
      .sort(function (a, b) { return a.p[2] - b.p[2]; });
    var placed = [], boxes = new Map();
    shown.slice().reverse().forEach(function (o) {
      if (o.p[2] <= 0.25) return;
      var bw = g.measureText(o.pin.label).width + 22 * ls, bh = 26 * ls, q = o.p, pref = q[0] > CX + 40;
      var cand = [[pref, -30 * ls], [!pref, -30 * ls], [pref, 8 * ls], [!pref, 8 * ls]];
      for (var c = 0; c < cand.length; c++) {
        var left = cand[c][0], dy = cand[c][1];
        var bx = left ? q[0] - 12 - bw : q[0] + 12, by = q[1] + dy;
        if (bx < 2 || bx + bw > W - 2) continue;
        var hit = placed.some(function (z) { return bx < z[0] + z[2] + 6 && bx + bw + 6 > z[0] && by < z[1] + z[3] + 4 && by + bh + 4 > z[1]; });
        if (!hit) { var rr = [bx, by, bw, bh, left, dy]; placed.push(rr); boxes.set(o.pin, rr); break; }
      }
    });
    shown.forEach(function (o) {
      var pin = o.pin, q = o.p, a = Math.min(1, (q[2] - 0.05) / 0.3);
      var ph = reduce ? 0.5 : ((now / 2000) + pin.phase) % 1;
      g.globalAlpha = a * (1 - ph) * 0.6; g.strokeStyle = T.dot; g.lineWidth = 1.5;
      g.beginPath(); g.arc(q[0], q[1], 4 + ph * 14, 0, 6.3); g.stroke();
      g.globalAlpha = a; g.fillStyle = T.core; g.beginPath(); g.arc(q[0], q[1], 5.5, 0, 6.3); g.fill();
      g.fillStyle = T.dot; g.beginPath(); g.arc(q[0], q[1], 3.5, 0, 6.3); g.fill();
      var bxs = boxes.get(pin);
      if (!bxs) return;
      var bx = bxs[0], by = bxs[1], bw = bxs[2], bh = bxs[3], left = bxs[4], dy = bxs[5];
      g.globalAlpha = Math.min(1, (q[2] - 0.25) / 0.25) * a;
      g.strokeStyle = T.rim; g.lineWidth = 1;
      g.beginPath(); g.moveTo(q[0], q[1] + (dy < 0 ? -5 : 5)); g.lineTo(left ? bx + bw - 10 : bx + 10, dy < 0 ? by + bh : by); g.stroke();
      g.shadowColor = 'rgba(14,18,34,0.18)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
      g.fillStyle = T.pill; roundRect(bx, by, bw, bh, bh / 2); g.fill();
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.strokeStyle = T.pillLine; g.stroke();
      g.fillStyle = T.text; g.fillText(pin.label, bx + 11 * ls, by + bh / 2 + 0.5);
    });
    g.globalAlpha = 1;
  }

  function loop(now) {
    raf = 0;
    draw(now, false);
    if (visible && !reduce) raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf && !reduce) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  canvas.addEventListener('pointerdown', function (e) {
    drag = true; dragX = e.clientX; vel = 0;
    canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var d = (e.clientX - dragX) * 0.006 / scale; dragX = e.clientX; rot += d; vel = d * 0.5;
    if (reduce) draw(performance.now(), true);
  });
  function end() { drag = false; canvas.classList.remove('is-dragging'); }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); }).observe(box);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(box);
  else window.addEventListener('resize', resize);
  new MutationObserver(function () { draw(performance.now(), true); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(performance.now(), true); });

  resize();
  start();
})();
