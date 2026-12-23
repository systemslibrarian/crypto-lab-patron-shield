# crypto-lab-patron-shield

## What It Is

This project is a browser demo of Two-Server Information-Theoretic Private Information Retrieval (IT-PIR), implemented from the Chor et al. (1995) protocol shown in the app and code. It demonstrates how a user can retrieve one catalog entry without revealing which entry was requested to either server. The problem it solves is query privacy for database lookups, especially in library-search settings where search logs expose sensitive interests. The security model is two-server, non-colluding, information-theoretic privacy rather than computational hardness. The final Challenge lets students write a Python distinguisher and measure uniform, biased-randomness and colluding-server games.

## Exhibits

1. **Private Information Retrieval** introduces the two-server replicated-database construction and its trust boundary.
2. **Library Catalog** supplies the eight-record classroom database.
3. **Protocol Visualizer** runs a live retrieval: it exposes mask generation, two server responses and XOR reconstruction, then a privacy and collusion analysis contrasts a single server’s view with the pooled masks.
4. **Naive vs. Private Query** shows what an ordinary index query reveals.
5. **How PIR scales — the √N trick** distinguishes the live linear query from the illustrated square-root layout.
6. **Challenge** runs a student-written Python distinguisher against the uniform, biased and colluding games.

## When to Use It

- Use it for educational cryptography demos where users need to see exactly how two-server IT-PIR queries and XOR reconstruction work. It fits because the UI exposes each protocol phase and intermediate values.
- Use it to teach privacy-preserving library catalog concepts in workshops or classes. It fits because the catalog metaphor maps directly to sensitive query privacy.
- Use it as a starting point for front-end protocol visualization patterns. It fits because the state machine and rendering logic are separated and easy to extend.
- Do NOT use it as a production PIR service backend — it is a teaching demo, a client-side demonstration with simulated servers and no real distributed server trust boundary.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-patron-shield](https://systemslibrarian.github.io/crypto-lab-patron-shield/)**

In the demo, you can choose a catalog title, run a private query, and watch each step of IT-PIR execution from mask generation through response reconstruction. After a run, the privacy analysis makes the protocol's one trust assumption explicit — the two servers must not collude — and lets you trigger a **collusion attack** that XORs the two query masks (`S ⊕ S′ = {i}`) to recover your exact book, showing precisely what the non-collusion assumption protects. You can also switch between the naive query view and PIR view to compare what a server learns in each model. Controls include book selection, catalog show-all toggle, query execution buttons, the collusion-attack toggle, and the naive/PIR comparison toggle.

## What Can Go Wrong

- **Server collusion breaks everything:** if the two servers share their query masks, XORing them (`S ⊕ S′ = {i}`) reveals the requested index — exactly the attack the demo lets you trigger.
- **Metadata is not protected:** two-server IT-PIR hides the index, not the query timing, frequency, size, IP address, or the fact that a query happened at all.
- **O(n) communication:** each query touches the entire database, so naive IT-PIR does not scale to large catalogs without further engineering (e.g. RAID-PIR-style optimizations).
- **Sampler quality matters:** the privacy proof assumes a fresh, uniformly random mask. The browser uses Web Crypto's cryptographically strong generator, but that API does not prove a physical information-theoretic entropy lower bound for a particular device. A biased, predictable, or compromised sampler weakens or destroys the guarantee.
- **Scope is the lookup only:** it protects the catalog query, not any downstream borrowing transaction or logs the surrounding application keeps outside the protocol.

## Real-World Usage

- **[RAID-PIR (Demmler, Herzberg, and Schneider, CCSW 2014)](https://encrypto.de/papers/DHS14.pdf):** builds practical multi-server PIR variants from the Chor et al. linear-XOR scheme. Its optimized queries partition work across servers and expand AES-CTR PRG seeds; their privacy is therefore reduced to PRG security rather than being information-theoretic.
- **Percy++ (Ian Goldberg, University of Waterloo):** an open-source reference library implementing IT-PIR and computational PIR, used in privacy research.
- **PIR-Tor (Mittal et al., 2011):** proposes IT-PIR so Tor clients can fetch relay descriptors without revealing which relays they intend to use.
- **Checklist (Kogan and Corrigan-Gibbs, USENIX Security 2021):** private blocklist lookups — a two-server PIR protocol lets a browser check a URL against Google's Safe Browsing list without revealing the URL.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-patron-shield
cd crypto-lab-patron-shield
npm install
npm run dev
```

## Tests / Verification

Prove the crypto yourself — don't take the README's word for it.

```bash
npm test            # PIR correctness self-audit (vitest, src/pir.test.ts)
npm run build       # tsc type-check + production bundle
npm run test:e2e    # both browser suites — what CI gates the deploy on
npm run test:a11y   # WCAG A/AA gate only (Playwright + axe-core, both themes)
npm run test:claims # on-screen claims gate only
npm run test:python # the Python Challenge kit's own tests (npm test runs them too)
npm run reading:check  # Further reading and Related demos match src/reading.json and src/related.json
npm run test:workflow  # immutable actions, least privilege, lockfile and merge controls
npm run test:mutations # replay concrete protocol faults against their owning assertions
```

`npm test` runs the unit suite that backs every claim on this page:

- **Correctness (known-answer test).** For every catalog index, `r1 ⊕ r2`
  reconstructs the stored record **byte for byte — all 64, title and author** —
  checked across 500 random masks and for **both** cases of the reconstruction
  proof (target bit set vs. clear), against the database that was *supplied*
  rather than the module's global catalog. A title-only check would call a record
  with a corrupted author "Correct"; `recordsMatch` is tested directly against
  exactly that counterexample.
- **Privacy by construction.** The two query masks differ in **exactly one** bit,
  and that bit is the target index (`S ⊕ S′ = 1 << i`); masks stay within
  `DB_SIZE` bits and are freshly random each run.
- **The collusion attack really works — at every index the mask width allows.**
  `recoverByCollusion` recovers exactly the queried index from both masks (100
  trials/index), and correctly returns `-1` for inputs that are not a valid
  one-bit-differing query pair. It is exercised over a synthetic **32**-record
  database, index 31 included: `maskS ^ maskSPrime` is a *signed* int32, so with
  bit 31 set the XOR is negative, the power-of-two guard passes anyway, and
  `Math.log2` of a negative is `NaN`. That is the one index the `DB_SIZE ≤ 32`
  limit permits and the old implementation could not recover.
- **Index validation.** `generateQuery` rejects non-integer indices. `NaN` used to
  pass a comparison-only range check (`NaN < 0` and `NaN >= DB_SIZE` are both
  false) and be coerced to bit 0 by the shift, producing a structurally valid
  query for record 0 while reporting `differingBit: NaN`.
- **Database shape.** `runServer` takes its record count *and* record length from
  the database it is handed — not a global and not a hardcoded 64 — and rejects
  empty databases, unequal record lengths, and mask bits naming records that do
  not exist.
- **Encoding.** Field truncation happens at UTF-8 code-point boundaries, so a
  multibyte title or author can never decode to a replacement character.
- **Oracle linearity + plumbing.** `runServer` behaves as a linear XOR oracle
  (single-bit mask returns exactly that record; `server(m1) ⊕ server(m2) =
  server(m1 ⊕ m2)`), `xorBytes` is self-inverse, and records encode to a fixed
  64-byte layout.

CI (`.github/workflows/deploy.yml`) runs `npm test` **before** the build, so a
broken protocol blocks the deploy — the accessibility gate then runs the same
way.

The browser suite (`npm run test:e2e`) additionally gates the claims the page
*renders*: that the √N column mask can address every record at every slider
position (`side² ≥ N > (side-1)²`, not merely that it equals the page's own
formula), that the scaling figures are labelled as query bits only, that privacy
is scoped to the requested index, that the trust model does not sell
"at least one server is honest" as buying correctness, and that the skip link
reaches a region that exists and takes focus.

**Implementation limit (honest disclosure):** the live 1-D protocol packs each
query mask into a single 32-bit integer, so it is capped at `DB_SIZE ≤ 32`
records (the catalog here is 8). That is a JavaScript-number convenience, not a
property of PIR. The O(n)-communication scaling lesson is therefore *illustrated*
by the √N slider in the app rather than by growing the live database; a
production build would use a bit-vector or the √N matrix layout.

## Challenge

The **Challenge** panel at the end of the page asks you to write a Python
program that guesses which of two books a patron fetched, using only the masks
that the servers received. It runs in the shared Crypto Lab Challenge panel
(`crypto-lab-hidden-bit`, pinned at a reviewed commit). Python loads on the
first Run and runs in a separate worker; each game may take at most 4 seconds.

- **What your program gets:** `def adversary(oracle) -> int:` may call
  `oracle.query({"i0": i0, "i1": i1})` once, with two different book numbers
  from 0 to 7. A fair coin picks one of the two books, and the patron fetches
  it with this lab's two-server PIR. The answer is a dict with `"maskSPrime"`
  (S′, the mask server 2 received); when the servers collude it also has
  `"maskS"` (S).
- **What it returns:** `0` if it thinks the patron fetched book i0, `1` for
  book i1. A game is won when the guess is right. The panel reports the success
  rate, the signed advantage 2 × success − 1 and its Wilson 95% interval.
- **Rules:** a second query, a malformed argument, an answer other than 0 or
  1, an exception or more than 4 seconds stops the run, and that game is not
  counted.

Predicted results for the worked program, derived on paper:

- **One server, the scheme as specified:** success 1/2 for every program,
  because S′ has the same distribution whichever book was fetched.
- **One server, a biased mask (each bit of S is 1 with probability 1/4):**
  success 3/4 (15/16 when i0 was fetched, 9/16 when i1 was), the best any
  program can do.
- **Two servers colluding:** success 1, because S XOR S′ names the book. The
  same program without that XOR (the control) scores 1/2.

The downloadable Python kit (`python/`, also served as
`patron-shield-python-kit.zip`) plays the same games with the same rules and
texts on your own computer; see [python/README.md](python/README.md). The
worksheet, the predictions and the deliberate-mistake checks are in
[docs/attack-challenge.md](docs/attack-challenge.md).

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Two-server PIR construction, Challenge.** B. Chor, O. Goldreich, E. Kushilevitz and M. Sudan, “Private information retrieval,” Proceedings of IEEE 36th Annual Foundations of Computer Science, 1995, pp. 41–50. [doi:10.1109/sfcs.1995.492461](https://doi.org/10.1109/sfcs.1995.492461). Two-server PIR construction: The end of Section 2 and Section 3.1 define the replicated-server privacy model and the XOR/subset construction illustrated here. Challenge: Use the paper’s single-server view and non-collusion condition to interpret the uniform, biased-randomness and colluding-server games.
- **Collusion attack.** Ian Goldberg, “Improving the Robustness of Private Information Retrieval,” 2007 IEEE Symposium on Security and Privacy (SP ’07), 2007, pp. 131–148. [doi:10.1109/sp.2007.23](https://doi.org/10.1109/sp.2007.23). Collusion attack: Gives a Byzantine-robust multi-server PIR protocol whose queries stay information-theoretically private when a limited number of servers collude, and which still lets the client compute the correct result when some servers return incorrect information: the two failures the privacy analysis here names, pooled masks and a server that returns arbitrary bytes.
- **Collusion attack.** Tiantian Gong, Ryan Henry, Alexandros Psomas and Aniket Kate, “More is Merrier: Relax the Non-Collusion Assumption in Multi-Server PIR,” 2024 IEEE Symposium on Security and Privacy (SP), 2024, pp. 4348–4366. [doi:10.1109/sp54263.2024.00095](https://doi.org/10.1109/sp54263.2024.00095). Collusion attack: Starts from the point that the non-collusion assumption is open to covert, undetectable collusion, and for multi-server 1-private PIR designs and implements a mechanism of small rewards and penalties on a public bulletin board that makes collusion undesirable for rational servers, one answer to the pooled-mask attack shown here.
- **Challenge.** Yevgeniy Dodis, Shien Jin Ong, Manoj Prabhakaran and Amit Sahai, “On the (Im)possibility of Cryptography with Imperfect Randomness,” 45th Annual IEEE Symposium on Foundations of Computer Science, 2004, pp. 196–205. [doi:10.1109/focs.2004.44](https://doi.org/10.1109/focs.2004.44). Challenge: Proves, without unproven assumptions, that encryption, secret sharing and bit commitment are impossible to realize from entropy sources with slightly less than perfect entropy, the general result behind the biased-mask game, where a biased S lets server 2 tell from S′ = S ⊕ {i} which book was fetched.
- **Two-server PIR construction.** Pranav Shriram Arunachalaramanan, Yue Chen and Ling Ren, “Private Information Retrieval: A Tutorial and Survey,” Proceedings of the IEEE, vol. 114, no. 6, 2026, pp. 809–835. [doi:10.1109/jproc.2026.3716615](https://doi.org/10.1109/jproc.2026.3716615). Two-server PIR construction: A tutorial for readers new to PIR that surveys the settings the field has studied (information-theoretic or computational security, one server or several noncolluding servers, with or without preprocessing), describes schemes behind the main design paradigms, compares their concrete efficiency and discusses practical applications.
- **Deployment boundaries.** Prateek Mittal, Femi Olumofin, Carmela Troncoso, Nikita Borisov and Ian Goldberg, “PIR-Tor: Scalable Anonymous Communication Using Private Information Retrieval,” 20th USENIX Security Symposium, 2011. [Official source (no DOI)](https://www.usenix.org/conference/usenix-security-11/pir-tor-scalable-anonymous-communication-using-private-information). Deployment boundaries: The introduction and system model show the extra deployment and anonymity requirements surrounding a practical PIR use case.
- **Deployment boundaries.** Dmitry Kogan and Henry Corrigan-Gibbs, “Private Blocklist Lookups with Checklist,” 30th USENIX Security Symposium, 2021, pp. 875–892. [Official source (no DOI)](https://www.usenix.org/conference/usenixsecurity21/presentation/kogan). Deployment boundaries: The introduction, security model and offline/online design show operational protections that this basic browser construction does not provide.

<!-- END GENERATED FURTHER READING -->

The list lives in `src/reading.json` and is written here and into the page by
`npm run reading:write`; `docs/doi-verification.json` holds one bibliographic
record per DOI.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Oblivious Shelf](https://systemslibrarian.github.io/crypto-lab-oblivious-shelf/)
- [ORAM Vault](https://systemslibrarian.github.io/crypto-lab-oram-vault/)
- [PSI Gate](https://systemslibrarian.github.io/crypto-lab-psi-gate/)
- [Silent Tally](https://systemslibrarian.github.io/crypto-lab-silent-tally/)

<!-- END GENERATED RELATED DEMOS -->

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
