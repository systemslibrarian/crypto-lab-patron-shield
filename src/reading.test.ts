import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARD_SOURCE, READING_LIST } from './reading';

const sourceText = [readFileSync('index.html', 'utf8'), readFileSync('src/student-challenge.ts', 'utf8')].join('\n');
const page = readFileSync('index.html', 'utf8');
const readme = readFileSync('README.md', 'utf8');
const worksheet = readFileSync('docs/attack-challenge.md', 'utf8');

/** The parts of the lab the notes name, with the element id of each on the page. */
const EXHIBIT_IDS: Readonly<Record<string, string>> = {
  'Two-server PIR construction': 'hero',
  'Collusion attack': 'collusion-attack',
  'Deployment boundaries': 'comparison',
  Challenge: 'challenge',
};

describe('Further reading data', () => {
  it('pins the reviewed DOI and official-source set in rendered order', () => {
    expect(READING_LIST.flatMap((entry) => (entry.doi ? [entry.doi] : []))).toEqual([
      '10.1109/sfcs.1995.492461',
      '10.1109/sp.2007.23',
      '10.1109/sp54263.2024.00095',
      '10.1109/focs.2004.44',
      '10.1109/jproc.2026.3716615',
    ]);
    expect(READING_LIST.flatMap((entry) => (entry.officialSource ? [entry.officialSource] : []))).toEqual([
      'https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information',
      'https://www.usenix.org/conference/usenixsecurity21/presentation/kogan',
    ]);
    const markup = page.slice(
      page.indexOf('<!-- BEGIN GENERATED FURTHER READING -->'),
      page.indexOf('<!-- END GENERATED FURTHER READING -->'),
    );
    let previous = -1;
    for (const entry of READING_LIST) {
      const marker = entry.doi ? `doi:${entry.doi}` : entry.officialSource!;
      const offset = markup.indexOf(marker);
      expect(offset).toBeGreaterThan(previous);
      previous = offset;
    }
  });

  it('maps every note to a real exhibit and keeps Challenge notes free of decimal fractions', () => {
    const named = new Set<string>();
    for (const entry of READING_LIST) {
      for (const label of entry.label.split(', ')) {
        named.add(label);
        expect(entry.note).toContain(`${label}: `);
        const id = EXHIBIT_IDS[label]!;
        expect(sourceText).toContain(id === 'challenge' ? "panel.id = 'challenge'" : `id=\"${id}\"`);
      }
    }
    expect([...named].sort()).toEqual(Object.keys(EXHIBIT_IDS).sort());
    // The Challenge card's sentence is the one that closes that source's Further reading note.
    const cited = READING_LIST.find((entry) => entry.doi === CARD_SOURCE.doi)!;
    expect(cited.note.endsWith(`Challenge: ${CARD_SOURCE.why}`)).toBe(true);
    expect(CARD_SOURCE.why).not.toMatch(/\b\d+\.\d+\b/);
  });

  it('keeps README and worksheet source lists synchronized with the data module', () => {
    for (const entry of READING_LIST) {
      const marker = entry.doi ? `doi:${entry.doi}` : entry.officialSource!;
      expect(readme).toContain(marker);
      expect(worksheet).toContain(marker);
    }
    expect(worksheet.trim().split('\n').at(-1)).toContain('usenixsecurity21/presentation/kogan');
  });
});
