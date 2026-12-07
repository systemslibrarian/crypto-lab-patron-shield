import { mountStudentWorkspace, type StudentExercise } from "crypto-lab-hidden-bit/experiments";
import "crypto-lab-hidden-bit/experiments/style.css";
import { createPirChallenge, type ViewMode } from "./pir-challenge";

/** Pooled masks differ only at the fetched index; a single mask is read bit by bit. */
export const MASK_ATTACK = `async function attack(oracle) {
  const i0 = 2, i1 = 6;
  const v = await oracle.query({ i0, i1 });
  if ('maskS' in v) {                       // both servers colluding
    const diff = v.maskS ^ v.maskSPrime;     // exactly one bit: the fetched book
    return diff === (1 << i0) ? 0 : 1;
  }
  // One server: S' = S XOR e_i flips the fetched book's bit. If S is uniform that tells nothing;
  // if S is biased toward 0, a 1 at i0 or i1 is evidence.
  const a = (v.maskSPrime >> i0) & 1, b = (v.maskSPrime >> i1) & 1;
  return a >= b ? 0 : 1;
}`;

const starter = `async function attack(oracle) {
  // await oracle.query({ i0, i1 }) → what your server(s) received, once:
  //   { dbSize: 8, maskSPrime } for server 2 alone, or { dbSize: 8, maskS, maskSPrime } when colluding.
  // Masks are 8-bit integers: bit j selects book j. Books are numbered 0 to 7.
  // Return 0 if book i0 was fetched, 1 for book i1.
  const v = await oracle.query({ i0: 2, i1: 6 });
  return 0;   // replace with your own test
}`;

const apiHint = "async function attack(oracle) → 0 or 1. await oracle.query({ i0, i1 }) → { dbSize, maskSPrime } or { dbSize, maskS, maskSPrime }, once.";

function exercise(id: string, mode: ViewMode, label: string, description: string, worked: StudentExercise<0 | 1>["worked"]): StudentExercise<0 | 1> {
  return {
    id,
    label,
    description,
    apiHint,
    starter,
    worked,
    inputHint: "Each game: you name two of the eight books; a fair coin picks which one the patron fetches with two-server PIR. You see what your server(s) received.",
    metric: { kind: "distinguishing" },
    createGame: () => createPirChallenge(mode),
  };
}

export const pirExercises: readonly StudentExercise<0 | 1>[] = [
  exercise("pir-server", "server", "One server, the scheme as specified", "You are server 2. You see only S′ = S ⊕ e_i, where S is a uniformly random 8-bit mask.", {
    source: MASK_ATTACK,
    title: "Read the fetched book’s bit",
    prediction: "Success exactly 1/2, for every program. With S uniform, S′ is uniform whichever book was fetched, so the two worlds give identical views.",
    explanation: "This is information-theoretic privacy: no amount of computation helps a single server. The privacy comes entirely from S being uniform.",
  }),
  exercise("pir-biased", "biased", "One server, a biased mask", "You are server 2 again, but the client’s random source is broken: each bit of S is 1 with probability 1/4 instead of 1/2.", {
    source: MASK_ATTACK,
    title: "The same bit test against a biased mask",
    prediction: "Success 3/4. The fetched book’s bit in S′ is 1 with probability 3/4, the other’s with probability 1/4. Answering i0 when its bit is at least i1’s is right with probability 15/16 if i0 was fetched and 9/16 if i1 was; the average is 3/4.",
    explanation: "The scheme is perfect only if S is perfectly uniform. Any bias in the client’s randomness becomes a bias in what the server sees.",
  }),
  exercise("pir-colluding", "colluding", "Two servers colluding", "Servers 1 and 2 pool their queries, S and S′.", {
    source: MASK_ATTACK,
    title: "XOR the two masks",
    prediction: "Success 1. S ⊕ S′ = e_i has exactly one bit set, at the fetched book, as in the collusion panel above.",
    explanation: "Two-server PIR assumes the servers do not collude. The assumption is the whole guarantee: together they learn the index exactly.",
  }),
];

export function mountPirChallenge(main: HTMLElement): void {
  const panel = document.createElement("section");
  panel.id = "attack-challenge";
  panel.setAttribute("aria-label", "Student Attack Challenge");
  main.append(panel);
  mountStudentWorkspace(panel, {
    exercises: pirExercises,
    heading: "Attack Challenge: which book was fetched?",
    kicker: "WRITE, PREDICT, TEST",
    intro: "Write your own attack on query privacy in JavaScript. You choose two books; the patron fetches one with two-server PIR. Predict how often your program names it, then see what a biased mask and collusion change.",
    rules: "Each game flips a fair coin for the book and draws a fresh mask. Your program returns 0 or 1. The score is the distinguishing success rate; 1/2 is a coin flip. A malformed request, a second query, an exception or a timeout aborts the batch.",
    classroom: {
      title: "A classroom experiment",
      steps: [
        "Run one retrieval in the panels above and compare the two servers’ masks.",
        "Predict the success of a single server, run a batch, and explain the result.",
        "Run the biased mask and check your prediction of 3/4 against the Wilson interval.",
        "Run the colluding servers and say exactly which assumption fails.",
      ],
      handIn: "Submit your program, predictions, exported JSON, batch history and Wilson intervals, and a paragraph on why information-theoretic privacy depends on both the non-collusion assumption and a uniform mask.",
      link: { href: "https://github.com/systemslibrarian/crypto-lab-patron-shield/blob/main/docs/attack-challenge.md", label: "Instructor and student worksheet" },
    },
    defaultTrials: 100,
    maxTrials: 1000,
    exportFilename: "patron-shield-pir-experiment.json",
  });
}
