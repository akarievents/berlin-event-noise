// Minimum distance between an open-air sound system and the nearest home in Berlin.
// Same method as generate.py. Limits: VeranstLärmVO, sections 6, 9, 10 and 11, as of 26 Dec 2026.

// [day, night] in dB(A) for: not disturbing, slightly disturbing, disturbing
export const LIMITS = {
  'purely residential': [[50, 35], [55, 40], [70, 55]],
  'general residential': [[55, 40], [60, 45], [70, 55]],
  'mixed use': [[60, 45], [65, 50], [70, 55]],
  'commercial': [[65, 50], [70, 55], [70, 55]],
  'hospital or care home': [[45, 35], [50, 40], [70, 55]],
};
export const CATEGORIES = ['not disturbing (sec. 9)', 'slightly disturbing (sec. 10)', 'disturbing (sec. 11)'];
export const SENSITIVE_HOURS = { 'working day': [[6, 7], [20, 22]], 'Sunday or holiday': [[6, 9], [13, 15], [20, 22]] };
const SENSITIVE_AREAS = ['purely residential', 'general residential', 'hospital or care home'];

/** Highest average level in dB(A) at the home that still meets the limits. */
export function allowedLevel({ area, category = 0, day = 'working day', start, end, musicPenalty = 3 }) {
  const [dayLimit, nightLimit] = LIMITS[area][category];
  const surcharge = category < 2 && SENSITIVE_AREAS.includes(area);
  let energy = 0;
  for (let hour = start; hour < Math.min(end, 22); hour++) {
    const sensitive = SENSITIVE_HOURS[day].some(([from, to]) => hour >= from && hour < to);
    energy += surcharge && sensitive ? 10 ** 0.6 : 1;
  }
  const byDay = energy ? dayLimit - 10 * Math.log10(energy / 16) - musicPenalty : Infinity;
  const byNight = end > 22 ? nightLimit - musicPenalty : Infinity; // loudest full hour
  return { level: Math.min(byDay, byNight), period: byNight < byDay ? 'night' : 'day' };
}

/** Distance in metres at which `level`, measured at `measuredAt` metres, drops to `allowed`. */
export const minDistance = (level, measuredAt, allowed) => measuredAt * 10 ** ((level - allowed) / 20);
