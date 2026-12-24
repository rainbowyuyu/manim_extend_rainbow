/* All timestamps are seconds. Playback, scrubbing and live input use these same models. */
(() => {
  const limit = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const mix = (a, b, f) => a + (b - a) * f;
  const smooth = f => f * f * (3 - 2 * f);
  const inputEase = f => 1 - (1 - limit(f)) ** 3;

  // Critically damped, with an analytic velocity so retargeting preserves momentum.
  class Spring {
    constructor(value) { this.set(0, value, 0, value, 17); }
    set(t, x, v, goal, k) { Object.assign(this, { t, x, v, goal, k }); }
    at(t) {
      const dt = Math.max(0, t - this.t), a = this.x - this.goal;
      const b = this.v + this.k * a, decay = Math.exp(-this.k * dt);
      return { x: this.goal + (a + b * dt) * decay, v: (b - this.k * (a + b * dt)) * decay };
    }
    to(t, goal, k, immediate = false) {
      const s = this.at(t);
      this.set(t, immediate ? goal : s.x, immediate ? 0 : s.v, goal, k);
    }
  }

  const A = 415, B = 1885;
  const km = p => (p - A) / 100;
  const stations = [A, 625, 835, 1045, 1255, 1465, 1675, B];
  const nearest = p => stations.reduce((a, b) => Math.abs(p - b) < Math.abs(p - a) ? b : a);
  function edge(p) { return p < A ? A - 40 * (1 - Math.exp((p - A) / 40)) : p > B ? B + 40 * (1 - Math.exp((B - p) / 40)) : p; }
  function terrainAt(p) {
    const n = limit(p, 0, TRANSECT.y.length - 1), i = Math.floor(n), j = Math.min(i + 1, TRANSECT.y.length - 1);
    return { y: mix(TRANSECT.y[i], TRANSECT.y[j], n - i), z: mix(TRANSECT.height[i], TRANSECT.height[j], n - i) };
  }
  class Ridge {
    constructor(reduce) { this.reduce = reduce; this.spring = new Spring(835); this.grip = null; }
    at(t) { return this.grip ? this.grip.p : this.spring.at(t).x; }
    down(t, x) {
      const p = this.at(t);
      // Invert edge resistance so grabbing an over-travelled map never moves it.
      const over = Math.abs(p - limit(p, A, B));
      const raw = over ? limit(p, A, B) + Math.sign(p - limit(p, A, B)) * (-40 * Math.log(1 - Math.min(over / 40, .999))) : p;
      this.grip = { x0: x, raw, p, samples: [[t, p]] };
    }
    move(t, x) {
      if (!this.grip) return;
      const g = this.grip;
      g.p = edge(g.raw + g.x0 - x);
      g.samples.push([t, g.p]);
      while (g.samples.length > 2 && g.samples[1][0] < t - .075) g.samples.shift();
    }
    up(t, x, cancel = false) {
      if (!this.grip) return;
      this.move(t, x);
      const { p, samples } = this.grip, first = samples.find(s => s[0] >= t - .085) || samples.at(-1);
      const v = cancel || this.reduce || t <= first[0] ? 0 : limit((p - first[1]) / (t - first[0]), -1900, 1900);
      const goal = nearest(limit(p + v * .19, A, B));
      this.grip = null;
      this.spring.set(t, this.reduce ? goal : p, v, goal, 9);
    }
    step(t, n) {
      const p = this.at(t);
      this.grip = null;
      const i = stations.indexOf(nearest(p));
      this.spring.to(t, stations[limit(i + n, 0, stations.length - 1)], 18, true);
    }
  }

  const photoMeta = [
    ['08', '地出', '1968', 'as08-14-2383'],
    ['11', '月面漫步', '1969', 'as11-40-5903'],
    ['17', '蓝色弹珠', '1972', 'as17-148-22727']
  ];
  const shelfX = i => 163 + 247 * i;
  class Archive {
    constructor(reduce) {
      this.reduce = reduce; this.order = [];
      this.photos = photoMeta.map((_, i) => ({ travel: new Spring(0), slot: new Spring(shelfX(i)) }));
    }
    edit(t, id, keyboard = false) {
      if (id < 0 || id >= this.photos.length) return;
      const instant = this.reduce || keyboard;
      const filed = this.order.includes(id);
      this.order = filed ? this.order.filter(i => i !== id) : [...this.order, id];
      this.photos[id].travel.to(t, filed ? 0 : 1, 12.5, instant);
      let slot = 0;
      this.photos.forEach((photo, i) => {
        if (!this.order.includes(i)) photo.slot.to(t, shelfX(slot++), 20, instant);
      });
    }
    undo(t, keyboard = false) { if (this.order.length) this.edit(t, this.order.at(-1), keyboard); }
    pose(t, id) {
      const photo = this.photos[id], f = limit(photo.travel.at(t).x), s = photo.slot.at(t).x;
      // Lift clear of the sleeve before descending behind its front face.
      return { f, x: mix(s, 1060 + id * 3, f), y: mix(363, 395 - id * 4, f) - 108 * Math.sin(Math.PI * f),
        scale: mix(1, .81, f), angle: mix([-.045,.024,-.024][id], -.045 + id * .021, f) - .09 * Math.sin(Math.PI * f) };
    }
  }

  const HOLD = 1.2;
  class Press {
    constructor(reduce) { this.reduce = reduce; this.start = null; this.cancelAt = -10; this.cancelFrom = 0; this.struck = null; }
    advance(t) {
      if (this.start !== null && this.struck === null && t + 1e-9 >= this.start + HOLD) {
        this.struck = this.start + HOLD; this.start = null;
      }
    }
    level(t) {
      if (this.struck !== null) return 1;
      if (this.start !== null) return limit((t - this.start) / HOLD);
      return this.cancelFrom * (1 - inputEase((t - this.cancelAt) / .16));
    }
    down(t) {
      this.advance(t);
      if (this.start === null && this.struck === null) this.start = t;
    }
    up(t) {
      this.advance(t);
      if (this.start === null) return;
      this.cancelFrom = this.level(t); this.cancelAt = t; this.start = null;
    }
    reset() { this.start = null; this.struck = null; this.cancelFrom = 0; this.cancelAt = -10; }
  }
  const tracks = {
    ridge: { duration: 7.5, pointers: [[0,700,535],[.55,637,441],[.9,600,410],[1.1,600,410],[1.48,530,409],[1.78,425,408],[2.02,320,410],[2.13,266,410],[2.25,292,390],[2.34,327,393],[2.52,352,393],[2.95,520,403],[3.34,612,407],[3.54,614,407],[4.15,630,426],[4.8,639,438],[5.10,619,421],[5.48,553,418],[5.76,448,416],[5.92,350,411],[6.02,287,410],[6.40,309,442],[7.5,340,490]],
      events:[[1.10,'down'],[2.13,'up'],[2.34,'down'],[3.54,'up'],[5.10,'down'],[6.02,'up']] },
    archive: { duration: 8, pointers: [[0,650,555],[.65,466,440],[1.04,410,370],[1.48,420,383],[2.10,268,396],[2.40,163,365],[2.86,172,377],[3.35,684,511],[3.92,1081,605],[4.28,1080,610],[4.9,635,492],[5.36,168,370],[5.54,163,366],[5.72,1035,606],[6.30,1090,607],[6.85,742,494],[7.32,412,365],[8,429,397]],
      events:[[1.04,'file',1],[2.40,'file',0],[3.92,'undo'],[5.54,'file',0],[5.72,'undo'],[7.32,'file',2]] },
    press: { duration: 7, pointers: [[0,1080,575],[.57,1017,519],[.9,994,499],[1.52,994,499],[2.02,1084,545],[2.80,1024,515],[3.04,992,499],[4.50,992,499],[5.20,1089,542],[7,1105,554]],
      events:[[.9,'down'],[1.52,'up'],[3.04,'down'],[4.5,'up']] }
  };
  function pointerAt(key, t) {
    const points = tracks[key].pointers;
    const j = points.findIndex(p => p[0] > t);
    if (j < 0 || j === 0) { const p = j === 0 ? points[0] : points.at(-1); return {x:p[1],y:p[2]}; }
    const a = points[j-1], b = points[j];
    const f = limit((t-a[0])/(b[0]-a[0]));
    // Straight interpolation during contact retains measurable release velocity.
    const grip = key === 'ridge' && [[1.1,2.13],[2.34,3.54],[5.10,6.02]].some(([lo,hi]) => t >= lo && t <= hi);
    const v = grip ? f : smooth(f);
    return {x:mix(a[1],b[1],v),y:mix(a[2],b[2],v)};
  }
  function makeModel(key, reduce = false) { return new ({ridge:Ridge,archive:Archive,press:Press}[key])(reduce); }
  function scripted(key, t, reduce = false) {
    const model = makeModel(key, reduce);
    for (const [time, action, arg] of tracks[key].events) {
      if (time > t + 1e-8) break;
      if (key === 'ridge') {
        if (action === 'down') model.down(time, pointerAt(key,time).x);
        else {
          for (let i = 0; i < 5; i++) { const u = time - (5-i)/120; model.move(u,pointerAt(key,u).x); }
          model.up(time, pointerAt(key,time).x);
        }
      } else if (key === 'archive') {
        if (action === 'file') model.edit(time,arg); else model.undo(time);
      } else model[action](time);
    }
    if (key === 'ridge' && model.grip) model.move(t,pointerAt(key,t).x);
    if (key === 'press') model.advance(t);
    return model;
  }
  window.StudyMotion = {limit,mix,smooth,inputEase,terrainAt,km,A,B,stations,photoMeta,tracks,makeModel,pointerAt,scripted,HOLD};
})();
