# b2b

**what it is.** A tv-on-the-air tracker for one person. Old shows air the way tv once did: a few episodes a night, seasons that end together. The watcher logs what he watched. The schedule bends around it. Nothing is ever overdue.

**where it came from.** It was cut out of a larger personal film app (flicks) on 23 oct 2026. `channel` was the working name. flicks is a separate app and is not in this repo. The `FL-n` numbers in the code comments and the briefs are flicks's decisions.

## what is here

| file | what |
|---|---|
| `src/channel.js` | the solver. `plan(tv, day)` gives every show's pace, the groups, the week and tonight. it writes nothing |
| `src/shows.js` | the show table, written by `tools/shows.py` |
| `src/voyage.js` | the picture: each show on its own lane, sailing to its harbor |
| `src/views/channel.js` | the page. log and add are the only verbs |
| `src/tv_store.js` | the tv block's writes |
| `src/config_tv.js` | the `TV_*` and `VOYAGE_*` numbers |
| `src/seed_tv.js` | a sample starting roster |
| `channel.css` | the page's rules |
| `tools/shows.py` | looks up each show's seasons once, by hand, and writes `src/shows.js` |
| `briefs/` | the design briefs the build followed |
| `VERSION` | the version and release date. the page footer and `tools/shows.py` read it |

## state

**owed · it does not run on its own yet.** The files still import a shell from the app it came from: `store.js`, `space.js`, `util.js` and `app.js`. They are not in this repo. The shell, the store seam and the imports are the first job.

**what runs today.** The show lookup:

```
git clone https://github.com/fluffyorangutan/b2b
cd b2b
python3 tools/shows.py
```

It needs python 3 and a network connection. It asks Wikipedia and Wikidata once per show and caches the answers in `tools/shows_cache.json`. A full run can take about 20 minutes when Wikidata limits the rate.

## how it works

- **the solver.** [src/channel.js](src/channel.js) reads the record's `tv` block and a day. It returns each show's pace, the groups of shows whose finales land together, the finale week and dark days, and tonight's listings.
- **the record.** The `tv` block holds `shows`, `logs` (one row per episode), `seasons`, `week` and `solver`. A record without one gets the sample roster on load.
- **the writes.** [src/tv_store.js](src/tv_store.js) holds `tvLog`, `tvUndo`, `tvAdd`, `tvOff`, `tvSetAt`, `tvSetEps`, `tvRateSeason` and `tvSettle`.
- **the voyage.** [src/voyage.js](src/voyage.js) keeps one canvas for the page's life. `element(plan, tv, onPick)` gives it new data.
- **the show table.** Each row in `tools/shows.py` names its Wikipedia article by hand, so two series with one name do not mix. A name not in the table is added with every count owed.
- **the numbers.** A pace that feels wrong is a `TV_*` number in [src/config_tv.js](src/config_tv.js).

## open

| # | thing | what is needed |
|---|---|---|
| 1 | the shell | `store.js` (with the `state`, `save` and `emit` that `src/tv_store.js` uses), `space.js`, `util.js`, `app.js` and an `index.html` · `space.js` gives the voyage its stars, which in flicks are the owner's own film record: a public shell gives it sample or empty stars |
| 2 | the voyage colour | `src/voyage.js` carries `#c9a46a`, a colour outside the wireframe kit |
| 3 | Battlestar Galactica | two series of one name. left out of the table until one is picked |

## licence

| what | licence |
|---|---|
| the code | MIT · [LICENSE](LICENSE) |
| the words: every `.md` file and `briefs/` | CC BY 4.0 · [LICENSES/CC-BY-4.0.txt](LICENSES/CC-BY-4.0.txt) |
| the show data in `src/shows.js` | counts: CC0 1.0 (Wikidata) · article titles, links and the Planet Earth count: CC BY-SA 4.0 (Wikipedia) · see [CREDITS.md](CREDITS.md) |

The map of path to licence is [REUSE.toml](REUSE.toml). Credits are in [CREDITS.md](CREDITS.md).
