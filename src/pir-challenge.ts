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
 */
import type { StudentGame, StudentQuery, WireValue } from "crypto-lab-hidden-bit/experiments";
import { CATALOG, DB_SIZE } from "./catalog";
import { lowBitsMask, recoverByCollusion } from "./pir";

export type ViewMode = "server" | "biased" | "colluding";
export const MODES: readonly ViewMode[] = ["server", "biased", "colluding"];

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

function parsePair(raw: unknown): { i0: number; i1: number } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new TypeError("query expects { i0, i1 }.");
  const { i0, i1 } = raw as Record<string, unknown>;
  for (const i of [i0, i1]) {
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= DB_SIZE) {
      throw new RangeError(`Book numbers must be integers from 0 to ${DB_SIZE - 1}.`);
    }
  }
  if (i0 === i1) throw new RangeError("i0 and i1 must differ.");
  return { i0: i0 as number, i1: i1 as number };
}

export async function createPirChallenge(mode: ViewMode, platform: PirPlatform = webPlatform): Promise<StudentGame<0 | 1>> {
  if (!MODES.includes(mode)) throw new TypeError("Unknown construction.");
  const bit = (fresh(platform, 1)[0]! & 1) as 0 | 1;
  const maskS = drawMask(mode, platform);
  const transcript: StudentQuery[] = [];
  let used = 0;
  let closed = false;
  let failure: Error | undefined;
  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error("The oracle failed.");
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error("This game is already closed.");
  };
  const parseResult = (raw: unknown): 0 | 1 => {
    checkOpen();
    if (raw !== 0 && raw !== 1) return fail(new TypeError("Return exactly 0 (book i0 was fetched) or 1 (book i1 was fetched)."));
    return raw;
  };
  return {
    oracles: Object.freeze({
      query: async (raw: unknown) => {
        checkOpen();
        let pair: { i0: number; i1: number };
        try {
          pair = parsePair(raw);
          if (used >= 1) throw new RangeError("This game fetches one book.");
          used += 1;
        } catch (error) {
          return fail(error);
        }
        // Both worlds' queries are formed; only which one the servers receive depends on the coin.
        const prime0 = (maskS ^ (1 << pair.i0)) >>> 0;
        const prime1 = (maskS ^ (1 << pair.i1)) >>> 0;
        const maskSPrime = bit === 1 ? prime1 : prime0;
        const view: WireValue = mode === "colluding" ? { dbSize: DB_SIZE, maskS, maskSPrime } : { dbSize: DB_SIZE, maskSPrime };
        transcript.push({
          method: "query",
          input: `i0=${pair.i0} (${CATALOG[pair.i0]!.title}) i1=${pair.i1}`,
          output: mode === "colluding" ? `S=${maskS.toString(2).padStart(DB_SIZE, "0")} S'=${maskSPrime.toString(2).padStart(DB_SIZE, "0")}` : `S'=${maskSPrime.toString(2).padStart(DB_SIZE, "0")}`,
        });
        return view;
      },
    }),
    parseResult,
    finish: (answer: 0 | 1) => {
      const guess = parseResult(answer);
      closed = true;
      return {
        won: guess === bit,
        title: guess === bit ? "Correct guess" : "Incorrect guess",
        detail: `Your guess was ${guess}; the patron fetched book i${bit}.`,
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
