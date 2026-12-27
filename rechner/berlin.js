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

/** All homes around a place, each with its polygon, storeys, type of area and share of the block's residents. */
export async function loadHomes([x, y]) {
	const within = metres => `DWITHIN(geom,POINT(${x.toFixed(1)} ${y.toFixed(1)}),${metres},meters)`,
	lived = ['wohn', 'heim', 'krankenhaus', 'sanatorium', 'hospiz'].map(word => `bezgfk ILIKE '%${word}%'`).join(' OR ');

	const [buildings, blocks, plan] = await Promise.all([
		features('alkis_gebaeude', 'gebaeude', `${within(HOMES_WITHIN)} AND (${lived})`, 'bezgfk,aog,namlag,geom', 9000),
		features('ua_einwohnerdichte_2025', 'ua_einwohnerdichte_2025', within(BLOCKS_WITHIN), 'ew2025,geom', 1000),
		features('fnp_ak', 'fnp_ak_vektor', within(BLOCKS_WITHIN), 'nutzungsart,geom', 1000)
	]);

	const homes = buildings.flatMap(building => {
		const {bezgfk: use, aog: storeys, namlag: address} = building.properties,
		hospital = /krankenhaus|pflegeheim|sanatorium|hospiz/i.test(use);
		if (!hospital && !/wohn|senioren.*heim|studentenheim|schwesternheim|kinderheim/i.test(use) || /wochenend/i.test(use)) { return []; }
		return polygonsOf(building).map(rings => ({rings, hospital, address: address ?? '', storeys: storeys || 1}));
	});

	spreadResidents(homes, blocks.map(block => ({residents: block.properties.ew2025 ?? 0, rings: polygonsOf(block).flat()})));

	const uses = plan.map(entry => ({use: entry.properties.nutzungsart, rings: polygonsOf(entry).flat()}));
	for (const home of homes) {
		home.area = areaFromPlan(uses.find(({rings}) => contains(rings, middleOf(home.rings)))?.use);
	}
	return homes;
}

/** The city map as one picture, for a box in metres. */
export function mapPicture([west, south, east, north], width, height) {
	return `${WMS}k5_sw?${new URLSearchParams({
		SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap', LAYERS: 'k5_sw', STYLES: '', CRS: 'EPSG:25833', FORMAT: 'image/png',
		BBOX: [west, south, east, north].map(n => n.toFixed(1)).join(), WIDTH: Math.round(width), HEIGHT: Math.round(height)
	})}`;
}
