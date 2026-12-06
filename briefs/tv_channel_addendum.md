# the channel · tv addendum to flicks · DRAFT v2 for nevil's ruling

> **record ·** written in the flicks repo, before b2b was cut out. the files it names there (STATE.md, DECISIONS.md, CLAUDE.md, src/store.js, src/config.js, the map) are not in this repo. FL numbers are flicks's decisions.

television the way it used to arrive: different shows on different nights, seasons that end together, quiet weeks between. v2 correction, from nevil directly: the schedule is a forecast, never a plan. he watches on whim, binges when the mood takes him, forgets to log for days; the system bends around all of it silently. anything that feels like a reminder, a streak, a red overdue state, or a duty kills the whole thing. the finale convergence is backend orchestration he should *notice happening*, not a gameplan he follows.

## the inversion (the one law that outranks the rest)

the watcher acts; the schedule reacts. never the other way. concretely:

- **no dates on shows.** the ui knows only "tonight" and "coming up". no calendar, no per-day commitments, no counting.
- **nothing is ever overdue.** a day, a week of silence: the forecast just refreshes. no missed states, no catch-up debt, no streaks, no guilt vocabulary anywhere in the copy.
- **a binge is not a deviation, it is data.** log 5 episodes of one show and the solver re-plans around the new reality within the same interaction.
- **not logging is also fine.** the app assumes nothing happened and stays current. a one-tap "catch me up" lets him backfill whatever he actually watched, whenever he remembers, in one gesture (show + how many, no dates required; the solver does not care when exactly).
- **the guide reads like listings, not tasks.** "tonight, if you feel like it: sopranos · cheers ×2 if the mood is there". watching something else instead, or nothing, is a normal broadcast night (pre-emption is authentically television).

## the solver (backend orchestration, invisible)

after every log, and lazily on every open, the solver recomputes:

1. for each active show: episodes remaining in season, at the watcher's *actual observed pace* (a rolling average, not the intended pace).
2. it searches for the nearest achievable **convergence**: which shows' finales can still land within the same 2-3 day window, given real pace. pairings float; if a binge pushed sopranos five episodes ahead, the solver drops the old west wing pairing and tries sopranos + cheers, or sopranos finishing solo tonight as an "event finale". re-pairing is silent and unceremonious.
3. convergence steering uses only gentle listing pressure: the show that should stretch simply appears on fewer nights' listings; the show that should catch up appears with a "×2 tonight would be nice television" note. never an instruction, only what's on.
4. when a convergence window becomes reality, the guide names it: **finale week**. after it, the listings go quiet for a few days: **dark days**, movies get the screen, the next roster is drawn from his own list. the cycle is an emergent rhythm the solver surfaces, not a calendar anyone maintains.
5. if behavior makes convergence impossible this round, the solver lets it go without comment and aims for the next one. alignment is a delight when it happens, never a target that can be missed.

## the roster (unchanged from v1, now a starting state, not a commitment)

- **strips** · daily-ish long-runners, the heartbeat: ER (the pitt momentum wants it), cheers, frasier, MASH, always sunny, peep show. one at a time, two if one is a half-hour.
- **seasonals** · prestige, one season per stretch, each with a home flavor (sopranos is a sunday creature even in a forecast): sopranos, wire, six feet under, deadwood, mad men, west wing, lost, bsg, the bureau.
- **weeklies** · one night each: planet earth, bourdain ×2, top gear, survivor, the civil war.
- **event programming** · short prestige runs (band of brothers, succession final season) take over the 9 oclock as a two-week event when a slot opens.
- starting roster suggestion: west wing continues · sopranos s1 · cheers s1 strip · planet earth weekly · the bureau floats freely with no pacing duty. the solver takes it from there.

## the tracker surface (what flicks gains; build brief after ruling)

- **tonight**: the whole ux is one screen: what's on tonight, two to four listings max, each one tap to mark watched (×2, ×3 taps for a binge; long-press for "watched a while ago"). zero forms.
- **catch me up**: one control for backfill: pick show, spin a count, done. no date picker exists.
- **coming up**: a soft look ahead, phrased as television ("sopranos is heading for a finale week with cheers, a few days out"), no dates.
- **finale week + dark days**: named banners when the solver declares them. dark days listings show movies (from tonight's engine) instead of episodes.
- **season ratings, not episode ratings**: finale night asks for the season's score, love flag, one line. an episode can be rated only if he volunteers it.
- json is the product; observed pace, logs, convergence state and roster claims all live in it and round-trip through export. same laws as flicks.
- the no-deadline law, stated for the builder: the app must never ask nevil to do anything by a deadline. every interaction is initiated by him, every screen is glanceable, every log is one gesture, and silence is always a valid input.

## RULED · 2026-09-30, nevil

1. the inversion stands (ratified by author; the principle came from his own correction).
2. starting roster as drafted: west wing continues · sopranos s1 · cheers s1 strip · planet earth weekly · the bureau floats.
3. the guide lives as a flicks page.
4. REFRAME, stronger than the question asked: the channel page is the INVERSE of tonight. it is not a place to find something; it is where he comes after watching, to log against running shows, or to ADD a new show he started on a whim. so:
   - the two primary verbs are **log** and **add**. adding a show is one gesture (name it, pick strip/seasonal/weekly or let it default, done); the solver folds it into the roster and the convergence math without ceremony.
   - listings are ambient, not suggestive. "tonight" displays what the observed pace implies is airing; it recommends nothing. the nudge ceiling is zero; the "×2 would be nice television" line is cut.
   - the solver's steering happens entirely in the backend pacing math, invisible.

status: ruled and build-ready. hand to a fresh build session (opus) with: this file · CLAUDE.md · STATE.md · DECISIONS.md · src/store.js · src/config.js. decisions land as the next FL numbers; STATE.md updated; em-dash grep = 0 before finish.

drafted by the ancestor session · v1 2026-09-28 · v2 2026-09-29 after the binge-windows correction · v3 2026-09-30, ruled
