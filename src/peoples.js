// Written names of peoples. `data/peoples.json` holds one group per people in the order of NGWU YOH's table; a name
// stands in a group only with a source and a place in it, the others are listed under `wanted`.

export const COLUMNS = /** @type {const} */ (['old', 'person', 'guangxi', 'sound', 'self'])
/** @typedef {typeof COLUMNS[number]} Column */
/** @typedef {[source: string, at: string]} Citation */
/** `unsure` marks a name whose people the source leaves open. */
/** @typedef {{ text: string, sources: Citation[], note?: { zh: string, en: string }, unsure?: boolean }} PeopleName */
/** @typedef {{ text: string, sound: string, source: Citation }} PeopleReading */
/** `now` holds the present names of the people; without a name the question is open among scholars. Absent: no source found. */
/** @typedef {{ id: number, now?: { names: string[], sources: Citation[] }, readings?: PeopleReading[] } & Partial<Record<Column, PeopleName[]>>} PeopleGroup */
/** @typedef {'cited' | 'gap' | 'part' | 'place' | 'leaf'} Lack */
/** @typedef {{ group: number, column: Column, text: string, why?: Lack }} WantedName */
/** @typedef {{ id: string, short: string, label: string, url?: string }} PeopleSource */
/** `records` maps a structure without a code point to its entry in the Rare Character Compendium. */
/** @typedef {{ sources: PeopleSource[], records: Record<string, number>, groups: PeopleGroup[], wanted: WantedName[] }} PeopleDataset */

/** The characters of a name; one without a code point is written as its structure. @param {string} text */
export const signsOf = text => text.match(/[⿰⿱⿸]..|./gu) ?? []

/** @param {PeopleGroup} group */
export const namesOf = group => COLUMNS.flatMap(column => group[column] ?? [])

/** The structures without a code point, which are shown as drawings. @param {PeopleDataset} data */
export const drawnSigns = data => [...new Set([...data.groups.flatMap(namesOf), ...data.wanted]
  .flatMap(({ text }) => signsOf(text)).filter(sign => [...sign].length > 1))].sort()
