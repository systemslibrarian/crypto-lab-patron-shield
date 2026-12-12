import { describe, expect, it } from "vitest";
import fixtures from "../python/fixtures/vectors.json";
import { collusionIndex, createPirChallenge, drawMask, type PirPlatform, type ViewMode } from "./pir-challenge";

const TEST_MASK_ATTACK = `async function attack(oracle) {
  const i0 = 2, i1 = 6;
  const v = await oracle.query({ i0, i1 });
  if ('maskS' in v) return (v.maskS ^ v.maskSPrime) === (1 << i0) ? 0 : 1;
  const a = (v.maskSPrime >> i0) & 1, b = (v.maskSPrime >> i1) & 1;
  return a >= b ? 0 : 1;
}`;

function seeded(seed: number): PirPlatform {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) & 0xff;
  };
  return { randomBytes: (n) => Uint8Array.from({ length: n }, next) };
}
function scripted(...chunks: number[][]): PirPlatform {
  return { randomBytes: (n) => { const c = chunks.shift(); if (!c || c.length !== n) throw new Error(`script wanted ${n}`); return Uint8Array.from(c); } };
}
type View = { dbSize: number; maskS?: number; maskSPrime: number };
const compile = (src: string) => new Function(`${src}\nreturn attack;`)() as (o: unknown) => Promise<0 | 1>;
async function wins(mode: ViewMode, games: number, seed0: number): Promise<number> {
  let w = 0;
  for (let i = 0; i < games; i++) {
    const game = await createPirChallenge(mode, seeded(seed0 + i));
    if ((await game.finish(game.parseResult(await compile(TEST_MASK_ATTACK)(game.oracles)))).won) w++;
  }
  return w;
}

describe("PIR challenger", () => {
  it("reproduces the shared browser and Python fixtures", async () => {
    for (const fixture of fixtures) {
      const game = await createPirChallenge(
        fixture.mode as ViewMode,
        scripted([fixture.bit], fixture.mode === "biased"
          ? [3, 2, 1, 0, 7, 0xfc, 0xff, 0x13]
          : [fixture.maskS]),
      );
      expect(await game.oracles.query(fixture.pair)).toEqual(fixture.view);
    }
  });

  it("forms S' = S XOR e_i for the coin's book, which the lab's collusion recovery names", async () => {
    for (const coin of [0, 1] as const) {
      const game = await createPirChallenge("colluding", scripted([coin], [0b10110001]));
      const v = (await game.oracles.query({ i0: 2, i1: 6 })) as View;
      expect(v.maskS).toBe(0b10110001);
      expect(v.maskSPrime ^ v.maskS!).toBe(1 << (coin ? 6 : 2));
      expect(collusionIndex(v.maskS!, v.maskSPrime)).toBe(coin ? 6 : 2);
      expect((await game.finish(coin)).won).toBe(true);
    }
  });

  it("shows server 2 only S' unless the servers collude", async () => {
    for (const mode of ["server", "biased"] as const) {
      const v = (await (await createPirChallenge(mode, seeded(1))).oracles.query({ i0: 0, i1: 1 })) as View;
      expect(Object.keys(v).sort()).toEqual(["dbSize", "maskSPrime"]);
    }
  });

  it("draws a uniform 8-bit mask, or sets each bit with probability exactly 1/4", () => {
    expect(drawMask("server", scripted([0xff]))).toBe(0xff);
    expect(drawMask("biased", scripted([3, 2, 1, 0, 7, 0xfc, 0xff, 0x13]))).toBe(0b11010001);
  });

  it("gives identical views in both worlds when S is uniform", async () => {
    // For each S', exactly one S leads to it in each world: count all 256 masks.
    const counts = [new Map<number, number>(), new Map<number, number>()];
    for (const coin of [0, 1] as const) {
      for (let s = 0; s < 256; s++) {
        const v = (await (await createPirChallenge("server", scripted([coin], [s]))).oracles.query({ i0: 2, i1: 6 })) as View;
        counts[coin]!.set(v.maskSPrime, (counts[coin]!.get(v.maskSPrime) ?? 0) + 1);
      }
    }
    expect([...counts[0]!.entries()].sort()).toEqual([...counts[1]!.entries()].sort());
    expect(counts[0]!.size).toBe(256);
  });

  it("refuses malformed queries with exact messages, once only, and failures are fatal", async () => {
    const cases: [unknown, string][] = [
      [null, "query expects { i0, i1 }."],
      [{ i0: 1, i1: 1 }, "i0 and i1 must differ."],
      [{ i0: 1, i1: 8 }, "Book numbers must be integers from 0 to 7."],
      [{ i0: -1, i1: 2 }, "Book numbers must be integers from 0 to 7."],
    ];
    for (const [arg, message] of cases) {
      const g = await createPirChallenge("server", seeded(2));
      await expect(g.oracles.query(arg)).rejects.toThrow(message);
      await expect(g.oracles.query({ i0: 0, i1: 1 })).rejects.toThrow(message);
    }
    const g = await createPirChallenge("server", seeded(3));
    await g.oracles.query({ i0: 0, i1: 1 });
    await expect(g.oracles.query({ i0: 0, i1: 1 })).rejects.toThrow("This game fetches one book.");
    for (const bad of [2, "0", null]) {
      const g2 = await createPirChallenge("server", seeded(4));
      expect(() => g2.parseResult(bad)).toThrow("Return exactly 0 (book i0 was fetched) or 1 (book i1 was fetched).");
    }
    const g3 = await createPirChallenge("server", seeded(5));
    await g3.finish(0);
    await expect(g3.oracles.query({ i0: 0, i1: 1 })).rejects.toThrow("This game is already closed.");
  });
});

describe("worked program", () => {
  it("names the book in every game when the servers collude", async () => {
    expect(await wins("colluding", 40, 100)).toBe(40);
  });
  it("is right exactly when the patron fetched i0, over every uniform mask", async () => {
    // Exhaustive over S: the program's answer depends only on S', which is uniform in both worlds.
    let right = 0;
    for (const coin of [0, 1] as const) {
      for (let s = 0; s < 256; s++) {
        const game = await createPirChallenge("server", scripted([coin], [s]));
        if ((await game.finish(game.parseResult(await compile(TEST_MASK_ATTACK)(game.oracles)))).won) right++;
      }
    }
    expect(right / 512).toBe(0.5);
  });
  it("scores exactly 3/4 against the biased mask, summed over every bias pattern of the two bits", async () => {
    // Bits 2 and 6 of S decide the answer; enumerate them with their 1/4 weights.
    let p = 0;
    for (const coin of [0, 1] as const) {
      for (const [b2, b6] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
        const weight = (b2 ? 0.25 : 0.75) * (b6 ? 0.25 : 0.75) * 0.5;
        const bytes = Array.from({ length: 8 }, (_, j) => (j === 2 ? (b2 ? 3 : 0) : j === 6 ? (b6 ? 3 : 0) : 0));
        const game = await createPirChallenge("biased", scripted([coin], bytes));
        if ((await game.finish(game.parseResult(await compile(TEST_MASK_ATTACK)(game.oracles)))).won) p += weight;
      }
    }
    expect(p).toBeCloseTo(0.75, 12);
  });
});
