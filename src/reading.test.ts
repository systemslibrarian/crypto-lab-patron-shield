import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readingEntries, renderReadingSection } from 'crypto-lab-hidden-bit/experiments';
import { READING_DATA } from './reading';

const sourceText = [readFileSync('index.html', 'utf8'), readFileSync('src/student-challenge.ts', 'utf8')].join('\n');
const readme = readFileSync('README.md', 'utf8');
const worksheet = readFileSync('docs/attack-challenge.md', 'utf8');

describe('Further reading data', () => {
  it('pins the reviewed DOI and official-source set in rendered order', () => {
    const papers = readingEntries(READING_DATA).map((entry) => entry.paper);
    expect(papers.flatMap((paper) => (paper.doi ? [paper.doi] : []))).toEqual([
      '10.1109/sfcs.1995.492461',
    ]);
    expect(papers.flatMap((paper) => (paper.url ? [paper.url] : []))).toEqual([
      'https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information',
      'https://www.usenix.org/conference/usenixsecurity21/presentation/kogan',
    ]);
    const markup = renderReadingSection(READING_DATA);
    let previous = -1;
    for (const paper of papers) {
      const marker = paper.doi ? `doi:${paper.doi}` : paper.url!;
      const offset = markup.indexOf(marker);
      expect(offset).toBeGreaterThan(previous);
      previous = offset;
    }
  });

  it('maps every note to a real exhibit and keeps Challenge notes free of decimal fractions', () => {
    for (const id of Object.keys(READING_DATA.exhibits)) {
      expect(sourceText).toContain(id === 'challenge' ? "panel.id = 'challenge'" : `id=\"${id}\"`);
    }
    for (const entry of READING_DATA.exhibits.challenge) expect(entry.why).not.toMatch(/\b\d+\.\d+\b/);
  });

  it('keeps README and worksheet source lists synchronized with the data module', () => {
    for (const entry of readingEntries(READING_DATA)) {
      const marker = entry.paper.doi ? `doi:${entry.paper.doi}` : entry.paper.url!;
      expect(readme).toContain(marker);
      expect(worksheet).toContain(marker);
    }
    expect(worksheet.trim().split('\n').at(-1)).toContain('usenixsecurity21/presentation/kogan');
  });
});
