# Challenge: which book was fetched?

Worksheet for instructors and students. The live **Challenge** runs Python in
the shared Crypto Lab runner, pinned at a reviewed commit. The downloadable kit
(`python/`) plays the same games with the same rules and texts on your own
computer.

## The game

A patron fetches one of two books with two-server PIR. Server 1 receives a mask
S, and server 2 receives S′ = S XOR (1 << i), where i is the fetched book. Bit j
of a mask stands for book j.

1. Every game draws a fresh fair coin (book i0 or book i1) and a fresh mask S.
2. `def adversary(oracle) -> int:` may call
   `oracle.query({"i0": i0, "i1": i1})` once, with two different book numbers
   from 0 to 7.
3. The answer is a dict with `"dbSize"` (8) and `"maskSPrime"` (S′). In the
   colluding game it also has `"maskS"` (S).
4. The program returns 0 for book i0 or 1 for book i1; the game is won when the
   guess is right.
5. A second query, a malformed argument, an answer other than 0 or 1, an
   exception or more than 4 seconds stops the run, and that game is not
   counted.

The page reports the success rate p, the signed advantage 2p − 1 and the
Wilson 95% interval for the advantage, from the current run only.

## Predictions derived before running

| Exercise | Worked program | Predicted result |
| --- | --- | --- |
| One server, the scheme as specified | Compare bits i0 and i1 of S′ | Success 1/2 and advantage 0 for every program: S′ has the same distribution in both worlds |
| One server, a biased mask (each bit of S is 1 with probability 1/4) | The same comparison | Success 3/4, with 15/16 when i0 was fetched and 9/16 when i1 was; no program does better |
| Two servers colluding | XOR the two masks; one bit is left, the fetched book | Success 1 and advantage 1 |

The control, the worked program without the XOR, scores 1/2 against colluding
servers.

The experiment shows the roles of a fair mask and of non-collusion in this
small construction. It does not test transport privacy, timing, real entropy
sources, server independence, or the security and speed of a deployed PIR
system.

## Verification

`src/pir-challenge.test.ts` checks every uniform mask in both worlds, weights
every biased pattern of the two bits that matter, checks the refusal texts and
their order, the post-game record, fresh Web Crypto draws and the control.
`src/python-kit.test.ts` checks that the kit ships the page's starter, worked
program and helpers, and runs the kit's own tests (`python/tests/test_kit.py`).
The browser tests in `e2e/student-challenge.claims.spec.ts` cover the panel,
the worked program and the control, results, sharing, a failed Python download,
wrong answers, refused queries, exceptions and the time limit.

`npm run test:student-mutations` makes one deliberate mistake at a time in the
game (`src/pir-challenge.ts`), checks that the production bundle changed and
that the named test fails, then restores the file. The last record is in
`docs/evidence/student-challenge-mutations.json`.

## Further reading

- **Two-server PIR construction.** B. Chor, O. Goldreich, E. Kushilevitz and M. Sudan, “Private information retrieval,” Proceedings of IEEE 36th Annual Foundations of Computer Science, 1995, pp. 41–50; [doi:10.1109/sfcs.1995.492461](https://doi.org/10.1109/sfcs.1995.492461). Library ID CL19763.
- **Byzantine-robust, collusion-tolerant PIR.** Ian Goldberg, “Improving the Robustness of Private Information Retrieval,” 2007 IEEE Symposium on Security and Privacy (SP ’07), 2007, pp. 131–148; [doi:10.1109/sp.2007.23](https://doi.org/10.1109/sp.2007.23). Library ID CL18199.
- **Deterring server collusion.** Tiantian Gong, Ryan Henry, Alexandros Psomas and Aniket Kate, “More is Merrier: Relax the Non-Collusion Assumption in Multi-Server PIR,” 2024 IEEE Symposium on Security and Privacy (SP), 2024, pp. 4348–4366; [doi:10.1109/sp54263.2024.00095](https://doi.org/10.1109/sp54263.2024.00095). Library ID CL15616.
- **Privacy with imperfect randomness.** Yevgeniy Dodis, Shien Jin Ong, Manoj Prabhakaran and Amit Sahai, “On the (Im)possibility of Cryptography with Imperfect Randomness,” 45th Annual IEEE Symposium on Foundations of Computer Science, 2004, pp. 196–205; [doi:10.1109/focs.2004.44](https://doi.org/10.1109/focs.2004.44). Library ID TP061.
- **PIR tutorial and survey.** Pranav Shriram Arunachalaramanan, Yue Chen and Ling Ren, “Private Information Retrieval: A Tutorial and Survey,” Proceedings of the IEEE, vol. 114, no. 6, 2026, pp. 809–835; [doi:10.1109/jproc.2026.3716615](https://doi.org/10.1109/jproc.2026.3716615). Library ID CL046.
- **PIR deployment and anonymity.** Prateek Mittal, Femi Olumofin, Carmela Troncoso, Nikita Borisov and Ian Goldberg, “PIR-Tor: Scalable Anonymous Communication Using Private Information Retrieval,” 20th USENIX Security Symposium, 2011; [official USENIX publication](https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information) (no DOI). Library ID CL14050.
- **Private blocklist deployment.** Dmitry Kogan and Henry Corrigan-Gibbs, “Private Blocklist Lookups with Checklist,” 30th USENIX Security Symposium, 2021, pp. 875–892; [official USENIX publication](https://www.usenix.org/conference/usenixsecurity21/presentation/kogan) (no DOI). Library ID EP2021-0345.
