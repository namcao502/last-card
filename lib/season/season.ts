// Seasonal looks: picked by hand, or read from the date on "auto". Ported from the Workday app.

export type Season =
  'spring' | 'summer' | 'autumn' | 'winter' | 'christmas' | 'tet' | 'midautumn' | 'rain'; // rain: by hand only

export const SEASONS: readonly Season[] = [
  'spring', 'summer', 'autumn', 'winter', 'christmas', 'tet', 'midautumn', 'rain',
];

const MILLISECONDS_PER_DAY = 86_400_000;

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

const LAST_CHRISTMAS_DAY = 26;

// Mung 1 Tet (UTC+7, Ho Ngoc Duc's algorithm); differs from the Chinese new year in some years (2030).
const TET_DAYS: readonly string[] = [
  '2024-02-10',
  '2025-01-29',
  '2026-02-17',
  '2027-02-06',
  '2028-01-26',
  '2029-02-13',
  '2030-02-02',
  '2031-01-23',
  '2032-02-11',
  '2033-01-31',
  '2034-02-19',
  '2035-02-08',
  '2036-01-28',
  '2037-02-15',
  '2038-02-04',
  '2039-01-24',
  '2040-02-12',
  '2041-02-01',
  '2042-01-22',
  '2043-02-10',
  '2044-01-30',
  '2045-02-17',
  '2046-02-06',
  '2047-01-26',
  '2048-02-14',
  '2049-02-02',
  '2050-01-23',
  '2051-02-11',
  '2052-02-01',
  '2053-02-18',
  '2054-02-08',
  '2055-01-28',
  '2056-02-15',
  '2057-02-04',
  '2058-01-24',
  '2059-02-12',
  '2060-02-02',
]

// Ram thang 8 (15th of the 8th lunar month), same algorithm and time zone as TET_DAYS.
// prettier-ignore
const MID_AUTUMN_DAYS: readonly string[] = [
  '2024-09-17', '2025-10-06', '2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12',
  '2031-10-01', '2032-09-19', '2033-09-08', '2034-09-26', '2035-09-16', '2036-10-04', '2037-09-24',
  '2038-09-13', '2039-10-02', '2040-09-20', '2041-09-09', '2042-09-28', '2043-09-17', '2044-10-05',
  '2045-09-25', '2046-09-15', '2047-10-04', '2048-09-22', '2049-09-11', '2050-09-30', '2051-09-19',
  '2052-09-07', '2053-09-26', '2054-09-16', '2055-10-05', '2056-09-24', '2057-09-13', '2058-10-02',
  '2059-09-21', '2060-09-09',
]

// The lanterns are out for the week around the full moon.
const MID_AUTUMN_DAYS_BEFORE = 4
const MID_AUTUMN_DAYS_AFTER = 2

// Tet decorations go up around 23 thang Chap and come down after mung 10.
const TET_DAYS_BEFORE = 7
const TET_DAYS_AFTER = 9

function dayInYear(days: readonly string[], year: number): string | null {
  return days.find((day) => day.startsWith(`${String(year)}-`)) ?? null
}

export function tetDate(year: number): string | null {
  return dayInYear(TET_DAYS, year)
}

export function midAutumnDate(year: number): string | null {
  return dayInYear(MID_AUTUMN_DAYS, year)
}

// True when the date is within [day - before, day + after] of that year's festival day.
function isAround(day: string | null, date: string, before: number, after: number): boolean {
  return day !== null && date >= addDays(day, -before) && date <= addDays(day, after)
}

// Northern-hemisphere months; Christmas, Tet and Mid-Autumn windows take priority over them.
export function seasonForDate(date: string): Season {
  const year = Number(date.slice(0, 4))
  if (isAround(tetDate(year), date, TET_DAYS_BEFORE, TET_DAYS_AFTER)) {
    return 'tet'
  }
  if (isAround(midAutumnDate(year), date, MID_AUTUMN_DAYS_BEFORE, MID_AUTUMN_DAYS_AFTER)) {
    return 'midautumn'
  }
  const month = Number(date.slice(5, 7))
  const day = Number(date.slice(8, 10))
  if (month === 12) {
    return day <= LAST_CHRISTMAS_DAY ? 'christmas' : 'winter'
  }
  if (month <= 2) {
    return 'winter'
  }
  if (month <= 5) {
    return 'spring'
  }
  return month <= 8 ? 'summer' : 'autumn'
}
