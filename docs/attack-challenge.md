# Attack Challenge: which book was fetched?

Worksheet for instructors and students. The challenge is the **Attack Challenge**
section at the end of the live page. It runs in the shared Crypto Lab student
runner (`crypto-lab-hidden-bit`), pinned at a reviewed commit.

## The game

1. The program names two of the eight catalog books, i0 and i1.
2. A fair coin picks the one the patron fetches with this lab's two-server
   IT-PIR (Chor et al., 1995). Server 1 receives a mask S; server 2 receives
   S′ = S ⊕ e_i.
3. The program sees what its server or servers received, and guesses which
   book was fetched.

| Exercise | View | Mask S |
|---|---|---|
| One server | S′ only | uniform over 8 bits |
| Biased mask | S′ only | each bit 1 with probability 1/4 |
| Colluding | S and S′ | uniform |

## Predictions, worked out before the code

The worked program XORs the two masks when it has both. With S′ alone, it
answers i0 when bit i0 of S′ is at least bit i1.

| Exercise | Predicted success |
|---|---|
| One server | exactly 1/2, for every program: S′ is uniform in both worlds |
| Biased mask | 3/4: right with probability 15/16 when i0 was fetched and 9/16 when i1 was |
| Colluding | 1: S ⊕ S′ = e_i |

## How the checker is tested

`src/pir-challenge.test.ts` covers the following:

- **The queries.** S′ = S ⊕ e_i for the coin's book, and the lab's own
  `recoverByCollusion` names it.
- **What a single server sees.** S′ only.
- **The masks.** The uniform mask and the 1/4-biased mask are drawn exactly as
  stated.
- **Both worlds.** Their S′ distributions are identical, shown exhaustively
  over all 256 masks.
- **The worked program.** It scores exactly 1/2 over every uniform mask, and
  exactly 3/4 when the biased bit patterns are weighted.
- **The rules.** Malformed and repeated queries are refused with exact
  messages, and failures are sticky.

`npm run test:student-mutations` applies 10 mutations to the challenger. Each
must be caught by its named owning assertion. The evidence is in
`docs/evidence/student-challenge-mutations.json` and in each CI run's artifact.
