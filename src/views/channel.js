// channel · the tv page (FL-32). the inverse of the map: he comes here after a
// watch. the two verbs are log and add. tonight is ambient: it shows what the pace
// implies is airing and recommends nothing. the solver's steering never shows.
//
// no words on the screen (the global law of 26 sep 2026): only names, numbers,
// field labels, button labels and the marks ◆, finale week, dark days, owed, end.
// watched is solid and not yet watched is dotted, direction b's pair.
// the voyage canvas above it all is src/voyage.js (FL-33).

import * as C from '../config_tv.js';
import * as store from '../store.js';
import { plan, epsFor, ended, dayNo } from '../channel.js';
import * as voyage from '../voyage.js';
import { el, clear, mount, today } from '../util.js';
import { status } from '../app.js';

let addKind = null;      // the kind chip pressed in add, or null for the default

// the footer. VERSION at the repo root is the one source of the stamp: the page
// reads it once, as an es module page is always served and never opened from disk.
const VERSION_URL = new URL('../../VERSION', import.meta.url);
const CREDITS_URL = new URL('../../CREDITS.md', import.meta.url);
let stamp = null;        // the VERSION line once read
function readStamp() {
  if (stamp !== null) return Promise.resolve(stamp);
  return fetch(VERSION_URL).then(r => r.ok ? r.text() : '').catch(() => '')
    .then(t => { stamp = String(t).split('\n')[0].trim(); return stamp; });
}

function epLabel(season, ep) { return season + '·' + (ep === null ? 'owed' : ep); }

function solved() {
  const t = store.tv();
  // a week that closes is settled first, then a new one may be named: two
  // rounds at most, and a third plan to draw from.
  let p = plan(t, today());
  for (let i = 0; i < 2 && store.tvSettle(p); i++) p = plan(t, today());
  return p;
}

// a field saved on blur must not redraw under the click that blurred it, or the
// button he pressed is gone before the click lands. so a save made while the
// pointer is down redraws after that click instead.
let pointerDown = false;
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('pointerup', () => { setTimeout(() => { pointerDown = false; }, 0); }, true);
function later(view) {
  if (!pointerDown) { redraw(view); return; }
  document.addEventListener('click', () => setTimeout(() => { if (view.isConnected && view.querySelector('.channel')) redraw(view); }, 0), { once: true });
}

// a redraw keeps the focus on the control that had it.
function redraw(view) {
  const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : null;
  clear(view);
  draw(view);
  const back = f ? view.querySelector('[data-focus="' + CSS.escape(f) + '"]') : null;
  if (back) back.focus(); else focusFirst(view);
}

function focusFirst(view) {
  const b = view.querySelector('.tvlog');
  if (b) b.focus(); else { const a = view.querySelector('#tvadd'); if (a) a.focus(); }
}

function logged(view, id, n, back) {
  const show = store.tvShow(id);
  const from = show ? { season: show.season, at: show.at } : null;
  const done = store.tvLog(id, n, back);
  if (done && show) {
    status('log · ' + show.title + ' · ' + (done > 1 ? '×' + done + ' · ' : '') +
      epLabel(from.season, from.at === null ? null : from.at + 1));
  }
  redraw(view);
}

function undo(view) {
  const last = store.tvUndo();
  if (last) {
    const show = store.tvShow(last.show);
    status('undo · ' + (show ? show.title : last.show) + ' · ' + epLabel(last.season, last.ep));
  }
  redraw(view);
}

// ---------------------------------------------------------------------------
// the parts
// ---------------------------------------------------------------------------
function marks(p) {
  if (p.dark) return el('p.tvmarks', {}, el('span.tvmark', { text: 'dark days' }));
  if (p.finaleWeek) return el('p.tvmarks', {}, el('span.tvmark', { text: '◆ finale week' }));
  return null;
}

function tonightPart(p) {
  const rows = p.tonight.map(l => el('li.tvlisting', {},
    el('span.tvname', { text: l.title }),
    el('span.tveps', {},
      l.watched.map(e => el('span.ep.done', { text: epLabel(e.season, e.ep) + (e.finale ? ' ◆' : '') })),
      l.next.map(e => el('span.ep', { text: epLabel(e.season, e.ep) + (e.finale ? ' ◆' : '') })))));
  return el('section.tvpart', {},
    el('h2', { text: 'tonight' }),
    p.dark ? null : el('ul.tvlistings', {}, rows));
}

// coming up sits beside tonight: the shows heading for one finale, and nothing
// about when. during a finale week the mark above says it instead.
function comingPart(p) {
  if (p.dark || !p.primary || p.finaleWeek) return null;
  const names = p.primary.ids.map(id => (store.tvShow(id) || {}).title).filter(Boolean);
  return el('section.tvpart.tvcomingpart', {},
    el('h2', { text: 'coming up' }),
    el('p.tvcoming', { text: '◆ ' + names.join(' · ') }));
}

function numField(value, label, focus, onset) {
  const input = el('input.tvnum', {
    type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': label,
    value: value === null || value === undefined ? '' : String(value),
    placeholder: 'owed', 'data-focus': focus
  });
  const commit = () => {
    const raw = input.value.trim();
    const was = value === null || value === undefined ? '' : String(value);
    if (raw === was || raw === '') { input.value = was; return; }
    if (!onset(raw)) input.value = was;
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
  input.addEventListener('change', commit);
  return input;
}

function onAirPart(view, p) {
  const t = store.tv();
  const shows = t.shows.filter(s => s.on_air);
  // the column row is the section's heading too, so on air costs one line.
  const head = el('div.tvrow.tvhead', {},
    el('h2', { text: 'on air' }), el('span', { text: 'kind' }), el('span', { text: 'season' }),
    el('span', { text: 'at' }), el('span', { text: 'of' }), el('span'), el('span'));
  const rows = shows.map(s => {
    const over = ended(s);
    const eps = epsFor(s, s.season);
    return el('div.tvrow', { 'data-show': s.id },
      el('span.tvname', { text: s.title }),
      el('span.tvkind', { text: (C.TV_KINDS[s.kind] || {}).label || s.kind }),
      el('span.tvseason', { text: 's' + s.season }),
      over ? el('span.tvmark', { text: 'end' }) :
        numField(s.at, s.title + ' at', 'at-' + s.id, v => { const ok = store.tvSetAt(s.id, Number(v)); if (ok) later(view); return ok; }),
      over ? el('span') :
        numField(eps, s.title + ' of', 'of-' + s.id, v => { const ok = store.tvSetEps(s.id, s.season, Number(v)); if (ok) later(view); return ok; }),
      over ? el('span') : el('button.btn.primary.tvlog', {
        type: 'button', 'data-focus': 'log-' + s.id, 'data-show': s.id,
        onclick: () => logged(view, s.id, 1, false)
      }, 'log'),
      el('button.btn.tvoff', {
        type: 'button', 'data-focus': 'off-' + s.id,
        onclick: () => { store.tvOff(s.id); status('off · ' + s.title); redraw(view); }
      }, 'off'));
  });
  return el('section.tvpart.tvonair', {}, el('div.tvrows', {}, head, rows));
}

function catchPart(view) {
  const shows = store.tv().shows.filter(s => s.on_air && !ended(s));
  if (!shows.length) return null;
  const pick = el('select#tvcatch', { 'aria-label': 'show', 'data-focus': 'catch-show' },
    shows.map(s => el('option', { value: s.id, text: s.title })));
  const count = el('input#tvcount.tvnum', {
    type: 'text', inputmode: 'numeric', autocomplete: 'off', value: '1',
    'aria-label': 'how many', 'data-focus': 'catch-count'
  });
  const go = () => {
    const n = Number(count.value.trim());
    if (!Number.isInteger(n) || n < 1 || n > 99) { count.focus(); count.select(); return; }
    logged(view, pick.value, n, true);
  };
  count.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); go(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const n = Number(count.value) || 0;
      count.value = String(Math.max(1, Math.min(99, n + (e.key === 'ArrowUp' ? 1 : -1))));
    }
  });
  return el('div.tvtool', {},
    el('h2', { text: 'catch me up' }),
    el('div.tvline', {}, pick, count,
      el('button.btn.primary', { type: 'button', 'data-focus': 'catch-go', onclick: go }, 'log')));
}

function addPart(view) {
  const input = el('input#tvadd', {
    type: 'text', autocomplete: 'off', placeholder: 'show', 'aria-label': 'show', 'data-focus': 'add'
  });
  const chips = el('div.chips', {}, Object.entries(C.TV_KINDS).map(([k, def]) => el('button.chip', {
    type: 'button', 'aria-pressed': addKind === k ? 'true' : 'false', 'data-focus': 'kind-' + k,
    onclick: e => {
      addKind = addKind === k ? null : k;
      [...chips.children].forEach(c => c.setAttribute('aria-pressed', c === e.currentTarget && addKind === k ? 'true' : 'false'));
    }
  }, def.label)));
  const go = () => {
    const r = store.tvAdd(input.value, addKind);
    if (!r) { input.focus(); return; }
    status((r.fresh ? 'add · ' : 'on air · ') + r.show.title);
    addKind = null;
    redraw(view);
    const b = view.querySelector('.tvlog[data-show="' + CSS.escape(r.show.id) + '"]');
    if (b) b.focus();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  return el('div.tvtool', {},
    el('h2', { text: 'add' }),
    el('div.tvline', {}, input, chips,
      el('button.btn.primary', { type: 'button', 'data-focus': 'add-go', onclick: go }, 'add')));
}

// credits, then the stamp as the last line. a label and data only.
function footPart() {
  const line = el('p.tvstamp', { text: stamp || '' });
  if (stamp === null) readStamp().then(v => { line.textContent = v; });
  return el('footer.tvfoot', {},
    el('p.tvcredits', {}, el('a', { href: CREDITS_URL.href, text: 'credits' })),
    line);
}

function seasonsPart(view) {
  const now = dayNo(today());
  const rows = store.tv().seasons.filter(x => x.score !== null || x.love || x.note ||
    now - dayNo(x.done) < C.TV_SEASON_OPEN).reverse();
  if (!rows.length) return null;
  return el('section.tvpart', {},
    el('h2', { text: 'seasons' }),
    el('div.tvrows', {}, rows.map(x => {
      const key = x.show + '-' + x.season;
      const score = el('input.tvnum.tvscore', {
        type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'score',
        'aria-label': x.title + ' season ' + x.season + ' score', 'data-focus': 'score-' + key,
        value: x.score === null ? '' : x.score.toFixed(1)
      });
      const note = el('input.tvnote', {
        type: 'text', autocomplete: 'off', placeholder: 'note',
        'aria-label': x.title + ' season ' + x.season + ' note', 'data-focus': 'note-' + key,
        value: x.note || ''
      });
      const saveScore = () => {
        const raw = score.value.trim();
        const was = x.score === null ? '' : x.score.toFixed(1);
        if (raw === was) return;
        if (store.tvRateSeason(x.show, x.season, { score: raw === '' ? null : raw })) {
          status('score · ' + x.title + ' s' + x.season + (raw === '' ? '' : ' · ' + Number(raw).toFixed(1)));
          later(view);
        } else { score.value = was; }
      };
      const saveNote = () => {
        if (note.value.trim() === (x.note || '')) return;
        store.tvRateSeason(x.show, x.season, { note: note.value });
        later(view);
      };
      score.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveScore(); } });
      score.addEventListener('change', saveScore);
      note.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveNote(); } });
      note.addEventListener('change', saveNote);
      return el('div.tvrow.tvseasonrow', {},
        el('span.tvname', { text: x.title }),
        el('span.tvseason', { text: 's' + x.season + ' ◆' }),
        score,
        el('button.chip.love', {
          type: 'button', 'aria-pressed': x.love ? 'true' : 'false', 'data-focus': 'love-' + key,
          onclick: () => { store.tvRateSeason(x.show, x.season, { love: !x.love }); redraw(view); }
        }, 'loved'),
        note);
    })));
}

// ---------------------------------------------------------------------------
// the page
// ---------------------------------------------------------------------------
function typing(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
}

function draw(view) {
  const p = solved();
  const wrap = el('div.channel', { tabindex: '-1' });
  wrap.addEventListener('mousedown', e => {
    if (!e.target.closest('button, input, select, a')) setTimeout(() => wrap.focus({ preventScroll: true }), 0);
  });
  // the voyage leads the page. a click on a line focuses its row below.
  const pickShow = id => {
    const b = wrap.querySelector('.tvlog[data-show="' + CSS.escape(id) + '"]') ||
      wrap.querySelector('.tvrow[data-show="' + CSS.escape(id) + '"] .tvoff');
    if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
  };
  mount(wrap,
    marks(p),
    voyage.element(p, store.tv(), pickShow),
    el('div.tvtop', {}, tonightPart(p), comingPart(p)),
    onAirPart(view, p),
    el('div.tvtools', {}, catchPart(view), addPart(view)),
    seasonsPart(view),
    footPart());
  // keys. up and down walk the log buttons, w logs the one in focus, u takes the
  // newest log back, a goes to add, k goes to catch me up.
  wrap.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (typing(e)) return;
    const logs = [...wrap.querySelectorAll('.tvlog')];
    const i = logs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!logs.length) return;
      e.preventDefault();
      const next = i < 0 ? 0 : (e.key === 'ArrowDown' ? Math.min(logs.length - 1, i + 1) : Math.max(0, i - 1));
      logs[next].focus();
    } else if (e.key === 'w') {
      const b = i >= 0 ? logs[i] : null;
      if (b) { e.preventDefault(); b.click(); }
    } else if (e.key === 'u') {
      e.preventDefault(); undo(view);
    } else if (e.key === 'a') {
      e.preventDefault(); const a = wrap.querySelector('#tvadd'); if (a) a.focus();
    } else if (e.key === 'k') {
      e.preventDefault(); const c = wrap.querySelector('#tvcount'); if (c) { c.focus(); c.select(); }
    }
  });
  view.append(wrap);
}

export function renderChannel(view) {
  addKind = null;
  draw(view);
  focusFirst(view);
}

// for a session in the page console: the plan as the solver sees it today.
export function probe() { return plan(store.tv(), today()); }
