/* Brightvane hero Earth.
   A digital planet drawn with WebGL2, no libraries. Land and terrain come from
   NASA Blue Marble, cities from NASA Black Marble. Both are public domain.

   Wide screens: the whole planet. The sunlight follows the pointer.
   Narrow screens: a low-orbit horizon. The sun rises as the page scrolls,
   and the planet travels from one industry to the next. */
(function () {
  var box = document.querySelector('.earth');
  var canvas = box && box.querySelector('canvas');
  if (!canvas) return;
  var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) { box.classList.add('is-still'); return; }

  var PATH = box.getAttribute('data-src') || 'assets/earth/';
  var D = Math.PI / 180, TAU = Math.PI * 2;
  var INDUSTRIES = [
    ['eCommerce', 25.2, 55.3], ['Real estate', 51.5, -0.1], ['Fintech', 40.7, -74.0],
    ['Supply chain', 1.35, 103.8], ['Events & ticketing', -23.5, -46.6], ['Food & delivery', 6.5, 3.4],
    ['HR & recruiting', -33.9, 151.2], ['Marketing & growth', 37.8, -122.4], ['Healthcare', -26.2, 28.0],
    ['Logistics', 35.7, 139.7], ['Travel & hospitality', 19.4, -99.1], ['EdTech', 43.2, 76.9]
  ];

  var VERT = '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
  var FRAG = `#version 300 es
precision highp float;
uniform vec2 uC; uniform float uR, uYaw, uPitch, uRows, uEdge, uWave; uniform vec3 uSun, uPing;
uniform sampler2D uLand, uLights;
out vec4 o;
const float PI = 3.14159265;
// Pick the longitude branch with the smaller derivative, so there is no seam at the date line.
vec2 wrap(vec2 uv){ float a = fract(uv.x), b = fract(uv.x + .5) - .5; return vec2(fwidth(a) <= fwidth(b) + 1e-6 ? a : b, uv.y); }
// Thin line of constant width wherever v crosses a whole number.
float grid(float v, float dv){ float w = max(dv, 1e-5); return 1. - smoothstep(.4, 1.3, abs(fract(v - .5) - .5) / w); }
void main(){
  vec2 p = (gl_FragCoord.xy - uC) / uR; float r = length(p), px = 1. / uR;
  vec3 sun = normalize(uSun); vec2 e = p / max(r, 1e-4);
  float sxy = length(sun.xy); vec2 sd = sun.xy / max(sxy, 1e-4);
  float rr = min(r, .9995); vec3 n = vec3(e * rr, sqrt(1. - rr * rr));
  float cp = cos(uPitch), sp = sin(uPitch);
  float y = n.y * cp + n.z * sp, z = n.z * cp - n.y * sp;
  float lat = asin(clamp(y, -1., 1.)), lon = atan(n.x, z) + uYaw;
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI), w = wrap(uv);
  float land = texture(uLand, w).r, lights = texture(uLights, w).r;
  float solid = smoothstep(.2, .3, land);
  float cw = max(fwidth(land), .004), coast = 1. - smoothstep(.5, 1.7, abs(land - .24) / cw);
  coast *= smoothstep(.2, .02, cw * .12);

  // One point of light per cell. Rows follow latitude; each row has as many cells as fit.
  float row = floor(uv.y * uRows), la = (.5 - (row + .5) / uRows) * PI;
  float cols = max(1., floor(2. * uRows * cos(la) + .5)), u = fract(uv.x) * cols, col = floor(u);
  vec2 q = vec2(fract(u) - .5, fract(uv.y * uRows) - .5), cc = vec2((col + .5) / cols, (row + .5) / uRows);
  float cl = textureLod(uLand, cc, 1.).r, ce = textureLod(uLights, cc, 1.).r;
  float rel = clamp((cl - .5) * 2., 0., 1.), on = smoothstep(.3, .42, cl);
  float aa = uRows / (PI * uR) / max(n.z, .12), rad = mix(.17, .36, rel) + .1 * ce;
  float dotm = mix(1. - smoothstep(rad - aa * .6, rad + aa * .6, length(q)), 3.14 * rad * rad, smoothstep(.35, .8, aa)) * on;

  float d = dot(n, sun), day = smoothstep(-.06, .5, d);

  // Signal wave spreading over the surface from the active city
  float ang = acos(clamp(dot(n, normalize(uPing)), -1., 1.)), front = uWave * .75, live = step(.001, uWave) * (1. - uWave);
  float wave = exp(-pow((ang - front) * 26., 2.)) * live, wake = smoothstep(front - .34, front, ang) * step(ang, front) * live;

  vec3 blue = vec3(.169, .278, .961), ice = vec3(.80, .87, 1.), cyan = vec3(.36, .68, 1.);
  vec3 c = mix(vec3(.040, .066, .25), mix(vec3(.085, .145, .54), blue, smoothstep(.1, .8, d)), day);
  c += solid * mix(vec3(.012, .02, .075), vec3(.03, .05, .12), day);
  c += dotm * mix(vec3(.17, .25, .72) * (1. - .8 * ce), ice * .92, day) * (.55 + .6 * rel);
  c += coast * mix(vec3(.12, .2, .62), cyan, day) * .62;
  float gla = lat * 180. / PI / 15., glo = lon * 180. / PI / 15.;
  float g = max(grid(gla, fwidth(gla)), grid(glo, min(fwidth(glo), .2)) * step(abs(lat), 1.31));
  c += g * mix(vec3(.05, .08, .26), vec3(.16, .25, .5), day) * .38 * (1. - solid * .7);
  // Cities
  float hot = pow(lights, 1.6);
  c += (vec3(1., .60, .12) * lights * 1.7 + vec3(.5, .5, .35) * hot) * mix(1., .22, day);
  // Leading edge of daylight
  float edge = exp(-pow((d + .01) * 46., 2.));
  c += edge * dotm * vec3(.3, .45, .7);
  c += wave * (cyan * .55 + dotm * 1.1) + wake * dotm * vec3(.25, .42, .85);
  // Glass
  float f = 1. - n.z, side = smoothstep(-.7, .8, dot(e, sd) * sxy + max(sun.z, 0.) * .6);
  c += vec3(.16, .32, 1.) * pow(f, 2.8) * (.35 + .75 * side) + ice * pow(f, 9.) * (.15 + .85 * side);
  vec3 h = normalize(sun + vec3(0., 0., 1.));
  c += vec3(.55, .7, 1.) * (.2 * pow(max(dot(n, h), 0.), 22.)) * day;
  float ball = 1. - smoothstep(1. - 1.6 * px, 1., r);

  float x = max(r - 1., 0.), fade = 1. - smoothstep(uEdge * .3, uEdge, x);
  float halo = (exp(-x * 90.) * .8 + exp(-x * 17.) * .26) * (.2 + .8 * side) * fade;
  float a = max(ball, halo);
  vec3 res = mix(mix(blue, cyan, exp(-x * 60.)) * a, c, ball);
  // Sun at the edge: a cold, narrow flare
  float rise = smoothstep(.22, -.12, sun.z) * smoothstep(-.985, -.6, sun.z);
  vec2 k = p - sd * 1.002; float along = dot(k, vec2(-sd.y, sd.x)), out2 = dot(k, sd), k2 = dot(k, k);
  float core = exp(-k2 * 1500.), flare = exp(-along * along * 7. - out2 * out2 * 2600.) * .85, bloom = exp(-k2 * 34.) * .42;
  float s = min((core + flare + bloom) * rise * fade, 1.);
  res = res * (1. - s * .5) + (vec3(.42, .66, 1.) * (flare + bloom) + vec3(1.) * core) * rise * fade;
  a = max(a, min(1., a + s * .9));
  o = vec4(min(res, vec3(a)), a);
}`;

  function shader(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var U = {};
  function setup() {
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['uC', 'uR', 'uYaw', 'uPitch', 'uRows', 'uEdge', 'uWave', 'uPing', 'uSun', 'uLand', 'uLights'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    ['uLand', 'uLights'].forEach(function (k, i) { gl.uniform1i(U[k], i); });
  }
  try { setup(); } catch (err) { box.classList.add('is-still'); return; }

  var aniso = gl.getExtension('EXT_texture_filter_anisotropic'), textures = [];
  function load(unit, name) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () { ok(im); }; im.onerror = no; im.src = PATH + name + '.webp';
    }).then(function (im) { return im.decode ? im.decode().then(function () { return im; }) : im; }).then(function (im) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      if (textures[unit]) gl.deleteTexture(textures[unit]);
      textures[unit] = t;
    });
  }

  // ---------- Labels ----------
  var layer = box.querySelector('.earth__labels');
  var pins = INDUSTRIES.map(function (d) {
    var el = document.createElement('span'); el.className = 'pin';
    var t = document.createElement('b'); t.textContent = d[0]; el.appendChild(t); layer.appendChild(el);
    return { el: el, lat: d[1] * D, lon: d[2] * D, w: 0, on: false };
  });
  // The narrow tour heads east, city by city.
  var tour = pins.slice().sort(function (a, b) { return a.lon - b.lon; });

  // ---------- Signals between cities ----------
  var over = document.createElement('canvas'), g = over.getContext('2d');
  over.className = 'earth__signals'; over.setAttribute('aria-hidden', 'true'); box.insertBefore(over, layer);
  pins.forEach(function (p) { p.v = [Math.cos(p.lat) * Math.sin(p.lon), Math.sin(p.lat), Math.cos(p.lat) * Math.cos(p.lon)]; });
  var arcs = [], nextArc = 0, ping = { pin: pins[0], t: 1, next: 0 };

  // Where a point on (or just above) the surface lands on screen.
  function flat(v, h) {
    var cr = Math.cos(yaw), sr = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var nx = v[0] * cr - v[2] * sr, z1 = v[0] * sr + v[2] * cr, ny = v[1] * cp - z1 * sp, z = v[1] * sp + z1 * cp;
    return { nx: nx, ny: ny, z: z, x: cx + nx * R * h, y: cy - ny * R * h, seen: z > 0 || (nx * nx + ny * ny) * h * h > 1 };
  }
  function spot(p) { return flat(p.v, 1); }
  function send(a, b, now, dur) {
    var om = Math.acos(Math.max(-1, Math.min(1, a.v[0] * b.v[0] + a.v[1] * b.v[1] + a.v[2] * b.v[2])));
    arcs.push({ a: a.v, b: b.v, om: om, so: Math.sin(om) || 1, t0: now, dur: dur || 1100 + om * 700, to: b });
  }
  function pulse(p, now) { ping = { pin: p, t: 0, start: now }; }
  function signals(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (reduce) return;
    if (ping.t < 1) ping.t = Math.min(1, Math.max(0, now - ping.start) / 2600);
    if (!narrow.matches && now > nextArc) {
      var front = pins.filter(function (p) { return spot(p).z > .35; });
      if (front.length > 1) {
        var i = Math.floor(Math.random() * front.length), j = (i + 1 + Math.floor(Math.random() * (front.length - 1))) % front.length;
        send(front[i], front[j], now);
      }
      nextArc = now + 1500;
    }
    g.lineCap = 'round';
    arcs = arcs.filter(function (c) {
      var t = (now - c.t0) / c.dur, lift = .02 + .09 * c.om / Math.PI, k, N = 36;
      if (t >= 1 && !c.done) { c.done = true; if (narrow.matches || ping.t >= 1) pulse(c.to, now); }
      if (t > 1.6) return false;
      var head = Math.min(1, t), tail = Math.max(0, t - .6), prev = null;
      function at(u) {
        var a = Math.sin((1 - u) * c.om) / c.so, b = Math.sin(u * c.om) / c.so;
        return flat([c.a[0] * a + c.b[0] * b, c.a[1] * a + c.b[1] * b, c.a[2] * a + c.b[2] * b], 1 + lift * Math.sin(Math.PI * u));
      }
      for (k = 0; k <= N; k++) {
        var q = at(tail + (head - tail) * k / N), s = k / N;
        if (prev && prev.seen && q.seen) {
          g.strokeStyle = 'rgba(' + Math.round(90 + 165 * s) + ',' + Math.round(140 + 95 * s) + ',255,' + (s * s * .95) + ')';
          g.lineWidth = 1 + s * 1.1; g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(q.x, q.y); g.stroke();
        }
        prev = q;
      }
      if (t < 1 && prev.seen) {
        g.fillStyle = 'rgba(120,170,255,.35)'; g.beginPath(); g.arc(prev.x, prev.y, 6, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(prev.x, prev.y, 2.3, 0, 7); g.fill();
      }
      return true;
    });
  }

  // ---------- State ----------
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrow = window.matchMedia('(max-width: 900px)');
  var W = 0, H = 0, dpr = 1, R = 1, cx = 0, cy = 0;
  var yaw = 20 * D, pitch = 16 * D, vel = 0;
  var REST = [-0.78, 0.42, 0.42], sun = [-0.75, 0.35, -0.75], aim = REST.slice();
  var hover = false, drag = false, dragX = 0, ready = false, visible = true, raf = 0, last = 0, holdUntil = 0;
  var stop = 0, leg = null;                      // narrow tour
  var LIFT = 0.56;                               // where the city sits on the horizon, as sin(elevation)

  function near(a) { return a - TAU * Math.round(a / TAU); }
  function pose(p) { return { yaw: p.lon, pitch: p.lat - Math.asin(LIFT) }; }

  function resize() {
    var was = W; W = box.clientWidth; H = box.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = over.width = Math.round(W * dpr); canvas.height = over.height = Math.round(H * dpr);
    if (narrow.matches) { R = Math.min(W * 0.95, 640); cx = W / 2; cy = 64 + R; }
    else { R = Math.min(W, H) * 0.46; cx = W / 2; cy = H / 2; }
    pins.forEach(function (p) { p.w = p.el.offsetWidth; });
    if (!was) mode();
    if (ready) render(performance.now(), true);
  }

  function mode() {
    if (narrow.matches) {
      stop = 0; var q = pose(tour[2]); stop = 2; yaw = q.yaw; pitch = q.pitch; leg = null; holdUntil = performance.now() + 3800;
      pins.forEach(function (p) { p.el.classList.remove('is-on'); p.on = false; });
    } else { yaw = 20 * D; pitch = 16 * D; }
  }

  function dawn() {
    // 0 at the top of the page (sun behind the horizon), 1 once the planet has been scrolled through.
    var k = Math.max(0, Math.min(1, window.scrollY / (window.innerHeight * 0.55)));
    var t = k * k * (3 - 2 * k);
    return [0.32 - 0.44 * t, 0.85 - 0.2 * t, -0.56 + 1.34 * t];
  }

  function step(now, dt) {
    var k, i;
    if (narrow.matches) {
      aim = reduce ? [-0.1, 0.65, 0.7] : dawn();
      if (!reduce && !drag && now > holdUntil) {
        if (!leg) {
          var from = tour[stop]; stop = (stop + 1) % tour.length; send(from, tour[stop], now, 2100); var q = pose(tour[stop]);
          leg = { t: 0, y0: yaw, p0: pitch, dy: near(q.yaw - yaw), dp: q.pitch - pitch };
        }
        leg.t = Math.min(1, leg.t + dt / 2.4);
        k = leg.t < .5 ? 4 * leg.t * leg.t * leg.t : 1 - Math.pow(-2 * leg.t + 2, 3) / 2;
        yaw = leg.y0 + leg.dy * k; pitch = leg.p0 + leg.dp * k;
        if (leg.t === 1) { leg = null; holdUntil = now + 3000; }
      }
    } else {
      if (!hover) aim = REST;
      if (!reduce && !drag) { yaw -= dt * (hover ? 0.02 : 0.055) + vel; vel *= Math.pow(0.04, dt); }
    }
    if (reduce) sun = aim.slice();
    else {
      k = 1 - Math.exp(-dt * (hover || narrow.matches ? 4 : 1.6));
      for (i = 0; i < 3; i++) sun[i] += (aim[i] - sun[i]) * k;
    }
    yaw = near(yaw);
  }

  function place() {
    var cp = Math.cos(pitch), sp = Math.sin(pitch), taken = [];
    var list = pins.map(function (p) {
      var x = Math.cos(p.lat) * Math.sin(p.lon - yaw), z1 = Math.cos(p.lat) * Math.cos(p.lon - yaw), y = Math.sin(p.lat);
      return { p: p, x: cx + x * R, y: cy - (y * cp - z1 * sp) * R, z: y * sp + z1 * cp };
    }).sort(function (a, b) { return (b.z + (b.p.on ? .25 : 0)) - (a.z + (a.p.on ? .25 : 0)); });
    list.forEach(function (o) {
      var p = o.p, on;
      if (narrow.matches) on = p === tour[stop] && (!leg || leg.t > .8) && o.z > .3;
      else {
        on = o.z > .42;
        var b = [o.x - 8, o.y - 54, p.w + 16, 64];
        if (on && taken.some(function (t) { return b[0] < t[0] + t[2] && b[0] + b[2] > t[0] && b[1] < t[1] + t[3] && b[1] + b[3] > t[1]; })) on = false;
        if (on) taken.push(b);
      }
      if (on !== p.on) { p.on = on; p.el.classList.toggle('is-on', on); }
      if (o.z > 0) p.el.style.transform = 'translate(' + o.x.toFixed(1) + 'px,' + o.y.toFixed(1) + 'px)';
    });
  }

  function render(now, still) {
    var dt = still ? 0 : Math.min(.05, (now - last) / 1000); last = now;
    step(now, dt); place();
    var l = Math.hypot(sun[0], sun[1], sun[2]) || 1;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uC, cx * dpr, (H - cy) * dpr); gl.uniform1f(U.uR, R * dpr);
    gl.uniform1f(U.uYaw, yaw); gl.uniform1f(U.uPitch, pitch); gl.uniform1f(U.uRows, narrow.matches ? 230 : 190);
    var q = spot(ping.pin);
    gl.uniform1f(U.uWave, ping.t < 1 && !reduce ? ping.t : 0); gl.uniform3f(U.uPing, q.nx, q.ny, q.z);
    // The glow must fade out before it meets the edge of the canvas.
    gl.uniform1f(U.uEdge, Math.min(.2, narrow.matches ? 62 / R : Math.min(W, H) / 2 / R - 1));
    gl.uniform3f(U.uSun, sun[0] / l, sun[1] / l, sun[2] / l);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    signals(now);
  }
  function loop(now) { raf = 0; render(now, false); start(); }
  function start() { if (!raf && ready && visible && !reduce) raf = requestAnimationFrame(loop); }
  function redraw() { if (ready && reduce) render(performance.now(), true); }

  // ---------- Pointer ----------
  function point(e) {
    var b = canvas.getBoundingClientRect(), x = (e.clientX - b.left - cx) / R, y = -(e.clientY - b.top - cy) / R;
    hover = !narrow.matches && Math.hypot(x, y) < 1.1;
    if (hover) aim = [x * 1.15, y * 1.15, Math.max(.16, 1.02 - Math.hypot(x, y))];
  }
  canvas.addEventListener('pointerdown', function (e) {
    point(e); drag = true; dragX = e.clientX; vel = 0; leg = null; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging'); redraw();
  });
  canvas.addEventListener('pointermove', function (e) {
    point(e);
    if (drag) { var d = (e.clientX - dragX) / R; dragX = e.clientX; yaw -= d; vel = d * .35; }
    redraw();
  });
  function end() { if (!drag) return; drag = false; holdUntil = performance.now() + 1600; canvas.classList.remove('is-dragging'); }
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', function () { hover = false; if (reduce) { aim = REST; redraw(); } });

  // ---------- Start ----------
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; last = performance.now(); start(); }).observe(box);
  new ResizeObserver(resize).observe(box);
  narrow.addEventListener('change', function () { mode(); resize(); });
  new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; box.classList.remove('is-ready'); box.classList.add('is-still'); });
  if (document.fonts) document.fonts.ready.then(resize);

  resize();
  Promise.all([load(0, 'land-2k'), load(1, 'lights-2k')]).then(function () {
    ready = true; last = performance.now(); if (narrow.matches) { holdUntil = last + 4200; pulse(tour[stop], last + 900); }
    render(last, true); box.classList.add('is-ready'); start();
    // The horizon view is much closer, so it earns the sharper pictures.
    var c = navigator.connection || {};
    if (R * 2 * dpr > 1150 && !c.saveData && !/2g|3g/.test(c.effectiveType || '') && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096)
      Promise.all([load(0, 'land-4k'), load(1, 'lights-4k')]).then(redraw, function () {});
  }, function () { box.classList.add('is-still'); });
})();
