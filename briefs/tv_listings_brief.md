# brief · the listings

> **record ·** written in the flicks repo, before b2b was cut out. the files it names there (STATE.md, DECISIONS.md, CLAUDE.md, src/store.js, src/config.js, the map) are not in this repo. FL numbers are flicks's decisions.

> status · **draft, 28 sep 2026. not ratified.** Written from Nevil's ask of the same day. Every `his call` below waits on his word. Nothing is built until he says yes.

for a fresh claude code session in this repo. An addendum to flicks. The map stays for films. This adds a second thing: a tv guide for the long shows he wants to get through.

## what he asked, 28 sep 2026

- watch the long, older shows **the way tv used to air them, not in a binge.**
- **one or two episodes of each show a day.** Either works.
- **the season finales land on the same day.** Roughly, not for every show every time.
- **with time to spare.**
- **he picks the lineup from his own list; this brief does not.**

## the picture first

one run, four shows, worked by hand. Episode counts are from memory and the lookup in part 3 confirms them before anything is seeded.

```
night            1   2   3   4   5   6   7   8   9  10  11  12  13  14  15
                                            off                         off   ◆
wire s1          1   2   3   4   5   6   ·   7   8   9  10  11  12   ·  13
west wing s1     ·  11  12  13  14  15   ·  16  17  18  19  20  21   ·  22
veep s1          ·   ·   ·   ·   ·   1   ·   2   3   4   5   6   7   ·   8
peep show s1     ·   ·   ·   ·   ·   ·   ·   ·   1   2   3   4   5   ·   6
episodes         1   2   2   2   2   3   0   3   4   4   4   4   4   0   4
```

- **◆ is finale night.** All four finales air on night 15.
- **the longest season opens the run.** A shorter season premieres later, so it ends on the same night. That is how a network staggers a schedule.
- **off nights are the time to spare.** No episode is planned on them. A missed night is caught up there, and the finale does not move.
- **the load builds toward the finale.** Night 1 has one episode; nights 9 to 15 have four. That is the cost of aligned finales at one a night.

## 1 · the rules of a run

- **a run is a set of shows with one finale night.** Each show brings one or more whole seasons.
- **a show airs one episode a night, or two.** Never three.
- **the run is as long as its longest season**, plus the off nights. `TV_OFF_EVERY` in [src/config.js](../src/config.js) sets them; 7 puts one off night in each week.
- **each show's start is counted back from the finale.** Its last episode is on finale night. Its first is as many on-nights earlier as it has episodes.
- **a season too long for the run doubles up at the start**, never at the end. Two a night until it fits, then one a night to the finale. A two-part premiere, as tv did it.
- **a season too short can bring a second season** so it premieres earlier and the nights are more even. Its first finale then lands mid-run. That is the "roughly".
- **`TV_CHANNELS` caps the shows in a run.** Default 4.
- **the next run starts the night after finale night.** Each show brings its next season. A show that has ended leaves, and the next show in his queue takes its channel.

## 2 · a missed night, and watching ahead

- **an episode not marked by the end of its night is missed.** It keeps its place in the order.
- **the next on-night plays it first.** A show may take two that night to catch up. An off night takes missed episodes before anything else.
- **if a show cannot catch up by finale night, its finale slips.** The others stay. The slipped cell carries a mark, `late`, and its new night.
- **watching ahead is allowed.** The show's later nights empty out. The plan does not pull the next season forward.
- `his call` · **the finale is held until finale night.** A show that is ahead waits one night for the rest, as a broadcast would. Or it airs as soon as he gets there.

## 3 · the facts: episodes and runtimes

the facts law holds. A missing count is `owed`, never guessed.

- **a tool, `tools/shows.py`, reads each show's episode list on wikipedia**, the way flicks reads films. It writes episodes per season and a typical runtime per episode into `src/shows.js`, with the source and the date on each row.
- **a season with an owed count cannot be scheduled.** Its channel shows the mark `owed`, and the run plans without it.
- **a disagreement between the tool and a number he typed is listed for him.** His number wins.
- the app still makes no call (FL-19). The tool runs in a session or by hand.

## 4 · the page

a new page in the menu, `tv`, beside log, rapid fire, ledger and profile. It follows direction b, as the other menu pages do.

- **the guide.** Rows are channels, one show each, with a channel number. Columns are nights. It shows 14 nights around tonight and fits a laptop screen with no scroll.
- **tonight is a strip across the top**: the date, then each episode as `20:00 · west wing · 1·11`, then the total minutes. The clock starts at `TV_START` in [src/config.js](../src/config.js), and each slot adds the episode's runtime. An owed runtime shows `owed` and the clock stops there.
- **the order of a night**, `his call`: comedy first, drama last, so the heavier episode ends the night. Or the order he sets per show.
- **states are marks, not words.** Watched is solid. Planned is dotted, direction b's pair. Missed is underlined. `off`, `late`, `owed` and ◆ are the only other marks. No sentence on the page: no intro, no hint, no empty state.
- **keys.** `←` `→` move a night. `↑` `↓` move a channel. `w` marks the episode watched, as it marks a film on the map card. `u` takes it back. `t` goes to tonight. `esc` goes back to the map.
- **finale night takes a season score.** The season's cell takes a score field, the same 0 to 10 with one decimal he gives a film. Blank is fine. A season score is his; no session writes one.

## 5 · the record

- **the json gains a `tv` block**: the queue of shows in his order, the current run, and every episode he marks, dated. Export and import carry it. A record with no `tv` block loads clean.
- **his film ratings are not touched.** The map, the engine and the tv gate that keeps shows out of film picks do not change. The Top Gear specials in `TV_SET` stay on the map.

## his calls, all in one place

| # | call | default if he says only yes |
|---|---|---|
| 1 | the first lineup and the queue order | owed · he names it |
| 2 | finale held until finale night | yes, held |
| 3 | the order of a night | comedy first, drama last |
| 4 | finale night falls on a weekend | no, it falls where the count puts it |
| 5 | the clock start `TV_START` | owed · he names a time |
| 6 | the page name `tv` | `tv` |

## gates

1. **the picture above comes out of the code.** The four-show run in the draw prints the same grid, with every finale on night 15.
2. **a missed night.** Mark nothing on night 3. Night 4 plays the missed episodes first, and finale night does not move.
3. **a late finale.** Miss five nights of one show. Its finale moves and carries `late`; the other three stay on ◆.
4. **an owed season is not scheduled.** Its channel reads `owed`.
5. **no words on the page.** A read of the page text finds only names, numbers, dates, labels and the marks in part 4.
6. **the fog and the films hold.** His film ratings are byte for byte what they were. The map draws the same nodes.
7. em dash grep = 0. A fresh subagent refutes the build. STATE and DECISIONS updated. Commit.
