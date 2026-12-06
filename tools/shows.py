#!/usr/bin/env python3
"""shows · look up each show's seasons once, offline, and write what was found.

    python3 tools/shows.py          every show in SHOWS below · writes src/shows.js

the app makes no call (FL-19). this tool makes the calls instead, by hand, in a
session, and writes a data file the app
reads. nothing in the file is typed or guessed.

how a show is found. each row below names the wikipedia article by hand, so a
show with two series of one name (dallas, knight rider, top gear) is never a coin
toss. the article gives the wikidata item. the item gives the number of seasons
(P2437). then every season item that is part of the series (P179) and is a
television series season (Q3464665), found with wikidata's own search, gives its ordinal (P1545) and its number of
episodes (P1113). a season with no count on wikidata is not written: the app shows
it as owed, and he types the count on the channel.

a show with no season items at all, one season on wikidata, and an episode count
on the series item (a miniseries) takes that count as season 1. a show wikidata
gives no count for at all falls back to its article's own infobox, and only when
the infobox says one series or season, or names none and the article's first
sentence calls it a miniseries (planet earth, whose wikidata item is the
three-series franchise). the row says which way its counts came.

a show this table leaves out is left out on purpose, and the reason is beside
it. battlestar galactica has two series of one name, so it is owed until one is
picked.

the answers are cached in tools/shows_cache.json so a second run asks nothing it
has asked before. the cache is scratch and stays out of git.
"""

import datetime
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
# VERSION at the repo root is the one source of the stamp.
with open(os.path.join(ROOT, 'VERSION'), encoding='utf-8') as _f:
    STAMP = _f.readline().strip()
UA = 'b2b-shows/' + STAMP.split()[0].lstrip('v') + ' (tv tracker, one offline lookup run by hand; python-urllib)'
PACE = 1.0
WP = 'https://en.wikipedia.org/w/api.php'
WD = 'https://www.wikidata.org/w/api.php'
CACHE = os.path.join(HERE, 'shows_cache.json')
OUT = os.path.join(ROOT, 'src', 'shows.js')

# the article for each show, and the names he might type for it. the names are keys,
# not facts: lower case, no leading "the", punctuation dropped (see key() below).
# the sample roster is first, then the rest of the table.
SHOWS = [
    ('The West Wing', ['west wing']),
    ('The Sopranos', ['sopranos']),
    ('Cheers', ['cheers']),
    ('Planet Earth (2006 TV series)', ['planet earth']),
    ('The Bureau (TV series)', ['bureau', 'le bureau des legendes']),
    # strips
    ('ER (TV series)', ['er']),
    ('Frasier', ['frasier']),
    ('M*A*S*H (TV series)', ['mash', 'm a s h']),
    ("It's Always Sunny in Philadelphia", ['always sunny', 'its always sunny', 'its always sunny in philadelphia']),
    ('Peep Show (British TV series)', ['peep show']),
    # seasonals
    ('The Wire', ['wire']),
    ('Six Feet Under (TV series)', ['six feet under']),
    ('Deadwood (TV series)', ['deadwood']),
    ('Mad Men', ['mad men']),
    ('Lost (TV series)', ['lost']),
    # weeklies
    ('Anthony Bourdain: Parts Unknown', ['parts unknown', 'bourdain parts unknown']),
    ('Anthony Bourdain: No Reservations', ['no reservations', 'bourdain no reservations']),
    ('Top Gear (2002 TV series)', ['top gear']),
    ('Survivor (American TV series)', ['survivor']),
    ('The Civil War (miniseries)', ['civil war']),
    # event programming
    ('Band of Brothers (miniseries)', ['band of brothers']),
    ('Succession (TV series)', ['succession']),
    # the rest
    ('Entourage (American TV series)', ['entourage']),
    ('The Shield', ['shield']),
    ('The Good Wife', ['good wife']),
    ('The X-Files', ['x files', 'xfiles']),
    ('Buffy the Vampire Slayer (TV series)', ['buffy', 'buffy the vampire slayer']),
    ('Twin Peaks', ['twin peaks']),
    ('Hill Street Blues', ['hill street blues']),
    ('St. Elsewhere', ['st elsewhere']),
    ('Dexter (TV series)', ['dexter']),
    ('Gilmore Girls', ['gilmore girls']),
    ('I Love Lucy', ['i love lucy']),
    ('The Dick Van Dyke Show', ['dick van dyke', 'dick van dyke show']),
    ('The Mary Tyler Moore Show', ['mary tyler moore', 'mary tyler moore show']),
    ('Taxi (TV series)', ['taxi']),
    ('All in the Family', ['all in the family']),
    ('The Jeffersons', ['jeffersons']),
    ('The Golden Girls', ['golden girls']),
    ('Dallas (1978 TV series)', ['dallas']),
    ('The Twilight Zone (1959 TV series)', ['twilight zone']),
    ('Playhouse 90', ['playhouse 90']),
    ('Roots (1977 miniseries)', ['roots']),
    ('The Thick of It', ['thick of it']),
    ("Chappelle's Show", ['chappelles show', 'chappelle']),
    ('Will & Grace', ['will grace', 'will and grace']),
    ('Freaks and Geeks', ['freaks and geeks']),
    ('The Real World (TV series)', ['real world']),
    ('The A-Team', ['a team', 'ateam']),
    ('Miami Vice', ['miami vice']),
    ('Knight Rider (1982 TV series)', ['knight rider']),
    # left out: battlestar galactica (two series of one name, owed until one is picked)
]

cache = {}


def get(url, params):
    k = url + '?' + urllib.parse.urlencode(sorted(params.items()))
    if k in cache:
        return cache[k]
    req = urllib.request.Request(url + '?' + urllib.parse.urlencode(params),
                                 headers={'User-Agent': UA, 'Accept': 'application/json'})
    # a 429 says to slow down. the tool waits as long as it is told, then asks again.
    for attempt in range(8):
        time.sleep(PACE)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 7:
                raise
            wait = int(e.headers.get('Retry-After') or 30)
            sys.stderr.write('429 · waiting %ds\n' % wait)
            time.sleep(min(wait, 120))
    cache[k] = data
    return data


def key(name):
    # the same key src/channel.js reads with showKey(): accents dropped first.
    s = unicodedata.normalize('NFD', name)
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn').lower()
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    s = re.sub(r'^the ', '', s)
    return s


def label(article):
    return re.sub(r'\s*\([^)]*\)$', '', article)


def item_for(article):
    d = get(WP, {'action': 'query', 'titles': article, 'prop': 'pageprops', 'redirects': 1, 'format': 'json'})
    for p in d['query']['pages'].values():
        if 'missing' in p:
            return None, None
        return p.get('pageprops', {}).get('wikibase_item'), p['title']
    return None, None


def entities(ids):
    out = {}
    ids = list(ids)
    for i in range(0, len(ids), 50):
        d = get(WD, {'action': 'wbgetentities', 'ids': '|'.join(ids[i:i + 50]),
                     'props': 'claims', 'format': 'json'})
        out.update(d.get('entities', {}))
    return out


def values(ent, prop):
    out = []
    for c in ent.get('claims', {}).get(prop, []):
        v = c.get('mainsnak', {}).get('datavalue', {}).get('value')
        if v is not None:
            out.append((v, c))
    return out


def qty(v):
    if isinstance(v, dict) and 'amount' in v:
        return int(float(v['amount']))
    return None


def seasons_for(qid):
    # the season items that name this series (P179) and are seasons (Q3464665),
    # found with wikidata's own search, then read with wbgetentities.
    d = get(WD, {'action': 'query', 'list': 'search', 'srlimit': 100, 'format': 'json',
                 'srsearch': 'haswbstatement:P179=%s haswbstatement:P31=Q3464665' % qid})
    ids = [h['title'] for h in d.get('query', {}).get('search', [])]
    out = {}
    for sid, ent in entities(ids).items():
        n = None
        for v, c in values(ent, 'P179'):
            if v.get('id') != qid:
                continue
            for q in c.get('qualifiers', {}).get('P1545', []):
                o = q.get('datavalue', {}).get('value')
                if isinstance(o, str) and re.fullmatch(r'\d+', o):
                    n = int(o)
        if n is None:
            continue
        eps = set(qty(v) for v, _ in values(ent, 'P1113')) - {None}
        v = next(iter(eps)) if len(eps) == 1 else None
        # two season items can claim one ordinal. a disagreement leaves it owed.
        if n in out and out[n] != v:
            out[n] = None
        else:
            out.setdefault(n, v)
    return out


def series_facts(qid):
    ent = entities([qid]).get(qid, {})
    seasons = set(qty(v) for v, _ in values(ent, 'P2437')) - {None}
    eps = set(qty(v) for v, _ in values(ent, 'P1113')) - {None}
    one = lambda s: next(iter(s)) if len(s) == 1 else None
    return one(seasons), one(eps)


def infobox(article):
    # the article's own infobox: num_series or num_seasons, and num_episodes. read
    # only for a show wikidata gave no count for at all.
    d = get(WP, {'action': 'query', 'titles': article, 'prop': 'revisions', 'rvprop': 'content',
                 'rvslots': 'main', 'redirects': 1, 'format': 'json'})
    for p in d['query']['pages'].values():
        try:
            text = p['revisions'][0]['slots']['main']['*']
        except (KeyError, IndexError):
            return None, None
        def num(field):
            m = re.search(r'\|\s*' + field + r'\s*=\s*(\d+)\s*(?:\||<|\n|\{)', text)
            return int(m.group(1)) if m else None
        n = num('num_series') or num('num_seasons')
        # no series count, and the article's first sentence calls it a miniseries.
        lead = re.search(r"(?m)^'''''.*$", text)
        if n is None and lead and re.search(r'\bminiseries\b', lead.group(0)):
            n = 1
        return n, num('num_episodes')
    return None, None


def main():
    global cache
    if os.path.exists(CACHE):
        with open(CACHE) as f:
            cache = json.load(f)
    on = datetime.date.today().isoformat()
    rows, report = [], []
    for article, names in SHOWS:
        qid, found = item_for(article)
        if not qid:
            report.append('%-40s no article or no item' % article)
            continue
        seasons = seasons_for(qid)
        n_seasons, n_eps = series_facts(qid)
        how = 'season items'
        if not seasons and n_seasons == 1 and n_eps:
            seasons = {1: n_eps}
            how = 'series item, one season'
        if not any(seasons.values()):
            ib_seasons, ib_eps = infobox(found)
            if ib_seasons == 1 and ib_eps:
                seasons = {1: ib_eps}
                n_seasons = 1
                how = 'article infobox, one season'
        counts = {str(k): v for k, v in sorted(seasons.items()) if v}
        owed = [k for k, v in sorted(seasons.items()) if not v]
        if n_seasons:
            owed += [k for k in range(1, n_seasons + 1) if k not in seasons]
        rows.append({
            'title': label(found), 'w': found, 'qid': qid,
            'names': sorted(set([key(label(found))] + [key(n) for n in names])),
            'seasons': n_seasons, 'eps': counts, 'how': how
        })
        report.append('%-40s %s · seasons %s · counts %d · owed %s' % (
            found, qid, n_seasons if n_seasons else 'owed', len(counts), sorted(set(owed)) or '-'))
        with open(CACHE, 'w') as f:
            json.dump(cache, f)

    lines = [
        '// shows · written by tools/shows.py on ' + on + '. do not edit by hand.',
        '// each row: the wikipedia article, its wikidata item, the names he might type,',
        '// the number of seasons (P2437) and the episodes per season (P1113) read off',
        "// each season's own item. a season missing from eps is owed. the app makes no",
        '// call; this file was written once, offline, in a session.',
        '',
        "export const SHOWS_SOURCE = 'wikidata';",
        "export const SHOWS_ON = '" + on + "';",
        'export const SHOWS = ' + json.dumps(rows, ensure_ascii=False, indent=1) + ';',
        ''
    ]
    with open(OUT, 'w') as f:
        f.write('\n'.join(lines))
    print('\n'.join(report))
    print('wrote %s · %d shows' % (os.path.relpath(OUT, ROOT), len(rows)))
    print(STAMP)


if __name__ == '__main__':
    sys.exit(main())
