// channel · the solver behind the tv page (FL-32). pure: it reads the tv block and
// a day, and returns what is airing. it writes nothing; store.js does the writing.
//
// the law it serves, from briefs/tv_channel_addendum.md: the watcher acts and the
// schedule reacts. a show has no dates. nothing is ever overdue. a binge is data,
// and silence is data too: it only slows the forecast. the steering is the pace
// each show airs at, bent within TV_FLEX so finales land together, and it never
// reaches the screen as words. tonight lists what the pace implies is on; it
// recommends nothing.

import * as C from './config_tv.js';
import { SHOWS } from './shows.js';

// ---------------------------------------------------------------------------
// the looked-up seasons · src/shows.js, written by tools/shows.py
// ---------------------------------------------------------------------------
// the same key the tool writes: lower case, accents dropped, punctuation to one
// space, no leading "the".
export function showKey(name) {
  return String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '');
}

let byName = null;
export function lookup(name) {
  if (!byName) {
    byName = new Map();
    for (const row of SHOWS) for (const n of row.names) if (!byName.has(n)) byName.set(n, row);
  }
  return byName.get(showKey(name)) || null;
}

// a title in another script keeps its own letters, so two shows in that script
// are two ids and not one empty one.
export function showId(title) {
  const k = showKey(title).replace(/ /g, '-');
  if (k) return 'tv-' + k;
  return 'tv-' + String(title || '').normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

// the episodes in one season: the count he typed wins, then the looked-up one,
// then null, which is owed.
export function epsFor(show, season) {
  const typed = show.eps && show.eps[season];
  if (Number.isInteger(typed) && typed > 0) return typed;
  const row = lookup(show.title);
  const v = row && row.eps ? row.eps[String(season)] : null;
  return Number.isInteger(v) && v > 0 ? v : null;
}

// a show is over when the lookup knows how many seasons it ran, he is past the
// last one, and he has typed no count for the season he is on.
export function ended(show) {
  const row = lookup(show.title);
  if (!row || !Number.isInteger(row.seasons)) return false;
  if (show.season <= row.seasons) return false;
  return !(show.eps && Number.isInteger(show.eps[show.season]));
}

// a series finale: he is on the last season the lookup knows. its finale lands
// alone (FL-34): never in a group, and nothing else lands within
// TV_ITHACA_CLEAR nights of it.
// a count he typed for a later season says the series goes on. the lookup's
// season count is what wikidata held on 28 sep 2026, so a show still airing
// reads as ending on its latest season until he types the next one.
export function lastSeason(show) {
  const row = lookup(show.title);
  if (!row || !Number.isInteger(row.seasons) || show.season !== row.seasons) return false;
  return !Object.keys(show.eps || {}).some(k => Number(k) > show.season && Number.isInteger(show.eps[k]));
}

// ---------------------------------------------------------------------------
// days, without a calendar on the screen
// ---------------------------------------------------------------------------
export function dayNo(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 864e5);
}
function since(a, b) { return dayNo(b) - dayNo(a); }

// a fixed phase for each show, so two shows at one pace do not air on the same
// nights. fnv-1a over the id.
function phase(id) {
  let h = 2166136261;
  for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h / 4294967296;
}

// ---------------------------------------------------------------------------
// pace
// ---------------------------------------------------------------------------
// the observed pace, episodes a night, over the last TV_PACE_WINDOW nights, with
// TV_PACE_PRIOR nights of the kind's rate blended in. a show added today airs at
// its kind's rate. a binge lifts it the same night. silence lowers it and never
// takes it to zero, except for a float, which has no rate of its own.
export function pace(show, logs, day) {
  const kind = C.TV_KINDS[show.kind] || C.TV_KINDS[C.TV_DEFAULT_KIND];
  const W = C.TV_PACE_WINDOW;
  const d0 = dayNo(day);
  let n = 0;
  for (const l of logs) {
    if (l.show !== show.id) continue;
    const age = d0 - dayNo(l.on);
    if (age >= 0 && age < W) n++;
  }
  // the nights the show has been on the air, today not counted, so a show added
  // today airs at its kind's rate and a binge the same night lifts it at once.
  const lived = Math.max(0, Math.min(W, since(show.added || day, day)));
  return (n + C.TV_PACE_PRIOR * kind.rate) / (lived + C.TV_PACE_PRIOR);
}

// ---------------------------------------------------------------------------
// the convergence search
// ---------------------------------------------------------------------------
// each show can land its finale anywhere between airing at the top of its flex
// and the bottom of it. a set of shows converges when those spans overlap, give
// or take TV_CONVERGE_WINDOW nights; it lands at the earliest night all of them
// can make. inside TV_HORIZON, more shows beat an earlier night. past it, only
// the nearest counts. the group the last plan chose is kept while it still works
// and nothing larger does, so the pairing does not flicker night to night.
//
// the bend up is capped by the kind's own rate, not by the pace. otherwise a show
// listed a little faster is watched a little faster, its pace rises, and the next
// listing is faster again: a weekly finished in ten nights in the first test run.
// a pace he sets himself above the cap is his, and is never pushed further.
function bounds(r) {
  const F = C.TV_FLEX;
  return { lo: r.pace * (1 - F), hi: Math.max(r.pace, r.base * (1 + F)) };
}

function span(r) {
  const b = bounds(r);
  return { lo: r.remaining / b.hi, hi: r.remaining / b.lo };
}

function evaluate(members) {
  let lo = 0, hi = Infinity;
  for (const r of members) { const s = span(r); lo = Math.max(lo, s.lo); hi = Math.min(hi, s.hi); }
  return lo <= hi + C.TV_CONVERGE_WINDOW ? lo : null;
}

// harbors (FL-34). shows pair with shows that have about as far to go: the
// episodes left, at the kind's own rate (a strip's five left is five nights, a
// seasonal's is about twelve). a group is easy when no member lands more than
// TV_EASY times sooner or later than that, and only an easy group forms. the
// observed pace still sets which nights a show can reach, in evaluate(). among
// groups, more shows win, then the earlier night. so five left and five left share a harbor, ten left sails to another, and a
// binge that brings the ten down to five moves it into the first.
function strain(members, night) {
  let most = 0;
  for (const r of members) most = Math.max(most, Math.abs(Math.log(night / (r.remaining / r.base))));
  return most;
}

function better(a, b) {
  const aIn = a.night <= C.TV_HORIZON, bIn = b.night <= C.TV_HORIZON;
  if (aIn !== bIn) return aIn;
  if (aIn && a.ids.length !== b.ids.length) return a.ids.length > b.ids.length;
  return a.night < b.night;
}

// the night a group lands: the one that bends its members least, halfway (in
// ratio) between the soonest and the latest any of them would land alone, kept
// inside the nights all of them can reach.
function group(members) {
  const lo = evaluate(members);
  if (lo === null) return null;
  let hi = Infinity, soon = Infinity, late = 0;
  for (const r of members) {
    hi = Math.min(hi, span(r).hi);
    const own = r.remaining / r.base;
    soon = Math.min(soon, own); late = Math.max(late, own);
  }
  const night = Math.max(lo, Math.min(Math.max(lo, hi), Math.sqrt(soon * late)));
  const k = strain(members, Math.max(night, 1e-6));
  // a group that would bend a show harder than that does not form: each lands
  // at its own pace instead, alone.
  if (k > Math.log(C.TV_EASY)) return null;
  return { ids: members.map(r => r.id), night, strain: k };
}

function bestGroup(cands, keep) {
  let best = null;
  const n = Math.min(cands.length, 12);
  for (let mask = 1; mask < (1 << n); mask++) {
    const members = [];
    for (let i = 0; i < n; i++) if (mask & (1 << i)) members.push(cands[i]);
    if (members.length < 2) continue;
    const g = group(members);
    if (g && (!best || better(g, best))) best = g;
  }
  // the group the last plan chose is kept while it still forms and nothing
  // larger does, so pairings do not flicker.
  if (keep && keep.length >= 2) {
    const members = cands.filter(r => keep.includes(r.id));
    if (members.length === keep.length) {
      const k = group(members);
      if (k && (!best || best.ids.length <= k.ids.length)) best = k;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// the plan
// ---------------------------------------------------------------------------
// tv is the record's tv block. day is today, as yyyy-mm-dd. returns every show on
// the air with its pace and the rate it airs at, the groups, whether a finale
// week or the dark days are on, and tonight's listings.
export function plan(tv, day) {
  const logs = Array.isArray(tv.logs) ? tv.logs : [];
  const rows = [];
  for (const show of tv.shows || []) {
    if (!show.on_air) continue;
    const eps = epsFor(show, show.season);
    const over = ended(show);
    const remaining = (eps !== null && Number.isInteger(show.at)) ? Math.max(0, eps - show.at) : null;
    const base = (C.TV_KINDS[show.kind] || C.TV_KINDS[C.TV_DEFAULT_KIND]).rate;
    rows.push({ id: show.id, title: show.title, kind: show.kind, season: show.season, at: show.at,
      eps, remaining, ended: over, series: !over && show.kind !== 'float' && lastSeason(show) && eps !== null,
      base, pace: over ? 0 : pace(show, logs, day), rate: 0, group: null, landing: null });
  }

  // a finale week, once named, holds its members until they land or it lapses.
  const week = tv.week && !tv.week.done ? tv.week : null;
  const held = new Set(week ? week.members.map(m => m.id) : []);

  const cands = rows.filter(r => !held.has(r.id) && !r.ended && !r.series && r.kind !== 'float' &&
    r.remaining !== null && r.remaining > 0 && r.pace > 0);

  const groups = [];
  let pool = cands.slice();
  let keep = tv.solver && Array.isArray(tv.solver.group) ? tv.solver.group : null;
  if (week) {
    // the week's own members converge on what is left of the week.
    // a member that already landed is on its next season, and is not on the clock.
    const members = rows.filter(r => {
      const m = week.members.find(x => x.id === r.id);
      return m && r.season === m.season && r.remaining !== null && r.remaining > 0 && r.pace > 0;
    });
    const night = members.length ? Math.max(...members.map(r => span(r).lo)) : 0;
    groups.push({ ids: week.members.map(m => m.id), night, week: true });
    for (const r of members) r.group = 0;
    keep = null;
  }
  while (pool.length >= 2) {
    const g = bestGroup(pool, groups.length === 0 ? keep : null);
    if (!g) break;
    groups.push(g);
    for (const r of pool) if (g.ids.includes(r.id)) r.group = groups.length - 1;
    pool = pool.filter(r => !g.ids.includes(r.id));
  }

  // the rate each show airs at. a grouped show bends toward its group's night,
  // within its bounds. every other show airs at its own pace.
  for (const r of rows) {
    if (r.ended) { r.rate = 0; continue; }
    const g = r.group === null ? null : groups[r.group];
    if (g && r.remaining > 0 && g.night > 0) {
      const b = bounds(r);
      r.rate = Math.min(b.hi, Math.max(b.lo, r.remaining / g.night));
    } else {
      r.rate = r.pace;
    }
  }

  clearTheSun(rows, groups);

  // where each course lands, in nights: a group's night for its members, else
  // what is left at the rate it airs. a float and an owed count land nowhere.
  for (const r of rows) {
    if (r.ended || r.kind === 'float' || !(r.remaining > 0) || !(r.rate > 0)) continue;
    const g = r.group === null ? null : groups[r.group];
    r.landing = g && g.night > 0 ? g.night : r.remaining / r.rate;
  }

  const primary = groups[0] || null;
  const finaleWeek = !!week || (!!primary && primary.night <= C.TV_FINALE_WEEK);
  const dark = !!(tv.week && tv.week.done && since(tv.week.done, day) < C.TV_DARK_DAYS);

  return {
    day, rows, groups, primary, finaleWeek, dark,
    weekMembers: week ? week.members : (finaleWeek && primary ? primary.ids.map(id => ({ id, season: rows.find(r => r.id === id).season })) : null),
    tonight: dark ? [] : tonight(rows, logs, day, primary)
  };
}

// the ithaca law (FL-34). a series finale lands alone, so every other landing is
// steered at least TV_ITHACA_CLEAR nights from it, inside the bounds the pace
// allows. a group moves as one. when no night inside the bounds is clear, the
// sun's own show bends instead; when that fails too, it is let go without a word.
function clearTheSun(rows, groups) {
  const CLEAR = C.TV_ITHACA_CLEAR;
  const suns = rows.filter(r => r.series && r.remaining > 0 && r.rate > 0);
  if (!suns.length) return;
  const sunNight = r => r.remaining / r.rate;
  // a unit is a group, or a show landing alone. a finale week's member that has
  // already landed is on its next season and sails alone.
  const units = [];
  groups.forEach((g, gi) => {
    const members = rows.filter(r => r.group === gi && r.remaining > 0 && r.rate > 0);
    if (members.length && g.night > 0) units.push({ members, night: g.night, group: g });
  });
  for (const r of rows) {
    if (r.group !== null || r.series || r.ended || r.kind === 'float' || !(r.remaining > 0) || !(r.rate > 0)) continue;
    units.push({ members: [r], night: r.remaining / r.rate, group: null });
  }
  const reach = members => {
    let lo = 0, hi = Infinity;
    for (const r of members) { const b = bounds(r); lo = Math.max(lo, r.remaining / b.hi); hi = Math.min(hi, r.remaining / b.lo); }
    return { lo, hi };
  };
  const pick = (from, nights, lo, hi, clash) => nights
    .filter(n => n > 0 && n >= lo && n <= hi && !clash(n))
    .sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0];
  // first every other landing steps off the suns, a group as one.
  for (const u of units) {
    const near = n => suns.some(x => Math.abs(n - sunNight(x)) <= CLEAR);
    if (!near(u.night)) continue;
    const { lo, hi } = reach(u.members);
    const n = pick(u.night, suns.flatMap(x => [sunNight(x) - CLEAR - 0.25, sunNight(x) + CLEAR + 0.25]), lo, hi, near);
    if (n === undefined) continue;
    u.night = n;
    if (u.group) u.group.night = n;
    for (const r of u.members) r.rate = r.remaining / n;
  }
  // then a sun still too near anything bends itself, clear of every landing and
  // every other sun. when no night inside its bounds is clear, it is let go.
  for (const sun of suns) {
    const others = () => units.map(u => u.night).concat(suns.filter(x => x !== sun).map(sunNight));
    const near = n => others().some(o => Math.abs(n - o) <= CLEAR);
    if (!near(sunNight(sun))) continue;
    const { lo, hi } = reach([sun]);
    const n = pick(sunNight(sun), others().flatMap(o => [o - CLEAR - 0.25, o + CLEAR + 0.25]), lo, hi, near);
    if (n !== undefined) sun.rate = sun.remaining / n;
  }
}

// tonight. each show airs by an even spread of its rate across the nights, so a
// rate of 3/7 airs about three nights a week, and a missed night is not carried:
// no debt, no catch-up. the episodes logged today are shown first, solid, and the
// rest of tonight's listing follows on from where he is, dotted.
function tonight(rows, logs, day, primary) {
  const k = dayNo(day);
  const today = logs.filter(l => l.on === day);
  const inGroup = id => !!(primary && primary.ids.includes(id));
  const out = [];
  const near = [];
  for (const r of rows) {
    if (r.ended || r.rate <= 0) continue;
    const ph = phase(r.id);
    let n = Math.floor((k + 1) * r.rate + ph) - Math.floor(k * r.rate + ph);
    const seen = today.filter(l => l.show === r.id);
    if (n < 1 && !seen.length) { near.push({ r, frac: ((k + 1) * r.rate + ph) % 1 }); continue; }
    out.push(listing(r, n, seen));
  }
  // a quiet night still lists the shows nearest to their next airing.
  near.sort((a, b) => b.frac - a.frac);
  while (out.length < C.TV_LISTINGS_MIN && near.length) out.push({ ...listing(near.shift().r, 1, []), filler: true });
  // a series finale on tonight's listing airs alone, with only what he already
  // watched today beside it.
  // a show that only filled a quiet night is not its finale night.
  const sun = out.find(l => l.series && !l.filler && l.next.some(e => e.finale));
  if (sun) return out.filter(l => l === sun || l.watched.length);
  out.sort((a, b) => (b.watched.length > 0) - (a.watched.length > 0) ||
    inGroup(b.id) - inGroup(a.id) || b.rate - a.rate);
  return out.slice(0, Math.max(C.TV_LISTINGS_MAX, out.filter(x => x.watched.length).length));
}

function listing(r, n, seen) {
  const watched = seen.map(l => ({ season: l.season, ep: l.ep, finale: !!l.finale }));
  const cap = r.eps === null ? 1 : C.TV_MAX_PER_NIGHT;
  const left = Math.max(0, Math.min(cap, n) - watched.length);
  const next = [];
  for (let i = 1; i <= left; i++) {
    if (Number.isInteger(r.at)) {
      const ep = r.at + i;
      if (r.eps !== null && ep > r.eps) break;
      next.push({ season: r.season, ep, finale: r.eps !== null && ep === r.eps });
    } else {
      next.push({ season: r.season, ep: null, finale: false });
    }
  }
  return { id: r.id, title: r.title, rate: r.rate, series: r.series, watched, next };
}
