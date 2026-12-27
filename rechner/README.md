# Wer hört mit?

Lärm-Rechner für Veranstaltungen in Berlin, gebaut mit offenen Daten des Landes.

**[Rechner öffnen](https://www.akari-events.de/wer-hoert-mit/)** · [English version](https://www.akari-events.de/en/wer-hoert-mit/) · [Fassung aus diesem Ordner](https://akarievents.github.io/berlin-event-noise/rechner/)

Du setzt eine Bühne auf die Karte und gibst an, wann und wie laut gespielt wird. Der Rechner zeigt:

- wie viele Menschen in welcher Zone wohnen: nicht störend, wenig störend, störend oder zu laut nach der Berliner Veranstaltungslärm-Verordnung
- ob du eine Genehmigung brauchst, und ob der Platz in einer öffentlichen Grünanlage liegt
- was am meisten hilft: leiser drehen oder früher aufhören
- was dieselbe Party an acht Berliner Orten bedeutet: Am Boxhagener Platz wohnen rund 15.000 Menschen in der störenden Zone, am Alexanderplatz 55, in der Hasenheide niemand
- die Angaben für den Antrag beim Umwelt- und Naturschutzamt, zum Kopieren

## Daten

Alles kommt beim Öffnen direkt aus dem Geodatendienst des Landes Berlin. Es gibt keinen eigenen Server, keine Cookies und keinen Zugangsschlüssel.

| Datensatz | Wofür | Lizenz |
|---|---|---|
| [ALKIS Berlin Gebäude](https://daten.berlin.de/datensaetze/alkis-berlin-gebaude-wfs-728b368a) | Lage, Nutzung und Geschosse der Wohnhäuser | dl-de/zero-2-0 |
| [Einwohnerdichte 2025 (Umweltatlas)](https://daten.berlin.de/datensaetze/einwohnerdichte-2025-umweltatlas-wfs-b2654f6b) | Einwohner je Häuserblock | CC BY 3.0 DE, Amt für Statistik Berlin-Brandenburg |
| [Flächennutzungsplan, aktuelle Arbeitskarte](https://daten.berlin.de/datensaetze/fnp-flachennutzungsplan-berlin-aktuelle-arbeitskarte-wfs-21d4b29c) | Art des Gebiets | dl-de/zero-2-0 |
| [Grünanlagenbestand Berlin](https://daten.berlin.de/datensaetze/grunanlagenbestand-berlin-einschliesslich-der-offentlichen-spielplatze-wfs-737fd0a4) | ob der Platz in einer öffentlichen Grünanlage liegt | dl-de/zero-2-0 |
| [Adressen Berlin](https://daten.berlin.de/datensaetze/adressen-berlin-wfs-634ab8ba) | Adresssuche | dl-de/zero-2-0 |
| [Karte von Berlin 1:5000 (K5)](https://daten.berlin.de/datensaetze/karte-von-berlin-1-5000-k5-sw-ausgabe-wms-ae016419) | Hintergrund | dl-de/zero-2-0 |

## Methode

1. **Abstand.** Für jedes Wohnhaus im Umkreis von 500 m zählt der Abstand von der Bühne bis zur nächsten Außenwand.
2. **Pegel am Haus.** Der Schall breitet sich frei aus, doppelter Abstand bringt 6 dB weniger.
3. **Bewertung.** Am Tag wird über 16 Stunden gemittelt, mit Zuschlag für Musik und für empfindliche Zeiten. Nach 22 Uhr zählt die lauteste volle Stunde. Die Richtwerte stehen in den §§ 6 bis 11 der [Veranstaltungslärm-Verordnung](https://gesetze.berlin.de/perma?a=FVeranstGerImSchV_BE), gerechnet wird mit [`distance.js`](../distance.js).
4. **Gebiet.** Wohnbauflächen gelten als allgemeines Wohngebiet, gemischte Bauflächen als Mischgebiet, gewerbliche als Gewerbegebiet. Alles andere wird zur Sicherheit wie ein Wohngebiet behandelt. Krankenhäuser und Pflegeheime haben eigene Richtwerte.
5. **Menschen.** Berlin veröffentlicht die Einwohnerzahl je Block. Sie wird auf die Wohnhäuser des Blocks verteilt, nach Grundfläche mal Geschosszahl. Zeigt das Kataster in einem Block kein Wohnhaus, obwohl dort mindestens 10 Menschen gemeldet sind, zählen seine übrigen Gebäude. Das betrifft zum Beispiel den ehemaligen Flughafen Tempelhof mit 828 gemeldeten Menschen.
6. **Platz.** In einer öffentlichen Grünanlage weist der Rechner darauf hin, dass du dafür eine eigene Erlaubnis brauchst. Auf dem Tempelhofer Feld gibt er kein Ergebnis aus: Dort sind nur Veranstaltungen möglich, die die Grün Berlin GmbH genehmigt hat.

## Grenzen

Die Rechnung kennt keine Häuser, die den Schall abschirmen, keinen Wind, keine Reflexionen und keinen Bass. In dichten Vierteln hören deshalb eher weniger Menschen mit als angezeigt, bei Rückenwind mehr. Die Einwohnerzahl je Haus ist geschätzt. Verbindlich stuft das Umwelt- und Naturschutzamt ein. Der Rechner ersetzt kein Gutachten und keine Rechtsberatung.

## Barrierefreiheit

- Die Bühne lässt sich mit den Pfeiltasten bewegen oder über eine Adresse setzen.
- Jedes Ergebnis steht auch als Text und in einer Tabelle.
- Die Farben der Zonen werden von hell nach dunkel stärker und bleiben ohne Farbsehen unterscheidbar.
- Die Seite funktioniert ab 320 px Breite, auf Deutsch und Englisch.

## Aufbau

Reines HTML, CSS und JavaScript, ohne Bibliothek und ohne Build-Schritt.

| Datei | Inhalt |
|---|---|
| `model.js` | die Rechnung, ohne Seite und ohne Netz |
| `berlin.js` | Abruf der offenen Daten |
| `app.js` | Karte und Bedienung |
| `texts.js` | alle Texte, Deutsch und Englisch |
| `examples.js` | die acht Beispielorte mit ihren Ergebnissen, Stand 27.12.2026 |
| `test.mjs` | Prüfung der Rechnung an einem erfundenen Viertel |

```sh
node rechner/test.mjs         # prüft die Rechnung
python3 -m http.server 8000   # im Hauptordner, dann http://localhost:8000/rechner/
```

Andere Städte: `berlin.js` durch eine Datei ersetzen, die Häuser, Einwohner und Gebiete im selben Format liefert, und in `distance.js` die Richtwerte des Landes eintragen.

## Einsatz von KI

Code und Texte sind mit Claude entstanden, einer KI von Anthropic. Der Rechner selbst nutzt keine KI. Er rechnet nur mit den Formeln oben.

## Lizenz

Code: [MIT](../LICENSE). Texte und Grafiken: CC BY 4.0, Akari Events, Berlin.
