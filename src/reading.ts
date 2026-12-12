import {
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant library sections were read before these notes were written.
 * DOI metadata was checked against Crossref on 11 December 2026; the two
 * DOI-less papers were checked against their official USENIX records. */
export const READING_DATA = {
  papers: {
    chor: {
      doi: '10.1109/sfcs.1995.492461',
      cite: 'B. Chor, O. Goldreich, E. Kushilevitz and M. Sudan, “Private information retrieval,” Proceedings of IEEE 36th Annual Foundations of Computer Science, 1995, pp. 41–50',
      short: 'Chor et al. (1995)',
      library: 'CL19763',
      checkedUtc: '2026-12-11',
    },
    pirTor: {
      url: 'https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information',
      cite: 'Prateek Mittal, Femi Olumofin, Carmela Troncoso, Nikita Borisov and Ian Goldberg, “PIR-Tor: Scalable Anonymous Communication Using Private Information Retrieval,” 20th USENIX Security Symposium, 2011',
      short: 'Mittal et al. (2011)',
      library: 'CL14050',
      checkedUtc: '2026-12-11',
    },
    checklist: {
      url: 'https://www.usenix.org/conference/usenixsecurity21/presentation/kogan',
      cite: 'Dmitry Kogan and Henry Corrigan-Gibbs, “Private Blocklist Lookups with Checklist,” 30th USENIX Security Symposium, 2021, pp. 875–892',
      short: 'Kogan and Corrigan-Gibbs (2021)',
      library: 'EP2021-0345',
      checkedUtc: '2026-12-11',
    },
  },
  exhibits: {
    hero: [
      { paper: 'chor', why: 'The end of Section 2 and Section 3.1 define the replicated-server privacy model and the XOR/subset construction illustrated here.' },
    ],
    comparison: [
      { paper: 'pirTor', why: 'The introduction and system model show the extra deployment and anonymity requirements surrounding a practical PIR use case.' },
      { paper: 'checklist', why: 'The introduction, security model and offline/online design show operational protections that this basic browser construction does not provide.' },
    ],
    challenge: [
      { paper: 'chor', why: 'Use the paper’s single-server view and non-collusion condition to interpret the uniform, biased-randomness and colluding-server games.' },
    ],
  },
  labels: {
    hero: 'Two-server PIR construction',
    comparison: 'Deployment boundaries',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA);
}
