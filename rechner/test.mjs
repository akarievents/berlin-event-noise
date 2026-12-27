// Tests the calculation with a small made-up neighbourhood. Run: node rechner/test.mjs
import assert from 'node:assert/strict';
import {allowedLevel, minDistance} from '../distance.js';
import {alternatives, areaFromPlan, areaOf, contains, disturbed, levelAt, nearestWall, rate, reachOf, spreadResidents} from './model.js';

const box = (x, y, width, height) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]];
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9, `${text}: ${a} instead of ${b}`);

// geometry: a building of 40 x 20 m with a courtyard of 10 x 10 m
const building = [box(0, 0, 40, 20), box(10, 5, 10, 10)];
near(areaOf(building), 700, 'area without the courtyard');
assert.equal(contains(building, [5, 5]), true);
assert.equal(contains(building, [15, 10]), false, 'the courtyard is outside');
assert.deepEqual(nearestWall(building, [50, 10]), {distance: 10, wall: [40, 10]});
near(nearestWall(building, [43, 24]).distance, 5, 'distance to a corner');
near(nearestWall(building, [15, 10]).distance, 5, 'distance inside the courtyard');
assert.equal(nearestWall(building, [5, 5]).distance, 0);

// residents: 300 people in a block, one home has 5 storeys, the other one the same footprint and 1 storey
const home = (x, storeys, more) => ({rings: [box(x, 0, 20, 10)], storeys, area: 'general residential', address: '', ...more});
const homes = [home(100, 5), home(140, 1), home(1000, 4)];
spreadResidents(homes, [{residents: 300, rings: [box(90, -10, 100, 50)]}, {residents: 80, rings: [box(500, 0, 50, 50)]}]);
assert.deepEqual(homes.map(({residents}) => residents), [250, 50, 0]);

// levels
near(levelAt(100, {level: 90, measuredAt: 10}), 70, '20 dB less at ten times the distance');
near(reachOf(70, {level: 90, measuredAt: 10}), 100, 'reach');
assert.equal(areaFromPlan('Gemischte Baufläche, M2'), 'mixed use');
assert.equal(areaFromPlan('Wohnbaufläche, W2 (GFZ bis 1,5)'), 'general residential');
assert.equal(areaFromPlan(undefined), 'general residential');

// the zones agree with the table of distances: a home just inside a distance is one zone worse than just outside
const event = {level: 90, measuredAt: 10, day: 'working day', start: 16, end: 22, musicPenalty: 3, area: 'plan'};
for (const area of ['general residential', 'mixed use', 'commercial']) {
	for (const category of [0, 1, 2]) {
		const limit = minDistance(event.level, 10, allowedLevel({...event, area, category}).level);
		if (limit > 490) { continue; }
		const zoneAt = distance => rate([home(100, 1, {area, residents: 1})], [100 - distance, 5], event).zone;
		assert.ok(zoneAt(limit * 0.98) > category, `${area}, ${category}: inside`);
		assert.ok(zoneAt(limit * 1.02) <= category, `${area}, ${category}: outside`);
	}
}

// the whole neighbourhood, the far home is out of range
const result = rate(homes, [0, 5], event);
assert.equal(result.rated.length, 2);
assert.equal(result.nearest.distance, 100);
assert.equal(result.zones.reduce((sum, zone) => sum + zone.residents, 0), 300);
assert.equal(rate([home(100, 1, {hospital: true, residents: 1})], [0, 5], event).rated[0].area, 'hospital or care home');
assert.equal(rate([], [0, 0], event).nearest, undefined);

// turning it down or stopping earlier never disturbs more people
for (const {residents} of alternatives(homes, [0, 5], {...event, end: 24})) { assert.ok(residents <= disturbed(rate(homes, [0, 5], {...event, end: 24})).residents); }
assert.deepEqual(alternatives(homes, [0, 5], {...event, end: 24}).map(({change}) => change), [{level: 87}, {level: 84}, {end: 22}, {end: 20}]);
assert.equal(alternatives(homes, [0, 5], {...event, end: 18}).length, 2);

// at 90 dB(A) the zones end within 500 m by day, but not at night
assert.deepEqual(rate(homes, [0, 5], {...event, start: 14, end: 20}).beyond, [false, false, false, false]);
assert.deepEqual(rate(homes, [0, 5], {...event, end: 24}).beyond, [false, true, true, true]);

console.log('ok');
