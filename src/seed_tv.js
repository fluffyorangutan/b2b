// seed_tv · the channel's sample starting roster.

// a sample starting state, not a commitment: the solver takes it from here. at is
// the episodes watched in the season. every show starts at 0; a watcher types
// where he really is, or adds his own shows.
export const TV_ROSTER = [
  { name: 'the west wing', kind: 'seasonal', season: 1, at: 0 },
  { name: 'the sopranos',  kind: 'seasonal', season: 1, at: 0 },
  { name: 'cheers',        kind: 'strip',    season: 1, at: 0 },
  { name: 'planet earth',  kind: 'weekly',   season: 1, at: 0 },
  { name: 'the bureau',    kind: 'float',    season: 1, at: 0 }
];
