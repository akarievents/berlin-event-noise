// Compares distance.js with every row of the published table. Run: node test.mjs
import { readFileSync } from 'node:fs';
import { allowedLevel, minDistance, CATEGORIES } from './distance.js';

const [, ...rows] = readFileSync(new URL('berlin_event_noise_distances.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
let wrong = 0;
for (const row of rows) {
  const [area, category, day, start, end, level, musicPenalty, allowed, period, distance] = row.split(',');
  const a = allowedLevel({ area, category: CATEGORIES.indexOf(category), day, start: +start, end: +end, musicPenalty: +musicPenalty });
  const d = minDistance(+level, 10, a.level);
  if (Math.abs(a.level - allowed) > 0.051 || Math.abs(d - distance) > 0.051 || a.period !== period) { wrong++; console.log(row, a, d); }
}
console.log(`${rows.length} rows, ${wrong} differences`);
process.exit(wrong ? 1 : 0);
