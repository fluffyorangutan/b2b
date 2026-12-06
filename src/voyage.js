// voyage · the picture on the channel. one canvas: harbors (FL-34), from
// briefs/picture_pass_brief.md and the voyage studies canvas, under the ruled
// addendum. FL-33 drew the first version, where height was episodes left; it read
// as a burndown chart and is gone.
//
// time runs left to right as water, with no dates, ticks or lines of a grid. the
// names sit in a gutter on the left, each with its at and of numbers smaller
// beside it. each show on the air sails its own lane from its own start. behind
// the now-mark, its wake: solid, one point per episode logged. a night two or
// more shows were watched is a thin tie across their lanes. ahead, its course: a
// hairline with one point per episode left, the last one being the landfall.
// shows the solver brings to one finale bend to a shared harbor light; another
// group has its own harbor; a binge that moves a show re-routes its course. after
// a harbor the ships part to their own lanes, where the seasons beyond stand as
// faint shores. a series finale lands alone: one bronze point on its night, then
// the course runs on in bronze to the edge, where the sun is already half gone.
// a float sails an open lane with no landfall. a finale week turns its harbor
// into a shore; the dark days after it are open sea with the stars brighter.
//
// the law of this pass: nothing here looks like debt, delay or failure. silence
// only lengthens a course. the only words are the shows' names; the numbers are
// his at and of, the same as the table below.
//
// the motion budget, closed: the sky drifts left on the clock (VOYAGE_DRIFT), and
// when a log or an add changes the courses the lines ease to their new places
// over one breath (VOYAGE_BRAID_MS). nothing else moves. under reduced motion,
// neither runs: the sky is drawn where the clock puts it and the lines snap.
//
// the canvas is display, not control. a click on a line or a name focuses its
// on-air row.

import * as C from './config_tv.js';
import * as space from './space.js';
import { dayNo, lookup } from './channel.js';

// the canvas cannot read a css variable, so the tones are written here. the
// starfield lens's three (FL-21 cut the lens; its tones came back from git), and
// one colour: bronze, for the harbor lights, the shores of a finale week and the
// escaping sun. no gradient, no blur, no glow. the dim grey is 4.7 : 1 on the
// ground.
const GROUND = '#0b0b0d';   // mirrors --sky in channel.css
const STAR = '#f4f2ec';
const DIM = '#7e7a71';
const LIGHT = '#c9a46a';
const TAU = Math.PI * 2;
const SERIF = '"Crimson Pro", Georgia, serif';

let canvas = null;
let g = null;
let W = 0, H = 0, dpr = 1;
let raf = null;
let lastPaint = 0;
let quiet = false;

let input = null;      // { p, tv }
let sig = null;        // what the courses were built from, to tell a real change
let pick = null;       // the page's hook: focus a show's row
let target = null;     // the geometry now
let from = null;       // what was drawn when a braid began
let braidAt = 0;
let builtAt = 0;
let sky = null;        // the stars, drawn once into a wider canvas and slid
let labels = [];       // where each name was set, for the click
let fore = null;       // the voyages, drawn when they change
let ink = null;        // the pen on that layer
let foreDirty = true;

// ---------------------------------------------------------------------------
// the element · one canvas for the page's life, moved into each redraw
// ---------------------------------------------------------------------------
export function element(p, tv, onPick) {
  pick = onPick;
  if (!canvas) create();
  const next = signature(p, tv);
  const changed = next !== sig;
  input = { p, tv };
  sig = next;
  if (changed || !target) rebuild(!!target && !quiet);
  canvas.setAttribute('aria-label', 'voyage · ' + p.rows.map(r => r.title).join(' · '));
  kick();
  return canvas;
}

function create() {
  canvas = document.createElement('canvas');
  canvas.className = 'tvvoyage';
  canvas.setAttribute('role', 'img');
  g = canvas.getContext('2d');
  quiet = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  new ResizeObserver(() => { if (measure()) { from = null; sky = null; rebuild(false); kick(true); } }).observe(canvas);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', e => {
    canvas.style.cursor = hit(e) ? 'pointer' : 'default';
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => kick(true));
  if (!space.loaded()) space.load().then(() => { sky = null; kick(true); }).catch(() => {});
}

function measure() {
  const w = Math.round(canvas.clientWidth), h = Math.round(canvas.clientHeight);
  const d = window.devicePixelRatio || 1;
  if (!w || !h || (w === W && h === H && d === dpr)) return false;
  W = w; H = h; dpr = d;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  return true;
}

// the courses change when a log, an undo, an add, an off or a typed count lands.
// a redraw for focus alone does not braid.
function signature(p, tv) {
  return JSON.stringify([
    (tv.logs || []).length, p.dark, p.finaleWeek, tv.week ? tv.week.done : null,
    p.rows.map(r => [r.id, r.season, r.at, r.eps, r.remaining, Math.round(r.rate * 1e3), r.group, r.kind,
      r.series, r.landing === null ? null : Math.round(r.landing * 10)]),
    p.groups.map(x => [x.ids, Math.round(x.night * 10)]),
    (tv.shows || []).map(x => [x.id, x.eps, x.added])
  ]);
}

// ---------------------------------------------------------------------------
// the water · where a night sits on the width
// ---------------------------------------------------------------------------
// the gutter holds the names. right of it, behind the now-mark the scale is
// even; ahead, a night t away sits at A·t/(t+tau): the same scale at the mark,
// closer together further out. A stops 16px short of the right edge, so every
// landfall, however far, is drawn.
function gutterFor(w) { return w >= 700 ? C.VOYAGE_GUTTER : Math.round(w * 0.34); }

function water(w) {
  const gut = gutterFor(w);
  const nowX = Math.round(gut + (w - gut) * C.VOYAGE_NOW);
  const pxn = (nowX - gut) / C.VOYAGE_BEHIND;
  const A = w - nowX - 16;
  const tau = A / pxn;
  const xOf = t => t <= 0 ? nowX + t * pxn : nowX + A * t / (t + tau);
  const tOf = x => {
    const d = x - nowX;
    if (d <= 0) return d / pxn;
    const u = Math.min(d / A, 0.9999);
    return tau * u / (1 - u);
  };
  return { gut, nowX, xOf, tOf };
}

// a log has a day and no hour. it sits at VOYAGE_LOG_AT of its night, or at the
// now-mark if that is earlier; the episodes of one night step apart so a binge is
// a bunch of points, and never further apart than fits inside that night.
function anchor(on, T) { return Math.min(dayNo(on) + C.VOYAGE_LOG_AT, T - 0.02); }

function logTimes(id, logs, T) {
  const mine = logs.filter(l => l.show === id);
  const perDay = new Map();
  for (const l of mine) perDay.set(l.on, (perDay.get(l.on) || 0) + 1);
  const seen = new Map();
  let last = -Infinity;
  return mine.map(l => {
    const n = perDay.get(l.on);
    const k = seen.get(l.on) || 0;
    seen.set(l.on, k + 1);
    const night = dayNo(l.on);
    const end = anchor(l.on, T);
    const room = Math.max(0, end - night);
    const step = n > 1 ? Math.min(C.VOYAGE_BINGE_STEP, room / (n - 1)) : 0;
    last = Math.max(last, end - (n - 1 - k) * step - T);
    return { l, t: last };
  });
}

function bez(P, u) {
  const a = 1 - u;
  return [0, 1].map(i => a * a * a * P[0][i] + 3 * a * a * u * P[1][i] + 3 * a * u * u * P[2][i] + u * u * u * P[3][i]);
}
function onBez(P, x) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (bez(P, m)[0] < x) lo = m; else hi = m; }
  return bez(P, lo);
}

// ---------------------------------------------------------------------------
// the voyages · built from the plan and the logs
// ---------------------------------------------------------------------------
function rebuild(braid) {
  if (!input || !W) return;
  const next = build(input.p, input.tv, Date.now() / 864e5);
  if (braid && target && target.W === next.W) {
    // a change in the middle of a braid starts from where things are drawn, so
    // the old from is read before it is replaced.
    const t = braidProgress();
    const snap = { shows: new Map(), lanes: new Map(), harbors: [] };
    for (const s of target.shows) { snap.shows.set(s.id, drawnYs(s, t)); snap.lanes.set(s.id, drawnLane(s.id, t)); }
    snap.harbors = target.harbors.map(h => harborAt(h, t));
    from = snap;
    braidAt = performance.now();
  } else {
    from = null;
  }
  target = next;
  builtAt = Date.now();
  foreDirty = true;
}

function build(p, tv, T) {
  const { gut, nowX, xOf, tOf } = water(W);
  const tLeft = tOf(gut);
  const logs = Array.isArray(tv.logs) ? tv.logs : [];
  const all = tv.shows || [];

  // the lanes. open courses first, then each group together in the order its
  // harbor comes, then lone landfalls, then a series finale, then a show past
  // its end. a change of order braids like any other change.
  const rows = p.rows.map((r, i) => ({ r, i, show: all.find(s => s.id === r.id) })).filter(x => x.show);
  const rank = ({ r }) => {
    if (r.ended) return [4, 0];
    if (r.landing === null) return [0, 0];
    if (r.series) return [3, r.landing];
    if (r.group !== null && p.groups[r.group]) return [1, p.groups[r.group].night + r.group * 1e-3];
    return [2, r.landing];
  };
  rows.sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || a.i - b.i; });
  const top = 30, bot = 26;
  const n = rows.length;
  const step = n > 1 ? Math.min(52, (H - top - bot) / (n - 1)) : 0;
  const first = n > 1 ? top + ((H - top - bot) - step * (n - 1)) / 2 : H / 2;
  rows.forEach((x, k) => { x.lane = first + k * step; });
  const laneOf = new Map(rows.map(x => [x.r.id, x.lane]));

  // the harbors: one light per group sailing to it.
  const harbors = [];
  if (!p.dark) p.groups.forEach((grp, gi) => {
    const mem = rows.filter(x => x.r.group === gi && x.r.landing !== null);
    if (mem.length < 2 || !(grp.night > 0)) return;
    harbors.push({ gi, x: xOf(grp.night), y: mem.reduce((s, m) => s + m.lane, 0) / mem.length,
      shore: !!grp.week || (gi === 0 && p.finaleWeek), ids: mem.map(m => m.r.id) });
  });
  // on the dark days the shore sits behind the mark, where the week landed.
  if (p.dark && tv.week && tv.week.done) {
    const ids = (tv.week.members || []).map(m => m.id).filter(id => laneOf.has(id));
    if (ids.length) harbors.push({ gi: -1, x: xOf(anchor(tv.week.done, T) - T),
      y: ids.reduce((s, id) => s + laneOf.get(id), 0) / ids.length, shore: true, ids });
  }

  const nowCol = Math.max(0, Math.min(W - 1, Math.round(nowX)));
  const deco = [];
  const days = new Map();
  const shows = rows.map(({ r, show, lane }) => {
    const ys = new Float32Array(W).fill(NaN);
    const lt = logTimes(r.id, logs, T).filter(w => w.t >= tLeft - 0.5);
    for (const w of lt) {
      if (!days.has(w.l.on)) days.set(w.l.on, new Set());
      days.get(w.l.on).add(r.id);
    }
    // the wake, from the night the show came on the air, or the gutter.
    let start = show.added ? Math.max(tLeft, dayNo(show.added) - T) : tLeft;
    if (lt.length) start = Math.min(start, lt[0].t - 0.2);
    start = Math.max(tLeft, start);
    // a show past its last season is home: its wake ends at its last log.
    const end = r.ended ? (lt.length ? lt[lt.length - 1].t : null) : 0;
    if (end !== null) {
      for (let c = Math.max(0, Math.ceil(xOf(start))); c <= Math.min(nowCol, Math.floor(xOf(end))); c++) ys[c] = lane;
    }
    const pts = lt.map(w => ({ x: xOf(w.t) }));

    // the course.
    let course = null;
    const dots = [];
    const beats = [];
    const h = r.group === null ? null : harbors.find(x => x.gi === r.group && x.ids.includes(r.id));
    if (!p.dark && !r.ended) {
      if (h) {
        course = 'hair';
        const P = [[nowX, lane], [nowX + (h.x - nowX) * 0.55, lane], [h.x - (h.x - nowX) * 0.3, h.y], [h.x, h.y]];
        for (let c = nowCol; c <= Math.min(W - 1, Math.floor(h.x)); c++) ys[c] = onBez(P, c + 0.5)[1];
        const L = p.groups[r.group].night;
        for (let k = 1; k < r.remaining; k++) { const x = xOf(L * k / r.remaining); dots.push({ x, y: onBez(P, x)[1] }); }
        deco.push({ id: r.id, kind: 'part', x: h.x, y: h.y, gi: r.group });
        beyond(deco, r, show, h.x + 60, lane);
      } else if (r.landing !== null) {
        course = 'hair';
        const xe = xOf(r.landing);
        for (let c = nowCol; c <= Math.min(W - 1, Math.floor(xe)); c++) ys[c] = lane;
        for (let k = 1; k < r.remaining; k++) dots.push({ x: xOf(r.landing * k / r.remaining), y: lane });
        if (r.series) deco.push({ id: r.id, kind: 'sun', x: xe, y: lane });
        else { deco.push({ id: r.id, kind: 'ring', x: xe, y: lane }); beyond(deco, r, show, xe, lane); }
      } else {
        course = 'open';
        for (let c = nowCol; c < W; c++) ys[c] = lane;
        // an owed count still has a pace: one beat per episode on its open
        // course, so it is not a float. a float has no pacing duty.
        if (r.kind !== 'float' && r.rate > 0) {
          for (let k = 1; k <= 60 && k / r.rate < 400; k++) beats.push({ x: xOf(k / r.rate), y: lane });
        }
      }
    }
    const num = r.ended ? 'end' : r.at === null ? 'owed' : r.at + ' of ' + (r.eps === null ? 'owed' : r.eps);
    return { id: r.id, title: r.title, num, lane, ys, pts, dots, beats, course };
  });

  // a night two or more shows were watched: a thin tie across their lanes.
  const ties = [];
  for (const [on, ids] of days) {
    if (ids.size < 2 || xOf(anchor(on, T) - T) < gut) continue;
    ties.push({ x: xOf(anchor(on, T) - T), ids: [...ids] });
  }

  return { W, H, gut, nowX, nowCol, dark: p.dark, shows, harbors, ties, deco };
}

// the seasons beyond this one, as faint shores along the show's own lane.
function beyond(deco, r, show, x0, lane) {
  const row = lookup(show.title);
  const k = row && Number.isInteger(row.seasons) ? row.seasons - show.season : 0;
  if (k > 0 && x0 < W - 30) deco.push({ id: r.id, kind: 'shores', x: x0, y: lane, n: k });
}

// ---------------------------------------------------------------------------
// the braid
// ---------------------------------------------------------------------------
function braidProgress() {
  if (!from) return 1;
  const k = Math.min(1, (performance.now() - braidAt) / C.VOYAGE_BRAID_MS);
  return 0.5 - Math.cos(Math.PI * k) / 2;      // ease in and out, over one breath
}

function drawnYs(s, t) {
  const old = from && from.shows.get(s.id);
  if (!old || t >= 1) return s.ys;
  const out = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const a = old[x], b = s.ys[x];
    out[x] = Number.isNaN(b) ? NaN : Number.isNaN(a) ? b : a + (b - a) * t;
  }
  return out;
}

function drawnLane(id, t) {
  const s = target.shows.find(x => x.id === id);
  if (!s) return null;
  const old = from && from.lanes.get(id);
  if (old === undefined || old === null || t >= 1) return s.lane;
  return old + (s.lane - old) * t;
}

function harborAt(h, t) {
  if (!from || t >= 1 || !from.harbors.length) return { x: h.x, y: h.y };
  let best = from.harbors[0];
  for (const o of from.harbors) if (Math.hypot(o.x - h.x, o.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y)) best = o;
  return { x: best.x + (h.x - best.x) * t, y: best.y + (h.y - best.y) * t };
}

// ---------------------------------------------------------------------------
// the frame
// ---------------------------------------------------------------------------
function kick(now) {
  if (!canvas) return;
  if (now) foreDirty = true;
  if (now || quiet) { requestAnimationFrame(() => paint()); if (quiet) return; }
  if (!raf) raf = requestAnimationFrame(loop);
}

function loop(ms) {
  raf = null;
  if (!canvas || !canvas.isConnected) return;     // the page closed: the drift stops
  // a move to a screen of another density: redraw sharp.
  if ((window.devicePixelRatio || 1) !== dpr && measure()) { sky = null; from = null; rebuild(false); }
  const braiding = from && braidProgress() < 1;
  if (braiding || ms - lastPaint >= 1000 / C.VOYAGE_FPS) { paint(); lastPaint = ms; }
  if (!braiding && from) { from = null; foreDirty = true; }
  // the clock moves the courses too, too slowly to see: rebuilt once a minute.
  if (Date.now() - builtAt > 60000 && !from) rebuild(false);
  raf = requestAnimationFrame(loop);
}

// the stars are his films as the map lays them: x across a sky twice the width,
// y squashed into the band. a rated film is a star, a ghost is fainter.
function drawSky() {
  const S = W * 2;
  sky = document.createElement('canvas');
  sky.width = Math.round(S * dpr);
  sky.height = Math.round(H * dpr);
  const c = sky.getContext('2d');
  c.scale(dpr, dpr);
  c.fillStyle = STAR;
  for (const n of space.loaded() ? space.visibleNodes() : []) {
    const x = (n.x + 1) / 2 * S;
    const y = 8 + (n.y + 0.93) / 1.86 * (H - 16);
    const rated = n.kind === 'rated';
    c.globalAlpha = rated ? 0.5 : 0.22;
    c.beginPath();
    c.arc(x, y, rated ? 1.1 : 0.8, 0, TAU);
    c.fill();
  }
  sky.S = S;
}

// a frame is three layers: the ground, the sky slid by the clock, and the
// voyages. the voyages are drawn into their own canvas only when they change or
// braid, so a drift frame is two copies and nothing more.
function paint() {
  if (!canvas) return;
  if (!W) measure();
  if (!target) rebuild(false);
  if (!target) return;
  if (!sky) drawSky();
  const t = braidProgress();
  if (foreDirty || t < 1 || !fore || fore.width !== canvas.width || fore.height !== canvas.height) drawFore(t);

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = GROUND;
  g.fillRect(0, 0, W, H);
  // the drift. on the dark days the stars are brighter.
  const off = ((Date.now() / 1000) * C.VOYAGE_DRIFT) % sky.S;
  g.globalAlpha = target.dark ? 1 : 0.7;
  g.drawImage(sky, -off, 0, sky.S, H);
  g.drawImage(sky, sky.S - off, 0, sky.S, H);
  if (target.dark) { g.drawImage(sky, -off, 0, sky.S, H); g.drawImage(sky, sky.S - off, 0, sky.S, H); }
  g.globalAlpha = 1;
  g.drawImage(fore, 0, 0, W, H);
}

function drawFore(t) {
  if (!fore) fore = document.createElement('canvas');
  fore.width = canvas.width;
  fore.height = canvas.height;
  ink = fore.getContext('2d');
  ink.setTransform(dpr, 0, 0, dpr, 0, 0);
  ink.clearRect(0, 0, W, H);
  foreDirty = false;
  const lane = id => drawnLane(id, t);
  const nowCol = target.nowCol;

  // the now-mark.
  ink.globalAlpha = 1;
  ink.strokeStyle = DIM;
  ink.lineWidth = 1;
  ink.beginPath();
  ink.moveTo(target.nowX + 0.5, 10);
  ink.lineTo(target.nowX + 0.5, H - 10);
  ink.stroke();

  // the nights watched together. a tie joins the lanes watched that night and
  // breaks where it passes a lane that was not, so it never says a show was
  // watched when it was not.
  ink.strokeStyle = STAR;
  ink.globalAlpha = 0.22;
  const allLanes = target.shows.map(x => ({ id: x.id, y: lane(x.id) })).filter(x => x.y !== null);
  for (const tie of target.ties) {
    const ys = tie.ids.map(lane).filter(y => y !== null).sort((a, b) => a - b);
    if (ys.length < 2) continue;
    const skip = allLanes.filter(x => !tie.ids.includes(x.id) && x.y > ys[0] && x.y < ys[ys.length - 1]).map(x => x.y);
    const cuts = [ys[0]];
    for (const y of skip) cuts.push(y - 5, y + 5);
    cuts.push(ys[ys.length - 1]);
    cuts.sort((a, b) => a - b);
    ink.beginPath();
    for (let i = 0; i + 1 < cuts.length; i += 2) { ink.moveTo(tie.x, cuts[i]); ink.lineTo(tie.x, cuts[i + 1]); }
    ink.stroke();
  }

  for (const s of target.shows) {
    const ys = drawnYs(s, t);
    const y0 = lane(s.id);
    // the wake, solid.
    ink.setLineDash([]);
    ink.strokeStyle = STAR;
    ink.globalAlpha = 0.9;
    ink.lineWidth = 1.3;
    trace(ys, 0, nowCol + 1);
    // the course: a hairline under its points, or an open lane.
    if (s.course === 'hair') {
      ink.globalAlpha = 0.28;
      ink.lineWidth = 1;
      trace(ys, nowCol, W);
    } else if (s.course === 'open') {
      ink.setLineDash([7, 7]);
      ink.lineCap = 'round';
      ink.globalAlpha = 0.5;
      ink.lineWidth = 1.5;
      trace(ys, nowCol, W);
      ink.setLineDash([]);
      ink.lineCap = 'butt';
    }
    ink.fillStyle = STAR;
    // one point per episode logged.
    ink.globalAlpha = 1;
    for (const q of s.pts) dot(q.x, y0, 1.8);
    // one point per episode left.
    ink.globalAlpha = 0.6;
    for (const q of s.dots) {
      const col = Math.max(0, Math.min(W - 1, Math.round(q.x)));
      dot(q.x, t < 1 && !Number.isNaN(ys[col]) ? ys[col] : q.y, 2);
    }
    ink.globalAlpha = 0.75;
    for (const q of s.beats) dot(q.x, y0, 1.4);
  }

  for (const d of target.deco) {
    const y = lane(d.id);
    if (y === null) continue;
    if (d.kind === 'ring') {
      ink.globalAlpha = 1; ink.strokeStyle = DIM; ink.lineWidth = 1;
      ink.beginPath(); ink.arc(d.x, y, 3, 0, TAU); ink.stroke();
    } else if (d.kind === 'shores') {
      for (let j = 1; j <= d.n; j++) {
        const op = 0.34 * Math.pow(0.72, j - 1);
        if (op < 0.03) break;
        hump(d.x + (W - 24 - d.x) * (1 - Math.pow(0.6, j)), y, 11 * Math.pow(0.86, j - 1), op, STAR);
      }
    } else if (d.kind === 'part') {
      // after a shared harbor the ships part again, each to its own lane.
      const h = target.harbors.find(x => x.gi === d.gi);
      const at = h ? harborAt(h, t) : { x: d.x, y: d.y };
      const xp = at.x + 60;
      ink.globalAlpha = 0.12; ink.strokeStyle = STAR; ink.lineWidth = 1;
      ink.setLineDash([2, 6]);
      ink.beginPath();
      ink.moveTo(at.x, at.y);
      ink.bezierCurveTo(at.x + 26, at.y, xp - 26, y, xp, y);
      ink.lineTo(W - 20, y);
      ink.stroke();
      ink.setLineDash([]);
    } else if (d.kind === 'sun') {
      sun(d.x, y);
    }
  }

  // the harbor lights: the one celebration. a finale week's is a shore.
  for (const h of target.harbors) {
    const at = harborAt(h, t);
    if (h.shore) hump(at.x, at.y + 4, 22, 1, LIGHT);
    else light(at.x, at.y);
  }

  names(lane);
}

function trace(ys, a, b) {
  ink.beginPath();
  let pen = false;
  for (let x = a; x < b; x++) {
    const y = ys[x];
    if (Number.isNaN(y)) { pen = false; continue; }
    if (!pen) { ink.moveTo(x + 0.5, y); pen = true; }
    else ink.lineTo(x + 0.5, y);
  }
  ink.stroke();
}

function dot(x, y, r) { ink.beginPath(); ink.arc(x, y, r, 0, TAU); ink.fill(); }

function light(x, y) {
  ink.fillStyle = LIGHT;
  ink.strokeStyle = LIGHT;
  ink.lineWidth = 1;
  ink.globalAlpha = 1;
  ink.beginPath(); ink.arc(x, y, 3.5, 0, TAU); ink.fill();
  ink.globalAlpha = 0.55;
  ink.beginPath(); ink.arc(x, y, 8, 0, TAU); ink.stroke();
  ink.globalAlpha = 0.22;
  ink.beginPath(); ink.arc(x, y, 14, 0, TAU); ink.stroke();
  ink.globalAlpha = 1;
}

// a low rise of land on the waterline.
function hump(x, y, w, op, fill) {
  ink.globalAlpha = op;
  ink.fillStyle = fill;
  ink.beginPath();
  ink.moveTo(x - w, y + 1);
  ink.bezierCurveTo(x - w / 2, y - 0.1 * w, x - w / 3, y - 0.4 * w, x, y - 0.4 * w);
  ink.bezierCurveTo(x + w / 3, y - 0.4 * w, x + w / 2, y - 0.1 * w, x + w, y + 1);
  ink.closePath();
  ink.fill();
  ink.globalAlpha = 1;
}

// a series finale (ruled 28 sep 2026, option b): one bronze point on its night;
// the course runs on in bronze to the edge, where the sun is already half gone.
function sun(x, y) {
  const r = Math.min(16, Math.max(9, H * 0.06));
  ink.globalAlpha = 1;
  ink.fillStyle = LIGHT;
  ink.beginPath(); ink.arc(x, y, 3, 0, TAU); ink.fill();
  ink.globalAlpha = 0.55;
  ink.strokeStyle = LIGHT;
  ink.lineWidth = 1;
  ink.beginPath(); ink.moveTo(x + 6, y); ink.lineTo(W, y); ink.stroke();
  ink.globalAlpha = 1;
  ink.beginPath(); ink.arc(W + 2, y, r, 0, TAU); ink.fill();
  ink.globalAlpha = 0.8;
  ink.lineWidth = 1.2;
  ink.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = (100 + i * 40) * Math.PI / 180;
    const c = Math.cos(a), s = Math.sin(a);
    ink.beginPath();
    ink.moveTo(W + 2 + (r + 5) * c, y - (r + 5) * s);
    ink.lineTo(W + 2 + (r + 12) * c, y - (r + 12) * s);
    ink.stroke();
  }
  ink.lineCap = 'butt';
  ink.globalAlpha = 1;
}

// the names, in the gutter on the left, each on its lane, with the at and of
// numbers smaller and dimmer beside it. on a phone, or when the gutter is too
// narrow for both on one line, the numbers go under the name, and a name too
// long is cut.
function names(lane) {
  const gut = target.gut;
  const room = gut - 26;
  // the spacing between lanes sets how much a name may take.
  const ys = target.shows.map(x => x.lane).sort((a, b) => a - b);
  let gap = Infinity;
  for (let i = 1; i < ys.length; i++) gap = Math.min(gap, ys[i] - ys[i - 1]);
  const big = Math.max(10, Math.min(W >= 700 ? 15 : 13, gap - 3));
  const small = Math.max(9, Math.min(W >= 700 ? 11 : 10, big - 2));
  const twoLines = gap >= big + small + 6;
  ink.textBaseline = 'alphabetic';
  ink.textAlign = 'left';
  ink.lineJoin = 'round';
  labels = [];
  for (const s of target.shows) {
    const y = lane(s.id);
    if (y === null) continue;
    ink.font = '400 ' + big + 'px ' + SERIF;
    let name = s.title;
    const numFont = '400 ' + small + 'px ' + SERIF;
    const nameW = () => ink.measureText(name).width;
    ink.font = numFont;
    const numW = ink.measureText(s.num).width;
    ink.font = '400 ' + big + 'px ' + SERIF;
    // on a phone the numbers always go under the name, so the rows match.
    let oneLine = W >= 700 && nameW() + 8 + numW <= room;
    if (!oneLine && !twoLines) oneLine = true;
    // a name too long for its room is cut, leaving the numbers whole.
    const fit = oneLine ? room - 8 - numW : room;
    while (name.length > 1 && nameW() > fit) name = name.slice(0, -2) + '…';
    const x = 18;
    const yName = oneLine ? y + 5 : y + 1;
    text(name, x, yName, STAR);
    const w = nameW();
    ink.font = numFont;
    if (oneLine) text(s.num, x + w + 8, yName, DIM);
    else text(s.num, x, y + 1 + small + 2, DIM);
    const half = Math.min(14, gap / 2);
    labels.push({ id: s.id, x0: x, x1: gut - 6, y0: y - half, y1: y + half });
  }
}

function text(str, x, y, fill) {
  ink.globalAlpha = 1;
  ink.strokeStyle = GROUND;
  ink.lineWidth = 4;
  ink.strokeText(str, x, y);
  ink.fillStyle = fill;
  ink.fillText(str, x, y);
}

// ---------------------------------------------------------------------------
// the click · focus the show's row, never act
// ---------------------------------------------------------------------------
function hit(e) {
  if (!target) return null;
  const b = canvas.getBoundingClientRect();
  const x = e.clientX - b.left, y = e.clientY - b.top;
  for (const l of labels) if (x >= l.x0 && x <= l.x1 && y >= l.y0 && y <= l.y1) return l.id;
  const col = Math.max(0, Math.min(W - 1, Math.round(x)));
  let best = null, bd = 10;
  for (const s of target.shows) {
    const d = Math.abs(s.ys[col] - y);
    if (d < bd) { bd = d; best = s.id; }
  }
  for (const d of target.deco) {
    if (d.kind !== 'sun' || x < d.x - 4) continue;
    const dd = Math.abs(d.y - y);
    if (dd < bd) { bd = dd; best = d.id; }
  }
  return best;
}

function onClick(e) {
  const id = hit(e);
  if (id && pick) pick(id);
}

// for a session in the page console: what the canvas drew.
export function probe() {
  if (!target) return null;
  const r = v => Math.round(v);
  return {
    W: target.W, H: target.H, gut: target.gut, nowX: target.nowX, dark: target.dark,
    harbors: target.harbors.map(h => ({ x: r(h.x), y: r(h.y), shore: h.shore, ids: h.ids })),
    ties: target.ties.map(x => ({ x: r(x.x), ids: x.ids })),
    deco: target.deco.map(d => ({ id: d.id, kind: d.kind, x: r(d.x), n: d.n })),
    labels: labels.map(l => ({ id: l.id, y0: r(l.y0) })),
    shows: target.shows.map(s => ({ id: s.id, num: s.num, lane: r(s.lane), course: s.course,
      logged: s.pts.length, left: s.dots.length + (s.course === 'hair' ? 1 : 0), beats: s.beats.length }))
  };
}
