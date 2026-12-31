/** Lowercase, no accents or punctuation, single spaces: "J.T. Realmuto" and "Magalhães" compare cleanly. */
export function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/[.'’`]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .toLowerCase();
}

const person = (name: string) => plain(name).replace(/ (jr|sr|ii|iii|iv|v)$/, '');

/**
 * Find a person by name. A full match wins; otherwise the same last name with a shortened
 * first name ("M. Arnaldi", "Mitch" for "Mitchell"), but only when one person fits.
 */
export function findPerson<T>(name: string, people: T[], nameOf: (p: T) => string): T | null {
  const wanted = person(name);
  const exact = people.filter((p) => person(nameOf(p)) === wanted);
  if (exact.length > 0) return exact.length === 1 ? exact[0]! : null;
  const words = wanted.split(' ');
  if (words.length < 2) return null;
  const close = people.filter((p) => {
    const other = person(nameOf(p)).split(' ');
    return other.length > 1 && other.at(-1) === words.at(-1) && (other[0]!.startsWith(words[0]!) || words[0]!.startsWith(other[0]!));
  });
  return close.length === 1 ? close[0]! : null;
}

/** Whole words only: "iowa" is in "ohio state at iowa" but not in "iowan". */
export const hasWords = (text: string, words: string): boolean => words !== '' && ` ${text} `.includes(` ${words} `);
