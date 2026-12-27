// All wording that changes while you use the page, in German and English,
// and the English version of the text in index.html (marked there with data-t).

const round = n => Number(n.toPrecision(2));
/** Residents of a zone, and whether it goes on beyond the radius. */
const affected = ({zones, beyond}, name) => {
	const i = zones.findIndex(zone => zone.name === name);
	return [zones[i].residents, beyond[i]];
};
const sentence = text => text[0].toUpperCase() + text.slice(1);

function common(locale) {
	const format = n => round(n).toLocaleString(locale);
	return {
		metres: n => `${n < 100 ? Math.round(n) : Math.round(n / 5) * 5}\u00a0m`,
		decibels: n => `${Math.round(n)}\u00a0dB(A)`,
		format
	};
}

const de = {
	...common('de-DE'),
	hour: h => `${h}\u00a0Uhr`,
	people: (n, beyond) => (n < 1 ? '0' : beyond ? `über ${de.format(n)}` : n < 10 ? 'unter 10' : de.format(n)),
	about: (n, beyond) => (beyond ? `mehr als ${de.format(n)}` : n < 10 ? de.people(n) : `rund ${de.format(n)}`),
	zones: {
		tooLoud: ['zu laut', 'auch mit Genehmigung'],
		disturbing: ['störend', 'mit Genehmigung, bis 18 Tage im Jahr'],
		slightlyDisturbing: ['wenig störend', 'mit Genehmigung, bis 60 Tage im Jahr'],
		notDisturbing: ['nicht störend', 'ohne Genehmigung']
	},
	stage: 'Bühne',
	loading: 'Häuser und Einwohner werden geladen …',
	searching: 'Suche läuft …',
	several: 'Mehrere Treffer. Welche Adresse meinst du?',
	noNumber: 'Bitte mit Hausnummer, zum Beispiel „Bernauer Straße 63“.',
	notFound: 'Nicht gefunden. Prüf die Schreibweise oder nimm eine Hausnummer in der Nähe.',
	offline: 'Der Geodienst des Landes Berlin antwortet gerade nicht. Versuch es in ein paar Minuten noch einmal.',
	pointOnMap: 'Punkt auf der Karte',
	mapLabel: name => `Karte: ${name}`,
	level: l => (l < 70 ? 'Hintergrundmusik, man kann sich normal unterhalten' : l < 80 ? 'Musik zum Essen' : l < 90 ? 'kleine Party, man redet laut' : l < 97 ? 'Tanzfläche' : 'Club oder Konzert'),

	empty: ['Hier stehen keine Wohnhäuser.', 'Das nächste ist mehr als 500 m entfernt. So weit weg entscheidet das Wetter, wie viel ankommt.'],
	inside: ['Hier steht ein Haus.', 'Zieh die Bühne auf eine freie Fläche.'],
	closed: ['Auf dem Tempelhofer Feld geht das nicht.', 'Das Gelände verwaltet die Grün Berlin GmbH. Eigene Partys sind dort nicht möglich, nur Veranstaltungen, die sie vorher genehmigt hat. Such dir einen anderen Platz.'],
	inPark: 'Der Platz liegt in einer öffentlichen Grünanlage. Dafür brauchst du zusätzlich eine Erlaubnis, meist vom Straßen- und Grünflächenamt.',
	notInPark: 'Die Erlaubnis für den Platz selbst kommt dazu: auf Straßen und Plätzen meist vom Straßen- und Grünflächenamt, auf Privatgelände vom Eigentümer.',
	headline: [
		() => 'Das gilt als nicht störend.',
		() => 'Das gilt als wenig störend.',
		({zones, beyond}) => (zones[2].residents < 1 ? 'Das gilt als störend.' : `${sentence(de.about(zones[2].residents, beyond[2]))} Menschen wohnen in der störenden Zone.`),
		({zones, beyond}) => (zones[3].residents < 1 ? 'Das ist zu laut.' : `Für ${de.about(zones[3].residents, beyond[3])} Menschen ist das zu laut.`)
	],
	advice: [
		() => 'Eine Lärmschutz-Genehmigung brauchst du dafür in der Regel nicht.',
		() => 'Du brauchst eine Genehmigung vom Umwelt- und Naturschutzamt des Bezirks.',
		() => 'Du brauchst eine Genehmigung vom Umwelt- und Naturschutzamt des Bezirks. Das Amt kann sie an höchstens 18 Tagen im Jahr je Ort erteilen.',
		({excess}) => `Das geht auch mit Genehmigung nicht. Dreh die Anlage ${Math.ceil(excess)}\u00a0dB leiser oder such einen anderen Platz.`
	],
	nearest: ({distance, level, address}) => `Das nächste bewohnte Haus steht ${de.metres(distance)} entfernt${address ? ` (${address})` : ''}. Dort kommen rund ${de.decibels(level)} an.`,
	asPlanned: 'wie geplant',
	change: ({end}, by) => (end ? `Schluss um ${end} Uhr` : `${by}\u00a0dB leiser`),
	copied: 'Kopiert.',
	application: ({event, result, name, link, areaName, dayName}) => [
		'Lärmschutz: Angaben zur Beschallung (Schätzung)',
		`Ort: ${name}`,
		`Musik: ${dayName}, ${event.start} bis ${event.end} Uhr`,
		`Lautstärke: ${event.level} dB(A) in ${event.measuredAt} m Abstand, Zuschlag für Musik ${event.musicPenalty} dB`,
		`Gebiet: ${areaName}`,
		result.park && `Fläche: öffentliche Grünanlage${result.park.name ? `, ${result.park.name}` : ''}`,
		result.nearest && `Nächste Wohnbebauung: ${de.metres(result.nearest.distance)}${result.nearest.address ? ` (${result.nearest.address})` : ''}, dort rechnerisch ${de.decibels(result.nearest.level)}`,
		`Einstufung nach VeranstLärmVO: ${result.zone > 2 ? 'über den Richtwerten für störende Veranstaltungen' : Object.values(de.zones).reverse()[result.zone][0]}`,
		`Betroffene im Umkreis von 500 m: ${Object.entries(de.zones).map(([zone, [label]]) => `${label} ${de.people(...affected(result, zone))}`).join(', ')}`,
		`Berechnet mit ${link}`
	]
};

const en = {
	...common('en-GB'),
	hour: h => `${String(h).padStart(2, '0')}:00`,
	people: (n, beyond) => (n < 1 ? '0' : beyond ? `over ${en.format(n)}` : n < 10 ? 'fewer than 10' : en.format(n)),
	about: (n, beyond) => (beyond ? `more than ${en.format(n)}` : n < 10 ? en.people(n) : `about ${en.format(n)}`),
	zones: {
		tooLoud: ['too loud', 'even with a permit'],
		disturbing: ['disturbing', 'with a permit, up to 18 days a year'],
		slightlyDisturbing: ['slightly disturbing', 'with a permit, up to 60 days a year'],
		notDisturbing: ['not disturbing', 'no permit needed']
	},
	stage: 'Stage',
	loading: 'Loading homes and residents …',
	searching: 'Searching …',
	several: 'Several matches. Which address do you mean?',
	noNumber: 'Please add a house number, for example “Bernauer Straße 63”.',
	notFound: 'Not found. Check the spelling or try a number nearby.',
	offline: 'Berlin’s geodata service is not responding. Please try again in a few minutes.',
	pointOnMap: 'Point on the map',
	mapLabel: name => `Map: ${name}`,
	level: l => (l < 70 ? 'background music, you can talk normally' : l < 80 ? 'dinner music' : l < 90 ? 'small party, people talk loudly' : l < 97 ? 'dance floor' : 'club or concert'),

	empty: ['There are no homes here.', 'The nearest one is more than 500 m away. At that distance, the weather decides how much arrives.'],
	inside: ['There is a building right here.', 'Drag the stage to an open space.'],
	closed: ['This isn’t possible on Tempelhofer Feld.', 'Grün Berlin GmbH runs the former airfield. You can’t hold your own party there, only events it has approved beforehand. Please choose another place.'],
	inPark: 'This is a public park. You also need permission for it, usually from the district’s parks office (Straßen- und Grünflächenamt).',
	notInPark: 'You also need permission to use the place itself: usually from the district’s roads office (Straßen- und Grünflächenamt) for streets and squares, from the owner on private land.',
	headline: [
		() => 'This counts as not disturbing.',
		() => 'This counts as slightly disturbing.',
		({zones, beyond}) => (zones[2].residents < 1 ? 'This counts as disturbing.' : `${sentence(en.about(zones[2].residents, beyond[2]))} people live in the disturbing zone.`),
		({zones, beyond}) => (zones[3].residents < 1 ? 'This is too loud.' : `This is too loud for ${en.about(zones[3].residents, beyond[3])} people.`)
	],
	advice: [
		() => 'You usually don’t need a noise permit for this.',
		() => 'You need a permit from the environmental office of the district.',
		() => 'You need a permit from the environmental office of the district. It can be granted for no more than 18 days a year per location.',
		({excess}) => `Not even a permit covers this. Turn the system down by ${Math.ceil(excess)}\u00a0dB or find another place.`
	],
	nearest: ({distance, level, address}) => `The nearest home is ${en.metres(distance)} away${address ? ` (${address})` : ''}. About ${en.decibels(level)} arrive there.`,
	asPlanned: 'as planned',
	change: ({end}, by) => (end ? `end at ${en.hour(end)}` : `${by}\u00a0dB quieter`),
	copied: 'Copied.',
	application: ({event, result, name, link, areaName, dayName}) => [
		'Noise: details of the sound system (estimate)',
		`Location: ${name}`,
		`Music: ${dayName}, ${en.hour(event.start)} to ${en.hour(event.end)}`,
		`Level: ${event.level} dB(A) at ${event.measuredAt} m, music penalty ${event.musicPenalty} dB`,
		`Area: ${areaName}`,
		result.park && `Site: public green space${result.park.name ? `, ${result.park.name}` : ''}`,
		result.nearest && `Nearest home: ${en.metres(result.nearest.distance)}${result.nearest.address ? ` (${result.nearest.address})` : ''}, calculated level there ${en.decibels(result.nearest.level)}`,
		`Category under VeranstLärmVO: ${result.zone > 2 ? 'above the limits for disturbing events' : Object.values(en.zones).reverse()[result.zone][0]}`,
		`People affected within 500 m: ${Object.entries(en.zones).map(([zone, [label]]) => `${label} ${en.people(...affected(result, zone))}`).join(', ')}`,
		`Calculated with ${link}`
	],

	page: {
		title: 'Who can hear it?',
		intro: 'The noise calculator for events in Berlin. Put your stage on the map to see how many people hear your music, where it gets too loud and whether you need a permit.',
		where: 'Where is the sound system?',
		addressExample: 'Street and number',
		search: 'Search',
		closer: 'Zoom in',
		wider: 'Zoom out',
		mapHelp: 'Tap the map or drag the stage. The arrow keys move it by 5 metres, with Shift by 25 metres.',
		level: 'Sound level',
		measuredAt: 'Measured at',
		day: 'Day',
		workingDay: 'Mon to Sat',
		sunday: 'Sun, holiday',
		start: 'Music from',
		end: 'Ends at',
		area: 'Type of area the homes are in',
		fromPlan: 'from the land-use plan',
		purely: 'Purely residential',
		general: 'General residential',
		mixed: 'Mixed use',
		commercial: 'Commercial',
		penalty: 'Music penalty',
		penalty0: '0 dB, just background noise',
		penalty3: '3 dB, tune recognisable',
		penalty6: '6 dB, words easy to understand',
		zones: 'Who lives where?',
		zonesCaption: 'Within 500 m, residents in 2025, estimated and rounded',
		zone: 'At the home',
		homes: 'Buildings',
		people: 'People',
		copy: 'Copy details for the application',
		compare: 'What helps most?',
		compareIntro: 'This many people live where it counts as disturbing or too loud:',
		places: 'The same party in eight places',
		placesIntro: '90&nbsp;dB(A) at 10&nbsp;m, Monday to Saturday from 4 to 10&nbsp;pm. This many people live where that counts as disturbing or too loud. Tap a place to open it on the map.',
		method: 'How it is calculated',
		methodSteps: `<li>Sound spreads freely. Twice the distance means 6 dB less.</li>
<li>For every residential building within 500 m, the distance from the stage to the nearest wall counts.</li>
<li>The level is rated under Berlin’s event noise ordinance: averaged over 16 hours, with penalties for music and for sensitive hours. After 10&nbsp;pm the loudest hour counts.</li>
<li>Berlin publishes the number of residents per block. They are spread over the block’s homes by footprint times storeys.</li>`,
		limits: 'What it can’t do',
		limitsText: 'It knows no buildings that shield the sound, no wind and no bass. In dense areas fewer people are likely to hear the music than shown, with a tailwind more. The land-use plan is coarse, the environmental office of the district has the last word. The result helps you choose a place. It doesn’t replace an acoustic report or legal advice.',
		data: 'Open data',
		ordinance: 'Event noise ordinance (in German)',
		footer: 'Made by <a href="https://www.akari-events.de/en/">Akari Events</a>, Berlin. <a href="https://github.com/akarievents/berlin-event-noise/tree/main/rechner">Source code</a> under the MIT License, text and graphics under CC BY 4.0. More in the guide <a href="https://www.akari-events.de/en/laerm-abstand-berechnen/">How far away do neighbours need to be?</a> <a href="https://www.akari-events.de/impressum/">Imprint</a>, <a href="https://www.akari-events.de/datenschutzerklaerung/">Privacy</a>. The map loads your location directly from the State of Berlin’s geodata service.'
	}
};

/** On our website the page sits in a shadow root, so its styles and those of the website don't mix. */
export const root = document.querySelector('#wer-hoert-mit')?.shadowRoot ?? document;

export const language = (new URLSearchParams(location.search).get('lang') ?? document.documentElement.lang).startsWith('en') ? 'en' : 'de';
export const t = {de, en}[language];

export function translatePage() {
	if (language === 'de') { return; }
	for (const element of root.querySelectorAll('[data-t]')) { element.innerHTML = en.page[element.dataset.t]; }
	for (const attribute of ['placeholder', 'aria-label']) {
		for (const element of root.querySelectorAll(`[data-t-${attribute}]`)) { element.setAttribute(attribute, en.page[element.getAttribute(`data-t-${attribute}`)]); }
	}
	if (root !== document) { return; }
	document.documentElement.lang = 'en';
	document.title = 'Who can hear it? Noise calculator for events in Berlin';
	document.querySelector('link[rel=canonical]').href = 'https://www.akari-events.de/en/wer-hoert-mit/';
	Object.assign(document.querySelector('#language'), {href: './', lang: 'de', hreflang: 'de', textContent: 'Deutsch'});
}
