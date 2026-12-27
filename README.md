# Berlin event noise

How far does an open-air sound system have to be from the nearest home to stay within Berlin's event noise limits? This repository holds the table, the script that produces it and a JavaScript module with the same method.

- `berlin_event_noise_distances.csv`: 2,880 combinations of area, category, day, music hours, sound level and music penalty
- `generate.py`: produces the table, Python 3, no dependencies
- `distance.js`: the same calculation for the browser and Node.js
- `test.mjs`: compares the module with every row of the table
- `index.html`: project page with a small demo
- [`rechner/`](rechner): [map that counts the people living in each noise zone](https://akarievents.github.io/berlin-event-noise/rechner/?lang=en), built on Berlin's open geodata, in German and English

```sh
python3 generate.py   # writes the table
node test.mjs         # 2880 rows, 0 differences
node rechner/test.mjs # checks the map's calculation
```

## Method

1. Free-field propagation from a point source: minus 20·log10(d/10 m).
2. Day rating (6 am to 10 pm): averaged over 16 hours, plus 3 or 6 dB for recognisable music (TA Lärm, A.2.5.2), plus 6 dB in sensitive hours (section 6). The 6 dB do not apply to "disturbing" events (section 11 (4)).
3. Night rating (10 pm to 6 am): loudest full hour.
4. The stricter of the two gives the distance.

## Limits

Clear line of sight, no wind, no reflections, no screening, no ground effect. Beyond about 500 m the weather matters more than the distance. Short peaks (sections 9 to 11, paragraph 2) and low-frequency noise (section 8) are not covered. This is an estimate, not legal advice.

## Sources

- [VeranstLärmVO](https://gesetze.berlin.de/perma?a=FVeranstGerImSchV_BE), version in force on 26 December 2026
- TA Lärm of 26 August 1998, last amended 1 June 2017

## Related

- [Calculator with address search and map](https://akari-events.de/en/laerm-abstand-berechnen/)
- [Dataset on Zenodo](https://doi.org/10.5281/zenodo.25664274)

## Licence

Data: [CC BY 4.0](LICENSE-DATA). Code: [MIT](LICENSE). Created by Akari Events, Berlin.
