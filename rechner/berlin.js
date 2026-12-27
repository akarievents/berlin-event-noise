// Berlin's open geodata, straight from the city's services. No key, no server of our own.
import {RADIUS, areaFromPlan, contains, middleOf, spreadResidents} from './model.js';

const WFS = 'https://gdi.berlin.de/services/wfs/', WMS = 'https://gdi.berlin.de/services/wms/';

/** Move the stage farther than this from where the data was loaded, and it has to be loaded again. */
export const RELOAD_AFTER = 100;

/** Residents are spread over all homes of a block, so the blocks at the edge need their homes beyond it, too. */
const BLOCKS_WITHIN = RADIUS + RELOAD_AFTER, HOMES_WITHIN = BLOCKS_WITHIN + 300;

async function features(service, layer, filter, properties, count) {
	const query = new URLSearchParams({
		SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', OUTPUTFORMAT: 'application/json',
		TYPENAMES: `${service}:${layer}`, PROPERTYNAME: properties, COUNT: count, CQL_FILTER: filter
	});
	const response = await fetch(`${WFS}${service}?${query}`);
	if (!response.ok) { throw new Error(`${service}: ${response.status}`); }
	return (await response.json()).features;
}

const polygonsOf = ({geometry}) => ({Polygon: [geometry?.coordinates], MultiPolygon: geometry?.coordinates})[geometry?.type] ?? [];

/** Addresses that match "Street 12a". Undefined if there is no house number. */
export async function findAddresses(text) {
	const [, street, number, letter] = text.replace(/,.*$/, '').replace(/\b1[0-4]\d{3}\b.*$/, '').trim().match(/^(.*?\D)\s*(\d+)\s*([a-z])?$/i) ?? [];
	if (!street) { return; }

	// "Str.", "Strasse" and "Straße" all find "Straße". A quote ends a text in the filter, so it gets doubled
	const name = street.trim().replace(/(stra(ss|ß)e|str\.?)$/i, 'stra').replace(/[%_]/g, '').replace(/'/g, '\'\''),
	filter = `str_name ILIKE '${name}%' AND hnr=${number}${letter ? ` AND hnr_zusatz ILIKE '${letter}'` : ''}`,
	found = await features('adressen_berlin', 'adressen_berlin', filter, 'str_name,hnr,hnr_zusatz,plz,ort_name,geom', 30);

	const exact = found.filter(({properties}) => letter || !properties.hnr_zusatz);
	return (exact.length ? exact : found).map(({properties: p, geometry}) => ({
		name: `${p.str_name} ${p.hnr}${p.hnr_zusatz ?? ''}, ${p.plz} Berlin-${p.ort_name}`,
		position: geometry.coordinates
	}));
}

// What a building is used for is a number in the register (gfk). These mean that people live there:
// houses, residential homes, houses with shops or offices, shelters
const HOMES = 'gfk BETWEEN 1000 AND 1024 OR gfk BETWEEN 1100 AND 1223 OR gfk IN (2310,2320,3064,3066,3100)',
// hospitals, nursing homes and sanatoriums, they have their own limits
CARE = [3051, 3052, 3242],
PARKING = 'gfk BETWEEN 2460 AND 2465';

const toHomes = building => polygonsOf(building).map(rings => {
	const {gfk, aog: storeys, namlag: address} = building.properties;
	return {rings, storeys: storeys || 1, address: address ?? '', hospital: CARE.includes(gfk)};
});

const isIn = ({rings}) => home => contains(rings, middleOf(home.rings));

function boxAround(rings) {
	const xs = rings.flat().map(corner => corner[0]), ys = rings.flat().map(corner => corner[1]);
	return `BBOX(geom,${Math.min(...xs)},${Math.min(...ys)},${Math.max(...xs)},${Math.max(...ys)})`;
}

/** The former airport is on the city's list of parks, too, but nobody can just hold an event there. */
const TEMPELHOFER_FELD = '19101';

/**
 * homes: all homes around a place, each with its polygon, storeys, type of area and share of the block's residents.
 * parks: the public green spaces the stage can get to before the data is loaded again.
 */
export async function loadSurroundings([x, y]) {
	const within = metres => `DWITHIN(geom,POINT(${x.toFixed(1)} ${y.toFixed(1)}),${metres},meters)`,
	loadBuildings = filter => features('alkis_gebaeude', 'gebaeude', filter, 'gfk,aog,namlag,geom', 9000);

	const [buildings, blockFeatures, plan, greenSpaces] = await Promise.all([
		loadBuildings(`${within(HOMES_WITHIN)} AND (${HOMES} OR gfk IN (${CARE}))`),
		features('ua_einwohnerdichte_2025', 'ua_einwohnerdichte_2025', within(BLOCKS_WITHIN), 'ew2025,geom', 1000),
		features('fnp_ak', 'fnp_ak_vektor', within(BLOCKS_WITHIN), 'nutzungsart,geom', 1000),
		features('gruenanlagen', 'gruenanlagen', within(RELOAD_AFTER + 10), 'kennzeich,namenr,geom', 100)
	]);

	const homes = buildings.flatMap(toHomes),
	blocks = blockFeatures.map(block => ({residents: block.properties.ew2025 ?? 0, rings: polygonsOf(block).flat()}));

	// Some blocks have residents but no home in the register, for example the former airport in Tempelhof.
	// There, all buildings count except car parks
	const withoutHome = blocks.filter(block => block.residents >= 10 && !homes.some(isIn(block)));
	if (withoutHome.length) {
		const others = await loadBuildings(`aog>0 AND (gfk IS NULL OR NOT ${PARKING}) AND (${withoutHome.map(({rings}) => boxAround(rings)).join(' OR ')})`);
		homes.push(...others.flatMap(toHomes).filter(home => withoutHome.some(block => isIn(block)(home))));
	}

	spreadResidents(homes, blocks);

	const uses = plan.map(entry => ({use: entry.properties.nutzungsart, rings: polygonsOf(entry).flat()}));
	for (const home of homes) { home.area = areaFromPlan(uses.find(use => isIn(use)(home))?.use); }

	const parks = greenSpaces.map(park => ({
		name: park.properties.namenr?.trim(),
		closed: park.properties.kennzeich === TEMPELHOFER_FELD,
		rings: polygonsOf(park).flat()
	}));
	return {homes, parks};
}

/** The city map as one picture, for a box in metres. */
export function mapPicture([west, south, east, north], width, height) {
	return `${WMS}k5_sw?${new URLSearchParams({
		SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: 'k5_sw', STYLES: '', CRS: 'EPSG:25833', FORMAT: 'image/png',
		BBOX: [west, south, east, north].map(n => n.toFixed(1)).join(), WIDTH: Math.round(width), HEIGHT: Math.round(height)
	})}`;
}
