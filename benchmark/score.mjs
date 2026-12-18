function key({route, signal}) {
  return JSON.stringify([route, signal]);
}

export function score(testCase, report) {
  const expected = new Set(testCase.expected.map(key));
  const observed = new Map(report.findings.filter(f => f.classification === 'possible-side-effect')
    .map(f => [key(f), {route: f.route, signal: f.signal}]));
  const missing = testCase.expected.filter(pair => !observed.has(key(pair)));
  const extras = [...observed].filter(([id]) => !expected.has(id)).map(([, pair]) => pair);
  const incomplete = report.verdict === 'incomplete';
  let outcome;
  if (incomplete) outcome = 'incomplete';
  else if (expected.size) outcome = missing.length < expected.size ? 'caught' : 'missed';
  else outcome = observed.size ? 'false alarm' : 'safe';
  return {outcome, missing, extras, observed: [...observed.values()]};
}

export function totals(cases) {
  return {
    caught: cases.filter(row => row.outcome === 'caught').length,
    missed: cases.filter(row => row.outcome === 'missed').length,
    falseAlarms: cases.filter(row => !row.expected.length && row.extras.length).length,
    incomplete: cases.filter(row => row.outcome === 'incomplete').length,
    incompleteBugs: cases.filter(row => row.expected.length && row.outcome === 'incomplete').length,
    safe: cases.filter(row => row.outcome === 'safe').length,
    missedPairs: cases.reduce((sum, row) => sum + row.missing.length, 0),
    unexpectedPairs: cases.reduce((sum, row) => sum + row.extras.length, 0),
  };
}

export function markdown(result) {
  const {baseline, oracleSha256, seconds, totals: tally, cases} = result;
  const pairs = values => values.map(p => p.route + ' / ' + p.signal).join(', ') || '—';
  const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\r', ' ').replaceAll('\n', ' ');
  return [
    '# Booking benchmark',
    '',
    'Baseline ' + baseline,
    'Frozen expectations SHA-256 ' + oracleSha256,
    '',
    '| Caught | Missed | False-alarm controls | Incomplete | Safe controls | Missed pairs | Unexpected pairs | Seconds |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    '| ' + [tally.caught, tally.missed, tally.falseAlarms, tally.incomplete, tally.safe,
      tally.missedPairs, tally.unexpectedPairs, seconds].join(' | ') + ' |',
    '',
    '| Case | Outcome | Expected | Missed pairs | Unexpected flags | Diagnostic | Seconds | Report |',
    '| --- | --- | --- | --- | --- | --- | ---: | --- |',
    ...cases.map(row => '| ' + [row.id + ' ' + row.name, row.outcome, pairs(row.expected),
      pairs(row.missing), pairs(row.extras), row.diagnostic || '—', row.seconds,
      row.report ? '[Evidence](' + row.report + ')' : '—'].map(cell).join(' | ') + ' |'),
    '',
  ].join('\n');
}
