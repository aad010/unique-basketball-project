// NBA seasons run Oct–June, labeled by their starting year (e.g. "2025-26").
export function seasonLabelForDate(d) {
  const startYear = d.getUTCMonth() >= 9 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

// 1970 is the first year with a full, reliable season of real ESPN box-score
// data. Coverage before that (and even a few isolated years after, e.g. 1990)
// is spotty rather than a clean cutoff — 1970 is a practical starting point,
// not a guarantee every season past it has complete data.
export const EARLIEST_SEASON_YEAR = 1970;

export function allSeasons() {
  const current = seasonLabelForDate(new Date());
  const startYear = parseInt(current.slice(0, 4), 10);
  const count = startYear - EARLIEST_SEASON_YEAR + 1;
  return Array.from({ length: count }, (_, i) => {
    const y = startYear - i;
    return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
  });
}
