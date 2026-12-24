(() => {
  // fun.ts
  var RISO = { main: "#ff58a8", gold: "#ffe14a", tint: "#ffd4e8", ok: "#15b9a6", hot: "#ff7a1a", deep: "#2b50e0", white: "#ffffff", grey: "#cccccc", paper: "#f7f7f7", ink: "#000000" };
  var PALETTES = {
    riso: RISO,
    candy: { ...RISO, main: "#b49bff", gold: "#ffd9a8", tint: "#ece5ff", ok: "#7fdcc0", hot: "#ff8fb1", deep: "#6a5cff" },
    matcha: { ...RISO, main: "#6cc46f", gold: "#f2d16b", tint: "#e2f4d6", ok: "#2bb39a", hot: "#ff8a5b", deep: "#1f6b55" },
    sunset: { ...RISO, main: "#ff7a3d", gold: "#ffc94a", tint: "#ffe2d1", ok: "#2ec4b6", hot: "#ff4d6d", deep: "#6b2d91" },
    clay: { ...RISO, main: "#f0845f", gold: "#f4c463", tint: "#fde3d6", ok: "#7fb894", hot: "#e0533d", deep: "#3d5a80" },
    aqua: { ...RISO, main: "#22c3d3", gold: "#ffd75e", tint: "#d3f4f7", ok: "#3fc46a", hot: "#ff6f61", deep: "#0f5f73" }
  };
  var VIEWS = {
    right: { tilt: [-18, 36], extrude: [-4, 18] },
    left: { tilt: [18, 36], extrude: [4, 18] },
    front: { tilt: [0, 30], extrude: [0, 18] },
    flat: { tilt: [-45, 55], extrude: [0, 20] }
  };
  var curves = new Map;
  function bezier(x1, y1, x2, y2) {
    const key = `${x1},${y1},${x2},${y2}`;
    const hit = curves.get(key);
    if (hit)
      return hit;
    const [ax, bx, cx] = [1 + 3 * x1 - 3 * x2, 3 * x2 - 6 * x1, 3 * x1];
    const [ay, by, cy] = [1 + 3 * y1 - 3 * y2, 3 * y2 - 6 * y1, 3 * y1];
    const sx = (s) => ((ax * s + bx) * s + cx) * s;
    const sy = (s) => ((ay * s + by) * s + cy) * s;
    const dx = (s) => (3 * ax * s + 2 * bx) * s + cx;
    const fn = (x) => {
      if (x <= 0)
        return 0;
      if (x >= 1)
        return 1;
      if (x1 === y1 && x2 === y2)
        return x;
      let s = x;
      for (let i = 0;i < 8; i++) {
        const [e, d] = [sx(s) - x, dx(s)];
        if (Math.abs(e) < 0.0000001)
          return sy(s);
        if (Math.abs(d) < 0.000001)
          break;
        s -= e / d;
      }
      let [lo, hi] = [0, 1];
      s = x;
      for (let i = 0;i < 40 && Math.abs(sx(s) - x) > 0.0000001; i++) {
        if (sx(s) < x)
          lo = s;
        else
          hi = s;
        s = (lo + hi) / 2;
      }
      return sy(s);
    };
    curves.set(key, fn);
    return fn;
  }
  var parsed = new Map;
  var NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
  function parse(d) {
    let hit = parsed.get(d);
    if (!hit) {
      const nums = (d.match(NUM) ?? []).map(Number);
      hit = [d.split(NUM), nums];
      if (parsed.size > 4000)
        parsed.clear();
      parsed.set(d, hit);
    }
    return hit;
  }
  function mix(a, b, y) {
    if (typeof a === "number")
      return a + (b - a) * y;
    if (typeof a === "string") {
      if (y === 0 || a === b)
        return a;
      const [bits, na] = parse(a);
      const nb = parse(b)[1];
      let out = bits[0];
      for (let i = 0;i < na.length; i++)
        out += +(na[i] + ((nb[i] ?? na[i]) - na[i]) * y).toFixed(3) + bits[i + 1];
      return out;
    }
    const [va, vb] = [a, b];
    return [va[0] + (vb[0] - va[0]) * y, va[1] + (vb[1] - va[1]) * y];
  }
  var isTrack = (v) => Array.isArray(v) && Array.isArray(v[0]);
  var arcs = new WeakMap;
  function along(key, a, b, y) {
    let hit = arcs.get(key);
    if (!hit) {
      const [to, ti] = key[3];
      const [c1, c2] = [[a[0] + to[0], a[1] + to[1]], [b[0] + ti[0], b[1] + ti[1]]];
      const pts = [];
      const lens = [0];
      for (let i = 0;i <= 150; i++) {
        const s = i / 150;
        const u = 1 - s;
        const [w0, w1, w2, w3] = [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s];
        pts.push([w0 * a[0] + w1 * c1[0] + w2 * c2[0] + w3 * b[0], w0 * a[1] + w1 * c1[1] + w2 * c2[1] + w3 * b[1]]);
        if (i)
          lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      }
      hit = { pts, lens };
      arcs.set(key, hit);
    }
    const { pts, lens } = hit;
    const goal = lens[150] * y;
    if (goal <= 0)
      return pts[0];
    if (goal >= lens[150])
      return pts[150];
    let i = 1;
    while (lens[i] < goal)
      i++;
    const k = (goal - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
  }
  function at(v, f) {
    if (!isTrack(v))
      return v;
    if (f <= v[0][0])
      return v[0][1];
    for (let i = 0;i < v.length - 1; i++) {
      const [t0, a, e, bend] = v[i];
      const [t1, b] = v[i + 1];
      if (f >= t1)
        continue;
      if (e === 0)
        return a;
      const x = (f - t0) / (t1 - t0);
      const y = e ? bezier(e[0], e[1], e[2], e[3])(x) : x;
      return bend ? along(v[i], a, b, y) : mix(a, b, y);
    }
    return v[v.length - 1][1];
  }
  var shift = (track, by) => track.map(([t, v, e, bend]) => [t + by, v, e, bend]);
  var mul = (m, n) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5]
  ];
  var mod = (a, n) => (a % n + n) % n;
  var r2 = (v) => +v.toFixed(2);
  var pt = (p) => `${r2(p[0])} ${r2(p[1])}`;
  var lean = ([spin, by]) => {
    const [a, k] = [spin * Math.PI / 180, Math.cos(by * Math.PI / 180)];
    return [Math.cos(a), Math.sin(a) * k, -Math.sin(a), Math.cos(a) * k, 0, 0];
  };
  function poseOf(L, f, frames) {
    let [p, r, s, o, x] = [at(L.p ?? [0, 0], f), at(L.r ?? 0, f), at(L.s ?? [100, 100], f), at(L.o ?? 100, f), 0];
    const list = L.m ? Array.isArray(L.m) ? L.m : [L.m] : [];
    for (const m of list) {
      const g = mod(f - (m.at ?? 0), m.loop ?? frames);
      const k = m.k ?? 1;
      if (m.r)
        r += at(m.r, g) * k;
      if (m.p) {
        const d = at(m.p, g);
        p = [p[0] + d[0] * k, p[1] + d[1] * k];
      }
      if (m.s) {
        const d = at(m.s, g);
        s = [s[0] * (100 + (d[0] - 100) * k) / 100, s[1] * (100 + (d[1] - 100) * k) / 100];
      }
      if (m.o)
        o *= at(m.o, g) / 100;
      if (m.x)
        x += at(m.x, g) * k;
    }
    const [a, rad] = [L.a ?? [0, 0], r * Math.PI / 180];
    const [cos, sin, sx, sy] = [Math.cos(rad), Math.sin(rad), s[0] / 100, s[1] / 100];
    let m = [cos * sx, sin * sx, -sin * sy, cos * sy, 0, 0];
    const k = L.tilt ? Math.cos(L.tilt[1] * Math.PI / 180) : 1;
    if (L.tilt)
      m = mul(m, lean(L.tilt));
    m[4] = p[0] - (m[0] * a[0] + m[2] * a[1]);
    m[5] = p[1] - (m[1] * a[0] + m[3] * a[1]);
    return { m, o, x, k };
  }
  var paths = new Map;
  var pathOf = (d) => {
    let hit = paths.get(d);
    if (!hit) {
      if (paths.size > 4000)
        paths.clear();
      hit = new Path2D(d);
      paths.set(d, hit);
    }
    return hit;
  };
  var samples = new Map;
  function lengthOf(d, m) {
    let pts = samples.get(d);
    if (!pts) {
      const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
      el.setAttribute("d", d);
      const l = el.getTotalLength();
      pts = Array.from({ length: 65 }, (_, i) => {
        const q = el.getPointAtLength(l * i / 64);
        return [q.x, q.y];
      });
      if (samples.size > 4000)
        samples.clear();
      samples.set(d, pts);
    }
    let sum = 0;
    for (let i = 1;i < pts.length; i++) {
      const [dx, dy] = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]];
      sum += Math.hypot(m[0] * dx + m[2] * dy, m[1] * dx + m[3] * dy);
    }
    return sum;
  }
  function scene(icon, frame) {
    const f = mod(frame, icon.frames);
    const byId = new Map(icon.layers.filter((l) => l.id).map((l) => [l.id, l]));
    const memo = new Map;
    const world = (L) => {
      let hit = memo.get(L);
      if (!hit) {
        hit = poseOf(L, f, icon.frames);
        const up = L.parent ? byId.get(L.parent) : undefined;
        if (up)
          hit = { ...hit, m: mul(world(up).m, hit.m), k: world(up).k * hit.k };
        memo.set(L, hit);
      }
      return hit;
    };
    const parts = [];
    for (const L of icon.layers) {
      if (L.ip !== undefined && f < L.ip || L.op !== undefined && f >= L.op || !L.shapes.length)
        continue;
      const p = world(L);
      if (p.o > 0)
        parts.push({ L, pose: p, ds: L.shapes.map((S) => at(S.d, f)), trims: L.shapes.map((S) => S.trim === undefined ? 1 : at(S.trim, f)) });
    }
    return { f, ext: at(icon.extrude ?? [-4, 14], f), parts, world, byId };
  }
  function render(ctx, icon, sc, palette) {
    const base = ctx.getTransform();
    const colour = (c) => c[0] === "#" ? c : palette[c];
    const [W, ink, { ext, world, byId, f }] = [icon.line ?? 4, colour(icon.ink ?? "ink"), sc];
    const len = Math.hypot(ext[0], ext[1]) || 1;
    const dev = Math.sqrt(Math.abs(base.a * base.d - base.b * base.c)) || 1;
    const step = new DOMMatrix;
    ctx.save();
    ctx.miterLimit = 4;
    for (const { L, pose, ds, trims } of sc.parts) {
      const { m, o, x, k } = pose;
      const [det, dm] = [m[0] * m[3] - m[1] * m[2], new DOMMatrix(m)];
      const grow = Math.sqrt(Math.abs(det) / Math.abs(k || 1));
      ctx.globalAlpha = Math.min(1, o / 100);
      const mask = L.clip ? byId.get(L.clip) : undefined;
      if (mask) {
        ctx.save();
        const region = new Path2D;
        const mm = new DOMMatrix(world(mask).m);
        for (const s of mask.shapes)
          region.addPath(pathOf(at(s.d, f)), mm);
        ctx.setTransform(base);
        ctx.clip(region);
      }
      L.shapes.forEach((S, i) => {
        const d = ds[i];
        const path = new Path2D;
        path.addPath(pathOf(d), dm);
        const w = (S.line === false ? 0 : typeof S.line === "number" ? S.line : W) * grow;
        ctx.setTransform(base);
        ctx.lineCap = S.round ? "round" : "butt";
        ctx.lineJoin = S.round ? "round" : "miter";
        const depth = S.depth ?? 0;
        if (depth && S.fill) {
          const kk = depth + x / len;
          const [vx, vy] = [ext[0] * kk, ext[1] * kk];
          const n = Math.min(64, Math.max(2, Math.ceil(Math.hypot(vx, vy) * dev / 0.8)));
          const sweep = new Path2D;
          for (let j = n;j >= 0; j--)
            step.e = vx * j / n, step.f = vy * j / n, sweep.addPath(path, step);
          if (w) {
            ctx.strokeStyle = ink;
            ctx.lineWidth = w * 2;
            ctx.stroke(sweep);
          }
          ctx.fillStyle = colour(S.side ?? S.fill);
          ctx.fill(sweep);
          const auto = S.crease === false ? undefined : corners.get(d);
          if (w && (S.edges || auto)) {
            const vl = Math.hypot(vx, vy) || 1;
            const lines = [...S.edges ?? []];
            const faces = (nx, ny) => {
              const [wx, wy] = [(m[3] * nx - m[1] * ny) * Math.sign(det), (m[0] * ny - m[2] * nx) * Math.sign(det)];
              return (wx * vx + wy * vy) / (Math.hypot(wx, wy) * vl) > 0.05;
            };
            for (const [cx, cy, ax, ay, bx, by] of auto ?? [])
              if (faces(ax, ay) && faces(bx, by))
                lines.push([cx, cy]);
            ctx.strokeStyle = ink;
            ctx.lineWidth = w;
            ctx.beginPath();
            for (const [ex, ey] of lines) {
              const [px, py] = [m[0] * ex + m[2] * ey + m[4], m[1] * ex + m[3] * ey + m[5]];
              ctx.moveTo(px, py);
              ctx.lineTo(px + vx, py + vy);
            }
            ctx.stroke();
          }
        }
        if (S.fill) {
          if (w) {
            ctx.strokeStyle = ink;
            ctx.lineWidth = w * 2;
            ctx.stroke(path);
          }
          ctx.fillStyle = colour(S.fill);
          ctx.fill(path);
        } else if (w && trims[i] > 0) {
          ctx.strokeStyle = ink;
          ctx.lineWidth = w;
          if (trims[i] < 1) {
            const l = lengthOf(d, m);
            ctx.setLineDash([l * trims[i], l]);
          }
          ctx.stroke(path);
          ctx.setLineDash([]);
        }
      });
      if (mask)
        ctx.restore();
    }
    ctx.restore();
  }
  var themed = new Map;
  var resolve = (p) => {
    if (!p)
      return RISO;
    const key = JSON.stringify(p);
    let hit = themed.get(key);
    if (!hit) {
      if (themed.size > 200)
        themed.clear();
      hit = { ...RISO, ...p };
      themed.set(key, hit);
    }
    return hit;
  };
  var rect = (x, y, w, h, r = 0) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r);
  var ellipse = (cx, cy, rx, ry = rx) => `M${pt([cx - rx, cy])}A${r2(rx)} ${r2(ry)} 0 1 1 ${pt([cx + rx, cy])}A${r2(rx)} ${r2(ry)} 0 1 1 ${pt([cx - rx, cy])}Z`;
  var corners = new Map;
  function poly(points, r = 0) {
    const n = points.length;
    let d = "";
    let area = 0;
    for (let i = 0;i < n; i++)
      area += points[i][0] * points[(i + 1) % n][1] - points[(i + 1) % n][0] * points[i][1];
    const marks = [];
    for (let i = 0;i < n; i++) {
      const [P, A, B] = [points[i], points[(i + n - 1) % n], points[(i + 1) % n]];
      const rad = typeof r === "number" ? r : r[i] ?? 0;
      const [ua, ub] = [[A[0] - P[0], A[1] - P[1]], [B[0] - P[0], B[1] - P[1]]];
      const [la, lb] = [Math.hypot(ua[0], ua[1]), Math.hypot(ub[0], ub[1])];
      const cos = (ua[0] * ub[0] + ua[1] * ub[1]) / (la * lb);
      const half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;
      let t = rad && half > 0.001 ? rad / Math.tan(half) : 0;
      t = Math.min(t, la / 2, lb / 2);
      const rr = t * Math.tan(half);
      const T1 = [P[0] + ua[0] / la * t, P[1] + ua[1] / la * t];
      const T2 = [P[0] + ub[0] / lb * t, P[1] + ub[1] / lb * t];
      const cross = ua[0] * ub[1] - ua[1] * ub[0];
      const sweep = cross < 0 ? 1 : 0;
      d += `${i ? "L" : "M"}${pt(T1)}A${r2(rr)} ${r2(rr)} 0 0 ${sweep} ${pt(T2)}`;
      const round = rad > 0 && t >= Math.min(la, lb) / 2 - 0.000001;
      if (Math.sign(cross) === -Math.sign(area) && !round) {
        let [bx, by] = [ua[0] / la + ub[0] / lb, ua[1] / la + ub[1] / lb];
        const bl = Math.hypot(bx, by) || 1;
        [bx, by] = [bx / bl, by / bl];
        const k = half > 0.001 ? rr / Math.sin(half) - rr : 0;
        const out = (u, l) => {
          const [nx, ny] = [-u[1] / l, u[0] / l];
          return nx * bx + ny * by > 0 ? [-nx, -ny] : [nx, ny];
        };
        const [na, nb] = [out(ua, la), out(ub, lb)];
        marks.push([P[0] + bx * k, P[1] + by * k, na[0], na[1], nb[0], nb[1]]);
      }
    }
    d += "Z";
    if (corners.size > 4000)
      corners.clear();
    corners.set(d, marks);
    return d;
  }
  function spark(cx, cy, r, pinch = 0.28) {
    const q = r * pinch;
    return `M${pt([cx, cy - r])}Q${pt([cx + q, cy - q])} ${pt([cx + r, cy])}Q${pt([cx + q, cy + q])} ${pt([cx, cy + r])}Q${pt([cx - q, cy + q])} ${pt([cx - r, cy])}Q${pt([cx - q, cy - q])} ${pt([cx, cy - r])}Z`;
  }
  var ring = (cx, cy, r, hole) => ellipse(cx, cy, r) + `M${pt([cx - hole, cy])}A${r2(hole)} ${r2(hole)} 0 1 0 ${pt([cx + hole, cy])}A${r2(hole)} ${r2(hole)} 0 1 0 ${pt([cx - hole, cy])}Z`;
  var line = (...points) => points.map((p, i) => `${i ? "L" : "M"}${pt(p)}`).join("");
  function arc(cx, cy, r, from, to) {
    const [a, b] = [from * Math.PI / 180, to * Math.PI / 180];
    const large = Math.abs(to - from) > 180 ? 1 : 0;
    return `M${pt([cx + Math.cos(a) * r, cy + Math.sin(a) * r])}A${r2(r)} ${r2(r)} 0 ${large} ${to > from ? 1 : 0} ${pt([cx + Math.cos(b) * r, cy + Math.sin(b) * r])}`;
  }
  var BOUNCE = [
    [0, 0],
    [0.076, 0.5737],
    [0.1187, 0.8382],
    [0.1419, 0.9463],
    [0.1654, 1.0292],
    [0.1897, 1.0886],
    [0.2153, 1.1258],
    [0.2297, 1.137],
    [0.2448, 1.1424],
    [0.261, 1.1423],
    [0.2786, 1.1366],
    [0.3101, 1.1165],
    [0.3862, 1.0507],
    [0.4257, 1.0219],
    [0.4699, 0.9995],
    [0.5163, 0.9872],
    [0.5877, 0.9842],
    [0.8126, 1.0011],
    [1, 1]
  ];
  function popBounce(t) {
    if (t <= 0)
      return 0;
    if (t >= 1)
      return 1;
    const i = BOUNCE.findIndex(([x]) => x >= t);
    const [[x0, y0], [x1, y1]] = [BOUNCE[i - 1], BOUNCE[i]];
    return y0 + (y1 - y0) * (t - x0) / (x1 - x0);
  }
  function present(canvas, icon, sc, e, palette, css) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(css * dpr));
    if (canvas.width !== px || canvas.height !== px)
      canvas.width = canvas.height = px;
    const ctx = canvas.getContext("2d");
    if (!ctx)
      return;
    const size = icon.size ?? 500;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, px, px);
    const b = popBounce(e);
    if (b <= 0)
      return;
    ctx.globalAlpha = Math.min(1, b);
    ctx.translate(px / 2, px / 2);
    ctx.rotate(-90 * (1 - b) * Math.PI / 180);
    ctx.scale(0.2 + 0.8 * b, 0.2 + 0.8 * b);
    ctx.translate(-px / 2, -px / 2);
    ctx.scale(px / size, px / size);
    render(ctx, icon, sc, palette);
  }
  function paint(canvas, icon, frame, e = 1, palette) {
    present(canvas, icon, scene(icon, frame), e, resolve(palette), canvas.clientWidth);
  }
  var live = new Set;

  // motions.ts
  var POP = [0.75, 0, 0.25, 1];
  var SNAP = [0.8, 0, 0.2, 1];
  var OUT = [0, 0, 0, 1];
  var SOFT = [0.2, 0, 0, 1];
  var IN = [1, 0, 0.8, 1];
  var SPRING = [
    [0.17, 0.17, 0.55, 1],
    [0.35, 0, 0.62, 1],
    [0.31, 0, 0.67, 1],
    [0.31, 0, 0.64, 1],
    [0.3, 0, 0.64, 1],
    [0.24, 0, 0.57, 1]
  ];
  var REACH = [1.448, 0.778, 1.11, 0.95, 1.012, 1];
  var GAPS = [13, 16, 16, 15, 15, 16];
  function spring(to, start = 0, pace = 1, from = [0, 0]) {
    let t = start;
    const keys = [[t, from, SPRING[0]]];
    REACH.forEach((k, i) => {
      t += Math.round(GAPS[i] * pace);
      keys.push([t, [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k], SPRING[i + 1] ?? 0]);
    });
    return keys;
  }
  function springTurn(to, start = 0, pace = 1, from = 0) {
    return spring([to, 0], start, pace, [from, 0]).map(([t, v, e]) => [t, v[0], e]);
  }
  var shackle = {
    p: [[8, [0, 0], SOFT], [38, [-6, -16], 0], [54, [-6, -16], IN], [84, [0, 0]]],
    r: [[8, 0, SOFT], [38, -33, 0], [54, -33, IN], [84, 0]]
  };
  var press = {
    p: [[0, [0, 0], [0.37, 0, 0.33, 1.31]], [34, [0, 22.69], [0.4, 0.2, 0.09, 1]], [69, [0, 0], 0], [76, [0, 0], [0.46, 0, 0.34, 1]], [114, [0, -13], [0.38, 0, 0.61, 1]], [145, [0, 0]]],
    x: [[0, 0, [0.37, 0, 0.33, 1.3]], [35, -6.2, [0.4, 0.18, 0.09, 1]], [70, 0, 0], [78, 0, [0.46, 0, 0.3, 1]], [112, 3.2, [0.39, 0, 0.62, 1]], [143, 0]]
  };
  var slide = (to, start, hold = 60, len = 60) => ({
    p: [[start, [0, 0], SNAP], [start + len, to, 0], [start + len + hold, to, SNAP], [start + len * 2 + hold, [0, 0]]]
  });
  var twinkle = (start, out = false) => ({
    s: shift(out ? [[0, [100, 100], POP], [10, [110, 110], POP], [30, [0, 0]]] : [[0, [0, 0], POP], [10, [110, 110], POP], [30, [100, 100]]], start)
  });

  // icons.ts
  function matte(id, parent, d) {
    return { id, parent, o: 0, shapes: [{ d, line: false }] };
  }
  var hinge = [-112, -69];
  var jaw = rect(-128, -88, 256, 32, 5);
  var stripes = [-81, -23, 35, 93].map((x) => ({
    d: poly([[x, -88], [x + 27, -88], [x + 7, -56], [x - 20, -56]]),
    fill: "white",
    line: false
  }));
  var clapper = {
    name: "clapper",
    frames: 180,
    still: 50,
    line: 5,
    extrude: VIEWS.right.extrude,
    layers: [
      {
        id: "board",
        p: [259, 274],
        tilt: VIEWS.right.tilt,
        m: { p: [[0, [0, 0], 0], [84, [0, 0], OUT], ...spring([0, 0], 88, 0.65, [2.5, 6.4])] },
        shapes: [
          { d: rect(-128, -55, 256, 153, 10), fill: "deep", depth: 1 },
          { d: rect(-128, -54, 256, 24, 3), fill: "ink", depth: 0.16 },
          ...[-97, -40, 17, 74].map((x) => ({
            d: poly([[x, -54], [x + 26, -54], [x + 40, -33], [x + 14, -33]]),
            fill: "white",
            line: false
          })),
          { d: rect(-106, -8, 109, 78, 4), fill: "tint", depth: 0.2, line: 3 },
          { d: rect(-92, 5, 34, 49, 8), fill: "ink", line: false },
          { d: rect(-82, 14, 14, 31, 4), fill: "tint", line: false },
          { d: poly([[-48, 5], [-13, 5], [-13, 12], [-29, 54], [-41, 54], [-24, 15], [-48, 15]]), fill: "ink", line: false },
          { d: rect(23, -1, 43, 11, 1), fill: "gold", line: false },
          { d: rect(23, 23, 79, 5), fill: "white", line: false },
          { d: rect(23, 45, 57, 5), fill: "white", line: false },
          { d: ellipse(110, 80, 3.5), fill: "tint", line: false }
        ]
      },
      {
        id: "arm",
        parent: "board",
        a: hinge,
        p: hinge,
        m: { r: shackle.r },
        shapes: [{ d: jaw, fill: "ink", depth: 0.31 }, ...stripes]
      },
      { parent: "board", shapes: [
        { d: poly([[-125, -80], [-112, -82], [-96, -62], [-98, -39], [-125, -39]], 4), fill: "main", depth: 0.15, line: 3 },
        { d: ellipse(...hinge, 5), fill: "white", line: 2.5 },
        { d: ellipse(-113, -48, 3), fill: "ink", line: false }
      ] }
    ]
  };
  var bezelSlide = slide([39, 0], 7, 42, 35);
  var bezelTurn = { r: bezelSlide.p.map(([f, [x], ease]) => [f, x, ease]) };
  var needleTurn = { r: [[0, 0, 0], [15, 0, SNAP], ...springTurn(0, 46, 0.78, 28)] };
  function radial(radius, degrees) {
    const a = degrees * Math.PI / 180;
    return [Math.sin(a) * radius, -Math.cos(a) * radius];
  }
  var graduations = Array.from({ length: 31 }, (_, index) => index + 1).map((i) => ({
    d: line(radial(i % 4 === 0 ? 78 : 84, i * 11.25), radial(91, i * 11.25)),
    line: i % 4 === 0 ? 3.6 : 1.9
  }));
  var compass = {
    name: "compass",
    frames: 180,
    still: 54,
    line: 5,
    extrude: [-3, 15],
    layers: [
      { id: "plane", p: [246, 269], tilt: [-17, 36], shapes: [] },
      { id: "case", parent: "plane", m: bezelTurn, shapes: [
        { d: ring(0, -141, 23, 14), fill: "gold", depth: 0.26, line: 3.5 },
        { d: rect(-13, -126, 26, 23, 3), fill: "deep", depth: 0.4, line: 3.5 },
        { d: ellipse(0, 0, 119), fill: "gold", side: "main", depth: 1 },
        { d: arc(0, 0, 110, 102, 166), line: 2.6 },
        { d: poly([[-6, -115], [6, -115], [0, -106]]), fill: "ink", line: false }
      ] },
      { parent: "plane", shapes: [
        { d: ellipse(0, 0, 100), fill: "tint", line: 3.3 },
        ...graduations,
        { d: line([-6, -76], [-6, -90], [6, -76], [6, -90]), line: 3.5 },
        { d: poly([[-67, 0], [-8, -7], [0, 0], [-8, 7]]), fill: "deep", line: false },
        { d: poly([[67, 0], [8, -7], [0, 0], [8, 7]]), fill: "white", line: 1.4 },
        { d: ellipse(0, 0, 46), line: 1.7 }
      ] },
      { id: "needle", parent: "plane", m: needleTurn, shapes: [
        { d: poly([[0, -64], [15, 0], [0, 61], [-15, 0]]), fill: "white", depth: 0.26, line: 3.5 },
        { d: poly([[0, -64], [15, 0], [-15, 0]]), fill: "main", line: false },
        { d: poly([[0, -64], [0, 0], [-15, 0]]), fill: "hot", line: false },
        { d: poly([[-15, 0], [0, 0], [0, 61]]), fill: "deep", line: false }
      ] },
      { parent: "plane", shapes: [{ d: ellipse(0, 0, 9), fill: "gold", depth: 0.14, line: 3 }] }
    ]
  };
  var outletY = 64;
  var filmTravel = slide([0, 147], 39, 54, 42);
  var flashPulse = [twinkle(19), twinkle(27, true)];
  var instantCamera = {
    name: "instant-camera",
    frames: 180,
    still: 94,
    line: 5,
    extrude: [-5, 14],
    layers: [
      { id: "face", p: [245, 213], tilt: [-14, 27], shapes: [] },
      { parent: "face", p: [-80, -82], m: { ...press, k: 0.32 }, shapes: [
        { d: rect(-13, -10, 26, 16, 5), fill: "main", depth: 0.32, line: 3 }
      ] },
      { parent: "face", shapes: [
        {
          d: poly([
            [-117, -50],
            [-95, -78],
            [87, -78],
            [116, -56],
            [116, 29],
            [133, 52],
            [123, 78],
            [-123, 78],
            [-133, 52],
            [-117, 28]
          ], [9, 10, 12, 8, 4, 5, 7, 7, 5, 4]),
          fill: "white",
          side: "deep",
          depth: 1
        },
        {
          d: poly([[-132, 50], [-113, 30], [115, 30], [131, 50], [122, 77], [-122, 77]], 4),
          fill: "deep",
          depth: 0.38,
          line: 3
        },
        { d: line([-119, 49], [119, 49]), line: 2.5 },
        { d: rect(-90, -65, 38, 20, 4), fill: "deep", line: 3.2 },
        { d: rect(-84, -60, 14, 4, 1), fill: "white", line: false },
        { d: rect(55, -66, 42, 25, 4), fill: "gold", line: 3.2 },
        ...[64, 72, 80, 88].map((x) => ({ d: line([x, -61], [x, -46]), line: 1.5 })),
        { d: poly([[49, -28], [58, -28], [58, 29], [49, 29]]), fill: "main", line: false },
        { d: rect(58, -28, 9, 57), fill: "gold", line: false },
        { d: rect(67, -28, 9, 57), fill: "ok", line: false },
        { d: ellipse(-24, -12, 39), fill: "ink", depth: 0.52, side: "deep", line: 3.5 },
        { d: ellipse(-24, -12, 29), fill: "deep", line: 2.5 },
        { d: ellipse(-24, -12, 16), fill: "ink", line: 2 },
        { d: ellipse(-30, -18, 6), fill: "white", line: false },
        { d: ellipse(-18, -6, 3), fill: "tint", line: false },
        { d: rect(-77, 59, 154, 13, 5), fill: "ink", line: 2.5 }
      ] },
      matte("outlet", "face", rect(-83, outletY, 166, 159)),
      {
        id: "print",
        parent: "face",
        clip: "outlet",
        a: [0, -2],
        p: [0, -2],
        op: 133,
        m: [filmTravel, twinkle(103, true)],
        shapes: [
          { d: rect(-56, -44, 112, 85, 3), fill: "white", side: "grey", depth: 0.2, line: 3.3 },
          { d: rect(-47, -35, 94, 55), fill: "tint", line: 1.7 },
          { d: ellipse(26, -22, 9), fill: "gold", line: false },
          { d: poly([[-47, 9], [-31, -9], [-20, 0], [-5, -18], [23, 12], [47, -2], [47, 20], [-47, 20]]), fill: "deep", line: false },
          { d: poly([[-47, 15], [-20, 10], [-3, 15], [18, 4], [47, 12], [47, 20], [-47, 20]]), fill: "ok", line: false }
        ]
      },
      { parent: "face", shapes: [{ d: rect(-74, 60, 148, 4, 1), fill: "ink", line: false }] },
      { parent: "face", p: [92, -91], m: flashPulse, shapes: [{ d: spark(0, 0, 21), fill: "white", line: 3.3 }] }
    ]
  };
  // studio.json
  var studio_default = {
    ink: "#20262c",
    white: "#fffaf0",
    paper: "#f8f7f1",
    grey: "#a8b5b7",
    main: "#ef634a",
    gold: "#f2bb49",
    tint: "#f6eacb",
    deep: "#345a68",
    ok: "#65ae9e",
    hot: "#c74242"
  };

  // gallery.ts
  var scenes = [clapper, compass, instantCamera].map((icon) => ({
    icon,
    canvas: document.getElementById(icon.name)
  }));
  var palettes = { studio: studio_default, riso: PALETTES.riso, matcha: PALETTES.matcha };
  var slider = document.querySelector("#frame");
  var position = document.querySelector("#position");
  var play = document.querySelector("#play");
  var playIcon = play.querySelector("img");
  var cues = [...document.querySelectorAll("button[data-frame]")];
  var motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  var fps = 60;
  var frames = clapper.frames;
  var frame = motionPreference.matches ? 50 : 0;
  var palette = palettes.studio;
  var playing = false;
  var request = 0;
  var startFrame = frame;
  var startTime;
  function show(frameNumber) {
    frame = frameNumber;
    for (const scene of scenes)
      paint(scene.canvas, scene.icon, frame, 1, palette);
    slider.value = String(frame);
    slider.setAttribute("aria-valuetext", "第 " + frame + " 帧");
    position.value = (frame / fps).toFixed(2) + " s · F" + String(frame).padStart(3, "0");
    if (!playing) {
      for (const cue of cues)
        cue.setAttribute("aria-current", String(Number(cue.dataset.frame) === frame));
    }
  }
  function tick(time) {
    startTime ??= time;
    const next = (startFrame + Math.floor((time - startTime) * fps / 1000)) % frames;
    if (next !== frame)
      show(next);
    request = requestAnimationFrame(tick);
  }
  function setPlaying(value) {
    cancelAnimationFrame(request);
    playing = value;
    const action = playing ? "暂停" : "播放";
    play.setAttribute("aria-label", action);
    play.title = action;
    playIcon.src = playing ? "lucide/pause.svg" : "lucide/play.svg";
    if (playing) {
      for (const cue of cues)
        cue.removeAttribute("aria-current");
      startFrame = frame;
      startTime = undefined;
      request = requestAnimationFrame(tick);
    }
    show(frame);
  }
  play.addEventListener("click", () => setPlaying(!playing));
  function seek(target) {
    if (playing)
      setPlaying(false);
    show(target);
  }
  slider.addEventListener("pointerdown", () => {
    if (playing)
      setPlaying(false);
  });
  slider.addEventListener("input", () => seek(slider.valueAsNumber));
  for (const cue of cues) {
    cue.title = "第 " + cue.dataset.frame + " 帧";
    cue.addEventListener("click", () => seek(Number(cue.dataset.frame)));
  }
  for (const radio of document.querySelectorAll('input[name="palette"]')) {
    radio.addEventListener("change", () => {
      palette = palettes[radio.value];
      show(frame);
    });
  }
  var resize = new ResizeObserver(() => show(frame));
  for (const { canvas } of scenes)
    resize.observe(canvas);
  motionPreference.addEventListener("change", () => setPlaying(!motionPreference.matches));
  setPlaying(!motionPreference.matches);
})();
