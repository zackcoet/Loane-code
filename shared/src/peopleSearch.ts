/**
 * Forgiving people search: "ella", "petrick", "ella petrick",
 * "@ellapetrick" and "ela petrik" should all find Ella Petrick.
 *
 * A plain username prefix match fails all but the first of those. People
 * search for a friend the way they say her name, half-remember the
 * spelling, and almost never know her exact handle.
 *
 * Runs on the phone over her campus's students. A campus is small
 * enough for that, and it keeps search off a third-party service and
 * stores nothing new about anyone.
 *
 * Scoring, per word she typed, against every word of the name and the
 * username: exact beats starts-with beats contains beats a near miss.
 * Every word she typed has to land somewhere, so "ella smith" does not
 * return every Ella.
 */

export interface SearchablePerson {
  username: string;
  displayName: string;
}

/** Lowercase, no accents, no @, punctuation turned into spaces. */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Edits allowed for a word of this length. Short words get none: one
 * wrong letter in "amy" is a different name, and fuzzy two-letter
 * matches flood the list.
 */
function typoBudget(length: number): number {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}

/**
 * Edit distance counting a swap of two neighbouring letters as one edit
 * ("ellla", "elal" for "ella"), which is how thumbs actually mistype.
 */
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i += 1) d[i]![0] = i;
  for (let j = 0; j < cols; j += 1) d[0]![j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

/** How well one typed word matches one word of a name. 0 means no match. */
function wordScore(typed: string, word: string): number {
  if (word === typed) return 1;
  if (word.startsWith(typed)) return 0.9;
  if (typed.length >= 3 && word.includes(typed)) return 0.7;

  const budget = typoBudget(typed.length);
  if (budget === 0) return 0;
  // Against the whole word, and against its start, so a misspelt
  // half-typed name ("petri" → "petrick", "ptric") still counts.
  const distance = Math.min(
    editDistance(typed, word),
    editDistance(typed, word.slice(0, typed.length)),
    editDistance(typed, word.slice(0, typed.length + 1)),
  );
  return distance <= budget ? 0.6 - 0.1 * distance : 0;
}

/**
 * 0 when she is not a match; otherwise higher is better, at most 1.
 */
export function personMatchScore(query: string, person: SearchablePerson): number {
  const q = normalizeForSearch(query);
  if (q.length < 2) return 0;

  const username = normalizeForSearch(person.username).replace(/ /g, '');
  const nameWords = normalizeForSearch(person.displayName).split(' ').filter(Boolean);
  const words = [username, ...nameWords, nameWords.join('')];

  // Typed as one run, "ellapetrick" or "@ellapetrickcloset".
  const joined = q.replace(/ /g, '');
  const whole = Math.max(wordScore(joined, username), wordScore(joined, nameWords.join('')));

  let total = 0;
  const typedWords = q.split(' ');
  for (const typed of typedWords) {
    const best = Math.max(...words.map((w) => wordScore(typed, w)));
    if (best === 0) return whole;
    total += best;
  }
  return Math.max(whole, total / typedWords.length);
}

/** The matches for `query`, best first. Ties keep the order given. */
export function searchPeople<T extends SearchablePerson>(
  query: string,
  people: readonly T[],
  limit = 30,
): T[] {
  return people
    .map((person, index) => ({ person, index, score: personMatchScore(query, person) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((row) => row.person);
}
