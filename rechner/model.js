// Who hears an open-air event? The calculation, without any page or network code, so Node.js can test it.
// Coordinates are in metres (ETRS89 / UTM zone 33N, EPSG:25833), as Berlin's geodata services deliver them.
import {allowedLevel} from '../distance.js';

/** Homes farther away than this are left out: beyond 500 m the weather matters more than the distance. */
export const RADIUS = 500;

/** The zones a home can be in. Up to `disturbing` there can be a permit, `tooLoud` is above every limit. */
export const ZONES = ['notDisturbing', 'slightlyDisturbing', 'disturbing', 'tooLoud'];

const sum = (list, value) => list.reduce((total, item, i) => total + value(item, i), 0);

// Geometry. A polygon is a list of rings like in GeoJSON: the outline first, then the holes.

function distanceToWall([x, y], [ax, ay], [bx, by]) {
	const dx = bx - ax, dy = by - ay, length2 = dx * dx + dy * dy,
	along = length2 && Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2)),
	wall = [ax + along * dx, ay + along * dy];
	return {distance: Math.hypot(x - wall[0], y - wall[1]), wall};
}

export function contains(rings, [x, y]) {
	let inside = false;
	for (const ring of rings) {
		for (let i = 1; i < ring.length; i++) {
			const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
			if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) { inside = !inside; }
		}
	}
	return inside;
}

/** The nearest point of a building's outer walls, distance 0 inside the building. */
export function nearestWall(rings, point) {
	let best = {distance: Infinity};
	for (const ring of rings) {
		for (let i = 1; i < ring.length; i++) {
			const candidate = distanceToWall(point, ring[i - 1], ring[i]);
			if (candidate.distance < best.distance) { best = candidate; }
		}
	}
	return contains(rings, point) ? {distance: 0, wall: point} : best;
}

const shoelace = ring => Math.abs(sum(ring.slice(1), (corner, i) => ring[i][0] * corner[1] - corner[0] * ring[i][1])) / 2;

export const areaOf = ([outline, ...holes]) => shoelace(outline) - sum(holes, shoelace);

/** The middle of the outline. Good enough to tell which block a building belongs to. */
export function middleOf([outline]) {
	const corners = outline.slice(1);
	return [sum(corners, c => c[0]) / corners.length, sum(corners, c => c[1]) / corners.length];
}

// People

const floorArea = ({rings, storeys}) => areaOf(rings) * storeys;

/**
 * The city publishes the number of residents per block, not per building.
 * So every block's residents are spread over its homes, in proportion to the floor area.
 */
export function spreadResidents(homes, blocks) {
	const members = new Map(blocks.map(block => [block, []]));
	for (const home of homes) {
		home.residents = 0;
		members.get(blocks.find(block => contains(block.rings, middleOf(home.rings))))?.push(home);
	}
	for (const [block, inBlock] of members) {
		const total = sum(inBlock, floorArea);
		for (const home of inBlock) { home.residents = block.residents * floorArea(home) / total; }
	}
}

// Noise

/** The type of area that comes closest to an entry in the land-use plan. The district office has the last word. */
export function areaFromPlan(landUse = '') {
	if (landUse.startsWith('Gemischte')) { return 'mixed use'; }
	if (landUse.startsWith('Gewerbliche')) { return 'commercial'; }
	return 'general residential'; // also in parks, on school grounds and so on, to be on the safe side
}

/** Free field: 6 dB less each time the distance doubles. */
export const levelAt = (distance, {level, measuredAt}) => level - 20 * Math.log10(Math.max(1, distance) / measuredAt);

/** How far a level reaches, the inverse of levelAt. */
export const reachOf = (target, {level, measuredAt}) => measuredAt * 10 ** ((level - target) / 20);

/**
 * Rates every home within the radius.
 * event: {level, measuredAt, day, start, end, musicPenalty, area}, area can be 'plan' for the land-use plan.
 */
export function rate(homes, stage, event) {
	const limits = {};
	const limitsOf = area => limits[area] ??= [0, 1, 2].map(category => allowedLevel({...event, area, category}).level);

	const rated = [];
	for (const home of homes) {
		const {distance, wall} = nearestWall(home.rings, stage);
		if (distance > RADIUS) { continue; }
		const area = home.hospital ? 'hospital or care home' : event.area === 'plan' ? home.area : event.area,
		level = levelAt(distance, event),
		zone = limitsOf(area).findIndex(limit => level <= limit + 0.05);
		rated.push({home, distance, wall, area, level, zone: zone < 0 ? 3 : zone, excess: level - limitsOf(area)[2]});
	}

	return {
		rated,
		zones: ZONES.map((name, i) => {
			const inZone = rated.filter(({zone}) => zone === i);
			return {name, homes: inZone.length, residents: sum(inZone, ({home}) => home.residents)};
		}),
		nearest: rated.reduce((best, r) => (!best || r.distance < best.distance ? r : best), undefined),
		zone: Math.max(0, ...rated.map(({zone}) => zone)), // the most affected home decides
		// a zone goes on beyond the radius if the level there is still above the limit of the zone below it
		beyond: ZONES.map((name, i) => i > 0 && levelAt(RADIUS, event) > limitsOf('general residential')[i - 1]),
		excess: Math.max(...rated.map(({excess}) => excess)) // dB above what a permit could cover
	};
}

/** People for whom the event counts as disturbing or worse. `beyond` tells that there are more outside the radius. */
export const disturbed = ({zones, beyond}) => ({residents: zones[2].residents + zones[3].residents, beyond: beyond[2]});

/** What would make the biggest difference? */
export function alternatives(homes, stage, event) {
	return [{level: event.level - 3}, {level: event.level - 6}, {end: 22}, {end: 20}]
		.filter(({end}) => !end || end < event.end && end > event.start)
		.map(change => ({change, ...disturbed(rate(homes, stage, {...event, ...change}))}));
}
