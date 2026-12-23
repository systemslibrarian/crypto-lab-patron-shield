/**
 * Query-privacy challenge for the student Attack Challenge (IND game).
 *
 * The program names two books. A fair coin picks which one the patron fetches
 * with this lab's two-server IT-PIR (Chor et al., 1995): server 1 receives a
 * mask S, server 2 receives S' = S XOR e_i. The program sees what its servers
 * see and guesses which book was fetched.
 *
 *   server     server 2 alone, S uniform (the scheme as specified)
 *   biased     server 2 alone, each bit of S set with probability 1/4
 *   colluding  both servers pool S and S'
 *
 * The Python kit (python/labkit/game.py) makes the same decisions in the same
 * order with the same texts; python/fixtures/messages.json holds the texts for
 * both test suites.
 */
import type { StudentGame, StudentQuery, WireValue } from "crypto-lab-hidden-bit/experiments";
import { CATALOG, DB_SIZE } from "./catalog";
import { lowBitsMask, recoverByCollusion } from "./pir";

export type ViewMode = "server" | "biased" | "colluding";
export const MODES: readonly ViewMode[] = ["server", "biased", "colluding"];

/** Every refusal a student can see, word for word. */
export const PIR_MESSAGES = {
  shape: 'query expects one dict with two book numbers, for example {"i0": 2, "i1": 6}.',
  range: `Book numbers must be whole numbers from 0 to ${DB_SIZE - 1}.`,
  differ: "i0 and i1 must be two different books.",
  once: "This game fetches one book, so you may call query only once.",
  answer: "Return exactly 0 (book i0 was fetched) or 1 (book i1 was fetched).",
  closed: "This game is already closed.",
} as const;

export interface PirPlatform {
  randomBytes(length: number): Uint8Array;
}
const webPlatform: PirPlatform = { randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)) };

function fresh(platform: PirPlatform, length: number): Uint8Array {
  const out = platform.randomBytes(length);
  if (!(out instanceof Uint8Array) || out.length !== length) throw new Error("Random source returned an invalid byte string.");
  return out;
}

/** S: uniform over DB_SIZE bits, or each bit set with probability exactly 1/4. */
export function drawMask(mode: ViewMode, platform: PirPlatform): number {
  if (mode !== "biased") return fresh(platform, 1)[0]! & lowBitsMask(DB_SIZE);
  return Array.from(fresh(platform, DB_SIZE)).reduce((m, b, j) => ((b & 3) === 3 ? m | (1 << j) : m), 0);
}

const has = (record: unknown, key: string): boolean => Object.prototype.hasOwnProperty.call(record, key);

function parsePair(raw: unknown): { i0: number; i1: number } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new TypeError(PIR_MESSAGES.shape);
  // Bytes arrive as a Uint8Array, which has no own "i0" key either.
  if (!has(raw, "i0") || !has(raw, "i1")) throw new TypeError(PIR_MESSAGES.shape);
  const { i0, i1 } = raw as Record<string, unknown>;
  for (const i of [i0, i1]) {
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= DB_SIZE) throw new RangeError(PIR_MESSAGES.range);
  }
  if (i0 === i1) throw new RangeError(PIR_MESSAGES.differ);
  return { i0: i0 as number, i1: i1 as number };
}

/** The books in a mask, for the post-game record: "books 0, 4, 5, 7". */
export function booksIn(mask: number): string {
  const books = Array.from({ length: DB_SIZE }, (_, j) => j).filter((j) => (mask >>> j) & 1);
  return books.length ? `books ${books.join(", ")}` : "no books";
}

export async function createPirChallenge(mode: ViewMode, platform: PirPlatform = webPlatform): Promise<StudentGame<0 | 1>> {
  if (!MODES.includes(mode)) throw new TypeError("Unknown construction.");
  const bit = (fresh(platform, 1)[0]! & 1) as 0 | 1;
  const maskS = drawMask(mode, platform);
  const transcript: StudentQuery[] = [];
  let pair: { i0: number; i1: number } | undefined;
  let used = 0;
  let closed = false;
  let failure: Error | undefined;
  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error("The oracle failed.");
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error(PIR_MESSAGES.closed);
  };
  const parseResult = (raw: unknown): 0 | 1 => {
    checkOpen();
    if (raw !== 0 && raw !== 1) return fail(new TypeError(PIR_MESSAGES.answer));
    return raw;
  };
  return {
    oracles: Object.freeze({
      query: async (raw: unknown) => {
        checkOpen();
        let asked: { i0: number; i1: number };
        try {
          asked = parsePair(raw);
          if (used >= 1) throw new RangeError(PIR_MESSAGES.once);
          used += 1;
        } catch (error) {
          return fail(error);
        }
        pair = asked;
        // Both worlds' queries are formed; only which one the servers receive depends on the coin.
        const prime0 = (maskS ^ (1 << asked.i0)) >>> 0;
        const prime1 = (maskS ^ (1 << asked.i1)) >>> 0;
        const maskSPrime = bit === 1 ? prime1 : prime0;
        const view: WireValue = mode === "colluding" ? { dbSize: DB_SIZE, maskS, maskSPrime } : { dbSize: DB_SIZE, maskSPrime };
        const prime = `maskSPrime=${maskSPrime} (${booksIn(maskSPrime)})`;
        transcript.push({
          method: "query",
          input: `i0=${asked.i0} (${CATALOG[asked.i0]!.title}), i1=${asked.i1} (${CATALOG[asked.i1]!.title})`,
          output: mode === "colluding" ? `maskS=${maskS} (${booksIn(maskS)}), ${prime}` : prime,
        });
        return view;
      },
    }),
    parseResult,
    finish: (answer: 0 | 1) => {
      const guess = parseResult(answer);
      closed = true;
      const fetched = pair ? ` (book ${bit === 1 ? pair.i1 : pair.i0})` : "";
      return {
        won: guess === bit,
        title: guess === bit ? "Correct guess" : "Incorrect guess",
        detail: `You answered ${guess}. The patron fetched i${bit}${fetched}.`,
        queries: transcript.map((q) => ({ ...q })),
        distinguishing: { bit, guess },
        record: { construction: mode },
      };
    },
    dispose: () => {
      closed = true;
    },
  };
}

/** For tests: the lab's own collusion recovery names the fetched index. */
export function collusionIndex(maskS: number, maskSPrime: number): number {
  return recoverByCollusion(maskS, maskSPrime);
}
