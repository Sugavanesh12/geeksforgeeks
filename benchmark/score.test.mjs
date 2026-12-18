import assert from 'node:assert/strict';
import {test} from 'node:test';
import {score, totals} from './score.mjs';

const visual = {route:'/booking/step-4', signal:'visual'};
const request = {route:'/booking/step-4', signal:'request'};
const consoleError = {route:'/booking/step-1', signal:'console'};
const finding = (pair, classification = 'possible-side-effect') => ({...pair, classification});

test('scores observed pairs once, including partial catches and extra flags', () => {
  const row = score({expected:[visual, request]}, {verdict:'review', findings:[
    finding(visual), finding(visual), finding(request, 'intended'), finding(consoleError),
  ]});
  assert.deepEqual(row, {outcome:'caught', missing:[request], extras:[consoleError], observed:[visual, consoleError]});
});

test('separates clean controls, misses, false alarms and incomplete runs', () => {
  const outcomes = [
    [{expected:[visual]}, {verdict:'clear', findings:[]}],
    [{expected:[]}, {verdict:'clear', findings:[finding(visual, 'intended')]}],
    [{expected:[]}, {verdict:'review', findings:[finding(visual)]}],
    [{expected:[visual]}, {verdict:'incomplete', findings:[finding(visual)]}],
  ].map(([fixture, report]) => ({...fixture, ...score(fixture, report)}));
  assert.deepEqual(outcomes.map(row => row.outcome), ['missed','safe','false alarm','incomplete']);
  assert.deepEqual(totals(outcomes), {caught:0, missed:1, falseAlarms:1, incomplete:1,
    incompleteBugs:1, safe:1, missedPairs:1, unexpectedPairs:1});
});
