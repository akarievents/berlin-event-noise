"""Minimum distance between an open-air sound system and the nearest home in Berlin.

Free-field propagation (minus 6 dB per doubling of distance) combined with the limits of
Berlin's event noise ordinance (VeranstLaermVO, sections 6, 9, 10, 11; as of 26 Dec 2026).
Run:  python generate.py  ->  berlin_event_noise_distances.csv
"""
import csv, math

# (day, night) limits in dB(A) for: not disturbing, slightly disturbing, disturbing
LIMITS = {
    "purely residential": [(50, 35), (55, 40), (70, 55)],
    "general residential": [(55, 40), (60, 45), (70, 55)],
    "mixed use": [(60, 45), (65, 50), (70, 55)],
    "commercial": [(65, 50), (70, 55), (70, 55)],
    "hospital or care home": [(45, 35), (50, 40), (70, 55)],
}
CATEGORY = ["not disturbing (sec. 9)", "slightly disturbing (sec. 10)", "disturbing (sec. 11)"]
SENSITIVE = {"working day": [(6, 7), (20, 22)], "Sunday or holiday": [(6, 9), (13, 15), (20, 22)]}
SENSITIVE_AREAS = {"purely residential", "general residential", "hospital or care home"}


def allowed_level(area, cat, day, start, end, music_penalty=3):
    """Highest average level in dB(A) at the home that still meets the limits."""
    day_limit, night_limit = LIMITS[area][cat]
    surcharge = cat < 2 and area in SENSITIVE_AREAS  # no 6 dB surcharge for 'disturbing' events
    energy = sum(10 ** 0.6 if surcharge and any(a <= h < b for a, b in SENSITIVE[day]) else 1
                 for h in range(start, min(end, 22)))
    by_day = day_limit - 10 * math.log10(energy / 16) - music_penalty if energy else math.inf
    by_night = night_limit - music_penalty if end > 22 else math.inf  # loudest full hour
    return min(by_day, by_night), "night" if by_night < by_day else "day"


def min_distance(level, measured_at, allowed):
    return measured_at * 10 ** ((level - allowed) / 20)


if __name__ == "__main__":
    with open("berlin_event_noise_distances.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["area", "category", "day", "start_hour", "end_hour", "level_dBA_at_10m",
                    "music_penalty_dB", "max_level_at_home_dBA", "deciding_period", "min_distance_m"])
        for area in LIMITS:
            for cat in range(3):
                for day in SENSITIVE:
                    for start, end in ((10, 18), (14, 20), (16, 22), (18, 22), (16, 23), (18, 24)):
                        for pen in (3, 6):
                            allowed, period = allowed_level(area, cat, day, start, end, pen)
                            for level in range(70, 106, 5):
                                w.writerow([area, CATEGORY[cat], day, start, end, level, pen,
                                            round(allowed, 1), period,
                                            round(min_distance(level, 10, allowed), 1)])
