// The page: reads the form, draws the map as SVG and shows the result.
import {RELOAD_AFTER, findAddresses, loadSurroundings, mapPicture} from './berlin.js';
import * as examples from './examples.js';
import {alternatives, contains, disturbed, rate, reachOf} from './model.js';
import {root, t, translatePage} from './texts.js';

const $ = selector => root.querySelector(selector);
const form = $('#event'), svg = $('#picture');

translatePage();
for (let hour = 8; hour <= 24; hour++) {
	if (hour < 24) { form.start.add(new Option(t.hour(hour), hour, false, hour === 16)); }
	if (hour > 8) { form.end.add(new Option(t.hour(hour), hour, false, hour === 22)); }
}

// The plan: where the stage stands and what is played. It's kept in the address of the page, so a link shows the same plan.
const plan = {position: [391640, 5822657], name: 'Mauerpark'};

const readEvent = () => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, /^\d+$/.test(value) ? +value : value]));

/** Returns false if there's no plan in the address. */
function restore() {
	const saved = new URLSearchParams(location.hash.slice(1)), x = +saved.get('x'), y = +saved.get('y');
	if (!x || !y) { return false; }
	Object.assign(plan, {position: [x, y], name: saved.get('name') || t.pointOnMap});
	for (const field of form.elements) {
		if (saved.has(field.name)) { field.value = saved.get(field.name); }
	}
	return true;
}

function save() {
	const [x, y] = plan.position.map(Math.round);
	history.replaceState(null, '', `#${new URLSearchParams({x, y, name: plan.name, ...readEvent()})}`);
}

// The map. Everything is drawn in metres, relative to where the data was loaded (y points down in SVG).

let homes = [], parks = [], origin, result;
// at first wide enough to show the homes up to 240 m north and south of the stage
const view = {center: undefined, width: Math.max(700, 480 * svg.clientWidth / svg.clientHeight)};

const toMap = ([x, y]) => [x - origin[0], origin[1] - y];
const pixel = () => view.width / svg.clientWidth; // metres per CSS pixel

function element(name, attributes, parent) {
	const node = document.createElementNS('http://www.w3.org/2000/svg', name);
	for (const [key, value] of Object.entries(attributes)) { node.setAttribute(key, value); }
	parent.append(node);
	return node;
}

function drawHomes() {
	$('#homes').replaceChildren();
	for (const home of homes) {
		const d = home.rings.map(ring => `M${ring.map(corner => toMap(corner).map(n => n.toFixed(1)).join(' ')).join('L')}Z`).join('');
		home.path = element('path', {d, 'fill-rule': 'evenodd'}, $('#homes'));
		home.path.home = home;
	}
}

let pictureTimer;
function drawView() {
	const scale = pixel(), height = svg.clientHeight * scale, [x, y] = toMap(view.center), box = {x: x - view.width / 2, y: y - height / 2, width: view.width, height};
	svg.setAttribute('viewBox', Object.values(box).join(' '));
	drawStage();

	clearTimeout(pictureTimer);
	pictureTimer = setTimeout(() => {
		const [west, north] = [view.center[0] - view.width / 2, view.center[1] + height / 2], sharp = Math.min(2, devicePixelRatio),
		picture = mapPicture([west, north - height, west + view.width, north], svg.clientWidth * sharp, svg.clientHeight * sharp),
		image = $('#city');
		Object.entries(box).forEach(([key, value]) => image.setAttribute(key, value));
		image.setAttribute('href', picture);
	}, $('#city').hasAttribute('href') ? 250 : 0);
}

function drawStage() {
	const scale = pixel(), [x, y] = toMap(plan.position), reach = $('#reach');
	$('#stage').setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
	reach.replaceChildren();
	if (!result) { return; }

	const {nearest} = result, [wallX, wallY] = nearest?.distance ? toMap(nearest.wall) : [x, y + 1],
	away = Math.atan2(y - wallY, x - wallX); // labels go to the side where the nearest home isn't

	// circles where the level has dropped to 80, 70, 60 and 50 dB(A)
	for (const level of [80, 70, 60, 50]) {
		const r = reachOf(level, result.event);
		if (r < 45 * scale || r > 1000) { continue; }
		element('circle', {cx: x, cy: y, r}, reach);
		element('text', {transform: `translate(${x + r * Math.cos(away)} ${y + r * Math.sin(away)}) scale(${scale})`, dy: 4}, reach).textContent = t.decibels(level);
	}
	if (nearest?.distance) {
		element('line', {x1: x, y1: y, x2: wallX, y2: wallY}, reach);
		if (nearest.distance < 90 * scale) { return; } // the stage would cover the label
		element('text', {class: 'distance', transform: `translate(${(x + wallX) / 2} ${(y + wallY) / 2}) scale(${scale})`, dy: 4}, reach).textContent = t.metres(nearest.distance);
	}
}

// The result

function bar(label, value, share) {
	const item = document.createElement('li');
	item.innerHTML = `<span>${label}</span><b>${value}</b><i style="width:${100 * share}%"></i>`;
	return item;
}

function update() {
	const event = readEvent();
	result = {event, ...rate(homes, plan.position, event), park: parks.find(({rings}) => contains(rings, plan.position))};
	const {nearest, rated, zone, zones} = result, address = nearest?.home.address.split(/[,;]/)[0];
	if (nearest) { nearest.address = address; }

	$('#level-value').textContent = t.decibels(event.level);
	$('#level-means').textContent = t.level(event.level);
	form.level.setAttribute('aria-valuetext', t.decibels(event.level));

	const {park} = result, inside = nearest?.distance === 0, noResult = park?.closed || inside,
	[headline, advice] = park?.closed ? t.closed : inside ? t.inside : nearest ? [t.headline[zone](result), t.advice[zone](result)] : t.empty;
	$('#result').dataset.zone = noResult || !nearest ? '' : zone;
	$('#headline').textContent = headline;
	$('#advice').textContent = advice;
	$('#permission').textContent = noResult ? '' : park ? t.inPark : t.notInPark;
	$('#nearest').textContent = nearest && !noResult ? t.nearest(nearest) : '';

	for (const {home} of result.rated) { home.zone = undefined; }
	for (const home of homes) { home.path.removeAttribute('class'); }
	for (const {home, zone: z, level} of rated) {
		home.path.setAttribute('class', `z${z}`);
		home.level = level;
	}
	drawStage();
	svg.setAttribute('aria-label', t.mapLabel(plan.name));
	$('#stage').setAttribute('aria-label', `${t.stage}: ${headline}`);

	$('#zones tbody').replaceChildren(...Object.entries(t.zones).map(([name, [label, permit]]) => {
		const i = zones.findIndex(z => z.name === name), row = document.createElement('tr');
		row.innerHTML = `<th scope="row" class="z${i}">${label}<small>${permit}</small></th><td>${zones[i].homes}</td><td>${t.people(zones[i].residents, result.beyond[i])}</td>`;
		return row;
	}));

	const planned = disturbed(result);
	$('#zones').hidden = !!park?.closed;
	$('#compare').hidden = planned.residents < 1 || noResult;
	const bars = [{label: t.asPlanned, ...planned}, ...alternatives(homes, plan.position, event)
		.map(({change, ...rest}) => ({label: t.change(change, event.level - change.level), ...rest}))
		.sort((a, b) => b.residents - a.residents)];
	$('#compare ul').replaceChildren(...bars.map(({label, residents, beyond}) => bar(label, t.people(residents, beyond), residents / planned.residents)));

	save();
}

// Loading and moving

let request = 0;
async function load(focusView) {
	const current = ++request, position = plan.position;
	$('#status').textContent = t.loading;
	try {
		const loaded = await loadSurroundings(position);
		if (current !== request) { return; } // the stage has moved on
		({homes, parks} = loaded);
		origin = position;
		if (focusView || !view.center) { view.center = position; }
		drawHomes();
		$('#status').textContent = plan.name;
		update();
		drawView();
	} catch (error) {
		if (current !== request) { return; }
		console.error(error);
		$('#status').textContent = t.offline;
	}
}

let loadTimer;
function moveStage(position, name = t.pointOnMap) {
	Object.assign(plan, {position, name});
	$('#status').textContent = name;
	update();
	clearTimeout(loadTimer);
	if (Math.hypot(position[0] - origin[0], position[1] - origin[1]) > RELOAD_AFTER) { loadTimer = setTimeout(load, 400); }
}

function pointOf({clientX, clientY}) {
	const box = svg.getBoundingClientRect(), scale = pixel();
	return [view.center[0] + (clientX - box.x - box.width / 2) * scale, view.center[1] - (clientY - box.y - box.height / 2) * scale];
}

let drag;
svg.addEventListener('pointerdown', e => {
	if (e.button || !origin) { return; }
	drag = {x: e.clientX, y: e.clientY, center: view.center, stage: !!e.target.closest('#stage'), moved: false};
	svg.setPointerCapture(e.pointerId);
});
svg.addEventListener('pointermove', e => {
	if (!drag) {
		// name the home under the pointer
		const home = e.target.home;
		if (home?.level && !home.path.firstChild) { element('title', {}, home.path); }
		if (home?.path.firstChild) { home.path.firstChild.textContent = `${home.address} ${t.decibels(home.level ?? 0)}`.trim(); }
		return;
	}
	const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
	drag.moved ||= Math.hypot(dx, dy) > 4;
	if (!drag.moved) { return; }
	if (drag.stage) {
		moveStage(pointOf(e));
	} else {
		view.center = [drag.center[0] - dx * pixel(), drag.center[1] + dy * pixel()];
		drawView();
	}
});
svg.addEventListener('pointerup', e => {
	if (drag && !drag.moved && !drag.stage) { moveStage(pointOf(e)); }
	drag = undefined;
});
svg.addEventListener('pointercancel', () => { drag = undefined; });

const arrows = {ArrowUp: [0, 1], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowLeft: [-1, 0]};
$('#stage').addEventListener('keydown', e => {
	const arrow = arrows[e.key], step = e.shiftKey ? 25 : 5;
	if (!arrow || !origin || e.altKey || e.ctrlKey || e.metaKey) { return; }
	e.preventDefault();
	moveStage([plan.position[0] + arrow[0] * step, plan.position[1] + arrow[1] * step]);
});

function zoom(factor) {
	view.width = Math.min(1800, Math.max(150, view.width * factor));
	if (origin) { drawView(); }
}
$('#closer').addEventListener('click', () => zoom(1 / 1.4));
$('#wider').addEventListener('click', () => zoom(1.4));
new ResizeObserver(() => { if (origin) { drawView(); } }).observe(svg);

// Address search

$('#search').addEventListener('submit', async e => {
	e.preventDefault();
	const list = $('#matches'), go = ({name, position}) => {
		list.hidden = true;
		Object.assign(plan, {name, position});
		load(true);
	};
	list.hidden = true;
	$('#status').textContent = t.searching;
	try {
		const found = await findAddresses($('#address').value);
		if (!found?.length) {
			$('#status').textContent = found ? t.notFound : t.noNumber;
		} else if (found.length === 1) {
			go(found[0]);
		} else {
			$('#status').textContent = t.several;
			list.replaceChildren(...found.map(address => {
				const item = document.createElement('li'), button = document.createElement('button');
				Object.assign(button, {type: 'button', textContent: address.name, onclick: () => go(address)});
				item.append(button);
				return item;
			}));
			list.hidden = false;
		}
	} catch (error) {
		console.error(error);
		$('#status').textContent = t.offline;
	}
});

form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('input', ({target}) => {
	// the music has to end after it starts
	if (+form.end.value <= +form.start.value) {
		if (target === form.start) { form.end.value = +form.start.value + 1; } else { form.start.value = +form.end.value - 1; }
	}
	if (origin) { update(); }
});

$('#copy').addEventListener('click', async () => {
	const chosen = name => form[name].selectedOptions[0].textContent,
	place = `${plan.name} (ETRS89 / UTM 33N: ${plan.position.map(Math.round).join(', ')})`,
	text = t.application({event: result.event, result, name: place, link: location.href, areaName: chosen('area'), dayName: chosen('day')}).filter(Boolean).join('\n');
	await navigator.clipboard.writeText(text);
	$('#copied').textContent = t.copied;
	setTimeout(() => { $('#copied').textContent = ''; }, 3000);
});

// The same event in other places

const most = Math.max(...examples.places.map(place => place[3]));
$('#places ul').append(...examples.places.map(([name, x, y, residents]) =>
	bar(`<a href="#${new URLSearchParams({x, y, name, ...examples.event})}">${name}</a>`, t.people(residents), residents / most)
));
$('#places ul').addEventListener('click', e => {
	if (!e.target.closest('a')) { return; }
	$('#map').scrollIntoView({block: 'center'});
	$('#stage').focus({preventScroll: true});
});

addEventListener('hashchange', () => {
	if (restore()) { load(true); }
});
restore();
load(true);
