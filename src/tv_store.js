// tv_store · the tv block's writes, cut out of flicks's src/store.js on 23 oct 2026 (FL-51).
// in flicks they sat inside the store and read its state, save() and today().
// the state seam is owed until the channel runs on its own: state, save() and
// emit() lived in flicks's store and have no module here yet.

import { lookup, showId, epsFor, ended, dayNo } from './channel.js';
import { TV_KINDS, TV_DEFAULT_KIND, TV_DARK_DAYS, TV_FINALE_WEEK, TV_CONVERGE_WINDOW } from './config_tv.js';
import { TV_ROSTER } from './seed_tv.js';
import { today } from './util.js';

// ---------------------------------------------------------------------------
// the channel · tv on the air (FL-32)
// ---------------------------------------------------------------------------
// the tv block is his, like the ratings. every write here is a gesture he made:
// a log, an add, a count he typed, a season score. the solver in src/channel.js
// only reads it, and tvSettle() keeps the little it remembers between visits.
// nothing here has a deadline, and no write happens because time passed.
function tvShowFrom(name, kind, season, at) {
  const row = lookup(name);
  const title = row ? row.title : String(name).trim();
  return {
    id: showId(title), title,
    kind: TV_KINDS[kind] ? kind : TV_DEFAULT_KIND,
    season: Number.isInteger(season) && season > 0 ? season : 1,
    at: Number.isInteger(at) && at >= 0 ? at : null,
    eps: {},             // counts he typed, by season. his number wins.
    on_air: true,
    added: today()
  };
}

function tvSeed() {
  return {
    shows: TV_ROSTER.map(r => tvShowFrom(r.name, r.kind, r.season, r.at)),
    logs: [],            // one row per episode: { show, season, ep, on, back, finale }
    seasons: [],         // one row per finished season, with his score if he gives one
    week: null,          // a finale week once named: { members, since, done }
    solver: null         // the last plan: { on, group, night }
  };
}

function tvTidy(tv) {
  for (const k of ['shows', 'logs', 'seasons']) if (!Array.isArray(tv[k])) tv[k] = [];
  tv.shows = tv.shows.filter(s => s && typeof s.id === 'string' && typeof s.title === 'string');
  for (const s of tv.shows) {
    if (!s.eps || typeof s.eps !== 'object') s.eps = {};
    if (!Number.isInteger(s.season) || s.season < 1) s.season = 1;
    if (s.at !== null && !(Number.isInteger(s.at) && s.at >= 0)) s.at = null;
    if (!TV_KINDS[s.kind]) s.kind = TV_DEFAULT_KIND;
    if (typeof s.on_air !== 'boolean') s.on_air = true;
  }
  tv.logs = tv.logs.filter(l => l && typeof l.show === 'string' && typeof l.on === 'string' && Number.isInteger(l.season));
  tv.seasons = tv.seasons.filter(x => x && typeof x.show === 'string' && Number.isInteger(x.season));
  if (!tv.week || typeof tv.week !== 'object' || !Array.isArray(tv.week.members) || typeof tv.week.since !== 'string') tv.week = null;
  if (!tv.solver || typeof tv.solver !== 'object' || !Array.isArray(tv.solver.group)) tv.solver = null;
}

export function tv() {
  if (!state.tv || typeof state.tv !== 'object') state.tv = tvSeed();
  return state.tv;
}
export function tvShow(id) { return tv().shows.find(s => s.id === id) || null; }

// the season is over when he reaches its last episode. it is written down, open
// for a score he may or may not give, and the show goes on to its next season.
function tvRoll(show) {
  const eps = epsFor(show, show.season);
  if (eps === null || !Number.isInteger(show.at) || show.at < eps) return false;
  const t = tv();
  if (!t.seasons.some(x => x.show === show.id && x.season === show.season)) {
    t.seasons.push({ show: show.id, title: show.title, season: show.season, done: today(),
      score: null, love: false, note: null, scored: null });
  }
  show.season += 1;
  show.at = 0;
  return true;
}

// one episode, or a run of them. back is true when it came through catch me up.
// with the episode he is on owed, the log counts toward the pace and names no
// episode, because a number here would be a guess.
export function tvLog(id, n = 1, back = false) {
  const show = tvShow(id);
  if (!show || !show.on_air || ended(show)) return 0;
  const count = Math.max(0, Math.min(99, Math.floor(Number(n) || 0)));
  let done = 0;
  for (let i = 0; i < count; i++) {
    if (ended(show)) break;         // a run stops at the last episode the lookup knows
    const eps = epsFor(show, show.season);
    const ep = Number.isInteger(show.at) ? show.at + 1 : null;
    const row = { show: show.id, season: show.season, ep, on: today() };
    if (back) row.back = true;
    if (ep !== null && eps !== null && ep === eps) row.finale = true;
    tv().logs.push(row);
    if (ep !== null) show.at = ep;
    tvRoll(show);
    done++;
  }
  if (done) emit();
  return done;
}

// takes back the newest log, whatever show it was. a finale taken back reopens
// its season; the season's row goes too, unless he already scored it.
export function tvUndo() {
  const t = tv();
  const last = t.logs.pop();
  if (!last) return null;
  const show = tvShow(last.show);
  if (show) {
    if (show.season !== last.season) {
      const i = t.seasons.findIndex(x => x.show === show.id && x.season === last.season);
      if (i >= 0) {
        const x = t.seasons[i];
        if (x.score === null && !x.love && !x.note) t.seasons.splice(i, 1);
      }
      show.season = last.season;
    }
    if (last.ep !== null) show.at = last.ep - 1;
  }
  tvCheckWeek(t);
  emit();
  return last;
}

// "the wire", "the wire s2", "west wing s1e10". s is the season; e is how many of
// its episodes he has watched. a show already in the record comes back on the air
// where it was, or at the season he names.
export function tvAdd(text, kind) {
  let name = String(text || '').trim();
  let season = null, at = null;
  const m = name.match(/\s+s(\d{1,2})(?:\s*e(\d{1,3}))?$/i);
  if (m) { season = Number(m[1]); at = m[2] !== undefined ? Number(m[2]) : 0; name = name.slice(0, m.index).trim(); }
  if (!name || season === 0) return null;
  const fresh = tvShowFrom(name, kind, season, season === null ? 0 : at);
  // an episode past the season's count is refused, not guessed at.
  const eps = season === null ? null : epsFor(fresh, season);
  if (eps !== null && at > eps) return null;
  const t = tv();
  const have = t.shows.find(s => s.id === fresh.id);
  if (have) {
    const was = have.on_air;
    have.on_air = true;
    // back from off the air, it starts at its kind's rate again, as a new show
    // would. the nights it was off are not read as silence.
    if (!was) have.added = today();
    if (kind && TV_KINDS[kind]) have.kind = kind;
    if (season !== null) {
      const e = epsFor(have, season);
      if (e !== null && at > e) return null;
      have.season = season; have.at = at;
    }
    tvRoll(have);
    emit();
    return { show: have, fresh: false, back: !was };
  }
  t.shows.push(fresh);
  tvRoll(fresh);
  emit();
  return { show: fresh, fresh: true, back: false };
}

export function tvOff(id) {
  const show = tvShow(id);
  if (!show) return;
  show.on_air = false;
  emit();
}

// where he is in the season, typed. it moves the position and writes no log, so
// the pace is not touched: a correction is not a watch.
export function tvSetAt(id, n) {
  const show = tvShow(id);
  const v = Number(n);
  if (!show || !Number.isInteger(v) || v < 0 || v > 999) return false;
  const eps = epsFor(show, show.season);
  if (eps !== null && v > eps) return false;
  show.at = v;
  tvRoll(show);
  emit();
  return true;
}

// a season's episode count, typed. his number wins over the looked-up one.
export function tvSetEps(id, season, n) {
  const show = tvShow(id);
  const v = Number(n);
  if (!show || !Number.isInteger(v) || v < 1 || v > 999) return false;
  if (season === show.season && Number.isInteger(show.at) && v < show.at) return false;
  show.eps[season] = v;
  tvRoll(show);
  emit();
  return true;
}

// a season score is his, 0 to 10 with one decimal, the way he scores a film. blank
// is fine and stays blank. a session never writes one.
export function tvRateSeason(showIdValue, season, { score, love, note }) {
  const row = tv().seasons.find(x => x.show === showIdValue && x.season === season);
  if (!row) return false;
  if (score !== undefined) {
    if (score === null) row.score = null;
    else {
      const v = Number(score);
      if (!Number.isFinite(v) || v < 0 || v > 10) return false;
      row.score = Math.round(v * 10) / 10;
    }
  }
  if (love !== undefined) row.love = !!love;
  if (note !== undefined) row.note = String(note || '').trim() || null;
  row.scored = today();
  emit();
  return true;
}

// a finale week's members are done when each one has moved past the season it
// was on when the week was named, or has gone off the air.
// a member taken off the air leaves the week. a week with no member left lapses:
// no finale happened, so no dark days follow.
function tvCheckWeek(t) {
  if (!t.week || !Array.isArray(t.week.members)) return;
  t.week.members = t.week.members.filter(m => { const s = t.shows.find(x => x.id === m.id); return s && s.on_air; });
  if (!t.week.members.length) { t.week = null; return; }
  const all = t.week.members.every(m => t.shows.find(x => x.id === m.id).season > m.season);
  if (all && !t.week.done) t.week.done = today();
  if (!all && t.week.done) t.week.done = null;
}

// what the solver remembers between visits, written after each plan. a finale
// week is named when the plan says one is on, closes into the dark days when its
// finales land, and lapses without a word if they do not. returns true when the
// week changed, so the page asks the solver again.
export function tvSettle(p) {
  const t = tv();
  const before = JSON.stringify([t.week, t.solver]);
  const weekBefore = JSON.stringify(t.week);
  const day = p.day;
  const age = iso => dayNo(day) - dayNo(iso);
  // a week that closes or lapses here was still in the plan, so a new one is
  // named only on the next plan, from the solver's own reading.
  let closed = false;
  if (t.week && t.week.done && age(t.week.done) >= TV_DARK_DAYS) { t.week = null; closed = true; }
  if (t.week && !t.week.done && age(t.week.since) > TV_FINALE_WEEK + TV_CONVERGE_WINDOW) { t.week = null; closed = true; }
  if (!closed && !t.week && p.finaleWeek && p.weekMembers && p.weekMembers.length >= 2) {
    t.week = { members: p.weekMembers.map(m => ({ id: m.id, season: m.season })), since: day, done: null };
  }
  tvCheckWeek(t);
  const g = p.groups.find(x => !x.week) || null;
  t.solver = { on: day, group: g ? g.ids : [], night: g ? Math.round(g.night * 10) / 10 : null };
  if (JSON.stringify([t.week, t.solver]) !== before) save();
  return JSON.stringify(t.week) !== weekBefore;
}

