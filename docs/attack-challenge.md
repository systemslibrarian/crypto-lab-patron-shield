# Challenge: which book was fetched?

Worksheet for instructors and students. The live **Challenge** runs Python in
the shared Crypto Lab worker runner, pinned at an immutable reviewed release.
The downloadable kit mirrors the same finite game locally.

## The game

1. Every trial samples a fresh fair bit and mask from the selected distribution.
2. `query({"i0": i0, "i1": i1})` accepts one pair of distinct catalog indices
   from zero through seven.
3. A single-server game returns `dbSize` and `maskSPrime`; the colluding game
   also returns `maskS`.
4. `def adversary(oracle) -> int:` returns exactly 0 for `i0` or 1 for `i1`.
   Malformed or repeated calls fail the trial closed.

The browser reports success, signed advantage `2p − 1`, and a Wilson interval
derived only from the current run.

## Predictions derived before implementation

| Exercise | Named classifier | Predicted result |
| --- | --- | --- |
| One uniform server | Compare the two candidate bits in the received mask | Exact success 1/2 and signed advantage 0; the view is uniform in both worlds |
| One biased server | Use the same candidate-bit comparison | Exact success 3/4, with conditional rates 15/16 and 9/16 |
| Colluding servers | XOR both masks and locate the remaining unit bit | Exact success 1 and signed advantage 1 |

The experiment illustrates the roles of uniform client randomness and
non-collusion in this finite construction. It does not demonstrate transport
privacy, timing protection, production entropy, server independence or the
security and performance of a deployed PIR system.

## Verification

`src/pir-challenge.test.ts` exhaustively checks the uniform single-server view,
weights every relevant biased-bit pattern, verifies both hidden worlds and
reproduces the shared browser/Python fixture. Browser tests cover the standard
panel, result lifecycle, sharing, runtime-load failure, exceptions, wrong
types, timeout recovery and both legacy fragments.

The Tier A mutation runner inverts challenger and checker conditions one at a
time, requires a changed production-bundle hash and a named failed assertion,
then proves that restoration reproduces the clean hash.

## Further reading

- **Two-server PIR construction.** B. Chor, O. Goldreich, E. Kushilevitz and M. Sudan, “Private information retrieval,” Proceedings of IEEE 36th Annual Foundations of Computer Science, 1995, pp. 41–50; [doi:10.1109/sfcs.1995.492461](https://doi.org/10.1109/sfcs.1995.492461). Library ID CL19763.
- **PIR deployment and anonymity.** Prateek Mittal, Femi Olumofin, Carmela Troncoso, Nikita Borisov and Ian Goldberg, “PIR-Tor: Scalable Anonymous Communication Using Private Information Retrieval,” 20th USENIX Security Symposium, 2011; [official USENIX publication](https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information) (no DOI). Library ID CL14050.
- **Private blocklist deployment.** Dmitry Kogan and Henry Corrigan-Gibbs, “Private Blocklist Lookups with Checklist,” 30th USENIX Security Symposium, 2021, pp. 875–892; [official USENIX publication](https://www.usenix.org/conference/usenixsecurity21/presentation/kogan) (no DOI). Library ID EP2021-0345.
