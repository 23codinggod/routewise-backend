export function containsPattern(text) {
  // % and _ are wildcards in ILIKE, so a search for them has to be escaped.
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}
