import { withReadingNotes, type ReadingData, type StudentExerciseCard } from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). Relevant library
 * sections were read before its notes were written. DOI metadata was checked against Crossref on
 * 11 December 2026; the two DOI-less papers were checked against their official USENIX records. */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at one source from inside its own panel: this Further reading
 * entry, under the short name the card's link shows, with the sentence that closes its note. */
export const CARD_SOURCE = {
  doi: '10.1109/sfcs.1995.492461',
  short: 'Chor et al. (1995)',
  why: 'Use the paper’s single-server view and non-collusion condition to interpret the uniform, biased-randomness and colluding-server games.',
} as const;

const record = READING_LIST.find((entry) => entry.doi === CARD_SOURCE.doi);
if (!record) throw new Error(`The Challenge cites ${CARD_SOURCE.doi}, which is not in src/reading.json.`);

const CARD_READING: ReadingData = {
  papers: {
    chor: {
      doi: CARD_SOURCE.doi,
      cite: record.citation.replace(/\.$/, ''),
      short: CARD_SOURCE.short,
      library: record.catalogId,
      checkedUtc: record.checkedUtc,
    },
  },
  exhibits: { challenge: [{ paper: 'chor', why: CARD_SOURCE.why }] },
  labels: {},
};

export function withReading(id: 'challenge', card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(CARD_READING, id, card);
}
