// config_tv · the channel's and the voyage's numbers, cut out of flicks's src/config.js
// on 23 oct 2026 (FL-51).

// ---------------------------------------------------------------------------
// the channel · tv on the page after a watch (FL-32)
// ---------------------------------------------------------------------------
// the watcher acts and the schedule reacts. nothing below is a deadline: every
// number shapes a forecast, and silence only slows it. src/channel.js reads them.

// the four kinds a show can air as. rate is the starting pace in episodes a
// night, before any watch is logged; the observed pace takes over from there.
// a float has no pacing duty: it is never steered and airs only as he watches it.
export const TV_KINDS = {
  strip:    { label: 'strip',    rate: 1 },       // daily-ish, the heartbeat
  seasonal: { label: 'seasonal', rate: 3 / 7 },   // prestige, a few nights a week
  weekly:   { label: 'weekly',   rate: 1 / 7 },   // one night each
  float:    { label: 'float',    rate: 0 },       // the bureau · no pacing duty
};
// what an added show airs as when no kind is picked.
export const TV_DEFAULT_KIND = 'seasonal';

// the observed pace reads the last this many nights of logs.
export const TV_PACE_WINDOW = 14;
// this many nights of the kind's rate are blended into the observed pace. a show
// just added airs at its kind's rate; a fortnight of silence slows it to a third
// of that and never to zero, so the forecast refreshes and nothing stops.
export const TV_PACE_PRIOR = 7;
// how far the solver may bend a show's pace, either way, to land finales together.
// 0.5 lets a show air at half to one and a half times its observed pace.
export const TV_FLEX = 0.5;
// finales this many nights apart still count as one convergence.
export const TV_CONVERGE_WINDOW = 3;
// harbors (FL-34): a group is easy when none of its shows lands more than this
// many times sooner or later than its own pace would take it. 1.3 pairs five
// left with five left, keeps them from waiting on ten, and lets a binge that
// brings the ten down to five join them.
export const TV_EASY = 1.3;
// the solver looks this many nights ahead for a convergence. inside it, more
// shows beat an earlier night; past it, only the nearest counts.
export const TV_HORIZON = 42;
// a convergence this close is named finale week.
export const TV_FINALE_WEEK = 7;
// after a finale week lands, this many nights are dark: no episodes are listed.
export const TV_DARK_DAYS = 3;
// how many shows tonight lists. fewer air on a quiet night, and the nearest fill in.
export const TV_LISTINGS_MIN = 2;
export const TV_LISTINGS_MAX = 4;
// the most episodes of one show tonight lists.
export const TV_MAX_PER_NIGHT = 3;
// a finished season with no score shows on the page for this many nights after it
// lands, then rests in the record. a blank field that stays forever reads as a
// debt. a season he scored, loved or noted stays on the page.
export const TV_SEASON_OPEN = 14;

// ---------------------------------------------------------------------------
// the voyage · the picture on the channel (FL-33)
// ---------------------------------------------------------------------------
// one canvas: time runs left to right as water, and each show on the air sails
// its own lane (FL-34, harbors). behind the now-mark, its wake; ahead, its course
// to landfall, one point per episode left. src/voyage.js reads these.

// where the now-mark sits, as a share of the width right of the name gutter.
export const VOYAGE_NOW = 0.3;
// how many nights of wake the space left of the now-mark holds. the course ahead
// uses the same scale at the mark and draws the far nights closer together, so
// every landfall fits before the right edge.
export const VOYAGE_BEHIND = 14;
// the one ambient motion: the sky drifts left this many pixels a second. it runs
// on the clock, so a week away finds it somewhere else.
export const VOYAGE_DRIFT = 2;
// frames a second for the drift. a braid runs at the screen's own rate.
export const VOYAGE_FPS = 20;
// when a log or an add changes the courses, the lines ease to their new places
// over this many milliseconds. nothing else moves.
export const VOYAGE_BRAID_MS = 900;
// a log carries a day and no hour. it is drawn at this share of its night, or at
// the now-mark if that is later. the episodes of one night are this many nights
// apart, so a binge reads as a dive and not a single step.
export const VOYAGE_LOG_AT = 0.75;
export const VOYAGE_BINGE_STEP = 0.12;
// the names sit in a gutter this wide on the left. a phone uses a third of
// its width.
export const VOYAGE_GUTTER = 200;

// the ithaca law (FL-34): a series finale lands alone. nothing else lands within
// this many nights of it, where the pace allows.
export const TV_ITHACA_CLEAR = 1;

